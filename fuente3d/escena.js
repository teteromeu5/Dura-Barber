// Piezas 3D de la portada (navaja) y de la reserva (máquina que se monta).
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const suave = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const tramo = (p, a, b) => suave((p - a) / (b - a));
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

const raton = { x: 0, y: 0, a: 0, b: 0 }; // las piezas siguen al ratón o al dedo
addEventListener('pointermove', v => { raton.x = v.clientX / innerWidth * 2 - 1; raton.y = v.clientY / innerHeight * 2 - 1; }, { passive: true });
const sigue = () => { raton.a += (raton.x - raton.a) * .06; raton.b += (raton.y - raton.b) * .06; };

function estudio(r, calido) { // luces de estudio que se reflejan en el metal
  const s = new T.Scene(); s.background = new T.Color(0x2b2927);
  const luz = (c, f, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(f), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  luz(0xffffff, 9, 12, 1.2, 0, 7, 3); luz(0xffffff, 5, 1.2, 9, -8, 1, 4); luz(calido, 7, 6, 5, 8, 2, -4); luz(calido, 3, 9, 3, -3, -6, 5); luz(0xdfe8ee, 1.5, 9, 6, 1, 3, 9); luz(0xffffff, 3.2, 14, .7, 0, .4, 9); luz(0xcfd8de, 1.1, 8, 8, -9, 3, -2); luz(0xe9e4dc, .9, 12, 5, 0, -7, 4);
  const g = new T.PMREMGenerator(r), t = g.fromScene(s, .035).texture; g.dispose(); return t;
}
function base(lienzo) {
  const r = new T.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); r.toneMapping = T.ACESFilmicToneMapping; r.shadowMap.enabled = true;
  const e = new T.Scene(), c = new T.PerspectiveCamera(32, 1, .05, 60); e.environment = estudio(r, 0xf0a860);
  const l = new T.DirectionalLight(0xffe2bd, 1.6); l.position.set(3, 5, 6); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, far: 22 }); l.shadow.normalBias = .03; l.shadow.radius = 5; e.add(l);
  const ajusta = () => { const w = lienzo.clientWidth, h = lienzo.clientHeight; if (!w || !h) return; r.setSize(w, h, false); c.aspect = w / h; c.updateProjectionMatrix(); };
  return { r, e, c, ajusta };
}
// Solo dibuja mientras la pieza se ve y algo se mueve
function motor(lienzo, b, dibuja) {
  let visible = false, id = 0, sucio = true;
  const pinta = t => { id = 0; if (!visible) return; if (dibuja(t / 1000, sucio)) { b.r.render(b.e, b.c); } sucio = false; id = requestAnimationFrame(pinta); };
  new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible && !id) id = requestAnimationFrame(pinta); }).observe(lienzo);
  new ResizeObserver(() => { b.ajusta(); sucio = true; }).observe(lienzo); b.ajusta();
}
const acero = (o = {}) => new T.MeshStandardMaterial({ color: 0xd9dcdf, metalness: 1, roughness: .17, ...o });
const negro = (o = {}) => new T.MeshPhysicalMaterial({ color: 0x100f0e, roughness: .36, clearcoat: 1, clearcoatRoughness: .14, ...o });
const malla = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };

// ---------- Utilidades de modelado ----------
const mezcla = (a, b, t) => a + (b - a) * t;
// Superficie a partir de secciones: f(i/n, j/m) -> [x, y, z]
function superficie(n, m, f, uv = (a, b) => [a, b]) {
  const p = [], t = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { p.push(...f(i / n, j / m)); t.push(...uv(i / n, j / m)); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function lienzoTextura(w, h, pinta, color = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); pinta(x, w, h);
  const t = new T.CanvasTexture(c); t.anisotropy = 8; if (color) t.colorSpace = T.SRGBColorSpace; return t;
}
let semilla = 7; const azar = () => (semilla = semilla * 16807 % 2147483647) / 2147483647;
const rayas = (base, fuerza, vertical) => lienzoTextura(1024, 512, (x, w, h) => { // marcas del pulido
  x.fillStyle = `rgb(${base},${base},${base})`; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const v = base + (azar() - .5) * fuerza; x.fillStyle = `rgba(${v},${v},${v},.5)`; vertical ? x.fillRect(azar() * w, azar() * h - h / 2, 1, h) : x.fillRect(azar() * w - w / 2, azar() * h, w, 1); }
}, false);
const sombra = o => { o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; };
const perfil = pts => { // interpola [y, valor...] con una curva suave
  const c = new T.CatmullRomCurve3(pts.map(([y, a, b]) => new T.Vector3(a, y, b)), false, 'centripetal').getPoints(300);
  return y => { let i = 1; while (i < 300 && c[i].y < y) i++; const p = c[i - 1], q = c[i], t = Math.min(1, Math.max(0, (y - p.y) / (q.y - p.y || 1))); return [mezcla(p.x, q.x, t), mezcla(p.z, q.z, t)]; };
};

// ---------- Navaja ----------
function hojaNavaja() {
  const L0 = -1.3, L1 = 5.35; // de la cola a la punta
  const seccion = u => {
    const h = tramo(u, 1.02, 1.55), cola = tramo(-u, .1, 1.3), punta = Math.max(0, (u - 4.75) / .6), red = Math.sqrt(Math.max(0, 1 - punta * punta));
    const arriba = mezcla(.14, .47, h) - cola * .02 + cola * cola * .5, grueso = mezcla(.105, .115, h) * (1 - cola * .35);
    let abajo = mezcla(-.15, -.6, h) + cola * .15 + cola * cola * .62; let techo = arriba; if (punta > 0) { const c = mezcla(abajo, arriba, .5); abajo = mezcla(c - .01, abajo, red); techo = mezcla(c, arriba, red); }
    return { h, arriba: techo, abajo, grueso };
  };
  const m = 60, punto = (a, b) => {
    const u = mezcla(L0, L1, a), s = seccion(u), lado = b < .5 ? 1 : -1, t = 1 - Math.abs(b * 2 - 1), q = 1 - t; // q: 1 en el lomo... 0 en el filo
    const v = 1 - q, k = 1 - Math.abs(2 * b - 1); // k: 0 en el filo, 1 en el lomo
    const barra = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(k * 2 - 1), 4)), .5), lomo = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (k - .88) / .12), 2)));
    const hueco = k < .05 ? k / .05 * .06 : .06 + .94 * Math.pow((k - .05) / .83, 2.3), w = mezcla(barra, Math.min(1, hueco) * lomo, s.h) * s.grueso;
    return [-u, mezcla(s.abajo, s.arriba, k), lado * w];
  };
  return superficie(260, m * 2, punto, (a, b) => [a, 1 - Math.abs(2 * b - 1)]);
}
function cachas() { // mango negro de líneas rectas, con fibra de carbono
  const u = 32, fibra = (claro, oscuro, color) => { const t = lienzoTextura(256, 256, (x, w) => { for (let i = 0; i < w / u; i++) for (let j = 0; j < w / u; j++) { const q = (i + j) % 4 < 2, g = q ? x.createLinearGradient(i * u, 0, i * u + u, 0) : x.createLinearGradient(0, j * u, 0, j * u + u); g.addColorStop(0, oscuro); g.addColorStop(.5, claro); g.addColorStop(1, oscuro); x.fillStyle = g; x.fillRect(i * u, j * u, u, u); } }, color); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const m = new T.MeshPhysicalMaterial({ map: fibra('#1d1f23', '#08080a', true), roughness: .5, metalness: 0, specularIntensity: .5, clearcoat: .45, clearcoatRoughness: .2, side: T.DoubleSide }), liso = new T.MeshPhysicalMaterial({ color: 0x55585e, metalness: 1, roughness: .32 });
  const f = new T.Shape(); f.moveTo(.3, .2); f.lineTo(.42, .06); f.lineTo(.36, -.2); f.lineTo(-.5, -.36); f.lineTo(-2.9, -.52); f.lineTo(-5.2, -.36); f.lineTo(-5.72, -.16); f.lineTo(-5.78, .1); f.lineTo(-5.6, .2); f.lineTo(-4.6, .1); f.lineTo(-2.8, .02); f.lineTo(-.9, .1); f.closePath();
  const placaG = (fondo, bisel) => { const g = new T.ExtrudeGeometry(f, { depth: fondo, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel, bevelOffset: -bisel, bevelSegments: 1 }), p = g.attributes.position, c = g.attributes.uv; for (let i = 0; i < p.count; i++) c.setXY(i, p.getX(i) * 1.9, p.getY(i) * 1.9); return g; };
  const g = new T.Group(); for (const s of [1, -1]) { const c = malla(placaG(.05, .05), m, 0, 0, s > 0 ? .19 : -.24), l = malla(placaG(.02, .006), liso, 0, 0, s > 0 ? .13 : -.15); l.scale.set(1.004, 1.03, 1); g.add(c, l); }
  for (const [x, y, r] of [[0, 0, .13], [-5.4, -.06, .09], [-2.8, -.25, .07]]) for (const s of [1, -1]) { const q = tornillo(r); q.position.set(x, y, s * .3); if (s < 0) q.rotation.y = Math.PI; g.add(q); }
  g.add(malla(new RoundedBoxGeometry(.5, .3, .24, 4, .03), liso, -5.4, -.07, 0)); return g;
}
export function navaja(lienzo, progreso) {
  const b = base(lienzo), todo = new T.Group(), hoja = new T.Group();
  const grabado = lienzoTextura(2048, 512, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }), img = new Image();
  img.onload = () => { const x = grabado.image.getContext('2d'); x.save(); x.translate(2048 * .66, 512 * .5); x.scale(-1, 1.75); x.rotate(Math.PI); x.globalAlpha = .6; x.drawImage(img, -133, -80, 266, 160); x.restore(); grabado.needsUpdate = true; }; img.src = '/logo-negro.svg';
  const metal = new T.MeshPhysicalMaterial({ color: 0xe3e6e8, metalness: 1, roughness: .34, roughnessMap: rayas(170, 130, true), bumpMap: rayas(128, 70, true), bumpScale: .12, map: grabado, clearcoat: .25, clearcoatRoughness: .1, side: T.DoubleSide });
  hoja.add(new T.Mesh(hojaNavaja(), metal)); todo.add(cachas(), hoja); sombra(todo); b.e.add(todo);
  const luz = new T.PointLight(0xffffff, 0, 12); b.e.add(luz);
  let p = quieto ? .45 : 0, antes = -1; const mira = new T.Vector3(), centro = new T.Vector3(), cam = new T.Vector3();
  motor(lienzo, b, (t, sucio) => {
    const meta = quieto ? .45 : progreso(); p += (meta - p) * .12; if (Math.abs(meta - p) < .0004) p = meta;
    if (quieto && !sucio && antes === p) return false; antes = p;
    const abre = tramo(p, .02, .58), entra = tramo(p, .5, .92), estrecho = b.c.aspect < 1;
    hoja.rotation.z = .035 - .32 * (1 - abre) - abre * 2.75;
    todo.rotation.set(.2 + Math.sin(t * .5) * .025 * (1 - entra), -.42 + abre * .34, (estrecho ? .75 : .2) - abre * (estrecho ? .35 : .12)); todo.position.set(estrecho ? .8 : 2.2 - abre * 1.6, (estrecho ? -.1 : -.35) - abre * .5, 0);
    if (!quieto) { sigue(); todo.rotation.y += raton.a * .3 * (1 - entra); todo.rotation.x += raton.b * .22 * (1 - entra); }
    todo.updateMatrixWorld(true); centro.set(-3.4, -.05, 0); hoja.localToWorld(centro);
    cam.set(0, .3, estrecho ? 17 : 12.5).lerp(new T.Vector3(centro.x, centro.y + .1, centro.z + 1.1), entra); b.c.position.copy(cam);
    b.c.lookAt(mira.set(0, 0, 0).lerp(centro, entra)); luz.position.set(centro.x + 1.5 - entra * 2, centro.y + .8, centro.z + 1.4); luz.intensity = entra * 26; return true;
  });
}

// ---------- Máquina actual: cuerpo negro, ventana hexagonal y base de carga ----------
const CUERPO = perfil([[-2.8, .55, .4], [-2.5, .59, .46], [-1.6, .61, .49], [-.7, .67, .5], [.2, .82, .51], [.8, .86, .51], [1.4, .82, .48], [1.8, .82, .4]]), N = 3.1, VY = .62, VR = .6;
const medio = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
const frente = (x, y) => { const [a, b] = CUERPO(y); return b * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x / a), N)), 1 / N); };
const hexa = o => { const s = Math.PI / 3; return Math.cos(s / 2) / Math.cos(((o % s) + s) % s - s / 2); }; // vértices a izquierda y derecha
const rutaHexa = (x, cx, cy, r, ky = 1) => { x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(cx + Math.cos(i * Math.PI / 3) * r, cy + Math.sin(i * Math.PI / 3) * r * ky); x.closePath(); };
function carcasa(delante) {
  return superficie(300, 88, (v, w) => {
    const y = mezcla(-2.83, 1.8, v), [a, b] = CUERPO(y), d = Math.max(0, Math.min(y + 2.83, 1.8 - y)), r = d < .14 ? .84 + .16 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - d / .14, 2))) : 1, t = delante ? mezcla(.03, Math.PI - .03, w) : mezcla(Math.PI + .03, Math.PI * 2 - .03, w);
    return [medio(Math.cos(t), 2 / N) * a * r, y, medio(Math.sin(t), 2 / N) * b * r];
  }, (v, w) => { const y = mezcla(-2.83, 1.8, v), t = mezcla(.03, Math.PI - .03, w); return [.5 + medio(Math.cos(t), 2 / N) * CUERPO(y)[0] / 2, v]; });
}
// Pieza que sigue la curva del frontal. contorno(o) da la forma; corte, el perfil [radio, altura]
function sobre(cx, cy, hw, hh, contorno, corte, m) {
  const n = corte.length - 1; return new T.Mesh(superficie(n, 192, (a, t) => { const [k, z] = corte[Math.round(a * n)], o = t * Math.PI * 2, [u, v] = contorno(o), x = cx + k * hw * u, y = cy + k * hh * v; return [x, y, frente(x, y) + z]; },
    (a, t) => { const [k] = corte[Math.round(a * n)], [u, v] = contorno(t * Math.PI * 2); return [.5 + k * u / 2, .5 + k * v / 2]; }), Object.assign(m, { side: T.DoubleSide }));
}
const HEX = o => [Math.cos(o) * hexa(o), Math.sin(o) * hexa(o)], RECTO = n => o => [medio(Math.cos(o), 2 / n), medio(Math.sin(o), 2 / n)];
const lleno = z => [...Array(15)].map((_, i) => [i / 14, z]);
function cuchilla(ancho, dientes, alto, diente, grueso, m) {
  const s = new T.Shape(), q = ancho / dientes; s.moveTo(-ancho / 2 + .06, 0); s.lineTo(-ancho / 2, .1); s.lineTo(-ancho / 2, alto);
  for (let i = 0; i < dientes; i++) { const x = -ancho / 2 + i * q; s.lineTo(x + q * .2, alto + diente * .9); s.quadraticCurveTo(x + q * .32, alto + diente, x + q * .44, alto + diente * .9); s.lineTo(x + q * .64, alto + .02); s.lineTo(x + q, alto + .02); }
  s.lineTo(ancho / 2, .1); s.lineTo(ancho / 2 - .06, 0);
  const g = new T.ExtrudeGeometry(s, { depth: grueso, bevelEnabled: true, bevelThickness: .008, bevelSize: .006, bevelSegments: 2, steps: 1 }), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = Math.max(0, (p.getY(i) - alto * .35) / (alto * .65 + diente)); p.setZ(i, p.getZ(i) * (1 - .72 * k)); } g.computeVertexNormals(); return new T.Mesh(g, m);
}
const eje = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.rotation.x = Math.PI / 2; return m; };
const tornillo = (r, m) => { const g = new T.Group(); g.add(eje(new T.Mesh(new T.CylinderGeometry(r, r * 1.08, .05, 32), m || acero({ roughness: .28 })))); const h = eje(new T.Mesh(new T.CylinderGeometry(r * .5, r * .5, .01, 6), negro({ clearcoat: 0 })), 0, 0, .022); g.add(h); return g; };

export function maquina(lienzo, progreso, entrada = () => 1, paso = () => .5) {
  const b = base(lienzo), todo = new T.Group(), partes = [];
  const pieza = (o, dx, dy, dz, a, giro = 0) => { const g = new T.Group(); g.add(...[].concat(o)); todo.add(g); partes.push({ g, d: new T.Vector3(dx, dy, dz), a, giro }); };
  const satin = (o = {}) => new T.MeshPhysicalMaterial({ color: 0x1b1b1d, metalness: .55, roughness: .42, clearcoat: .35, clearcoatRoughness: .35, side: T.DoubleSide, ...o });
  const pavonado = (o = {}) => new T.MeshPhysicalMaterial({ color: 0x3a3a3e, metalness: 1, roughness: .3, ...o }), mate = new T.MeshPhysicalMaterial({ color: 0x0d0d0e, roughness: .7, side: T.DoubleSide });
  pieza([new T.Mesh(carcasa(false), satin()), malla(new T.BoxGeometry(1, 3.6, .04), mate, 0, -.7, -.24)], 0, -.2, -1.9, 0);
  // Batería
  const etiqueta = lienzoTextura(512, 512, (x, w, h) => { x.fillStyle = '#17181a'; x.fillRect(0, 0, w, h); x.fillStyle = '#c98a45'; x.fillRect(0, 60, w, 12); x.fillStyle = '#e8edf2'; x.font = '700 58px Archivo,sans-serif'; for (const k of [30, 286]) { x.fillText('Li-ion', k, 180); x.fillText('3,7 V', k, 250); } });
  pieza([malla(new T.CylinderGeometry(.25, .25, 1.5, 48), new T.MeshPhysicalMaterial({ map: etiqueta, roughness: .4, clearcoat: .6 }), 0, -1.7, .02), malla(new T.CylinderGeometry(.22, .25, .05, 48), acero(), 0, -.93, .02), malla(new T.CylinderGeometry(.09, .09, .08, 32), acero(), 0, -.87, .02)], -1.9, -.9, .3, .05, -.7);
  // Motor: se ve por la ventana
  const M = VY, mo = [malla(new T.CylinderGeometry(.33, .33, .2, 56), acero({ roughness: .3 }), 0, M + .42, .02), malla(new T.CylinderGeometry(.33, .33, .2, 56), acero({ roughness: .3 }), 0, M - .02, .02), malla(new T.CylinderGeometry(.33, .33, .14, 56), negro(), 0, M - .47, .02), malla(new T.CylinderGeometry(.25, .25, .9, 40), negro(), 0, M, .02), malla(new T.CylinderGeometry(.05, .05, .5, 20), acero(), 0, M + .7, .02), malla(new T.CylinderGeometry(.12, .12, .12, 32), pavonado(), .02, M + .82, .02)];
  const cobre = new T.MeshStandardMaterial({ color: 0xd0572a, metalness: .9, roughness: .3, emissive: 0x5a1405 });
  for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) { const a = i / 6 * Math.PI * 2 + .52, c = malla(new T.TorusGeometry(.075, .013, 8, 20), cobre, Math.cos(a) * .27, M - .36 + k * .042, .02 + Math.sin(a) * .27); c.rotation.x = Math.PI / 2; mo.push(c); }
  pieza(mo, 1.8, .7, .2, .1, .8);
  // Placa electrónica
  const circuito = lienzoTextura(512, 1024, (x, w, h) => { x.fillStyle = '#101214'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8a6a3c'; x.lineWidth = 5; for (let i = 0; i < 46; i++) { let a = Math.floor(azar() * 16) * 32, c = Math.floor(azar() * 32) * 32; x.beginPath(); x.moveTo(a, c); for (let k = 0; k < 3; k++) { a += (Math.floor(azar() * 3) - 1) * 64; x.lineTo(a, c); c += (Math.floor(azar() * 3) - 1) * 96; x.lineTo(a, c); } x.stroke(); x.fillStyle = '#d6b36a'; x.beginPath(); x.arc(a, c, 9, 0, 7); x.fill(); } });
  const pl = [malla(new RoundedBoxGeometry(.64, 1.6, .045, 3, .02), new T.MeshPhysicalMaterial({ map: circuito, roughness: .45, clearcoat: .5 }), 0, -1.3, .32)];
  for (const [w, h, x, y] of [[.28, .28, 0, -1.1], [.14, .2, -.2, -1.5], [.14, .1, .18, -1.5], [.1, .1, .2, -.75], [.2, .1, -.1, -.7], [.24, .14, .05, -1.9]]) pl.push(malla(new RoundedBoxGeometry(w, h, .06, 2, .012), pavonado(), x, y, .35)); pieza(pl, 1.9, -1.2, .5, .3, .5);
  // Frontal con hueco hexagonal
  const hueco = lienzoTextura(1024, 2370, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#000'; rutaHexa(x, w / 2, (1.8 - VY) / 4.63 * h, VR * .84 * w / 2); x.fill(); }, false);
  const rotulo = lienzoTextura(256, 1024, (x, w, h) => { x.translate(w / 2, h / 2); x.rotate(Math.PI / 2); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 128px Archivo,sans-serif'; if ('letterSpacing' in x) x.letterSpacing = '14px'; x.fillText('ALEIX DURA', 0, 0, 960); });
  const letra = (map, o = {}) => new T.MeshStandardMaterial({ map, transparent: true, metalness: .3, roughness: .35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, ...o });
  const logoT = lienzoTextura(1064, 640, () => {}), im = new Image(); im.onload = () => { logoT.image.getContext('2d').drawImage(im, 0, 0, 1064, 640); logoT.needsUpdate = true; }; im.src = '/logo-blanco.svg';
  const aro = sobre(0, VY, VR, VR, HEX, [[.8, -.06], [.83, .03], [.86, .055], [.97, .055], [1, .035], [1.02, -.02]], pavonado({ roughness: .36 })), filo = sobre(0, VY, VR, VR, HEX, [[.785, .0], [.8, .05], [.825, .06], [.84, .05]], acero({ roughness: .2 }));
  const cristal = sobre(0, VY, VR * .82, VR * .82, HEX, lleno(.005), new T.MeshPhysicalMaterial({ color: 0x1a0f08, transparent: true, opacity: .22, roughness: .04, clearcoat: 1, depthWrite: false }));
  const bol = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; for (const [k, r] of [[0, .034], [1 / 3, .014], [2 / 3, .014]]) { const e = a + Math.PI / 3, x = mezcla(Math.cos(a), Math.cos(e), k) * VR * .915, y = VY + mezcla(Math.sin(a), Math.sin(e), k) * VR * .915, o = tornillo(r); o.position.set(x, y, frente(x, y) + .062); o.rotation.y = x * .35; bol.push(o); } }
  const luzBoton = new T.MeshBasicMaterial({ color: 0xe8f3ff, toneMapped: false });
  pieza([new T.Mesh(carcasa(true), satin({ alphaMap: hueco, alphaTest: .5 })), aro, filo, cristal, ...bol,
    sobre(0, -1.55, .4, 1.13, RECTO(9), [...lleno(.012), [1.02, -.01]], satin({ color: 0x101012, roughness: .3 })),
    sobre(0, -.92, .2, .2, HEX, [[.78, .02], [.8, .05], [.96, .05], [1, .01]], luzBoton), sobre(0, -.92, .155, .155, HEX, lleno(.04), satin({ color: 0x26262a })), sobre(0, -.92, .05, .05, RECTO(2), [[.6, .045], [1, .045]], luzBoton),
    sobre(0, -1.92, .17, .68, RECTO(20), lleno(.02), letra(rotulo))], -.5, -.1, 2.1, .5, -.3);
  // Cuchillas negras y palanca
  const fija = cuchilla(1.62, 30, .6, .28, .16, pavonado({ roughness: .24, color: 0x55555a })); fija.position.set(0, 1.62, -.16); fija.rotation.x = .1;
  pieza([fija, malla(new RoundedBoxGeometry(1.5, .3, .56, 5, .08), satin(), 0, 1.72, -.02)], -.7, 1.3, -.5, .62, .25);
  const movil = cuchilla(1.34, 22, .48, .23, .11, pavonado({ color: 0x202022 })); movil.position.set(0, 1.7, .06); movil.rotation.x = .02; pieza([movil, malla(new RoundedBoxGeometry(.5, .14, .1, 4, .03), pavonado(), 0, 1.88, .17)], .7, 1.6, .7, .72, -.3);
  const f = new T.Shape(); f.moveTo(-.12, .02); f.lineTo(.06, .14); f.lineTo(.12, .1); f.lineTo(.12, -1.02); f.lineTo(.06, -1.08); f.lineTo(-.14, -1.08); f.lineTo(-.2, -1.02); f.lineTo(-.2, -.12); f.closePath();
  const pal = malla(new T.ExtrudeGeometry(f, { depth: .22, bevelEnabled: true, bevelThickness: .025, bevelSize: .025, bevelSegments: 4 }), satin(), -1.12, .98, -.13), per = malla(new T.CylinderGeometry(.15, .15, .4, 40), pavonado(), -1, 1.16, -.02); per.rotation.z = Math.PI / 2; pieza([pal, per], -1.6, .3, .2, .66, .4);
  // Base de carga
  const pie = new T.Group(), torno = (p, m) => new T.Mesh(new T.LatheGeometry(p.map(([a, c]) => new T.Vector2(a, c)).reverse(), 120), Object.assign(m, { side: T.DoubleSide }));
  pie.add(torno([[.66, -2.95], [.7, -2.42], [.74, -2.38], [1.08, -2.38], [1.12, -2.41], [1.62, -3.24], [1.64, -3.32], [1.6, -3.4], [1.4, -3.62], [0, -3.62]], satin({ metalness: .35 })), torno([[1.085, -2.37], [1.12, -2.38], [1.135, -2.42]], acero()));
  for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * Math.PI * 2, o = new T.Mesh(new T.SphereGeometry(i % 6 === 2 ? .045 : .02, 20, 12), acero()); o.position.set(Math.cos(a) * .91, -2.375, Math.sin(a) * .91); pie.add(o); }
  const chapa = new T.Mesh(superficie(10, 24, (a, c) => { const y = mezcla(-3.16, -2.62, a), r = mezcla(1.62, 1.12, (y + 3.24) / .83) + .008, t = mezcla(-.32, .32, c); return [Math.sin(t) * r, y, Math.cos(t) * r]; }, (a, c) => [c, a]), letra(logoT, { side: T.DoubleSide })); pie.add(chapa);
  pieza(pie, 0, -1.6, 0, .78, 0);
  sombra(todo); cristal.castShadow = chapa.castShadow = false; b.e.add(todo);
  const brillo = new T.PointLight(0xff7a3c, 1.6, 2.2); brillo.position.set(0, VY - .1, .42); todo.add(brillo);
  let p = quieto ? progreso() : 0, en = quieto ? 1 : 0;
  motor(lienzo, b, (t, sucio) => {
    const meta = progreso(), d = meta - p; if (quieto) p = meta; else p += d * .045; if (Math.abs(meta - p) < .0005) p = meta;
    if (quieto && !sucio && !d) return false;
    en += (entrada() - en) * .1; const giroE = 1 - suave(en); if (!quieto) sigue();
    for (const { g, d, a, giro } of partes) { const v = 1 - tramo(p, a * .72, a * .72 + .42); g.position.copy(d).multiplyScalar(v * (.8 + giroE * .9)); g.rotation.z = giro * v; g.rotation.x = giro * v * .6; }
    movil.position.x = p === 1 && !quieto ? Math.sin(t * 60) * .018 : 0; // en marcha al completar la reserva
    const m = quieto ? 0 : t, k = tramo(p, .6, 1); todo.rotation.set(.16 + (quieto ? 0 : raton.b * .15), Math.sin(m * .35) * .2 - .1 + giroE * 4.2 + (paso() - .5) * 1.1 + (quieto ? 0 : raton.a * .35), .14 * (1 - k) + giroE * .5); todo.scale.setScalar(1 - giroE * .45); todo.position.y = .5 + Math.sin(m * .8) * .05 * (1 - k);
    b.c.position.set(0, .1, Math.max(12.8, 9.4 / b.c.aspect) + (1 - p) * 1.6); b.c.lookAt(0, 0, 0); return true;
  });
}
