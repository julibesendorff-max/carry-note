// FUENTE de api/ig-image.js. Si la cambiás, regenerá el bundle con:
//   npx esbuild src/ig-image.src.js --bundle --platform=node --format=cjs --target=node20 --external:@resvg/resvg-js --outfile=api/ig-image.js
// (se empaqueta porque Vercel no incluye bien las dependencias ESM de satori)

// api/ig-image.js — Carry Note · placa JPEG para Instagram
// GET /api/ig-image?id=<id de la nota>&n=1|2|3  →  imagen 1080x1350 (JPEG)
// Sin IA: dibuja la nota ya publicada con la plantilla de Carry Note.

import fs from 'fs';
import path from 'path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import jpeg from 'jpeg-js';
import { piezas, placa } from '../lib/instagram.js';

const SB_URL = process.env.SUPABASE_URL || 'https://fhswsvjkkmnhlbdnozoe.supabase.co';
const SB_KEY = process.env.SUPABASE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZoc3dzdmpra21uaGxiZG5vem9lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ3MzA5OTQsImV4cCI6MjA5MDMwNjk5NH0.eKxP2ltiL1uB2NpoIzOD4O6bYKyXvsCs4bEaflXd1O0';

let FUENTES = null;
function fuentes() {
  if (FUENTES) return FUENTES;
  const dir = path.join(process.cwd(), 'fonts');
  FUENTES = [400, 700, 900].map(w => ({
    name: 'SS3', weight: w, style: 'normal',
    data: fs.readFileSync(path.join(dir, `SourceSans3-${w}.ttf`))
  }));
  return FUENTES;
}

export async function renderPlaca(note, n) {
  const svg = await satori(placa(n, piezas(note)), { width: 1080, height: 1350, fonts: fuentes() });
  const img = new Resvg(svg, { fitTo: { mode: 'width', value: 1080 } }).render();
  return jpeg.encode({ data: img.pixels, width: img.width, height: img.height }, 90).data;
}

export default async function handler(req, res) {
  const id = String(req.query?.id || '').replace(/[^0-9a-zA-Z-]/g, '');
  const n = Math.min(3, Math.max(1, parseInt(req.query?.n, 10) || 1));
  if (!id) return res.status(400).json({ error: 'Falta id' });
  try {
    const r = await fetch(`${SB_URL}/rest/v1/notes?id=eq.${id}&select=*`, {
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }
    });
    const rows = r.ok ? await r.json() : [];
    if (!rows[0]) return res.status(404).json({ error: 'Nota no encontrada' });
    const buf = await renderPlaca(rows[0], n);
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(Buffer.from(buf));
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
