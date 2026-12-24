'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { DatabaseSync } = require('node:sqlite'), { nucleo } = require('./nucleo.js');

function crear({ bd = ':memory:', ...o }) {
  const db = new DatabaseSync(bd); db.exec('PRAGMA journal_mode=WAL');
  db.transaccion = fn => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const { api, limpiar, fallo } = nucleo({ ...o, db });

  const PAG = { '/': 'index.html', '/cita': 'cita.html', '/agenda': 'agenda.html', '/privacidad': 'privacidad.html' };
  for (const f of ['estilo.css', 'web.js', 'movimiento.js', 'cita.js', 'privacidad.js', 'agenda.js', 'comun.js', 'archivo.woff2', 'archivo-LICENSE.txt', 'escena3d.js', 'three-LICENSE.txt', 'logo-blanco.svg', 'logo-negro.svg', 'local.webp', 'corte-1.webp', 'corte-2.webp', 'corte-3.webp', 'corte-4.webp', 'corte-5.webp']) PAG['/' + f] = f;
  const TIPO = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', woff2: 'font/woff2', svg: 'image/svg+xml', webp: 'image/webp', txt: 'text/plain; charset=utf-8' };

  const tarea = setInterval(limpiar, 36e5); tarea.unref();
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
      const f = fallo(e); res.statusCode = f.codigo; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ error: f.error }));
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
