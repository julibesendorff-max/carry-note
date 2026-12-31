// api/ig-cron.js — Carry Note · publica en Instagram en el mejor horario
// Lo llaman crons en varias franjas candidatas (?tipo=...&h=hora ARG, ver vercel.json).
// Solo publica la franja elegida para hoy según los resultados reales (lib/franjas.js);
// la última franja del día publica igual si la nota quedó pendiente.
// Toma la última nota del día de ese tipo que todavía no salió en Instagram,
// la publica (vía Make) y la marca para no repetirla. No usa IA.

import { publicarNota } from '../lib/instagram.js';
import { adminRpc, SB_URL, SB_ANON } from '../lib/db.js';
import { franjaDelDia, FRANJAS } from '../lib/franjas.js';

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
    // ¿Esta franja es la elegida hoy? (las llamadas manuales con key pasan siempre)
    const franja = parseInt(req.query?.h, 10);
    if (franja && !req.query?.key) {
      let stats = [];
      try { stats = await adminRpc('admin_ig_franjas'); } catch { /* sin datos: horario por defecto */ }
      const elegida = franjaDelDia(tipo, stats);
      const ultima = FRANJAS[tipo][FRANJAS[tipo].length - 1];
      // la última franja del día publica igual si la nota quedó pendiente
      if (franja !== elegida && franja !== ultima) {
        return res.status(200).json({ tipo, franja, elegida, publicado: false, motivo: 'no es la franja de hoy' });
      }
    }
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
