'use strict';
// Todo lo que se mueve al bajar. Sin JavaScript, o con "reducir movimiento", la página queda quieta y completa.
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, limita = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sale = x => 1 - Math.pow(1 - limita(x), 3);
const Mov = { y: scrollY, cosas: [], secciones: {} };
const arriba = e => { let y = 0; for (; e; e = e.offsetParent) y += e.offsetTop; return y; };
const S = id => Mov.secciones[id] || { y: 0, h: 1 };
const tramoFijo = (id, resta = 1) => limita((Mov.y - S(id).y) / (S(id).h - innerHeight * resta)); // avance dentro de una sección fija
const asoma = (id, alto = 1) => limita((Mov.y + innerHeight - S(id).y) / (innerHeight * alto));   // cuánto ha entrado una sección
const enPortada = () => quieto ? limita(scrollY / innerHeight) : tramoFijo('inicio', 1.6);

function mide() {
  for (const s of document.querySelectorAll('section[id], footer')) Mov.secciones[s.id || 'final'] = { y: arriba(s), h: s.offsetHeight };
  for (const c of Mov.cosas) { c.y = arriba(c.ancla || c.e); }
}
// pinta(e, t): t va de 0 (asoma por abajo) a 1 (colocado)
function mueve(e, pinta, desde = 0, dura = .42, ancla) { if (quieto || !e) return; Mov.cosas.push({ e, pinta, desde, dura, ancla, y: arriba(ancla || e), antes: -1 }); }

function letras(h) { // título que sube letra a letra
  if (quieto) return; const texto = h.textContent; h.setAttribute('aria-label', texto); h.textContent = ''; const todas = [];
  texto.split(' ').forEach((p, i) => { if (i) h.append(' '); const w = el('span', { className: 'palabra', ariaHidden: 'true' }); for (const c of p) { const l = el('span', { textContent: c }); w.append(l); todas.push(l); } h.append(w); });
  mueve(h, (_, t) => todas.forEach((l, i) => { const k = sale(t * 1.9 - i / todas.length * .9); l.style.transform = `translateY(${(1 - k) * 115}%) rotate(${(1 - k) * 12}deg)`; }), .05, .5);
}

const pista = $('pista'), pasos = [...$('pasos').children], portada = $('inicio');
function pinta() {
  const p = enPortada(), v = tramoFijo('vip'), g = tramoFijo('cortes'), H = innerHeight;
  $('barra').classList.toggle('solida', p >= .9); $('avance').style.transform = `scaleX(${limita(Mov.y / (document.documentElement.scrollHeight - H))})`;
  $('destello').style.opacity = limita((p - .84) / .13); portada.querySelector('.pie-portada').style.opacity = 1 - p * 5;
  const h1 = portada.querySelector('h1'); h1.style.opacity = 1 - limita((p - .3) / .3); h1.style.transform = `scale(${1 + p * .55})`;
  // VIP: la foto pasa de gris a color y se acerca
  const zoom = `scale(${1.35 - v * .3}) translateY(${(v - .5) * -6}%)`; for (const i of document.querySelectorAll('.vip-foto img')) i.style.transform = zoom;
  $('color').style.clipPath = `inset(${(1 - v) * 100}% 0 0 0)`; $('filo').style.transform = `translateY(${(1 - v) * $('filo').parentNode.offsetHeight}px)`;
  $('regla').style.transform = `scaleX(${v})`; document.querySelector('.vip-texto').style.backgroundPosition = `${-v * 304}px 0, 0 0`;
  const n = Math.min(pasos.length - 1, Math.floor(v * pasos.length)); pasos.forEach((x, i) => { x.classList.toggle('ya', i === n); x.classList.toggle('fue', i < n); });
  // Cortes: la fila cruza la pantalla
  const W = innerWidth, entra = 1 - sale(asoma('cortes', 1)), x = entra * W * .45 - g * (pista.scrollWidth - W); pista.style.transform = `translate3d(${x}px,0,0)`;
  for (const c of pista.children) { const d = limita((c.offsetLeft + c.offsetWidth / 2 + x - W / 2) / W, -1.2, 1.2); c.style.transform = `perspective(1100px) rotateY(${d * -26}deg) translateY(${Math.abs(d) * 34}px) rotate(${d * 3}deg)`; c.querySelector('img').style.transform = `scale(1.16) translateX(${d * -7}%)`; }
  // Reserva: el arco se abre
  const a = sale(asoma('reservar', 1.05)); document.querySelector('.arco').style.clipPath = `inset(${(1 - a) * 45}% ${(1 - a) * 38}% 0 round 999px 999px 18px 18px)`;
  const f = asoma('final', limita(S('final').h / H, .3, 1)); $('logofinal').style.transform = `translateY(${(1 - f) * 45}%) scale(${.8 + f * .2})`;
  for (const c of Mov.cosas) { const t = limita((Mov.y + H - c.y - c.desde * H) / (c.dura * H)); if (t !== c.antes) { c.antes = t; c.pinta(c.e, t); } }
}
let marcha = 0, previo = 0;
function paso(ahora) { // el suavizado depende del tiempo, no de los fotogramas: en un móvil lento no se queda atrás
  const dt = previo ? Math.min(200, ahora - previo) : 16, d = scrollY - Mov.y; previo = ahora;
  Mov.y = Math.abs(d) < .5 ? scrollY : Mov.y + d * (1 - Math.exp(-dt / 95)); pinta();
  if (Mov.y === scrollY) marcha = previo = 0; else marcha = requestAnimationFrame(paso);
}
const arranca = () => { if (!marcha) marcha = requestAnimationFrame(paso); };

if (quieto) addEventListener('scroll', () => $('barra').classList.toggle('solida', scrollY > innerHeight * .8), { passive: true });
else {
  document.documentElement.classList.add('viva'); document.querySelectorAll('main h2').forEach(letras);
  mueve(document.querySelector('.muestra'), (e, t) => { const k = sale(t); e.style.clipPath = `inset(${(1 - k) * 60}% ${(1 - k) * 25}% 0 ${(1 - k) * 25}% round 18px)`; e.firstElementChild.style.transform = `scale(${1.45 - k * .4})`; }, 0, .7);
  mueve(document.querySelector('.local > img'), (e, t) => { const k = sale(t); e.style.clipPath = `inset(0 ${(1 - k) * 100}% 0 0 round 18px)`; e.style.transform = `translateX(${(1 - k) * -12}%) rotate(${(1 - k) * -5}deg)`; }, .05, .6);
  document.querySelectorAll('.local div > p, .local h3, .videos').forEach(e => mueve(e, (e, t) => { e.style.transform = `translateX(${(1 - sale(t)) * 90}px)`; e.style.opacity = t; }));
  // Tarjetas y foto que se inclinan con el ratón
  if (matchMedia('(hover: hover)').matches) for (const e of document.querySelectorAll('.tarjetas li')) {
    const i = e.querySelector('.giro'); e.onpointermove = x => { const r = e.getBoundingClientRect(); i.style.transform = `perspective(800px) rotateX(${(.5 - (x.clientY - r.top) / r.height) * 14}deg) rotateY(${((x.clientX - r.left) / r.width - .5) * 16}deg) scale(1.03)`; }; e.onpointerleave = () => { i.style.transform = ''; };
  }
  addEventListener('scroll', arranca, { passive: true }); new ResizeObserver(() => { mide(); pinta(); }).observe(document.body); addEventListener('resize', () => { mide(); pinta(); }); mide(); pinta();
}
