'use strict';
api('config').then(c => {
  $('borrar').textContent = c.borrar;
  if (c.responsable) $('quien').replaceChildren(c.responsable.nombre + ', ', el('a', { href: 'mailto:' + c.responsable.correo, textContent: c.responsable.correo }), '.');
}).catch(() => {});
