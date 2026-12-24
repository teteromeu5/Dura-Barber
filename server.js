'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const aMin = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const aHora = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const sumaDias = (f, n) => { const d = new Date(f + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const esFecha = f => typeof f === 'string' && /^\d{4}-\d\d-\d\d$/.test(f) && !isNaN(Date.parse(f)) && sumaDias(f, 0) === f;
const esHora = h => typeof h === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(h);
class Aviso extends Error { constructor(codigo, texto) { super(texto); this.codigo = codigo; } }

function crear({ config, bd = ':memory:', clave, proxy = false, cabeceraIp = '', reloj = () => new Date() }) {
  if (!clave || clave.length < 10) throw new Error('Define ADMIN_PASSWORD con 10 caracteres o más.');
  const db = new DatabaseSync(bd);
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS citas(id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL, servicio TEXT NOT NULL, fecha TEXT NOT NULL,
      inicio INTEGER NOT NULL, fin INTEGER NOT NULL, nombre TEXT NOT NULL, telefono TEXT NOT NULL, nota TEXT NOT NULL, estado TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS bloqueos(id INTEGER PRIMARY KEY, fecha TEXT NOT NULL, inicio INTEGER NOT NULL, fin INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS citas_fecha ON citas(fecha);`);
  const q = {
    citas: db.prepare("SELECT inicio, fin FROM citas WHERE fecha=? AND estado<>'cancelada'"),
    bloq: db.prepare('SELECT inicio, fin FROM bloqueos WHERE fecha=?'),
    porToken: db.prepare('SELECT * FROM citas WHERE token=?'), porId: db.prepare('SELECT * FROM citas WHERE id=?'),
    estado: db.prepare('UPDATE citas SET estado=? WHERE id=?'),
    activas: db.prepare("SELECT COUNT(*) n FROM citas WHERE telefono=? AND fecha>=? AND estado<>'cancelada'"),
    nueva: db.prepare("INSERT INTO citas(token,servicio,fecha,inicio,fin,nombre,telefono,nota,estado) VALUES(?,?,?,?,?,?,?,?,'pendiente')")
  };
  const quien = config.responsable || {}, abierta = !!(quien.nombre && /^\S+@\S+\.\S+$/.test(quien.correo || '')); // sin responsable no se recogen datos
  const formato = new Intl.DateTimeFormat('sv-SE', { timeZone: config.zona_horaria, dateStyle: 'short', timeStyle: 'short' });
  const ahora = () => { const [fecha, hora] = formato.format(reloj()).split(' '); return { fecha, min: aMin(hora) }; };
  const servicio = id => config.servicios.find(s => s.id === id);

  function limpiar() {
    const antes = sumaDias(ahora().fecha, -config.borrar_datos_tras_dias);
    db.prepare('DELETE FROM citas WHERE fecha<?').run(antes); db.prepare('DELETE FROM bloqueos WHERE fecha<?').run(antes);
  }
  function huecos(fecha, s) {
    const n = ahora(), dia = (Date.parse(fecha) - Date.parse(n.fecha)) / 864e5;
    if (dia < 0 || dia >= config.dias_visibles) return [];
    const limite = n.min + config.antelacion_minima_horas * 60 - dia * 1440;
    const ocupado = [...q.citas.all(fecha), ...q.bloq.all(fecha)], libres = [];
    for (const [a, b] of config.horario[DIAS[new Date(fecha + 'T00:00:00Z').getUTCDay()]] || [])
      for (let i = aMin(a); i + s.minutos <= aMin(b); i += config.cada_minutos)
        if (i >= limite && !ocupado.some(o => i < o.fin && i + s.minutos > o.inicio)) libres.push(aHora(i));
    return libres;
  }
  const vista = c => ({ precio: servicio(c.servicio)?.precio ?? null, servicio: servicio(c.servicio)?.nombre || c.servicio, fecha: c.fecha, hora: aHora(c.inicio), hasta: aHora(c.fin), estado: c.estado });

  function reservar(d) {
    const s = servicio(d.servicio); if (!s) throw new Aviso(400, 'Elige un servicio.');
    if (!esFecha(d.fecha) || !esHora(d.hora)) throw new Aviso(400, 'Elige un día y una hora.');
    const nombre = String(d.nombre ?? '').trim(), nota = String(d.nota ?? '').trim();
    if (nombre.length < 2 || nombre.length > 60) throw new Aviso(400, 'Escribe tu nombre (entre 2 y 60 letras).');
    if (nota.length > 300) throw new Aviso(400, 'La nota admite 300 caracteres como máximo.');
    let tel = String(d.telefono ?? '').replace(/[\s().-]/g, '').replace(/^00/, '+');
    if (/^[6789]\d{8}$/.test(tel)) tel = '+34' + tel;
    if (!/^\+[1-9]\d{7,14}$/.test(tel)) throw new Aviso(400, 'Revisa el teléfono: 9 cifras, o con prefijo si es de fuera de España.');
    if (d.acepta !== true) throw new Aviso(400, 'Marca la casilla de edad y uso de datos para reservar.');
    db.exec('BEGIN IMMEDIATE');
    try {
      if (q.activas.get(tel, ahora().fecha).n >= 2) throw new Aviso(409, 'Este teléfono ya tiene dos citas pendientes. Cancela una para reservar otra.');
      if (!huecos(d.fecha, s).includes(d.hora)) throw new Aviso(409, 'Esa hora ya no está libre. Elige otra.');
      const token = crypto.randomBytes(18).toString('base64url'), i = aMin(d.hora);
      q.nueva.run(token, s.id, d.fecha, i, i + s.minutos, nombre, tel, nota);
      db.exec('COMMIT'); return { token, ...vista(q.porToken.get(token)) };
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }

  const intentos = new Map(), sesiones = new Map();
  function frenar(k, max, ms) {
    const t = Date.now(), v = (intentos.get(k) || []).filter(x => t - x < ms);
    if (v.length >= max) throw new Aviso(429, 'Demasiados intentos. Espera un rato y vuelve a probar.');
    v.push(t); intentos.set(k, v);
  }
  const hash = s => crypto.createHash('sha256').update(String(s)).digest();
  const sesion = r => /(?:^|;\s*)sesion=([\w-]+)/.exec(r.headers.cookie || '')?.[1];
  const ip = r => (proxy && cabeceraIp && r.headers[cabeceraIp]) || (proxy ? (r.headers['x-forwarded-for'] || '').split(',').pop().trim() || r.socket.remoteAddress : r.socket.remoteAddress);

  async function cuerpo(r) {
    if (!/^application\/json/.test(r.headers['content-type'] || '')) throw new Aviso(415, 'Formato no válido.');
    let t = ''; for await (const x of r) { t += x; if (t.length > 8192) throw new Aviso(413, 'Demasiados datos.'); }
    try { const d = JSON.parse(t); if (d && typeof d === 'object') return d; } catch {} throw new Aviso(400, 'Formato no válido.');
  }

  async function api(r, res, u) {
    const p = u.pathname.slice(5), post = r.method === 'POST'; let m;
    if (!post && p === 'config') return { modo_prueba: config.modo_prueba, abierta, responsable: abierta ? { nombre: quien.nombre, correo: quien.correo } : null, poblacion: config.poblacion, borrar: config.borrar_datos_tras_dias, servicios: config.servicios, horario: config.horario };
    if (!post && p === 'dias') {
      const s = servicio(u.searchParams.get('servicio')); if (!s) throw new Aviso(400, 'Elige un servicio.');
      return Array.from({ length: config.dias_visibles }, (_, i) => { const fecha = sumaDias(ahora().fecha, i); return { fecha, horas: huecos(fecha, s) }; });
    }
    if (post && p === 'reservas') {
      if (!abierta) throw new Aviso(503, 'Las reservas todavía no están abiertas.'); const d = await cuerpo(r); frenar('r' + ip(r), 8, 36e5); return reservar(d); }
    if ((m = /^cita\/([\w-]{24})(\/cancelar)?$/.exec(p)) && post === !!m[2]) {
      const c = q.porToken.get(m[1]); if (!c) throw new Aviso(404, 'No encontramos esta cita.');
      if (post) {
        await cuerpo(r); const n = ahora();
        if (c.fecha < n.fecha || (c.fecha === n.fecha && c.inicio <= n.min)) throw new Aviso(409, 'La cita ya ha empezado y no se puede cancelar.');
        q.estado.run('cancelada', c.id); c.estado = 'cancelada';
      }
      return { ...vista(c), direccion: c.estado === 'confirmada' ? config.direccion : '' };
    }
    if (post && p === 'admin/entrar') {
      const d = await cuerpo(r); frenar('a' + ip(r), 8, 9e5);
      if (!crypto.timingSafeEqual(hash(d.clave), hash(clave))) throw new Aviso(401, 'La contraseña no es correcta.');
      const s = crypto.randomBytes(24).toString('base64url'); sesiones.set(s, Date.now() + 6048e5);
      res.setHeader('Set-Cookie', `sesion=${s}; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=604800${proxy ? '; Secure' : ''}`); return { ok: true };
    }
    if (p.startsWith('admin/')) {
      const s = sesion(r); if (!s || !(sesiones.get(s) > Date.now())) throw new Aviso(401, 'Entra con la contraseña.');
      const d = post ? await cuerpo(r) : null;
      if (!post && p === 'admin/agenda') {
        const h = ahora().fecha;
        return { hoy: h, direccion: config.direccion,
          citas: db.prepare('SELECT * FROM citas WHERE fecha>=? ORDER BY fecha,inicio').all(h).map(c => ({ id: c.id, token: c.token, nombre: c.nombre, telefono: c.telefono, nota: c.nota, ...vista(c) })),
          bloqueos: db.prepare('SELECT * FROM bloqueos WHERE fecha>=? ORDER BY fecha,inicio').all(h).map(b => ({ id: b.id, fecha: b.fecha, desde: aHora(b.inicio), hasta: aHora(b.fin) })) };
      }
      if (post && (m = /^admin\/citas\/(\d+)$/.exec(p))) {
        const c = q.porId.get(+m[1]); if (!c) throw new Aviso(404, 'No encontramos esta cita.');
        if (!['confirmada', 'cancelada'].includes(d.estado)) throw new Aviso(400, 'Estado no válido.');
        if (c.estado === 'cancelada') throw new Aviso(409, 'La cita ya estaba cancelada.');
        q.estado.run(d.estado, c.id); return { ok: true };
      }
      if (post && p === 'admin/bloqueos') {
        if (!esFecha(d.fecha) || !esHora(d.desde) || !esHora(d.hasta) || d.desde >= d.hasta) throw new Aviso(400, 'Revisa el día y las horas del bloqueo.');
        db.prepare('INSERT INTO bloqueos(fecha,inicio,fin) VALUES(?,?,?)').run(d.fecha, aMin(d.desde), aMin(d.hasta)); return { ok: true };
      }
      if (post && (m = /^admin\/bloqueos\/(\d+)\/quitar$/.exec(p))) { db.prepare('DELETE FROM bloqueos WHERE id=?').run(+m[1]); return { ok: true }; }
      if (post && p === 'admin/salir') { sesiones.delete(s); return { ok: true }; }
    }
    throw new Aviso(404, 'No existe.');
  }

  const PAG = { '/': 'index.html', '/cita': 'cita.html', '/agenda': 'agenda.html', '/privacidad': 'privacidad.html' };
  for (const f of ['estilo.css', 'web.js', 'movimiento.js', 'cita.js', 'privacidad.js', 'agenda.js', 'comun.js', 'archivo.woff2', 'archivo-LICENSE.txt', 'escena3d.js', 'three-LICENSE.txt', 'logo-blanco.svg', 'logo-negro.svg', 'local.webp', 'corte-1.webp', 'corte-2.webp', 'corte-3.webp', 'corte-4.webp', 'corte-5.webp']) PAG['/' + f] = f;
  const TIPO = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', woff2: 'font/woff2', svg: 'image/svg+xml', webp: 'image/webp', txt: 'text/plain; charset=utf-8' };

  limpiar(); const tarea = setInterval(() => { limpiar(); intentos.clear(); for (const [k, t] of sesiones) if (t < Date.now()) sesiones.delete(k); }, 36e5); tarea.unref();
  const srv = http.createServer(async (r, res) => {
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
    try {
      const u = new URL(r.url, 'http://x');
      if (u.pathname.startsWith('/api/')) {
        res.setHeader('Cache-Control', 'no-store'); const d = await api(r, res, u);
        res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(d));
      }
      const f = PAG[u.pathname]; if (!f) { res.statusCode = 404; return res.end('Página no encontrada'); }
      res.setHeader('Content-Type', TIPO[f.split('.').pop()]); res.setHeader('Cache-Control', /\.(webp|woff2|svg)$/.test(f) ? 'max-age=86400' : 'no-cache'); res.end(fs.readFileSync(path.join(__dirname, 'public', f)));
    } catch (e) {
      if (!(e instanceof Aviso)) console.error(e);
      res.statusCode = e.codigo && e instanceof Aviso ? e.codigo : 500; res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: e instanceof Aviso ? e.message : 'Algo ha fallado en la web. Prueba otra vez en unos minutos.' }));
    }
  });
  srv.on('close', () => { clearInterval(tarea); db.close(); });
  return srv;
}
module.exports = { crear };

if (require.main === module) {
  const datos = process.env.DATOS || path.join(__dirname, 'datos'); fs.mkdirSync(datos, { recursive: true });
  const puerto = process.env.PORT || 3000;
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8')); config.responsable = { nombre: (process.env.RESPONSABLE_NOMBRE || '').trim(), correo: (process.env.RESPONSABLE_CORREO || '').trim() };
  crear({ config, bd: path.join(datos, 'citas.db'),
    clave: process.env.ADMIN_PASSWORD, proxy: process.env.DETRAS_DE_PROXY === '1', cabeceraIp: (process.env.CABECERA_IP || '').toLowerCase() }).listen(puerto, () => console.log('Web en http://localhost:' + puerto));
}
