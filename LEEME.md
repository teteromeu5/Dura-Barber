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

## Publicarla gratis en Cloudflare
Las citas se guardan en Cloudflare, dentro de su plan gratuito (**Workers Free**). La cuenta la abre una persona adulta.

1. Crea una cuenta en https://dash.cloudflare.com y quédate en el plan gratuito.
2. Entra en **Workers & Pages**, crea una aplicación e importa este repositorio de GitHub.
3. Como nombre pon `aleix-dura` (el mismo que en `wrangler.jsonc`). Deja lo demás como sale y despliega.
4. En el proyecto, **Settings > Variables and Secrets**, añade estas tres y vuelve a desplegar si lo pide:
   - `ADMIN_PASSWORD`, de tipo secreto: la contraseña de la agenda, larga y que no uséis en otro sitio (mínimo 10 caracteres).
   - `RESPONSABLE_NOMBRE` y `RESPONSABLE_CORREO`: salen en la página de privacidad.
5. La dirección acaba en `.workers.dev`. La agenda es la misma dirección con `/agenda` al final.

Sin esas tres variables la web se ve, pero no admite reservas. Cada cambio que se sube a GitHub se publica solo.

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
