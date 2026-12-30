// api/admin.js — Carry Note · acciones del modo editor, verificadas en el servidor
// POST { pin, action: 'login' | 'note_create' | 'note_delete' | 'view_save' | 'view_delete', ... }
// El PIN vive en la variable EDITOR_PIN de Vercel: ya no está escrito en el código del sitio.

import { adminRpc, insertarNota, pinOk } from '../lib/db.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const b = req.body || {};
  if (!pinOk(b.pin)) {
    await new Promise(r => setTimeout(r, 800));   // frena intentos al azar
    return res.status(401).json({ error: 'PIN incorrecto' });
  }
  try {
    switch (b.action) {
      case 'login':
        return res.status(200).json({ ok: true });
      case 'note_create': {
        const n = b.note || {};
        if (!n.title || !n.body) return res.status(400).json({ error: 'Falta título o cuerpo' });
        return res.status(200).json(await insertarNota(n));
      }
      case 'note_delete':
        await adminRpc('admin_note_delete', { p_id: b.id });
        return res.status(200).json({ ok: true });
      case 'view_save':
        await adminRpc('admin_view_save', { p_id: b.id || null, p_data: b.data || {} });
        return res.status(200).json({ ok: true });
      case 'view_delete':
        await adminRpc('admin_view_delete', { p_id: b.id });
        return res.status(200).json({ ok: true });
      default:
        return res.status(400).json({ error: 'Acción desconocida' });
    }
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
