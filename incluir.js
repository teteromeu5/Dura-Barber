'use strict';
// Antes de publicar, mete los archivos de public/ en archivos.js para que viajen dentro del programa.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { PAG } = require('./paginas.js'), r = {};
for (const f of new Set(Object.values(PAG))) { const b = fs.readFileSync(path.join(__dirname, 'public', f)); r[f] = [crypto.createHash('sha256').update(b).digest('hex').slice(0, 16), b.toString('base64')]; }
const nuevo = 'export default ' + JSON.stringify(r) + ';\n', destino = path.join(__dirname, 'archivos.js');
if (!fs.existsSync(destino) || fs.readFileSync(destino, 'utf8') !== nuevo) fs.writeFileSync(destino, nuevo);
