// lib/db.js — Carry Note · acceso protegido a Supabase desde el servidor
// Las escrituras (notas, views) y la lista de suscriptores pasan por funciones
// de Supabase que exigen DB_ADMIN_SECRET. La clave pública del sitio solo lee.

export const SB_URL = process.env.SUPABASE_URL || 'https://fhswsvjkkmnhlbdnozoe.supabase.co';
export const SB_ANON = process.env.SUPABASE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZoc3dzdmpra21uaGxiZG5vem9lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ3MzA5OTQsImV4cCI6MjA5MDMwNjk5NH0.eKxP2ltiL1uB2NpoIzOD4O6bYKyXvsCs4bEaflXd1O0';

export async function adminRpc(fn, args = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SB_ANON, Authorization: 'Bearer ' + SB_ANON },
    body: JSON.stringify({ p_secret: process.env.DB_ADMIN_SECRET || '', ...args })
  });
  if (!r.ok) throw new Error(`Supabase ${fn} ${r.status}: ${(await r.text().catch(() => '')).slice(0, 200)}`);
  return r.status === 204 ? null : r.json();
}

export function insertarNota(n) {
  return adminRpc('admin_note_insert', { p_title: n.title, p_subtitle: n.subtitle || null, p_body: n.body, p_tag: n.tag || 'macro', p_ig: n.ig || null });
}

// compara el PIN sin filtrar cuánto coincidió (tiempo constante)
export function pinOk(pin) {
  const real = process.env.EDITOR_PIN || '';
  const dado = String(pin || '');
  if (!real || real.length !== dado.length) return false;
  let d = 0;
  for (let i = 0; i < real.length; i++) d |= real.charCodeAt(i) ^ dado.charCodeAt(i);
  return d === 0;
}
