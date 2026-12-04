/* metriiax · «Cómo funciona»: escena 3D que avanza y retrocede con el scroll.
   Tarjeta metriiax Holo en la mesa, el móvil del cliente pide, la comanda llega a cocina y barra,
   el camarero lo ve, el cliente paga y el dueño lo sigue en su panel.
   Las pantallas son capturas reales de la app con un bar de ejemplo («Tu bar»), en /recorrido-3d/img/.
   Three.js 0.160 desde /vendor (mapa de importación de la portada). Sin dependencias externas. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
{
const $ = s => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 700px)').matches;
const BASE = window.RV3D_BASE ?? '/recorrido-3d/';
const sec = $('#como'), cv = $('#rv3d');
if (!sec || !cv) throw new Error('sin sección #como');
// no cargar nada hasta que la sección esté cerca
await new Promise(r => { const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { io.disconnect(); r(); } }, { rootMargin: '150% 0px' }); io.observe(sec); });

/* ---------------- pasos (texto + tramo del scroll) ---------------- */
const PASOS = [
  { p: 0.035, t: 'Toca la mesa.', d: 'Cada mesa lleva su tarjeta metriiax, con el chip NFC dentro y un QR en el dorso.' },
  { p: 0.17,  t: 'Acerca el móvil y la carta se abre.', d: 'Sin descargar nada. En español, inglés y portugués.' },
  { p: 0.29,  t: 'Pide toda la mesa a la vez.', d: 'Cada uno desde su móvil, un solo pedido. Con precios y alérgenos.' },
  { p: 0.40,  t: 'Un toque y sale la comanda.', d: '«MESA 01 · 2× BRAVAS · 2× CAÑA». Sin papel y sin errores.' },
  { p: 0.52,  t: 'Cocina y barra, al momento.', d: 'La comida a la pantalla de cocina. La bebida, a la barra.' },
  { p: 0.64,  t: 'El camarero ve sus mesas.', d: 'Pedidos, llamadas y quién quiere pagar, en su móvil.' },
  { p: 0.76,  t: 'Paga desde la mesa.', d: 'Toda la cuenta, solo lo suyo o a partes iguales.' },
  { p: 0.88,  t: 'Y tú lo ves todo.', d: 'Mesas, pedidos y ventas en tu panel, en directo.' },
  { p: 0.955, t: 'Todo conectado.', d: 'Un solo sistema para la sala, la cocina, la barra y tu panel.' },
];
$('#rv3d-cap').innerHTML = PASOS.map((s, i) => `<div class="paso" data-i="${i}"><div class="n">${String(i + 1).padStart(2, '0')} / ${PASOS.length}</div><h2>${s.t}</h2><p>${s.d}</p></div>`).join('');
$('#rv3d-dots').innerHTML = PASOS.map((s, i) => `<button type="button" data-i="${i}" aria-label="Paso ${i + 1}: ${s.t}"><i></i></button>`).join('');
const pasosEl = [...sec.querySelectorAll('.paso')], dotsEl = [...sec.querySelectorAll('.dots button')], barraEl = $('#rv3d-barra');
dotsEl.forEach(b => b.addEventListener('click', () => {
  const p = PASOS[+b.dataset.i].p + 0.04;
  const top = sec.offsetTop + p * (sec.offsetHeight - innerHeight);
  scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
}));

/* ---------------- carga de imágenes con progreso ---------------- */
// las fuentes de la marca, desde la propia web (para dibujar el logotipo en la tarjeta)
const FUENTES = window.RV3D_FONTS ?? '/fonts/';
await Promise.all([['Syne', 'syne.woff2', '400 800'], ['Instrument Sans', 'instrument-sans.woff2', '400 700']].map(async ([fam, f, w]) => {
  try { const ff = new FontFace(fam, `url(${FUENTES}${f})`, { weight: w }); await ff.load(); document.fonts.add(ff); } catch (e) {}
}));
const IMGS = ['m1_carta','m2_platos','m3_cesta','m4_enviado','m5_mesa','m6_pagar','c2_sala','k1_cocina','b1_barra','d1_panel'];
let cargadas = 0;
const img = {};
await Promise.all([
  ...IMGS.map(n => new Promise(r => { const i = new Image(); i.decoding = 'async'; i.onload = i.onerror = () => { cargadas++; $('#rv3d-loadi').style.width = (cargadas / (IMGS.length + 1) * 100) + '%'; r(); }; i.src = `${BASE}img/${n}.jpg`; img[n] = i; })),
  Promise.race([Promise.all(['800 80px "Syne"', '700 40px "JetBrains Mono"', '600 30px "Instrument Sans"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]),
]);

/* ---------------- render ---------------- */
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
// resolución adaptable: empieza moderada y baja sola si el equipo no llega a 50 fps
const DPR_MAX = Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.5);
let DPR = Math.min(DPR_MAX, mobile ? 1.1 : 1.25);
renderer.setPixelRatio(DPR);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // la sombra de la mesa se calcula una vez: no cambia
const ANISO = renderer.capabilities.getMaxAnisotropy();
const LIGERO = true; // sin refracción ni postproceso: prima la fluidez

const scene = new THREE.Scene();
const NIGHT = new THREE.Color('#000000');
scene.background = NIGHT;
scene.fog = new THREE.Fog(NIGHT, 20, 60);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.75;

const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 140);

/* luces: foco cálido de bar sobre la mesa, relleno frío y contorno */
scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x16120e, 0.28));
const foco = new THREE.SpotLight(0xffe9cc, 95, 32, 0.46, 0.8, 1.5);
foco.position.set(2.2, 12, 4.2); foco.target.position.set(0, 0, 0.2);
foco.castShadow = true; foco.shadow.mapSize.set(1024, 1024);
foco.shadow.bias = -0.0005; foco.shadow.radius = 4;
foco.shadow.camera.near = 5; foco.shadow.camera.far = 22;
scene.add(foco, foco.target);
const rim = new THREE.DirectionalLight(0xbcd0ff, 1.1); rim.position.set(-8, 6, -10); scene.add(rim);
const fill = new THREE.DirectionalLight(0xfff4e8, 0.45); fill.position.set(6, 4, 9); scene.add(fill);

const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return t; };
const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function waves(g, cx, cy, s, col, lw) { g.save(); g.strokeStyle = col; g.lineWidth = lw || s * .12; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(cx - s * .5, cy, s * (.35 + i * .32), -.75, .75); g.stroke(); } g.restore(); }
function sp(g, t, x, y, s) { const w = [...t].reduce((a, c) => a + g.measureText(c).width + s, -s); let cx = x - w / 2; const al = g.textAlign; g.textAlign = 'left'; for (const c of t) { g.fillText(c, cx, y); cx += g.measureText(c).width + s; } g.textAlign = al; }
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

/* ---------------- suelo y luces de bar desenfocadas al fondo ---------------- */
const suelo = new THREE.Mesh(new THREE.CircleGeometry(70, 96), new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.85, metalness: 0.1 }));
suelo.rotation.x = -Math.PI / 2; suelo.position.y = -7.4; suelo.receiveShadow = true; scene.add(suelo);
{
  const c = cnv(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.55)'); gr.addColorStop(0.8, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = tex(c), r = seeded(21), cols = [0xffb15c, 0xffd29a, 0xff9640, 0xfff0d8, 0x9fc4ff];
  for (let i = 0; i < 22; i++) {
    const m = new THREE.SpriteMaterial({ map: t, color: cols[i % cols.length], transparent: true, opacity: 0.12 + r() * 0.3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const sp2 = new THREE.Sprite(m); const a = -2.6 + r() * 5.2, d = 34 + r() * 16;
    sp2.position.set(Math.sin(a) * d, -2 + r() * 12, Math.cos(a) * d - 6); sp2.scale.setScalar(0.8 + r() * 1.8); scene.add(sp2);
  }
}

/* ---------------- mesa de bar (madera de roble barnizada) ---------------- */
function madera() {
  const N = mobile ? 1024 : 1536, c = cnv(N, N), g = c.getContext('2d'), r = seeded(11);
  const rc = cnv(N, N), rg = rc.getContext('2d');
  g.fillStyle = '#a3774c'; g.fillRect(0, 0, N, N); rg.fillStyle = '#7a7a7a'; rg.fillRect(0, 0, N, N);
  // tablones
  const tab = 6, an = N / tab;
  for (let k = 0; k < tab; k++) { g.fillStyle = `rgba(${90 + r() * 40},${55 + r() * 25},${25 + r() * 15},${0.06 + r() * 0.12})`; g.fillRect(k * an, 0, an, N); }
  for (let i = 0; i < (mobile ? 700 : 1000); i++) {
    const x = r() * N, a = r() * 0.14, w = 0.8 + r() * 3.4, k = Math.floor(x / an);
    g.strokeStyle = r() > .45 ? `rgba(70,40,18,${a})` : `rgba(236,196,146,${a * .7})`; g.lineWidth = w;
    rg.strokeStyle = `rgba(${r() > .5 ? 150 : 90},${r() > .5 ? 150 : 90},${r() > .5 ? 150 : 90},${a})`; rg.lineWidth = w;
    g.beginPath(); rg.beginPath(); g.moveTo(x, 0); rg.moveTo(x, 0);
    for (let y = 0; y <= N; y += 48) { const xx = Math.min((k + 1) * an - 2, Math.max(k * an + 2, x + Math.sin(y / 210 + i) * 7 + (r() - .5) * 2)); g.lineTo(xx, y); rg.lineTo(xx, y); }
    g.stroke(); rg.stroke();
  }
  for (let k = 0; k < 9; k++) { const x = r() * N, y = r() * N, gr = g.createRadialGradient(x, y, 2, x, y, 46);
    gr.addColorStop(0, 'rgba(58,30,12,.55)'); gr.addColorStop(1, 'rgba(58,30,12,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 22, 70, 0, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(40,22,10,.55)'; g.lineWidth = 3; for (let k = 1; k < tab; k++) { g.beginPath(); g.moveTo(k * an, 0); g.lineTo(k * an, N); g.stroke(); }
  rg.strokeStyle = '#d0d0d0'; rg.lineWidth = 4; for (let k = 1; k < tab; k++) { rg.beginPath(); rg.moveTo(k * an, 0); rg.lineTo(k * an, N); rg.stroke(); }
  const t = tex(c), tr = tex(rc, false); t.wrapS = t.wrapT = tr.wrapS = tr.wrapT = THREE.RepeatWrapping;
  return [t, tr];
}
const mesa = new THREE.Group(); scene.add(mesa);
{
  const [mw, mr] = madera();
  const top = new THREE.MeshPhysicalMaterial({ map: mw, roughnessMap: mr, roughness: 0.55, clearcoat: 0.75, clearcoatRoughness: 0.22 });
  const disco = new THREE.Mesh(new THREE.CircleGeometry(3.96, 160), top); disco.rotation.x = -Math.PI / 2; disco.receiveShadow = true; mesa.add(disco);
  // canto redondeado del tablero
  const perfil = []; const R0 = 3.96, e = 0.24, b = 0.05;
  perfil.push(new THREE.Vector2(R0 - 0.02, 0));
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; perfil.push(new THREE.Vector2(R0 - b + Math.sin(a) * b, -b + Math.cos(a) * b)); }
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; perfil.push(new THREE.Vector2(R0 - b + Math.cos(a) * b, -e + b - Math.sin(a) * b)); }
  perfil.push(new THREE.Vector2(0.01, -e));
  const canto = new THREE.Mesh(new THREE.LatheGeometry(perfil, 160), new THREE.MeshPhysicalMaterial({ color: 0x7a5432, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.25 }));
  canto.castShadow = canto.receiveShadow = true; mesa.add(canto);
  const metal = new THREE.MeshPhysicalMaterial({ color: 0x1a1a1d, roughness: 0.3, metalness: 1, clearcoat: 0.3 });
  const pata = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 7.1, 48), metal); pata.position.y = -3.8; pata.castShadow = true; mesa.add(pata);
  const pie = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.85, 0.1, 96), metal); pie.position.y = -7.35; pie.receiveShadow = pie.castShadow = true; mesa.add(pie);
}

/* caña de cerveza: ambiente */
{
  const vaso = [];
  vaso.push(new THREE.Vector2(0.001, 0)); vaso.push(new THREE.Vector2(0.27, 0)); vaso.push(new THREE.Vector2(0.285, 0.015));
  for (let i = 0; i <= 12; i++) { const y = 0.02 + i / 12 * 1.23; vaso.push(new THREE.Vector2(0.285 + (y - 0.02) * 0.05, y)); }
  const matVidrio = LIGERO
    ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.07, depthWrite: false, clearcoat: 1 })
    : new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0.03, thickness: 0.05, ior: 1.5, clearcoat: 1, side: THREE.DoubleSide });
  const vidrio = new THREE.Mesh(new THREE.LatheGeometry(vaso, 96), matVidrio);
  const liq = []; liq.push(new THREE.Vector2(0.001, 0.05)); for (let i = 0; i <= 8; i++) { const y = 0.05 + i / 8 * 0.98; liq.push(new THREE.Vector2(0.272 + (y - 0.02) * 0.05, y)); } liq.push(new THREE.Vector2(0.001, 1.03));
  const cerveza = new THREE.Mesh(new THREE.LatheGeometry(liq, 96), new THREE.MeshPhysicalMaterial({ color: 0xd88a1e, emissive: 0x6a3806, emissiveIntensity: 0.8, roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide }));
  const espuma = new THREE.Mesh(new THREE.CylinderGeometry(0.334, 0.322, 0.13, 96), new THREE.MeshStandardMaterial({ color: 0xfbf6ea, roughness: 0.92 }));
  espuma.position.y = 1.09;
  // burbujas
  const bm = new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), rb = seeded(9);
  const cana = new THREE.Group(); cana.add(vidrio, cerveza, espuma);
  for (let i = 0; i < 12; i++) { const bb = new THREE.Mesh(new THREE.SphereGeometry(0.008 + rb() * 0.01, 8, 8), bm); const a = rb() * 6.28, rr0 = rb() * 0.24; bb.position.set(Math.cos(a) * rr0, 0.1 + rb() * 0.9, Math.sin(a) * rr0); cana.add(bb); }
  cana.position.set(-1.9, 0, -0.6);
  cana.traverse(o => { if (o.isMesh && o !== vidrio) o.castShadow = true; });
  mesa.add(cana);
}

/* ---------------- tarjeta metriiax (la general: negra, logotipo real, barniz brillante en el logo) ---------------- */
// Logotipo real de la web: símbolo 32×32 con radio 8,5 y tres ondas de trazo 2,6; palabra «metriiax» en Syne ExtraBold.
const ONDAS = new Path2D('M11.68 12.06A5 5 0 0 1 11.68 19.94M14.39 8.59A9.4 9.4 0 0 1 14.39 23.41M17.10 5.13A13.8 13.8 0 0 1 17.10 26.87');
function simbolo(g, x, y, lado, fondo, ondas) {
  g.save(); g.translate(x, y); g.scale(lado / 32, lado / 32);
  g.fillStyle = fondo; rr(g, 0, 0, 32, 32, 8.5); g.fill();
  g.strokeStyle = ondas; g.lineWidth = 2.6; g.lineCap = 'round'; g.stroke(ONDAS);
  g.restore();
}
function palabra(g, cx, y, alto, col) { // alto = cuerpo del texto en px
  g.save(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = `800 ${alto}px "Syne"`; try { g.letterSpacing = `${(-0.05 * alto).toFixed(1)}px`; } catch (e) {}
  g.fillText('metriiax', cx, y); g.restore();
}
function espaciado(g, t, x, y, s) { const w = [...t].reduce((a, c) => a + g.measureText(c).width + s, -s); let cx = x - w / 2; const al = g.textAlign; g.textAlign = 'left'; for (const c of t) { g.fillText(c, cx, y); cx += g.measureText(c).width + s; } g.textAlign = al; }
const KW = 1280, KH = Math.round(1280 * 85.6 / 54);
function caras() {
  // color, rugosidad (barniz brillante = oscuro) y relieve del barniz
  const front = cnv(KW, KH), f = front.getContext('2d');
  const rough = cnv(KW, KH), q = rough.getContext('2d');
  const back = cnv(KW, KH), b = back.getContext('2d');
  const roughB = cnv(KW, KH), qb = roughB.getContext('2d');
  const r = seeded(3);
  const fondo = (g) => { const gr = g.createRadialGradient(KW * .5, KH * .38, 40, KW * .5, KH * .45, KH * .75); gr.addColorStop(0, '#1b1b1e'); gr.addColorStop(1, '#09090a'); g.fillStyle = gr; g.fillRect(0, 0, KW, KH); };
  fondo(f); fondo(b);
  q.fillStyle = '#bdbdbd'; q.fillRect(0, 0, KW, KH); qb.fillStyle = '#bdbdbd'; qb.fillRect(0, 0, KW, KH);
  // grano del soft-touch
  for (const g of [f, b]) { const d = g.getImageData(0, 0, KW, KH), p = d.data; for (let i = 0; i < p.length; i += 4) { const n = (r() - .5) * 9; p[i] += n; p[i + 1] += n; p[i + 2] += n; } g.putImageData(d, 0, 0); }
  // anillos finos de fondo, como las ondas NFC
  f.save(); f.strokeStyle = 'rgba(255,255,255,.045)'; f.lineWidth = 3; for (let k = 1; k < 9; k++) { f.beginPath(); f.arc(KW / 2, KH * .34, k * 150, 0, 7); f.stroke(); } f.restore();
  // cara: símbolo grande + palabra + llamada
  const L = KW * 0.40, sx = KW / 2 - L / 2, sy = KH * 0.17;
  simbolo(f, sx, sy, L, '#f5f5f7', '#0b0b0c'); simbolo(q, sx, sy, L, '#262626', '#bdbdbd');
  const alto = KW * 0.135, py = KH * 0.57;
  palabra(f, KW / 2, py, alto, '#f5f5f7'); palabra(q, KW / 2, py, alto, '#262626');
  f.fillStyle = 'rgba(245,245,247,.95)'; f.textAlign = 'center'; f.font = `600 ${KW * 0.072}px "Instrument Sans"`; f.fillText('Acerca tu móvil', KW / 2, KH * 0.75);
  q.fillStyle = '#555'; q.textAlign = 'center'; q.font = f.font; q.fillText('Acerca tu móvil', KW / 2, KH * 0.75);
  f.fillStyle = '#a1a1a6'; f.font = `600 ${KW * 0.036}px "JetBrains Mono"`; espaciado(f, 'MESA 01 · CARTA · PEDIR · PAGAR', KW / 2, KH * 0.82, KW * 0.008);
  // línea de cromo y firma
  const cr = f.createLinearGradient(KW * .3, 0, KW * .7, 0); cr.addColorStop(0, 'rgba(160,162,170,0)'); cr.addColorStop(.5, '#d7d8dc'); cr.addColorStop(1, 'rgba(160,162,170,0)');
  f.fillStyle = cr; f.fillRect(KW * .3, KH * 0.88, KW * .4, 3);
  f.fillStyle = '#6e6e73'; f.font = `500 ${KW * 0.028}px "Instrument Sans"`; f.fillText('www.metriiax.com', KW / 2, KH * 0.935);
  // dorso: QR real de aspecto, símbolo pequeño y textos
  simbolo(b, KW / 2 - KW * 0.07, KH * 0.08, KW * 0.14, '#f5f5f7', '#0b0b0c');
  const qn = 25, m = Math.floor(KW * 0.022), ox = Math.round(KW / 2 - qn * m / 2), oy = Math.round(KH * 0.25);
  b.fillStyle = '#f5f5f7'; rr(b, ox - m * 2, oy - m * 2, qn * m + m * 4, qn * m + m * 4, m * 1.6); b.fill();
  qb.fillStyle = '#3a3a3a'; rr(qb, ox - m * 2, oy - m * 2, qn * m + m * 4, qn * m + m * 4, m * 1.6); qb.fill();
  const rq = seeded(7); b.fillStyle = '#0b0b0c';
  for (let y = 0; y < qn; y++) for (let x = 0; x < qn; x++) {
    const enFinder = (x < 7 && y < 7) || (x > qn - 8 && y < 7) || (x < 7 && y > qn - 8);
    if (enFinder) { const fx = x < 7 ? 0 : qn - 7, fy = y < 7 ? 0 : qn - 7, dx = x - fx, dy = y - fy; if (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx > 1 && dx < 5 && dy > 1 && dy < 5)) b.fillRect(ox + x * m, oy + y * m, m, m); }
    else if (!((x === 7 || y === 7) && (x < 8 && y < 8)) && rq() < 0.5) b.fillRect(ox + x * m, oy + y * m, m, m);
  }
  b.fillStyle = '#f5f5f7'; b.textAlign = 'center'; b.font = `600 ${KW * 0.066}px "Instrument Sans"`; b.fillText('Acerca tu móvil', KW / 2, KH * 0.72);
  b.fillStyle = '#a1a1a6'; b.font = `500 ${KW * 0.042}px "Instrument Sans"`; b.fillText('o escanea el código', KW / 2, KH * 0.765);
  b.font = `600 ${KW * 0.032}px "JetBrains Mono"`; espaciado(b, 'PIDE · PAGA · LLAMA AL CAMARERO', KW / 2, KH * 0.85, KW * 0.006);
  palabra(b, KW / 2, KH * 0.94, KW * 0.06, '#6e6e73');
  const T2 = c => { const t = tex(c); t.generateMipmaps = true; return t; };
  const R2 = c => { const t = tex(c, false); return t; };
  return { front: T2(front), rough: R2(rough), back: T2(back), roughB: R2(roughB) };
}
const CW = 0.54 * 1.6, CH = 0.856 * 1.6, CD = 0.016, CR = 0.032 * 1.6; // tarjeta CR80 algo mayor que la real, para que se lea
function formaTarjeta() { const s2 = new THREE.Shape(), w = CW / 2, h = CH / 2, r = CR; s2.moveTo(-w + r, -h); s2.lineTo(w - r, -h); s2.quadraticCurveTo(w, -h, w, -h + r); s2.lineTo(w, h - r); s2.quadraticCurveTo(w, h, w - r, h); s2.lineTo(-w + r, h); s2.quadraticCurveTo(-w, h, -w, h - r); s2.lineTo(-w, -h + r); s2.quadraticCurveTo(-w, -h, -w + r, -h); return s2; }
function uvTarjeta(geo) { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CW + 0.5, p.getY(i) / CH + 0.5); uv.needsUpdate = true; return geo; }
const tarjeta = new THREE.Group(); scene.add(tarjeta);
{
  const K = caras();
  const forma = formaTarjeta();
  const canto = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: CD, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 3, curveSegments: 24 }),
    [new THREE.MeshBasicMaterial({ visible: false }), new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: 0.4, clearcoat: 0.6 })]);
  canto.position.z = -CD / 2; canto.castShadow = true;
  const cara = uvTarjeta(new THREE.ShapeGeometry(forma, 24));
  const mF = new THREE.MeshPhysicalMaterial({ map: K.front, roughnessMap: K.rough, roughness: 1, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const mB = new THREE.MeshPhysicalMaterial({ map: K.back, roughnessMap: K.roughB, roughness: 1, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const f = new THREE.Mesh(cara, mF); f.position.z = CD / 2 + 0.0026;
  const b = new THREE.Mesh(cara, mB); b.rotation.y = Math.PI; b.position.z = -CD / 2 - 0.0026;
  // peana de acero cepillado con ranura
  const acero = new THREE.MeshPhysicalMaterial({ color: 0xb8bac0, metalness: 1, roughness: 0.28, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const peana = new THREE.Mesh(new RoundedBoxGeometry(CW * 0.62, 0.09, 0.34, 4, 0.035), acero);
  peana.position.y = -CH / 2 + 0.035; peana.castShadow = true; peana.receiveShadow = true;
  const ranura = new THREE.Mesh(new THREE.BoxGeometry(CW * 0.5, 0.012, CD + 0.012), new THREE.MeshBasicMaterial({ color: 0x050505 }));
  ranura.position.y = -CH / 2 + 0.081;
  const hoja = new THREE.Group(); hoja.add(canto, f, b);
  tarjeta.add(hoja, peana, ranura);
  tarjeta.position.set(0, CH / 2 + 0.0, 0.3);
  tarjeta.rotation.x = -0.06;
}

/* ondas NFC que salen de la tarjeta */
const ondas = [];
{
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.325, 96, 1, -0.9, 1.8), m.clone()); o.position.set(0, CH / 2 + 0.25, 0.36); scene.add(o); ondas.push(o); }
}

/* ---------------- pantallas de dispositivos ---------------- */
function pantalla(im, w, h, radio, isla) {
  const c = cnv(w, h), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.save(); rr(g, 0, 0, w, h, radio); g.clip(); g.drawImage(im, 0, 0, w, h); g.restore();
  if (isla) { g.fillStyle = '#000'; rr(g, w / 2 - w * 0.15, h * 0.012, w * 0.3, h * 0.035, h * 0.0175); g.fill(); }
  const t = tex(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
/* una pantalla con dos capas para fundir de una imagen a otra */
function capaPantalla(w, h, z) {
  const geo = new THREE.PlaneGeometry(w, h);
  const a = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.1, 1.1) }));
  const b = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, opacity: 0, depthWrite: false }));
  a.position.z = z; b.position.z = z + 0.0008;
  const brillo = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.06, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.0, depthWrite: false })); brillo.visible = false;
  brillo.position.z = z + 0.0016;
  const pon = (m, tx) => { if (m.map === tx) return; const antes = !!m.map; m.map = tx; if (antes !== !!tx) m.needsUpdate = true; };
  return { a, b, brillo, set(texA, texB, t) { pon(a.material, texA); pon(b.material, texB); b.material.opacity = t; b.visible = !!texB && t > 0.001; } };
}
const titanio = new THREE.MeshStandardMaterial({ color: 0x9a9ca3, metalness: 1, roughness: 0.32 });
const titanioOscuro = new THREE.MeshStandardMaterial({ color: 0x2b2c30, metalness: 1, roughness: 0.38 });

function movil(mat = titanio) {
  const W = 0.72 * 1.35, H = 1.47 * 1.35, D = 0.075 * 1.35;
  const g = new THREE.Group();
  const c = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 6, 0.12), mat); c.castShadow = false; g.add(c);
  const cristal = new THREE.Mesh(new RoundedBoxGeometry(W - 0.03, H - 0.03, 0.01, 4, 0.11), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.1 }));
  cristal.position.z = D / 2 - 0.002; g.add(cristal);
  const cam = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.36, 0.04, 4, 0.08), mat); cam.position.set(-W / 2 + 0.26, H / 2 - 0.26, -D / 2 - 0.01); g.add(cam);
  for (const [x, y] of [[-0.08, 0.08], [0.08, -0.06], [-0.08, -0.08]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 32), new THREE.MeshPhysicalMaterial({ color: 0x0a0a0c, roughness: 0.05, clearcoat: 1 })); l.rotation.x = Math.PI / 2; l.position.set(cam.position.x + x, cam.position.y + y, -D / 2 - 0.035); g.add(l); }
  const boton = (x, y, h) => { const k = new THREE.Mesh(new RoundedBoxGeometry(0.03, h, 0.05, 2, 0.012), mat); k.position.set(x, y, 0); g.add(k); };
  boton(W / 2 + 0.008, H * 0.17, 0.32); boton(-W / 2 - 0.008, H * 0.24, 0.13); boton(-W / 2 - 0.008, H * 0.1, 0.2); boton(-W / 2 - 0.008, H * -0.02, 0.2);
  const banda = new THREE.MeshStandardMaterial({ color: 0x55565c, roughness: 0.6 });
  for (const y of [H / 2 - 0.16, -H / 2 + 0.16]) for (const x of [W / 2 + 0.001, -W / 2 - 0.001]) { const s3 = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.02, D * 0.7), banda); s3.position.set(x, y, 0); g.add(s3); }
  const pan = capaPantalla(W - 0.06, H - 0.06, D / 2 + 0.006); g.add(pan.a, pan.b, pan.brillo);
  g.userData = { pan, W, H };
  return g;
}
function tableta(texIni) {
  const W = 3.0, H = 1.95, D = 0.07;
  const g = new THREE.Group();
  const c = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 6, 0.1), titanioOscuro); g.add(c);
  const marco = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.04, H - 0.04), new THREE.MeshStandardMaterial({ color: 0x030303, roughness: .1 })); marco.position.z = D / 2 + 0.002; g.add(marco);
  const pan = capaPantalla(W - 0.16, H - 0.16, D / 2 + 0.004); g.add(pan.a, pan.b, pan.brillo); pan.set(texIni, null, 0);
  // soporte
  const brazo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 20), titanioOscuro); brazo.position.set(0, -H / 2 - 0.5, -0.25); brazo.rotation.x = 0.25; g.add(brazo);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.06, 48), titanioOscuro); base.position.set(0, -H / 2 - 1.05, -0.38); base.rotation.x = 0.0; g.add(base);
  return g;
}
function portatil(texIni) {
  const W = 4.2, D = 2.8, Hs = 2.65;
  const g = new THREE.Group();
  const alu = new THREE.MeshPhysicalMaterial({ color: 0xb9bbc0, metalness: 1, roughness: 0.48 });
  const base = new THREE.Mesh(new RoundedBoxGeometry(W, 0.1, D, 4, 0.04), alu); base.castShadow = false; base.position.z = D / 2; g.add(base);
  const teclas = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.86, D * 0.42), new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: .7 })); teclas.rotation.x = -Math.PI / 2; teclas.position.set(0, 0.051, D * 0.36); g.add(teclas);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.34, D * 0.3), new THREE.MeshStandardMaterial({ color: 0xb9bbc0, roughness: .35, metalness: .6 })); pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.052, D * 0.77); g.add(pad);
  const tapa = new THREE.Group(); tapa.rotation.x = -0.22; g.add(tapa);
  const t = new THREE.Mesh(new RoundedBoxGeometry(W, Hs, 0.06, 4, 0.05), alu); t.position.y = Hs / 2; t.castShadow = false; tapa.add(t);
  const marco = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, Hs - 0.06), new THREE.MeshStandardMaterial({ color: 0x030303, roughness: .1 })); marco.position.set(0, Hs / 2, 0.031); tapa.add(marco);
  const pan = capaPantalla(W - 0.22, Hs - 0.26, 0.033); pan.a.position.y = pan.b.position.y = pan.brillo.position.y = Hs / 2 + 0.02; tapa.add(pan.a, pan.b, pan.brillo); pan.set(texIni, null, 0);
  return g;
}

/* texturas de pantalla */
const T = {};
for (const n of ['m1_carta', 'm2_platos', 'm3_cesta', 'm4_enviado', 'm5_mesa', 'm6_pagar', 'c2_sala']) T[n] = pantalla(img[n], 780, 1688, 92, true);
T.k1_cocina = pantalla(img.k1_cocina, 1920, 1200, 24, false);
T.b1_barra = pantalla(img.b1_barra, 1920, 1200, 24, false);
T.d1_panel = pantalla(img.d1_panel, 2160, 1350, 10, false);
const NEGRO = (() => { const c = cnv(8, 8); c.getContext('2d').fillRect(0, 0, 8, 8); return tex(c); })();

/* ---------------- dispositivos en escena ---------------- */
const cliente = movil(); scene.add(cliente);
const cocina = tableta(T.k1_cocina); cocina.position.set(10.8, 3.1, -3.6); cocina.rotation.y = -0.5; scene.add(cocina);
const barra = tableta(T.b1_barra); barra.position.set(14.0, 3.1, -1.9); barra.rotation.y = -0.78; scene.add(barra);
const camarero = movil(titanioOscuro); camarero.position.set(-8.6, 3.0, -2.4); camarero.rotation.set(0, 0.5, 0); scene.add(camarero);
camarero.userData.pan.set(T.c2_sala, null, 0);
const panel = portatil(T.d1_panel); panel.position.set(0.6, 2.2, -13.5); scene.add(panel);
const discos = [];
// peanas de luz bajo los dispositivos lejanos (para que no floten sin más)
for (const [d, y] of [[cocina, 1.0], [barra, 1.0], [panel, 2.2], [camarero, 1.4]]) {
  const disco = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 0.08, 64), new THREE.MeshPhysicalMaterial({ color: 0x1a1a1d, roughness: 0.3, metalness: 0.6, clearcoat: 1 }));
  disco.position.set(d.position.x, d.position.y - (d === panel ? 0.05 : y + 1.0), d.position.z); disco.receiveShadow = true; disco.userData.de = d; discos.push(disco); scene.add(disco);
}

/* líneas de luz: el pedido viaja de la mesa a cada pantalla */
const rutas = {}, V0 = new THREE.Vector3();
function ruta(nombre, desde, hasta, lado = V0) {
  const m = desde.clone().lerp(hasta, 0.5).add(lado); m.y += 3.2;
  const curva = new THREE.CatmullRomCurve3([desde, m, hasta]);
  const tubo = new THREE.Mesh(new THREE.TubeGeometry(curva, 200, 0.009, 8, false), new THREE.MeshBasicMaterial({ color: 0xd7d8dc, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  tubo.geometry.setDrawRange(0, 0); scene.add(tubo);
  const luz = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(luz);
  rutas[nombre] = { curva, tubo, luz, total: tubo.geometry.index.count };
}
const ORIGEN = new THREE.Vector3(0, 1.4, 0.6);
ruta('cocina', ORIGEN, new THREE.Vector3(10.8, 0.95, -3.85), new THREE.Vector3(0, 2, -5));
ruta('barra', ORIGEN, new THREE.Vector3(14.0, 0.95, -2.15), new THREE.Vector3(0, 2, -4));
ruta('camarero', ORIGEN, new THREE.Vector3(-8.6, 0.6, -2.4), new THREE.Vector3(0, 1, -4));
ruta('panel', ORIGEN, new THREE.Vector3(0.6, 2.1, -11.6), new THREE.Vector3(-6, 0, 0));

/* comanda de papel que vuela del móvil a cocina */
function comanda(lineas) {
  const c = cnv(420, 600), g = c.getContext('2d');
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 420, 600);
  g.fillStyle = '#1d1d1f'; g.font = '700 40px "JetBrains Mono"'; g.fillText('MESA 01', 34, 70);
  g.font = '500 22px "JetBrains Mono"'; g.fillStyle = '#6e6e73'; g.fillText('Interior · Ana · 21:42', 34, 108);
  g.strokeStyle = '#1d1d1f'; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(34, 134); g.lineTo(386, 134); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#1d1d1f'; g.font = '700 30px "JetBrains Mono"'; lineas.forEach((l, i) => g.fillText(l, 34, 190 + i * 52));
  g.fillStyle = '#6e6e73'; g.font = '500 20px "JetBrains Mono"'; g.fillText('metriiax · comanda', 34, 560);
  for (let x = 0; x < 420; x += 20) { g.fillStyle = '#0b0b0c'; g.beginPath(); g.moveTo(x, 600); g.lineTo(x + 10, 590); g.lineTo(x + 20, 600); g.fill(); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.4), new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.85, emissive: 0xffffff, emissiveIntensity: 0.12, side: THREE.DoubleSide, transparent: true, opacity: 0 }));
  m.castShadow = false; scene.add(m); return m;
}
const ticketComida = comanda(['2× BRAVAS', '1× CROQUETAS']);
const ticketBebida = comanda(['2× CAÑA']);

/* ---------------- guion: cámara y móvil según el scroll ---------------- */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// [progreso, posición de cámara, punto al que mira]
const CAM = [
  [0.00, V(4.2, 5.4, 9.8), V(-0.6, 0.9, 0)],
  [0.08, V(1.3, 1.9, 4.6), V(-0.45, 0.85, 0.3)],
  [0.14, V(1.5, 2.1, 5.2), V(-0.2, 0.95, 0.4)],
  [0.22, V(1.5, 2.1, 5.4), V(-0.15, 1.0, 0.5)],
  [0.30, V(0.2, 1.95, 6.2), V(0.35, 1.75, 1.75)],
  [0.37, V(0.2, 1.95, 6.2), V(0.35, 1.75, 1.75)],
  [0.43, V(0.6, 2.9, 8.8), V(2.4, 2.1, 0.0)],
  [0.47, V(2.6, 3.6, 9.4), V(5.4, 2.4, -1.5)],
  [0.52, V(6.9, 4.1, 5.0), V(11.2, 2.75, -2.6)],
  [0.58, V(7.2, 4.0, 4.6), V(11.4, 2.75, -2.6)],
  [0.64, V(-6.6, 3.4, 1.2), V(-8.6, 3.0, -2.4)],
  [0.70, V(-6.6, 3.4, 1.2), V(-8.6, 3.0, -2.4)],
  [0.76, V(0.2, 1.95, 6.2), V(0.35, 1.75, 1.75)],
  [0.82, V(0.2, 1.95, 6.2), V(0.35, 1.75, 1.75)],
  [0.88, V(0.6, 4.4, -6.4), V(0.6, 3.4, -13.3)],
  [0.94, V(0.6, 4.4, -6.4), V(0.6, 3.4, -13.3)],
  [0.965, V(2.4, 12.5, 23.0), V(2.4, 1.0, -4.5)],
  [1.00, V(2.4, 12.5, 23.0), V(2.4, 1.0, -4.5)],
];
// posición del móvil del cliente: fuera, se acerca a la tarjeta, sube hacia la cámara
const MOV = [
  [0.00, V(5.5, -1.6, 3.2), V(-0.2, -0.9, 0.15)],
  [0.09, V(5.0, -1.2, 3.0), V(-0.2, -0.9, 0.15)],
  [0.13, V(2.2, 1.2, 1.6), V(-0.2, -0.6, 0.1)],
  [0.17, V(0.72, 1.08, 0.78), V(-0.12, -0.32, -0.06)],
  [0.21, V(0.72, 1.08, 0.78), V(-0.12, -0.32, -0.06)],
  [0.28, V(1.0, 1.75, 1.75), V(0.0, -0.2, 0.0)],
  [0.44, V(1.0, 1.75, 1.75), V(0.0, -0.2, 0.0)],
  [0.50, V(0.9, 0.35, 1.6), V(-1.45, 0.0, 0.2)],
  [0.70, V(0.9, 0.35, 1.6), V(-1.45, 0.0, 0.2)],
  [0.76, V(1.0, 1.75, 1.75), V(0.0, -0.2, 0.0)],
  [0.84, V(1.0, 1.75, 1.75), V(0.0, -0.2, 0.0)],
  [0.90, V(0.9, 0.35, 1.6), V(-1.45, 0.0, 0.2)],
  [1.00, V(0.9, 0.35, 1.6), V(-1.45, 0.0, 0.2)],
];
// pantallas del cliente: [desde, imagen]
const PANT = [[0.0, null], [0.185, 'm1_carta'], [0.29, 'm2_platos'], [0.345, 'm3_cesta'], [0.39, 'm4_enviado'], [0.47, 'm5_mesa'], [0.75, 'm6_pagar'], [0.86, 'm5_mesa']];

const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const clamp01 = x => Math.min(1, Math.max(0, x));
const tramo = (p, a, b) => clamp01((p - a) / (b - a));
function muestra(lista, p) {
  let i = 0; while (i < lista.length - 2 && p > lista[i + 1][0]) i++;
  const [p0, a0, b0] = lista[i], [p1, a1, b1] = lista[i + 1];
  const t = ease(clamp01((p - p0) / (p1 - p0)));
  return [a0.clone().lerp(a1, t), b0.clone().lerp(b1, t)];
}

/* ---------------- tamaño ---------------- */
let sucio = true;
let W = 0, H = 0, retrato = false;
function medir() {
  const r = cv.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
  renderer.setSize(W, H, false); camera.aspect = W / H; sucio = true;
  retrato = W / H < 0.9; camera.fov = retrato ? 48 : 32; camera.updateProjectionMatrix();
}
new ResizeObserver(medir).observe(cv); medir();

/* ---------------- scroll suave ---------------- */
let objetivo = 0, prog = 0, visible = true, ult = performance.now();
function leerScroll() {
  const total = sec.offsetHeight - innerHeight;
  objetivo = clamp01((scrollY - sec.offsetTop) / Math.max(1, total));
}
addEventListener('scroll', leerScroll, { passive: true }); addEventListener('resize', leerScroll); leerScroll(); prog = objetivo;
new IntersectionObserver(e => { visible = e[0].isIntersecting; }, { rootMargin: '200px' }).observe(sec);

let pasoActual = -1;
function textos(p) {
  let k = -1; PASOS.forEach((s, i) => { if (p >= s.p - 0.03) k = i; });
  if (k === pasoActual) return; pasoActual = k;
  pasosEl.forEach((el, i) => el.classList.toggle('on', i === k));
  dotsEl.forEach((el, i) => el.classList.toggle('on', i === k));
}

const tmpA = new THREE.Vector3(), mira = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
let pAnt = -1, lentos = 0, rapidos = 0, tAnt = 0;
function ajustarCalidad(ms) {
  // si el equipo va justo, baja la resolución; si va sobrado, la sube poco a poco
  if (ms > 24) { lentos++; rapidos = 0; } else if (ms < 14) { rapidos++; lentos = 0; } else { lentos = rapidos = 0; }
  if (lentos > 12 && DPR > 0.7) { DPR = Math.max(0.7, DPR - 0.15); renderer.setPixelRatio(DPR); renderer.setSize(W, H, false); lentos = 0; }
  if (rapidos > 90 && DPR < DPR_MAX) { DPR = Math.min(DPR_MAX, DPR + 0.1); renderer.setPixelRatio(DPR); renderer.setSize(W, H, false); rapidos = 0; }
}
function marco(ahora) {
  requestAnimationFrame(marco);
  const dt = Math.min(0.05, (ahora - ult) / 1000); ult = ahora;
  if (!visible) return;
  prog += (objetivo - prog) * (reduce ? 1 : 1 - Math.exp(-dt * 6));
  if (Math.abs(objetivo - prog) < 0.00002) prog = objetivo;
  const p = prog, t = ahora / 1000;
  const nfc = tramo(p, 0.12, 0.17) * (1 - tramo(p, 0.21, 0.25));
  // sin cambios en el scroll ni ondas en marcha: no se dibuja nada (ahorra batería y GPU)
  if (p === pAnt && nfc <= 0 && !sucio) return;
  pAnt = p; sucio = false;
  if (tAnt) ajustarCalidad(ahora - tAnt); tAnt = ahora;
  barraEl.style.transform = `scaleX(${p.toFixed(4)})`;
  textos(p);

  // cámara
  const [cp, ct] = muestra(CAM, p);
  if (retrato) {
    const foco = Math.max(tramo(p, 0.24, 0.29) * (1 - tramo(p, 0.40, 0.44)), tramo(p, 0.72, 0.76) * (1 - tramo(p, 0.84, 0.88)));
    ct.x += (cliente.position.x - ct.x) * foco; cp.x += (cliente.position.x - cp.x) * foco;
    tmpA.subVectors(cp, ct).multiplyScalar(1.55); cp.copy(ct).add(tmpA);
  }
  camera.position.copy(cp); camera.lookAt(ct);

  // móvil del cliente
  const [mp, mr] = muestra(MOV, p);
  cliente.position.copy(mp);
  cliente.rotation.set(mr.x, mr.y, mr.z);
  let k = 0; for (let i = 0; i < PANT.length; i++) if (p >= PANT[i][0]) k = i;
  const actual = PANT[k][1] ? T[PANT[k][1]] : NEGRO, previa = k > 0 && PANT[k - 1][1] ? T[PANT[k - 1][1]] : NEGRO;
  const f = clamp01((p - PANT[k][0]) / 0.018);
  cliente.userData.pan.set(previa, actual, f);

  // ondas NFC al acercar el móvil
  ondas.forEach((o, i) => { const c = ((t * 0.9 + i / 3) % 1); o.visible = nfc > 0; o.scale.setScalar(0.6 + c * 2.2); o.material.opacity = nfc * (1 - c) * 0.85; });

  // rutas de luz
  const rr2 = (n, a, b, fin) => {
    const r = rutas[n], x = tramo(p, a, b), sal = fin ? 1 - tramo(p, fin, fin + 0.04) : 1;
    r.tubo.visible = x > 0 && sal > 0; r.luz.visible = x > 0 && x < 1;
    if (!r.tubo.visible) return;
    r.tubo.geometry.setDrawRange(0, Math.floor(r.total * x)); r.tubo.material.opacity = 0.22 * sal;
    if (r.luz.visible) { r.luz.material.opacity = 1; r.luz.position.copy(r.curva.getPointAt(Math.min(0.999, x))); }
  };
  rr2('cocina', 0.41, 0.49, 0.56); rr2('barra', 0.42, 0.50, 0.56); rr2('camarero', 0.58, 0.63, 0.69); rr2('panel', 0.84, 0.885, 0.95);

  // comandas de papel
  const vuela = (m, a, b, destino) => {
    const x = tramo(p, a, b); m.visible = x > 0 && x < 1;
    if (!m.visible) return;
    m.material.opacity = Math.min(1, x * 8, (1 - x) * 8);
    const pt = tmpA.copy(cliente.position).add(V(0, 0.2, 0.2)).lerp(destino, ease(x)); pt.y += Math.sin(x * Math.PI) * 2.2;
    m.position.copy(pt); m.rotation.set(Math.sin(x * 5) * 0.18, -0.35 + Math.sin(x * 3.2) * 0.5, Math.sin(x * 4) * 0.12);
    m.scale.setScalar(1 - x * 0.35);
  };
  vuela(ticketComida, 0.395, 0.505, cocina.position);
  vuela(ticketBebida, 0.41, 0.515, barra.position);

  // la pantalla de cocina y barra se ilumina cuando llega la comanda
  const brillo = (0.55 + 0.45 * tramo(p, 0.48, 0.52)) * 1.1;
  cocina.children[2].material.color.setScalar(brillo); barra.children[2].material.color.setScalar(brillo);

  const aparece = (o, a, b) => { const x = ease(tramo(p, a, b)); o.visible = x > 0.001; if (o.visible) o.scale.setScalar(0.6 + 0.4 * x); };
  aparece(cocina, 0.38, 0.45); aparece(barra, 0.39, 0.46); aparece(camarero, 0.55, 0.6); aparece(panel, 0.83, 0.87);
  for (const d of discos) d.visible = d.userData.de.visible;
  renderer.render(scene, camera);
}

/* compilar antes de mostrar, para que el primer scroll no dé tirones */
$('#rv3d-loadi').style.width = '100%';
// subir todas las pantallas a la GPU antes de empezar: así no hay tirones la primera vez que aparece cada una
for (const t of Object.values(T)) renderer.initTexture(t);
// preparar todos los materiales (también los que aún no se ven) para que no se compilen a mitad del scroll
cliente.userData.pan.set(T.m1_carta, T.m2_platos, 0.5); camarero.userData.pan.set(T.c2_sala, T.c2_sala, 0.5);
for (const d of [cocina, barra, panel]) d.traverse(o => { if (o.isMesh && o.material && o.material.transparent && o.material.map === null && o.material.opacity === 0) { o.material.map = T.k1_cocina; o.visible = true; } });
for (const o of [...ondas, ticketComida, ticketBebida]) o.visible = true;
for (const r of Object.values(rutas)) { r.tubo.visible = r.luz.visible = true; }
renderer.shadowMap.needsUpdate = true; renderer.compile(scene, camera); renderer.render(scene, camera);
leerScroll(); prog = objetivo;
requestAnimationFrame(marco);
setTimeout(() => $('#rv3d-load').classList.add('fuera'), 150);
window.__rv3d = { listo: true, ir: v => { objetivo = prog = v; } };
}
