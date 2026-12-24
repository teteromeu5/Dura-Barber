'use strict';
// Páginas y archivos que se sirven. Lo que no esté aquí no se puede abrir desde fuera.
const PAG = { '/': 'index.html', '/cita': 'cita.html', '/agenda': 'agenda.html', '/privacidad': 'privacidad.html' };
for (const f of ['estilo.css', 'web.js', 'movimiento.js', 'cita.js', 'privacidad.js', 'agenda.js', 'comun.js', 'archivo.woff2', 'archivo-LICENSE.txt', 'escena3d.js', 'three-LICENSE.txt', 'logo-blanco.svg', 'logo-negro.svg', 'local.webp', 'corte-1.webp', 'corte-2.webp', 'corte-3.webp', 'corte-4.webp', 'corte-5.webp']) PAG['/' + f] = f;
const TIPO = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', woff2: 'font/woff2', svg: 'image/svg+xml', webp: 'image/webp', txt: 'text/plain; charset=utf-8' };
const CABECERAS = { 'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'", 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const cache = f => /\.(webp|woff2|svg)$/.test(f) ? 'max-age=86400' : 'no-cache';
module.exports = { PAG, TIPO, CABECERAS, cache };
