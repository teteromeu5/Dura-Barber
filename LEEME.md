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

## Publicarla en Render
Lo hace una persona adulta, con su cuenta. El disco que guarda las citas necesita un plan de pago: mira el precio antes de aceptar.

1. En https://github.com crea un repositorio **privado** y sube todo lo que hay dentro de esta carpeta (`server.js` y `render.yaml` tienen que quedar en la raíz).
2. En https://render.com entra con esa cuenta de GitHub y elige **New > Blueprint** y el repositorio.
3. Rellena `RESPONSABLE_NOMBRE` y `RESPONSABLE_CORREO`. Salen en la página de privacidad; sin ellos la web se ve, pero no admite reservas.
4. Acepta y espera a que ponga **Live**. Render te da la dirección, con HTTPS.
5. La contraseña de la agenda la crea Render: está en **Environment > ADMIN_PASSWORD**. Se entra en `/agenda`.
6. Haz una reserva de prueba, confírmala en la agenda y cancélala.

En otro alojamiento: `node server.js`, una carpeta que no se borre en `DATOS`, y HTTPS. Pon `DETRAS_DE_PROXY=1` solo si hay un proxy delante. `CABECERA_IP` solo si ese proxy pone siempre la IP real en esa cabecera.
No funciona en alojamientos solo estáticos, como GitHub Pages.

## Pruebas
    npm test

## Movimiento

`public/movimiento.js` mueve la página según el scroll: títulos, precios, foto del VIP, galería de cortes y reserva. Si el visitante tiene activado "reducir movimiento", todo queda quieto y completo.

## Piezas 3D
Se editan en `fuente3d/escena.js` y se recompilan con:

    npm i --no-save three esbuild
    npx esbuild fuente3d/escena.js --bundle --minify --format=esm --outfile=public/escena3d.js
