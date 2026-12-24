'use strict';
let conf, dias = [], sel = { servicio: null, fecha: null, hora: null }, turno = 0;
const FOTOS = { normal: ['corte-4.webp', 'Línea de peso'], cejas: ['corte-3.webp', 'Peinado hacia atrás'], barba: ['corte-1.webp', 'Degradado bajo'], vip: ['corte-5.webp', 'Mullet'] };
const form = $('form');
const elegido = () => conf.servicios.find(s => s.id === sel.servicio);
// La máquina se monta a medida que se completa la reserva
const avance = () => (sel.servicio ? .25 : 0) + (sel.fecha ? .25 : 0) + (sel.hora ? .25 : 0) + (form.elements.nombre.value.trim() ? .125 : 0) + (form.elements.telefono.value.trim() ? .125 : 0);
import('/escena3d.js').then(m => { m.navaja($('navaja'), enPortada); m.maquina($('maquina'), avance, () => quieto ? 1 : asoma('reservar', 1.15), () => quieto ? .5 : limita((Mov.y - S('reservar').y + innerHeight) / (S('reservar').h + innerHeight))); }).catch(() => { document.querySelector('.arco').hidden = true; });

function resumen() {
  const s = elegido();
  $('resumen').textContent = !s ? 'Elige servicio, día y hora.' : !sel.fecha ? `${s.nombre}. Elige un día.` : !sel.hora ? `${s.nombre}, ${larga(sel.fecha)}. Elige una hora.` : `${s.nombre}, ${larga(sel.fecha)} a las ${sel.hora}.` + (s.precio == null ? '' : ` ${s.minutos} minutos, ${s.precio} €.`);
}
function marcar(caja, b) { for (const x of caja.children) x.setAttribute('aria-pressed', x === b); }
function pintaHoras() {
  const d = dias.find(x => x.fecha === sel.fecha); $('fhoras').hidden = !d; if (!d) return;
  $('horas').replaceChildren(...d.horas.map(h => { const b = el('button', { type: 'button', textContent: h }); b.setAttribute('aria-pressed', h === sel.hora); b.onclick = () => { sel.hora = h; marcar($('horas'), b); resumen(); }; return b; }));
}
async function cargaDias() {
  const t = ++turno, r = await api('dias?servicio=' + encodeURIComponent(sel.servicio || conf.servicios[0].id)); if (t !== turno) return;
  dias = r; const d = dias.find(x => x.fecha === sel.fecha);
  if (!d?.horas.length) sel.fecha = sel.hora = null; else if (!d.horas.includes(sel.hora)) sel.hora = null;
  $('dias').replaceChildren(...dias.map(x => {
    const b = el('button', { type: 'button', disabled: !x.horas.length }, el('span', { textContent: dice(x.fecha, { weekday: 'short' }) }), el('strong', { textContent: dice(x.fecha, { day: 'numeric' }) }), el('span', { textContent: dice(x.fecha, { month: 'short' }) }));
    b.setAttribute('aria-label', larga(x.fecha) + (x.horas.length ? '' : ', sin horas libres')); b.setAttribute('aria-pressed', x.fecha === sel.fecha);
    b.onclick = () => { sel.fecha = x.fecha; sel.hora = null; marcar($('dias'), b); pintaHoras(); resumen(); }; return b;
  }));
  if (!dias.some(x => x.horas.length)) $('error').textContent = 'No quedan horas libres para este servicio. Prueba con otro.';
  pintaHoras(); resumen();
}
function elegir(id) {
  sel.servicio = id; $('error').textContent = ''; marcar($('servicios'), [...$('servicios').children].find(b => b.dataset.id === id)); resumen();
  return cargaDias().catch(x => { $('error').textContent = x.message; });
}
function pintaHorario(h) {
  const nombre = { lunes: 'Lunes', martes: 'Martes', miercoles: 'Miércoles', jueves: 'Jueves', viernes: 'Viernes', sabado: 'Sábado', domingo: 'Domingo' }, g = [];
  for (const k in nombre) { const t = (h[k] || []).map(x => x.join(' a ')).join(' y ') || 'Cerrado', u = g.at(-1); if (u?.t === t) u.b = nombre[k]; else g.push({ a: nombre[k], b: null, t }); }
  $('horario').replaceChildren(...g.map(x => el('tr', {}, el('th', { scope: 'row', textContent: x.b ? `${x.a} ${x.a === 'Sábado' ? 'y' : 'a'} ${x.b.toLowerCase()}` : x.a }), el('td', { textContent: x.t }))));
  [...$('horario').children].forEach((f, i) => mueve(f, (e, t) => { e.style.transform = `translateX(${(1 - sale(t)) * (120 + i * 80)}px)`; e.style.opacity = t; }));
}
form.onsubmit = async e => {
  e.preventDefault(); const f = form.elements, err = $('error'); err.textContent = '';
  if (!sel.servicio || !sel.hora) { err.textContent = 'Elige servicio, día y hora antes de reservar.'; return; }
  $('enviar').disabled = true;
  try {
    const c = await api('reservas', { ...sel, nombre: f.nombre.value, telefono: f.telefono.value, nota: f.nota.value, acepta: f.acepta.checked });
    location.href = '/cita#' + c.token;
  } catch (x) { err.textContent = x.message; if (x.codigo === 409) cargaDias().catch(() => {}); $('enviar').disabled = false; }
};
addEventListener('pageshow', () => { $('enviar').disabled = false; });
(async () => {
  try {
    conf = await api('config'); $('prueba').hidden = !conf.modo_prueba; if (!conf.abierta) { $('prueba').hidden = false; $('prueba').textContent = 'Las reservas todavía no están abiertas.'; } $('borrar').textContent = conf.borrar; pintaHorario(conf.horario);
    const muestra = s => { const [f, t] = FOTOS[s.id] || FOTOS.normal; $('muestra').src = f; $('muestra').alt = t; $('pie').textContent = t; }; muestra(conf.servicios[0]);
    $('lista').replaceChildren(...conf.servicios.map(s => {
      const b = el('button', { type: 'button' }, el('span', {}, el('b', { textContent: s.nombre }), el('small', { textContent: s.detalle })), el('span', { textContent: s.minutos + ' min' }), el('strong', { textContent: s.precio == null ? '' : s.precio + ' €' }));
      b.setAttribute('aria-label', `Reservar ${s.nombre}, ${s.minutos} minutos${s.precio == null ? '' : `, ${s.precio} euros`}`);
      b.onmouseenter = b.onfocus = () => muestra(s); b.onclick = () => { elegir(s.id); (innerWidth <= 820 ? form : $('reservar')).scrollIntoView(); }; return el('li', {}, b);
    }));
    [...$('lista').children].forEach((li, i) => mueve(li, (e, t) => { const k = sale(t); e.style.transform = `translateX(${(1 - k) * (i % 2 ? 70 : -70)}%) skewX(${(1 - k) * (i % 2 ? -14 : 14)}deg)`; e.style.opacity = limita(t * 2); }, .02, .4));
    $('servicios').replaceChildren(...conf.servicios.map(s => { const b = el('button', { type: 'button', textContent: s.nombre + (s.precio == null ? '' : `, ${s.precio} €`), onclick: () => elegir(s.id) }); b.dataset.id = s.id; b.setAttribute('aria-pressed', false); return b; }));
    await cargaDias(); const i = dias.findIndex(d => d.horas.length);
    if (i >= 0) { const cuando = (i === 0 ? 'hoy' : i === 1 ? 'mañana' : dice(dias[i].fecha, { weekday: 'long' })) + ' a las ' + dias[i].horas[0]; $('proxima').textContent = cuando; $('hueco').textContent = 'Primera hora libre: ' + cuando; }
  } catch (x) { $('error').textContent = x.message; }
})();
