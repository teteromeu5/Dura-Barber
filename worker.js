// La web en Cloudflare: los archivos de public/ van dentro (ver incluir.js) y /api/* pasa a las reservas.
// Las citas viven en un Durable Object con SQLite, incluido en el plan gratuito.
import { DurableObject } from 'cloudflare:workers';
import nucleoJs from './nucleo.js';
import datos from './config.json';
import paginas from './paginas.js';
import archivos from './archivos.js';
import { Buffer } from 'node:buffer';

export class Barberia extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const sql = ctx.storage.sql, db = {
      exec: s => { sql.exec(s); }, transaccion: fn => ctx.storage.transactionSync(fn),
      prepare: s => ({ all: (...a) => sql.exec(s, ...a).toArray(), get: (...a) => sql.exec(s, ...a).toArray()[0], run: (...a) => { sql.exec(s, ...a).toArray(); } })
    };
    // Sin contraseña o sin responsable, la web se ve pero no admite reservas ni deja entrar en la agenda
    const lista = (env.ADMIN_PASSWORD || '').length >= 10;
    this.web = nucleoJs.nucleo({
      db, proxy: true, cabeceraIp: 'cf-connecting-ip', clave: lista ? env.ADMIN_PASSWORD : crypto.randomUUID(),
      config: { ...datos, responsable: lista ? { nombre: (env.RESPONSABLE_NOMBRE || '').trim(), correo: (env.RESPONSABLE_CORREO || '').trim() } : {} }
    });
    ctx.blockConcurrencyWhile(async () => { if (await ctx.storage.getAlarm() === null) await ctx.storage.setAlarm(Date.now() + 864e5); });
  }
  async alarm() { this.web.limpiar(); await this.ctx.storage.setAlarm(Date.now() + 864e5); } // limpieza diaria
  async fetch(req) {
    const cab = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    const r = { method: req.method, headers: Object.fromEntries(req.headers), socket: {}, async *[Symbol.asyncIterator]() { if (req.body) for await (const x of req.body.pipeThrough(new TextDecoderStream())) yield x; } };
    try { const d = await this.web.api(r, { setHeader: (k, v) => cab.set(k, v) }, new URL(req.url)); return new Response(JSON.stringify(d), { headers: cab }); }
    catch (e) { const f = this.web.fallo(e); return new Response(JSON.stringify({ error: f.error }), { status: f.codigo, headers: cab }); }
  }
}
const { PAG, TIPO, CABECERAS, cache } = paginas;
function archivo(req, ruta) {
  const f = Object.hasOwn(PAG, ruta) && PAG[ruta]; if (!f) return new Response('Página no encontrada', { status: 404, headers: { ...CABECERAS, 'Content-Type': 'text/plain; charset=utf-8' } });
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: CABECERAS });
  const [marca, b64] = archivos[f], headers = { ...CABECERAS, 'Content-Type': TIPO[f.split('.').pop()], 'Cache-Control': cache(f), ETag: `"${marca}"` };
  if ((req.headers.get('if-none-match') || '').includes(marca)) return new Response(null, { status: 304, headers });
  return new Response(req.method === 'HEAD' ? null : Buffer.from(b64, 'base64'), { headers });
}
export default {
  fetch(req, env) {
    const ruta = new URL(req.url).pathname;
    if (!ruta.startsWith('/api/')) return archivo(req, ruta);
    return env.BARBERIA.get(env.BARBERIA.idFromName('citas'), { locationHint: 'weur' }).fetch(req);
  }
};
