'use strict';
const $ = id => document.getElementById(id);
function el(tag, props = {}, ...hijos) { const e = Object.assign(document.createElement(tag), props); e.append(...hijos); return e; }
const fechaDe = f => new Date(f + 'T12:00:00Z');
const dice = (f, o) => new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', ...o }).format(fechaDe(f));
const larga = f => dice(f, { weekday: 'long', day: 'numeric', month: 'long' });
async function api(ruta, datos) {
  let r;
  try { r = await fetch('/api/' + ruta, datos ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) } : {}); }
  catch { throw new Error('No hay conexión. Revisa tu internet y prueba otra vez.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Algo ha fallado. Prueba otra vez en unos minutos.'), { codigo: r.status });
  return d;
}
