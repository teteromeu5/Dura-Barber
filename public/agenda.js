'use strict';
let direccion = '';
const fallo = e => { $('error').textContent = e.message; };
const hacer = f => async e => { e?.preventDefault?.(); $('error').textContent = ''; try { await f(e); await carga(); } catch (x) { fallo(x); } };
const boton = (t, f, liso) => el('button', { className: 'boton' + (liso ? ' liso' : ''), type: 'button', textContent: t, onclick: f });
function mensaje(c) {
  const url = `${location.origin}/cita#${c.token}`, cuando = `${larga(c.fecha)} a las ${c.hora}`;
  const t = c.estado === 'confirmada' ? `Hola, ${c.nombre}. Tu cita con Aleix Dura está confirmada: ${c.servicio}, ${cuando}.${direccion ? ` Dirección: ${direccion}.` : ''} Si no puedes venir, cancela aquí: ${url}`
    : c.estado === 'cancelada' ? `Hola, ${c.nombre}. Tu cita con Aleix Dura del ${cuando} está cancelada. Puedes reservar otra hora en ${location.origin}` : `Hola, ${c.nombre}. Soy Aleix Dura. Te escribo por tu cita del ${cuando}.`;
  return `https://wa.me/${c.telefono.slice(1)}?text=${encodeURIComponent(t)}`;
}
function tarjeta(c) {
  const a = el('div', { className: 'acciones' });
  if (c.estado === 'pendiente') a.append(boton('Confirmar cita', hacer(() => api('admin/citas/' + c.id, { estado: 'confirmada' }))));
  a.append(el('a', { className: 'boton liso', href: mensaje(c), target: '_blank', rel: 'noopener', textContent: 'Avisar por WhatsApp' }));
  if (c.estado !== 'cancelada') a.append(boton('Cancelar cita', hacer(async () => { if (confirm(`¿Cancelar la cita de ${c.nombre}?`)) await api('admin/citas/' + c.id, { estado: 'cancelada' }); }), true));
  return el('article', { className: 'cita ' + c.estado }, el('strong', { textContent: `${c.hora} a ${c.hasta}, ${c.nombre}` }), el('p', { textContent: `${c.servicio}. ${{ pendiente: 'Pendiente de confirmar', confirmada: 'Confirmada', cancelada: 'Cancelada' }[c.estado]}. ${c.telefono}` }), ...(c.nota ? [el('p', { textContent: 'Nota: ' + c.nota })] : []), a);
}
async function carga() {
  try {
    const d = await api('admin/agenda'); direccion = d.direccion; $('entrar').hidden = true; $('panel').hidden = false;
    const n = []; let f; for (const c of d.citas) { if (c.fecha !== f) n.push(el('h2', { textContent: (f = c.fecha) === d.hoy ? 'Hoy' : larga(c.fecha) })); n.push(tarjeta(c)); }
    $('citas').replaceChildren(...(n.length ? n : [el('p', { textContent: 'Todavía no hay citas. Aparecerán aquí cuando alguien reserve en la web.' })]));
    $('bloqueos').replaceChildren(...d.bloqueos.map(b => el('div', { className: 'cita' }, el('strong', { textContent: larga(b.fecha) }), el('p', { textContent: `Bloqueado de ${b.desde} a ${b.hasta}` }), el('div', { className: 'acciones' }, boton('Quitar bloqueo', hacer(() => api(`admin/bloqueos/${b.id}/quitar`, {})), true)))));
  } catch (e) { if (e.codigo !== 401) throw e; $('entrar').hidden = false; $('panel').hidden = true; }
}
$('entrar').onsubmit = hacer(async e => { await api('admin/entrar', { clave: e.target.elements.clave.value }); e.target.reset(); });
$('bloquear').onsubmit = hacer(e => { const f = e.target.elements; return api('admin/bloqueos', { fecha: f.fecha.value, desde: f.desde.value, hasta: f.hasta.value }); });
$('salir').onclick = hacer(() => api('admin/salir', {}));
carga().catch(fallo); setInterval(() => { if (!$('panel').hidden && !document.hidden) carga().catch(fallo); }, 60000);
