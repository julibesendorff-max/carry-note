// lib/instagram.js — Carry Note · publicación automática en Instagram
//
// Arma un carrusel de 3 placas a partir de una nota YA escrita (no usa IA,
// no gasta tokens) y lo publica con la API oficial de Instagram.
//
// Variables de entorno (Vercel):
//   MAKE_WEBHOOK_URL      (opción A) webhook de Make.com que publica el carrusel
//   IG_USER_ID            (opción B) ID de la cuenta profesional de Instagram
//   IG_TOKEN              token de larga duración (solo la primera vez; después
//                         se guarda y se renueva solo en la tabla `config`)
//   IG_DB_SECRET          clave para la tabla privada `config` (ya cargada)
//   SUPABASE_URL          (opcional)

const IG_HOST = 'https://graph.instagram.com/v22.0';
const SITE = 'https://www.thecarrynote.com';
const SB_URL = process.env.SUPABASE_URL || 'https://fhswsvjkkmnhlbdnozoe.supabase.co';

// ── Texto de la nota → piezas para las placas ────────────────────────
// Glifos que la tipografía no trae: se reemplazan por equivalentes que sí
const GLIFOS = { '→': '›', '⇒': '›', '←': '‹', '▲': '+', '▼': '−', '↑': '+', '↓': '−', '≈': '~', '✓': '', '•': '·' };
export function limpiar(html = '') {
  return html.replace(/[→⇒←▲▼↑↓≈✓•]/g, c => GLIFOS[c]).replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
}

function recortar(s, max) {
  if (s.length <= max) return s;
  const corte = s.slice(0, max);
  const punto = Math.max(corte.lastIndexOf('. '), corte.lastIndexOf('; '));
  return (punto > max * 0.5 ? corte.slice(0, punto + 1) : corte.slice(0, corte.lastIndexOf(' ')) + '…').trim();
}

export function piezas(note) {
  const body = note.body || '';
  const stat = body.match(/<div[^>]*class=['"]key-stat['"][^>]*>([\s\S]*?)<\/div>/i);
  const parrafos = [...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map(m => limpiar(m[1])).filter(Boolean);
  return {
    titulo: recortar(limpiar(note.title), 90),
    bajada: recortar(limpiar(note.subtitle || ''), 200),
    dato: recortar(stat ? limpiar(stat[1]) : (parrafos[1] || parrafos[0] || ''), 160),
    cierre: recortar(parrafos[parrafos.length - 1] || '', 300),
    tag: (note.tag || 'macro').toLowerCase(),
    ig: igSimple(note.ig)
  };
}

// Versión educativa (la escribe el mismo modelo que la nota). Si falta, se usa la nota técnica.
function igSimple(ig) {
  if (!ig) return null;
  if (typeof ig === 'string') { try { ig = JSON.parse(ig); } catch { return null; } }
  const g = k => recortar(limpiar(ig[k] || ''), { gancho: 90, que_paso: 280, palabra: 40, definicion: 260, para_vos: 260 }[k]);
  const r = { gancho: g('gancho'), que_paso: g('que_paso'), palabra: g('palabra'), definicion: g('definicion'), para_vos: g('para_vos') };
  return r.gancho && r.que_paso && r.para_vos ? r : null;
}

const ETIQUETAS = { macro: 'Macro', geo: 'Geopolítica', markets: 'Mercados', policy: 'Política económica', latam: 'Latinoamérica', semanal: 'Resumen semanal' };
const HASHTAGS = {
  macro: '#economia #macroeconomia #inflacion',
  geo: '#geopolitica #economiamundial #mercados',
  markets: '#mercados #acciones #bolsa',
  policy: '#bcra #politicaeconomica #dolar',
  latam: '#latam #economia #mercados',
  semanal: '#resumensemanal #mercados #economia'
};

export function epigrafe(note) {
  const p = piezas(note);
  if (p.ig) return [
    p.ig.gancho,
    '',
    p.ig.que_paso,
    '',
    ...(p.ig.palabra ? [`📚 La palabra del día: ${p.ig.palabra}. ${p.ig.definicion}`, ''] : []),
    `💡 ¿Y a mí qué? ${p.ig.para_vos}`,
    '',
    '📲 El análisis completo, gratis, en thecarrynote.com (link en la bio)',
    '',
    '💬 Comentá INVERTIR y te escribo por privado para ayudarte a arrancar.',
    '🔖 Guardalo · ➕ Seguí a Carry Note para aprender un poco cada día.',
    '',
    'Contenido educativo. No es recomendación de inversión.',
    '',
    `#educacionfinanciera ${HASHTAGS[p.tag] || HASHTAGS.macro} #finanzaspersonales #argentina #carrynote`
  ].join('\n');
  return [
    p.titulo,
    '',
    p.bajada,
    '',
    '📲 La nota completa, gratis, en thecarrynote.com (link en la bio)',
    '',
    '💬 Comentá INVERTIR y te escribo por privado para ayudarte a arrancar.',
    '🔖 Guardalo · ➕ Seguí a Carry Note para el análisis de cada día.',
    '',
    'Contenido educativo. No es recomendación de inversión.',
    '',
    `${HASHTAGS[p.tag] || HASHTAGS.macro} #inversiones #argentina #carrynote`
  ].join('\n');
}

// ── Placas (árbol para satori) ───────────────────────────────────────
const C = { fondo: '#080f20', panel: '#141e36', blanco: '#ffffff', gris: '#96a2b9', coral: '#e87054', verde: '#34c778' };
const h = (type, style, children) => ({ type, props: { style: { display: 'flex', ...style }, children } });

function marco(n, contenido) {
  return h('div', { width: 1080, height: 1350, background: C.fondo, flexDirection: 'column', padding: '80px 84px', fontFamily: 'SS3', color: C.blanco }, [
    h('div', { justifyContent: 'space-between', alignItems: 'center' }, [
      h('div', { flexDirection: 'column' }, [
        h('div', { fontSize: 34, fontWeight: 900, letterSpacing: 2 }, 'CARRY NOTE'),
        h('div', { width: 200, height: 5, background: C.coral, marginTop: 10 }, '')
      ]),
      h('div', { fontSize: 28, color: C.gris }, `${n} / 3`)
    ]),
    h('div', { flexDirection: 'column', flexGrow: 1, justifyContent: 'center' }, contenido),
    h('div', { justifyContent: 'space-between', fontSize: 26, color: C.gris }, [
      h('div', {}, 'thecarrynote.com'),
      h('div', {}, n < 3 ? 'Deslizá para seguir' : 'Contenido educativo · no es recomendación')
    ])
  ]);
}

export function placa(n, p) {
  const tam = (s, base) => (s.length > 70 ? base * 0.78 : s.length > 45 ? base * 0.9 : base);
  const et = (t, mb = 30) => h('div', { fontSize: 30, fontWeight: 700, color: C.coral, letterSpacing: 4, marginBottom: mb }, t);
  if (p.ig) {
    const ig = p.ig;
    if (n === 1) return marco(1, [
      et('LO QUE PASÓ HOY', 28),
      h('div', { fontSize: tam(ig.gancho, 88), fontWeight: 900, lineHeight: 1.08 }, ig.gancho),
      h('div', { fontSize: ig.que_paso.length > 200 ? 36 : 40, color: C.gris, lineHeight: 1.4, marginTop: 44 }, ig.que_paso)
    ]);
    if (n === 2) return marco(2, ig.palabra ? [
      et('LA PALABRA DEL DÍA', 36),
      h('div', { fontSize: ig.palabra.length > 22 ? 70 : 88, fontWeight: 900, color: C.verde, lineHeight: 1.05, marginBottom: 40 }, ig.palabra),
      h('div', { background: C.panel, borderRadius: 32, padding: '48px 56px' }, [
        h('div', { fontSize: ig.definicion.length > 190 ? 38 : 44, lineHeight: 1.4, fontWeight: 700 }, ig.definicion)
      ])
    ] : [
      et('EL DATO', 36),
      h('div', { background: C.panel, borderRadius: 32, padding: '56px 60px', borderLeft: `10px solid ${C.verde}` }, [
        h('div', { fontSize: tam(p.dato, 64), fontWeight: 900, lineHeight: 1.18 }, p.dato)
      ])
    ]);
    return marco(3, [
      et('¿Y A MÍ QUÉ?', 30),
      h('div', { fontSize: ig.para_vos.length > 190 ? 42 : 48, lineHeight: 1.4, fontWeight: 700 }, ig.para_vos),
      h('div', { marginTop: 56, alignSelf: 'flex-start', background: C.blanco, color: C.fondo, borderRadius: 60, padding: '22px 44px', fontSize: 34, fontWeight: 900 }, 'Aprendé más en thecarrynote.com')
    ]);
  }
  if (n === 1) return marco(1, [
    h('div', { fontSize: 30, fontWeight: 700, color: C.coral, letterSpacing: 4, marginBottom: 28 }, (ETIQUETAS[p.tag] || 'Análisis').toUpperCase()),
    h('div', { fontSize: tam(p.titulo, 92), fontWeight: 900, lineHeight: 1.08 }, p.titulo),
    h('div', { fontSize: 38, color: C.gris, lineHeight: 1.35, marginTop: 40 }, p.bajada)
  ]);
  if (n === 2) return marco(2, [
    h('div', { fontSize: 30, fontWeight: 700, color: C.coral, letterSpacing: 4, marginBottom: 36 }, 'EL DATO'),
    h('div', { background: C.panel, borderRadius: 32, padding: '56px 60px', borderLeft: `10px solid ${C.verde}` }, [
      h('div', { fontSize: tam(p.dato, 64), fontWeight: 900, lineHeight: 1.18 }, p.dato)
    ])
  ]);
  return marco(3, [
    h('div', { fontSize: 30, fontWeight: 700, color: C.coral, letterSpacing: 4, marginBottom: 30 }, 'QUÉ IMPLICA PARA VOS'),
    h('div', { fontSize: p.cierre.length > 220 ? 40 : 46, lineHeight: 1.4, fontWeight: 700 }, p.cierre),
    h('div', { marginTop: 56, alignSelf: 'flex-start', background: C.blanco, color: C.fondo, borderRadius: 60, padding: '22px 44px', fontSize: 36, fontWeight: 900 }, 'Nota completa en thecarrynote.com')
  ]);
}

// ── Token: se guarda en Supabase y se renueva solo ───────────────────
// La tabla `config` es privada. Solo se accede con las funciones
// ig_token_get / ig_token_set, que piden la clave IG_DB_SECRET.
const SB_ANON = process.env.SUPABASE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZoc3dzdmpra21uaGxiZG5vem9lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ3MzA5OTQsImV4cCI6MjA5MDMwNjk5NH0.eKxP2ltiL1uB2NpoIzOD4O6bYKyXvsCs4bEaflXd1O0';
async function rpc(fn, args) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SB_ANON, Authorization: 'Bearer ' + SB_ANON },
    body: JSON.stringify(args)
  });
  if (!r.ok) throw new Error(`Supabase ${fn}: ${r.status}`);
  return r.status === 204 ? null : r.json();
}

export async function tokenVigente() {
  const secreto = process.env.IG_DB_SECRET;
  let token = process.env.IG_TOKEN, actualizado = null;
  if (secreto) {
    try {
      const rows = await rpc('ig_token_get', { p_secret: secreto });
      if (rows?.[0]?.value) { token = rows[0].value; actualizado = new Date(rows[0].updated_at); }
    } catch { /* usa el de la variable de entorno */ }
  }
  if (!token) return null;
  // El token dura 60 días: si tiene más de 20, lo renovamos y lo guardamos.
  const viejo = !actualizado || (Date.now() - actualizado.getTime()) > 20 * 864e5;
  if (viejo && secreto) {
    try {
      const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${token}`);
      const j = await r.json();
      if (j.access_token) token = j.access_token;
      await rpc('ig_token_set', { p_secret: secreto, p_value: token });
    } catch { /* si falla, sigue con el actual */ }
  }
  return token;
}

// ── Publicación del carrusel ─────────────────────────────────────────
async function ig(path, params, token) {
  const r = await fetch(`${IG_HOST}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(params)
  });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(`Instagram ${path}: ${j.error?.message || r.status}`);
  return j;
}

async function esperarListo(id, token) {
  for (let i = 0; i < 10; i++) {
    const r = await fetch(`${IG_HOST}/${id}?fields=status_code`, { headers: { Authorization: 'Bearer ' + token } });
    const j = await r.json();
    if (j.status_code === 'FINISHED') return;
    if (j.status_code === 'ERROR') throw new Error('Instagram no pudo procesar la imagen');
    await new Promise(r => setTimeout(r, 2000));
  }
}

export function urlsPlacas(note) {
  const v = Date.now();
  return [1, 2, 3].map(n => `${SITE}/api/ig-image?id=${note.id}&n=${n}&v=${v}`);
}

// Vía Make.com: si está MAKE_WEBHOOK_URL, le mandamos el carrusel armado y Make
// lo publica en Instagram (no hace falta app de desarrollador de Meta).
async function publicarViaMake(note) {
  const r = await fetch(process.env.MAKE_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nota_id: note.id, titulo: limpiar(note.title), epigrafe: epigrafe(note), imagenes: urlsPlacas(note) })
  });
  if (!r.ok) throw new Error('Make ' + r.status);
  return { instagram: true, via: 'make' };
}

export async function publicarNota(note) {
  if (process.env.MAKE_WEBHOOK_URL) return publicarViaMake(note);
  const igId = process.env.IG_USER_ID;
  const token = await tokenVigente();
  if (!igId || !token) return { instagram: false, motivo: 'faltan IG_USER_ID / IG_TOKEN' };

  const urls = urlsPlacas(note);
  const hijos = [];
  for (const image_url of urls) {
    const c = await ig(`${igId}/media`, { image_url, is_carousel_item: true }, token);
    hijos.push(c.id);
  }
  for (const id of hijos) await esperarListo(id, token);
  const carrusel = await ig(`${igId}/media`, { media_type: 'CAROUSEL', children: hijos, caption: epigrafe(note) }, token);
  await esperarListo(carrusel.id, token);
  const pub = await ig(`${igId}/media_publish`, { creation_id: carrusel.id }, token);
  return { instagram: true, post_id: pub.id };
}
