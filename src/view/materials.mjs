import * as T from '../../vendor/three.module.js';
import { RoundedBoxGeometry } from '../../vendor/RoundedBoxGeometry.js';

export { T };

export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const BRIDGE_H = 1.32;

export const CARGO_META = {
  a: { id: 'a', name: 'Raspberry',      short: 'Ruby',    color: '#ff3355', light: '#ff9eb0', dark: '#c21235', icon: '🍓' },
  b: { id: 'b', name: 'Lemon',     short: 'Gold',    color: '#ffbe0b', light: '#fff2a6', dark: '#c78500', icon: '🍋' },
  c: { id: 'c', name: 'Blueberry',     short: 'Sky',     color: '#1562ff', light: '#90ccff', dark: '#0b52b5', icon: '🫐' },
  d: { id: 'd', name: 'Green apple',     short: 'Mint',    color: '#68bd12', light: '#92f7bc', dark: '#0b853f', icon: '🍏' },
  e: { id: 'e', name: 'Peach',     short: 'Frost',   color: '#f58bb3', light: '#ffe3ea', dark: '#c85183', icon: '🍑' },
  f: { id: 'f', name: 'Orange',  short: 'Orange',  color: '#ff7315', light: '#ffc799', dark: '#bf4600', icon: '🍊' },
  g: { id: 'g', name: 'Blue berry (alternate)',   short: 'Crystal', color: '#9b4dff', light: '#dfc4ff', dark: '#6219c2', icon: '🫐' }
};

export const COLORS = Object.fromEntries(Object.entries(CARGO_META).map(([k, v]) => [k, v.color]));
export const NAMES = Object.fromEntries(Object.entries(CARGO_META).map(([k, v]) => [k, v.name]));

// Clean, airy, high-readability Pastel Toy-Diorama Biomes (calm low-noise matte terrain
// + crisp light-stone recessed track bed so every colorful toy cargo & pearl-white train pops instantly!)
export const BIOMES = [
  {
    name: 'Matcha Meadow',
    night: false,
    land: '#a6dbb5', landAlt: '#95cda6', rim: '#f0ead8', edge: '#7ab58d',
    road: '#e8e2d5', dark: '#bfb6a4', fern: '#57a876', accent: '#ff6b8b',
    tree: '#45ab6c', grass: '#bce8c8', water: '#5cc8f2', particle: '#fff8d6'
  },
  {
    name: 'Sakura Pastel',
    night: false,
    land: '#f2dfd8', landAlt: '#e6cfc6', rim: '#fff7f2', edge: '#d4b3a7',
    road: '#e8eaf2', dark: '#bcc2d4', fern: '#e598a8', accent: '#ff5c8a',
    tree: '#ff8fab', grass: '#fadde1', water: '#66c7f0', particle: '#ffe0e9'
  },
  {
    name: 'Sunlit Coast',
    night: false,
    land: '#ebdcb8', landAlt: '#dfceaa', rim: '#faf4e6', edge: '#c9b68d',
    road: '#dee7f0', dark: '#b3c3d4', fern: '#4fb89b', accent: '#ff8a5b',
    tree: '#35b58a', grass: '#f5ebd1', water: '#3ec6eb', particle: '#fff6c7'
  },
  {
    name: 'Cozy Twilight',
    night: true,
    land: '#3b4a70', landAlt: '#313f61', rim: '#7b8fba', edge: '#26324f',
    road: '#c4cfe3', dark: '#5f6f94', fern: '#2e7d78', accent: '#ffd166',
    tree: '#389186', grass: '#5b6f9c', water: '#4da3e8', particle: '#ffe999'
  }
];

const GC = new Map();
const MC = new Map();
const TC = new Map();

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

export const geo = (k, fn) => {
  if (!GC.has(k)) GC.set(k, fn());
  return GC.get(k);
};

export const sphere = () => geo('sphere', () => new T.SphereGeometry(1, 14, 10));
export const box = (w, h, d, r = 0.04) =>
  geo('b' + [w, h, d, r].join('/'), () => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, h * 0.48, d * 0.48, w * 0.48)));
export const cyl = (top, bottom, height, n = 14) =>
  geo('c' + [top, bottom, height, n].join('/'), () => new T.CylinderGeometry(top, bottom, height, n));
export const rock = () => geo('rock', () => new T.IcosahedronGeometry(1, 0));

/** Crisp 4-band cartoon gradient map for cel-shaded pop */
export function getToonGradient() {
  if (TC.has('toonGrad')) return TC.get('toonGrad');
  const data = new Uint8Array([
    132, 132, 132, 255,
    188, 188, 188, 255,
    232, 232, 232, 255,
    255, 255, 255, 255
  ]);
  const tex = new T.DataTexture(data, 4, 1, T.RGBAFormat);
  tex.minFilter = T.NearestFilter;
  tex.magFilter = T.NearestFilter;
  tex.needsUpdate = true;
  TC.set('toonGrad', tex);
  return tex;
}

/** Painterly procedural biome ground texture (dappled sunlit grass/sand/snow) */
export function getBiomeGroundTexture(biome) {
  const key = 'ground:' + biome.name;
  if (TC.has(key)) return TC.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = biome.land;
  ctx.fillRect(0, 0, 256, 256);

  // Soft painterly mottled patches
  const rand = hash(biome.name.length * 997);
  for (let i = 0; i < 42; i++) {
    const x = rand() * 256, y = rand() * 256, r = 16 + rand() * 34;
    const gr = ctx.createRadialGradient(x, y, 2, x, y, r);
    gr.addColorStop(0, i % 2 === 0 ? biome.rim : biome.landAlt);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  // Tiny grass tufts / pebble speckles
  ctx.globalAlpha = 0.32;
  for (let i = 0; i < 65; i++) {
    const x = rand() * 256, y = rand() * 256;
    ctx.fillStyle = i % 3 === 0 ? biome.rim : biome.edge;
    ctx.beginPath();
    ctx.ellipse(x, y, 2.2 + rand() * 2, 1.3 + rand(), rand() * PI, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = T.SRGBColorSpace;
  TC.set(key, tex);
  return tex;
}

/** Clean architectural stone ballast texture (ultra-low visual noise so cargo pops!) */
export function getBallastTexture(baseHex = '#e8e2d5') {
  const key = 'ballastV2:' + baseHex;
  if (TC.has(key)) return TC.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  const rand = hash(4099);
  for (let i = 0; i < 90; i++) {
    const x = rand() * 128, y = rand() * 128, r = 1.4 + rand() * 2.2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(60,55,48,0.06)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = T.SRGBColorSpace;
  TC.set(key, tex);
  return tex;
}

/** Crisp yellow-and-black diagonal hazard stripe texture */
export function getHazardTexture() {
  if (TC.has('hazard')) return TC.get('hazard');
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffcb1f';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#242230';
  for (let i = -128; i < 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 15, 0);
    ctx.lineTo(i - 113, 128);
    ctx.lineTo(i - 128, 128);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  TC.set('hazard', tex);
  return tex;
}

export const mat = (c, rough = 0.52, flat = false) => {
  const k = `${c}:${rough}:${flat}`;
  if (!MC.has(k)) {
    MC.set(k, new T.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0.04, flatShading: flat }));
  }
  return MC.get(k);
};

export function add(g, ge, ma, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rz = 0, rx = 0) {
  const m = new T.Mesh(ge, ma);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz, 'YXZ');
  g.add(m);
  return m;
}

/** Upgraded 3D Cartoon materials: matte shadow-receiving terrain vs glossy toy-3D objects! */
export const turfVC = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.92,
  metalness: 0.0
});
// Modulate meadow vertices only. Track, trays and obstacles retain their own materials.
const meadowDetail = new T.TextureLoader().load(new URL('../../assets/ui/meadow-detail.webp', import.meta.url).href);
meadowDetail.wrapS = meadowDetail.wrapT = T.RepeatWrapping;
turfVC.onBeforeCompile = shader => {
  shader.uniforms.meadowDetail = { value: meadowDetail };
  shader.uniforms.meadowTint = { value: new T.Color('#83c74a') };
  shader.vertexShader = 'varying vec2 meadowUv;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nmeadowUv = position.xz * 0.27;'
  );
  shader.fragmentShader = 'uniform sampler2D meadowDetail;\nuniform vec3 meadowTint;\nvarying vec2 meadowUv;\n' + shader.fragmentShader.replace(
    '#include <color_fragment>',
    '#include <color_fragment>\nif (distance(vColor.rgb, meadowTint) < 0.01) diffuseColor.rgb *= 2.0 * texture2D(meadowDetail, meadowUv).r;'
  );
};
export const cartoonVC = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.34,
  metalness: 0.08
});
export const cargoVC = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.24,
  metalness: 0.14
});
/** Warm espresso-ink cartoon silhouette outline material */
export const outlineMat = new T.MeshBasicMaterial({
  color: '#2b1e33',
  side: T.BackSide
});

function makeSoftShadowTex() {
  return geo('shadowtex', () => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const gr = ctx.createRadialGradient(32, 32, 3, 32, 32, 32);
    gr.addColorStop(0, 'rgba(22, 18, 38, 0.76)');
    gr.addColorStop(0.52, 'rgba(22, 18, 38, 0.44)');
    gr.addColorStop(1, 'rgba(22, 18, 38, 0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  });
}

export const shmat = new T.MeshBasicMaterial({
  map: makeSoftShadowTex(),
  color: 0x2a203b,
  transparent: true,
  opacity: 0.48,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1
});

export function shadow(g, x, y, z, sx, sz) {
  return add(g, geo('sp', () => new T.PlaneGeometry(2, 2)), shmat, x, y, z, sx, sz, 1, 0, 0, -PI / 2);
}

/** Crisp floating 3D sprite badge (used for station counts & floating "+1" / "CRATE DONE!" popups) */
export function makeTextSprite(text, { bg = '#fff9ec', border = '#2b213a', color = '#2b213a', dot = null, fontSize = 52 } = {}) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 112;
  const ctx = c.getContext('2d');

  // Bold color-coded glossy pill badge (instant color + number recognition from across the screen!)
  const drawPill = (yOff, fill) => {
    ctx.beginPath();
    ctx.roundRect(16, 10 + yOff, 224, 84, 42);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  drawPill(8, 'rgba(24, 30, 48, 0.34)');
  drawPill(0, dot || bg);
  // Crisp top specular gloss band inside pill
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(24, 15, 208, 30, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fill();
  ctx.restore();
  // Clean white inner border + bold dark-navy outer outline for razor-sharp contrast
  ctx.beginPath();
  ctx.roundRect(16, 10, 224, 84, 42);
  ctx.lineWidth = 12;
  ctx.strokeStyle = border;
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.font = `400 ${Math.max(68, fontSize)}px "Luckiest Guy", "Lilita One", "Fredoka", ui-rounded, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 13;
  ctx.strokeStyle = '#181e30';
  ctx.strokeText(text, 128, 55);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, 128, 55);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const sm = new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new T.Sprite(sm);
  sp.renderOrder = 25;
  return sp;
}

export function mergeRigid(root, skip = new Set()) {
  const P = [], N = [], C = [];
  const m0 = new T.Matrix4(), m3 = new T.Matrix3(), vp = V(), vn = V();
  function visit(node, parent) {
    if (skip.has(node)) return;
    node.updateMatrix();
    const mx = parent.clone().multiply(node.matrix);
    if (node.isMesh && node.material !== shmat) {
      const geom = node.geometry;
      const pos = geom.getAttribute('position');
      const normal = geom.getAttribute('normal');
      const colors = geom.getAttribute('color');
      const ind = geom.index;
      const n = ind ? ind.count : pos.count;
      const col = node.material.color || { r: 1, g: 1, b: 1 };
      m3.getNormalMatrix(mx);
      for (let j = 0; j < n; j++) {
        const i = ind ? ind.getX(j) : j;
        vp.fromBufferAttribute(pos, i).applyMatrix4(mx);
        vn.fromBufferAttribute(normal, i).applyMatrix3(m3).normalize();
        P.push(vp.x, vp.y, vp.z);
        N.push(vn.x, vn.y, vn.z);
        C.push(
          col.r * (colors ? colors.getX(i) : 1),
          col.g * (colors ? colors.getY(i) : 1),
          col.b * (colors ? colors.getZ(i) : 1)
        );
      }
    }
    for (const c of node.children) visit(c, mx);
  }
  for (const c of root.children) visit(c, m0);
  const ge = new T.BufferGeometry();
  ge.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  ge.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  ge.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  ge.computeBoundingSphere();
  return ge;
}

const coordCache = new Map();
export function point(k) {
  let p = coordCache.get(k);
  if (!p) {
    p = String(k).split(',').map(Number);
    if (coordCache.size >= 8192) coordCache.clear();
    coordCache.set(k, p);
  }
  return p;
}

export function hash(seed) {
  let n = seed >>> 0;
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
}
