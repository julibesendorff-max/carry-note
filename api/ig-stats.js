// api/ig-stats.js — Carry Note · recibe de Make los resultados de cada posteo de Instagram
// POST /api/ig-stats?key=IG_STATS_KEY  { id, timestamp, like_count, comments_count }  (uno por posteo)
// GET  /api/ig-stats?key=IG_STATS_KEY  → resumen por franja y horarios elegidos para hoy

import { adminRpc } from '../lib/db.js';
import { franjaDelDia } from '../lib/franjas.js';

export default async function handler(req, res) {
  const key = process.env.IG_STATS_KEY;
  if (!key || req.query?.key !== key) return res.status(401).json({ error: 'No autorizado' });
  try {
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const items = Array.isArray(b) ? b : [b];
      let n = 0;
      for (const it of items) {
        if (!it || !it.id || !it.timestamp) continue;
        await adminRpc('admin_ig_post_upsert', {
          p_id: String(it.id), p_ts: it.timestamp,
          p_likes: parseInt(it.like_count, 10) || 0, p_comments: parseInt(it.comments_count, 10) || 0
        });
        n++;
      }
      return res.status(200).json({ guardados: n });
    }
    const stats = await adminRpc('admin_ig_franjas');
    return res.status(200).json({
      franjas: stats,
      hoy: { macro: franjaDelDia('macro', stats), markets: franjaDelDia('markets', stats) }
    });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
