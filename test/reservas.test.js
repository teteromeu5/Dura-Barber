'use strict';
const test = require('node:test'), assert = require('node:assert'), { crear } = require('../server.js');
const config = { ...require('../config.json'), responsable: { nombre: 'Persona de prueba', correo: 'prueba@example.com' }, horario: {"lunes":[],"martes":[["17:00","20:00"]],"miercoles":[["17:00","20:00"]],"jueves":[["17:00","20:00"]],"viernes":[["17:00","20:00"]],"sabado":[["10:00","14:00"],["16:00","19:00"]],"domingo":[]}, servicios: [{"id":"normal","nombre":"Corte normal","detalle":"A máquina, a tijera o con degradado","minutos":60,"precio":12},{"id":"cejas","nombre":"Corte + cejas","detalle":"El corte y las cejas perfiladas","minutos":60,"precio":15},{"id":"barba","nombre":"Corte + barba","detalle":"El corte y la barba arreglada","minutos":60,"precio":18},{"id":"vip","nombre":"Corte VIP","detalle":"Toalla caliente, cuidado facial, navaja, corte y peinado","minutos":90,"precio":20}] };
const t0 = { hora: new Date('2026-12-26T09:00:00Z') }; // sábado, 10:00 en Madrid
let base, srv, cookie;
const pide = async (p, d, h = {}) => { const r = await fetch(base + '/api/' + p, d ? { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(d) } : { headers: h }); return { s: r.status, h: r.headers, d: await r.json() }; };
const cita = x => ({ servicio: 'normal', fecha: '2026-12-26', hora: '16:00', nombre: 'Prueba', telefono: '600 000 001', acepta: true, ...x });
const horas = async (f, s = 'normal') => (await pide('dias?servicio=' + s)).d.find(x => x.fecha === f).horas;
test.before(async () => { srv = crear({ config, clave: 'clave-de-prueba', proxy: true, reloj: () => t0.hora }); await new Promise(r => srv.listen(0, r)); base = 'http://localhost:' + srv.address().port; });
test.after(() => { srv.closeAllConnections(); srv.close(); });
const ipx = n => ({ 'x-forwarded-for': '10.0.0.' + n });

test('respeta horario, antelación y duración', async () => {
  assert.deepEqual(await horas('2026-12-26'), ['13:00', '16:00', '16:30', '17:00', '17:30', '18:00']);
  assert.deepEqual(await horas('2026-12-27'), []);
  assert.deepEqual(await horas('2026-12-29', 'vip'), ['17:00', '17:30', '18:00', '18:30']);
});
test('dos personas a la vez: solo entra una', async () => {
  const r = await Promise.all([1, 2, 3].map(n => pide('reservas', cita({ telefono: '60000001' + n }), ipx(1))));
  assert.deepEqual(r.map(x => x.s).sort(), [200, 409, 409]);
  assert.deepEqual(await horas('2026-12-26'), ['13:00', '17:00', '17:30', '18:00']);
  const tk = r.find(x => x.s === 200).d.token;
  assert.equal((await pide(`cita/${tk}/cancelar`, {})).d.estado, 'cancelada');
  assert.ok((await horas('2026-12-26')).includes('16:00'));
});
test('rechaza datos no válidos', async () => {
  for (const x of [{ telefono: '123' }, { nombre: '' }, { acepta: false }, { servicio: 'x' }, { fecha: '2026-02-31' }, { hora: '25:00' }]) assert.equal((await pide('reservas', cita(x), ipx(2))).s, 400);
  assert.equal((await pide('reservas', cita({ hora: '15:00' }), ipx(2))).s, 409);
});
test('máximo dos citas por teléfono', async () => {
  for (const [f, s] of [['2026-12-29', 200], ['2026-12-30', 200], ['2026-12-31', 409]]) assert.equal((await pide('reservas', cita({ fecha: f, hora: '17:00', telefono: '611111111' }), ipx(3))).s, s);
});
test('agenda protegida, confirmar y bloquear', async () => {
  assert.equal((await pide('admin/agenda')).s, 401);
  assert.equal((await pide('admin/entrar', { clave: 'mala' }, ipx(4))).s, 401);
  const e = await pide('admin/entrar', { clave: 'clave-de-prueba' }, ipx(4)); cookie = { cookie: e.h.get('set-cookie').split(';')[0] };
  const a = (await pide('admin/agenda', null, cookie)).d, c = a.citas.find(x => x.estado === 'pendiente');
  assert.equal((await pide('admin/citas/' + c.id, { estado: 'confirmada' }, cookie)).s, 200);
  assert.equal((await pide('cita/' + c.token)).d.estado, 'confirmada');
  assert.equal((await pide('admin/bloqueos', { fecha: '2027-01-02', desde: '00:00', hasta: '23:59' }, cookie)).s, 200);
  assert.deepEqual(await horas('2027-01-02'), []);
  await pide('admin/salir', {}, cookie); assert.equal((await pide('admin/agenda', null, cookie)).s, 401);
});
test('frena los intentos de contraseña', async () => {
  let s; for (let i = 0; i < 9; i++) s = (await pide('admin/entrar', { clave: 'x' }, ipx(5))).s; assert.equal(s, 429);
});
test('no se cancela una cita empezada', async () => {
  const r = await pide('reservas', cita({ hora: '17:00', telefono: '622222222' }), ipx(6)); t0.hora = new Date('2026-12-26T16:30:00Z');
  assert.equal((await pide(`cita/${r.d.token}/cancelar`, {})).s, 409);
});

test('sin responsable no se recogen datos', async () => {
  const s = crear({ config: { ...config, responsable: { nombre: '', correo: '' } }, clave: 'clave-de-prueba', reloj: () => t0.hora }); await new Promise(r => s.listen(0, r)); const u = 'http://localhost:' + s.address().port;
  const r = await fetch(u + '/api/reservas', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cita()) }), c = await (await fetch(u + '/api/config')).json(), pag = await fetch(u + '/privacidad');
  s.closeAllConnections(); s.close(); assert.equal(r.status, 503); assert.equal(c.abierta, false); assert.equal(c.responsable, null); assert.equal(pag.status, 200);
});

test('detrás de Cloudflare cada visitante tiene su propio límite', async () => {
  const s = crear({ config, clave: 'clave-de-prueba', proxy: true, cabeceraIp: 'cf-connecting-ip', reloj: () => t0.hora }); await new Promise(r => s.listen(0, r)); const u = 'http://localhost:' + s.address().port;
  const entra = v => fetch(u + '/api/admin/entrar', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': v + ', 10.0.0.1', 'cf-connecting-ip': v }, body: JSON.stringify({ clave: v === '9.9.9.9' ? 'clave-de-prueba' : 'mala-mala-mala' }) }).then(r => r.status);
  let ultimo; for (let i = 0; i < 25; i++) ultimo = await entra('8.8.8.8'); const otro = await entra('9.9.9.9'); s.closeAllConnections(); s.close(); assert.equal(ultimo, 429); assert.equal(otro, 200);
});
