// api/ig-cron.js — Carry Note · publica en Instagram en el mejor horario
// Lo llaman dos crons de lunes a viernes (ver vercel.json):
//   ?tipo=macro    → nota de la mañana, a la hora del almuerzo (13 h ARG)
//   ?tipo=markets  → análisis de acciones de la tarde, en el pico de la noche (19 h ARG)
// Toma la última nota del día de ese tipo que todavía no salió en Instagram,
// la publica (vía Make) y la marca para no repetirla. No usa IA.

import { publicarNota } from '../lib/instagram.js';
import { adminRpc, SB_URL, SB_ANON } from '../lib/db.js';

const MACRO = ['macro', 'geo', 'policy', 'latam', 'semanal'];

function inicioDelDiaArg() {
  // medianoche de hoy en Argentina (UTC-3, sin horario de verano)
  const ahora = new Date(Date.now() - 3 * 3600e3);
  return new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate(), 3)).toISOString();
}

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.authorization || '';
  if (!secret || (auth !== `Bearer ${secret}` && req.query?.key !== secret)) {
    return res.status(401).json({ error: 'No autorizado' });
  }
  const tipo = req.query?.tipo === 'markets' ? 'markets' : 'macro';
  const tags = tipo === 'markets' ? 'markets' : MACRO.join(',');
  try {
    const q = `${SB_URL}/rest/v1/notes?select=*&tag=in.(${tags})&ig_publicado=is.null` +
              `&created_at=gte.${encodeURIComponent(inicioDelDiaArg())}&order=created_at.desc&limit=1`;
    const r = await fetch(q, { headers: { apikey: SB_ANON, Authorization: 'Bearer ' + SB_ANON } });
    const rows = r.ok ? await r.json() : [];
    if (!rows[0]) return res.status(200).json({ tipo, publicado: false, motivo: 'no hay nota nueva de hoy' });
    const resultado = await publicarNota(rows[0]);
    if (resultado.instagram) await adminRpc('admin_note_mark_ig', { p_id: rows[0].id });
    return res.status(200).json({ tipo, nota: rows[0].title, ...resultado });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
