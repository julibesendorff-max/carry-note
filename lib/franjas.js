// lib/franjas.js — Carry Note · elige el horario de Instagram con los resultados reales
// Franjas candidatas (hora argentina). Cada una tiene su cron en vercel.json.
export const FRANJAS = { macro: [12, 13, 14, 16], markets: [18, 19, 20, 21] };
export const POR_DEFECTO = { macro: 13, markets: 19 };

// stats: [{hora, posteos, promedio}] desde admin_ig_franjas
// 1) mientras alguna franja tenga menos de 2 posteos medidos, se prueba esa (exploración)
// 2) después, 1 de cada 5 días se prueba la franja con menos datos; el resto, la mejor
export function franjaDelDia(tipo, stats, fecha = new Date()) {
  const cands = FRANJAS[tipo];
  const por = Object.fromEntries((stats || []).map(s => [s.hora, s]));
  const dia = Math.floor((fecha.getTime() - 3 * 3600e3) / 864e5);
  const pocos = cands.filter(h => (por[h]?.posteos || 0) < 2);
  if (pocos.length) {
    // rota entre las que faltan, empezando por la de por defecto
    const orden = [POR_DEFECTO[tipo], ...pocos.filter(h => h !== POR_DEFECTO[tipo])].filter(h => pocos.includes(h));
    return orden[dia % orden.length];
  }
  if (dia % 5 === 0) return [...cands].sort((a, b) => por[a].posteos - por[b].posteos)[0];
  return [...cands].sort((a, b) => Number(por[b].promedio) - Number(por[a].promedio))[0];
}

export function horaArg(fecha = new Date()) {
  return new Date(fecha.getTime() - 3 * 3600e3).getUTCHours();
}
