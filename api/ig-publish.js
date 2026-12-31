// api/ig-publish.js — Carry Note · publicar a mano una nota ya existente en Instagram
// Sirve para probar la conexión o reintentar si un día falló.
// GET /api/ig-publish?id=<id de la nota>&key=<CRON_SECRET>   (no usa IA)

import { publicarNota } from '../lib/instagram.js';
import { adminRpc } from '../lib/db.js';

const SB_URL = process.env.SUPABASE_URL || 'https://fhswsvjkkmnhlbdnozoe.supabase.co';
const SB_KEY = process.env.SUPABASE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZoc3dzdmpra21uaGxiZG5vem9lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ3MzA5OTQsImV4cCI6MjA5MDMwNjk5NH0.eKxP2ltiL1uB2NpoIzOD4O6bYKyXvsCs4bEaflXd1O0';

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.query?.key !== secret) return res.status(401).json({ error: 'No autorizado' });
  const id = String(req.query?.id || '').replace(/[^0-9a-zA-Z-]/g, '');
  let filtro = id ? `id=eq.${id}&` : '';
  try {
    const r = await fetch(`${SB_URL}/rest/v1/notes?${filtro}select=*&order=created_at.desc&limit=1`, {
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }
    });
    const rows = r.ok ? await r.json() : [];
    if (!rows[0]) return res.status(404).json({ error: 'Nota no encontrada' });
    const resultado = await publicarNota(rows[0]);
    if (resultado.instagram) await adminRpc('admin_note_mark_ig', { p_id: rows[0].id }).catch(() => {});
    return res.status(200).json({ nota: rows[0].title, ...resultado });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
