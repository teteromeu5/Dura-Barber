'use strict';
const token = location.hash.slice(1);
function pinta(c) {
  $('titulo').textContent = { pendiente: 'Cita reservada, falta confirmarla', confirmada: 'Cita confirmada', cancelada: 'Cita cancelada' }[c.estado];
  $('datos').textContent = `${c.servicio}, ${larga(c.fecha)}, de ${c.hora} a ${c.hasta}.` + (c.precio == null ? '' : ` ${c.precio} €.`);
  $('ayuda').textContent = { pendiente: 'La hora está guardada para ti. Te escribirán por WhatsApp para confirmarla. Guarda esta página: aquí puedes ver el estado o cancelar.',
    confirmada: (c.direccion ? `Dirección: ${c.direccion}. ` : '') + 'Si no puedes venir, cancela aquí para dejar la hora libre.', cancelada: 'La hora vuelve a estar libre. Puedes reservar otra desde la portada.' }[c.estado];
  $('cancelar').hidden = c.estado === 'cancelada'; $('seguro').hidden = true;
}
$('cancelar').onclick = () => { $('cancelar').hidden = true; $('seguro').hidden = false; $('seguro').focus(); };
$('seguro').onclick = async () => { try { pinta(await api(`cita/${token}/cancelar`, {})); } catch (e) { $('error').textContent = e.message; } };
api('cita/' + encodeURIComponent(token)).then(pinta, e => { $('datos').textContent = ''; $('error').textContent = e.message; });
