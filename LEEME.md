# Web de Aleix Dura con reservas

## Probarla
Necesita Node 22.13 o posterior. No hay que instalar nada más.

    ADMIN_PASSWORD='una-contraseña-larga' node server.js

- Web: http://localhost:3000
- Agenda de Aleix: http://localhost:3000/agenda

## Cambiar datos: `config.json` (reinicia después)
- `servicios`: nombre, precio y minutos. 30 minutos por corte y 60 el VIP.
- `horario`: tramos de cada día. `[]` es cerrado. Entre semana de 15:00 a 22:00; fines de semana de 10:00 a 14:00 y de 16:00 a 22:00.
- `direccion`: si se rellena, solo la ve quien tiene la cita confirmada.
- `modo_prueba`: ponlo en `true` para mostrar un aviso de versión de prueba.

## Está publicada en Cloudflare, en el plan gratuito
- Web: https://reservas.aleixdura.workers.dev
- Agenda: https://reservas.aleixdura.workers.dev/agenda

En el proyecto `reservas`, **Settings > Variables and Secrets**, van tres variables:
- `ADMIN_PASSWORD`, de tipo secreto: la contraseña de la agenda (mínimo 10 caracteres).
- `RESPONSABLE_NOMBRE` y `RESPONSABLE_CORREO`: salen en la página de privacidad.

Sin las tres, la web se ve pero no admite reservas.
Los cambios no se publican solos al subirlos a GitHub: hay que ejecutar `npx wrangler deploy` con acceso a la cuenta.

- `incluir.js`: mete los archivos de `public/` en el programa al publicar. `paginas.js`: lista de lo que se puede abrir.
- `worker.js`: arranque en Cloudflare. `nucleo.js`: reglas de las reservas. `server.js`: arranque en un ordenador.
- Probar la versión de Cloudflare: `npm ci` y `npx wrangler dev`.

## Pruebas
    npm test

## Movimiento

`public/movimiento.js` mueve la página según el scroll: títulos, precios, foto del VIP, galería de cortes y reserva. Si el visitante tiene activado "reducir movimiento", todo queda quieto y completo.

## Piezas 3D
Se editan en `fuente3d/escena.js` y se recompilan con:

    npm i --no-save three esbuild
    npx esbuild fuente3d/escena.js --bundle --minify --format=esm --outfile=public/escena3d.js
