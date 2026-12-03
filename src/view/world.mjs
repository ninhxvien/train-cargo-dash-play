import {
  T, PI, TAU, BRIDGE_H, COLORS, NAMES, BIOMES,
  V, geo, box, cyl, sphere, rock, mat, add,
  turfVC, cartoonVC, cargoVC, shmat, shadow, mergeRigid, point,
  getHazardTexture
} from './materials.mjs';
import {
  getCargoGeometry, getCargoMaterial, buildLocomotive, getWagonGeometry, getWagonMaterial,
  buildStationCar, createStationShell, setStationShell, getArchedBridgeGeometry,
  getTurnoutElbowGeometry, getTurnoutStraightGeometry
} from './train-models.mjs';
import { CARGO_FLIGHT_SECONDS, VfxManager } from './cargo-vfx.mjs';
import { buildFilletedSpine, sampleSpine } from './train-spline.mjs';
import { isSecret } from '../engine/megastar.mjs';
import {
  clampVal, computeBigTargetCols, computeCameraLayout,
  computeClampedRange, applyDeadzoneAxis, stepDampedAxis,
  getBoosterOrthoOffset, applyBoosterOrthoOffset,
  VERTICAL_MAX_SPEED, BIG_MAX_SPEED, DEADZONE_FRACTION,
  ZOOM_SMOOTH_TIME, BOOSTER_ZOOM_TWEEN_SEC
} from './camera-math.mjs';
import {
  ANIM_SPEC, computeDeliveryFlight, computeShrinkDuration, stepTailPuffEmitter
} from './anim-spec.mjs';

export { T, COLORS, NAMES, point };

const TUNNEL_PAIR_COLORS = ['#ff3b52', '#14b8a6', '#ffcb1f', '#a855f7', '#38bdf8', '#ff8526'];
const arrowYaw = d => ({ E: 0, W: PI, N: PI / 2, S: -PI / 2 })[d] || 0;
const ELBOW_YAW = { 43: 0, 50: PI / 2, 49: PI, 41: -PI / 2 };

// Module-level reusable scratch objects to guarantee ZERO per-frame GC allocations on mobile!
const _tmpCol = new T.Color();
const _tmpWhite = new T.Color('#ffffff');
const _tmpFlash = new T.Color('#fff28a');
const _tmpPreviewTapCol = new T.Color('#8ef0ff');
const _tmpPreviewTouchCol = new T.Color('#ffe86b');
const _tmpPreviewCoastCol = new T.Color('#c6ffde');
const _tmpDim2 = new T.Vector2();
const _headPt = { x: 0, z: 0, h: 0, dx: 0, dz: 1, fade: 1 };
const _wagonPt = { x: 0, z: 0, h: 0, dx: 0, dz: 1, fade: 1 };
const _tailPt = { x: 0, z: 0, h: 0, dx: 0, dz: 1, fade: 1 };

let _previewDotTex = null;
function getPreviewDotTexture() {
  if (_previewDotTex) return _previewDotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.42, 'rgba(225,252,255,0.92)');
  g.addColorStop(0.72, 'rgba(130,235,255,0.42)');
  g.addColorStop(1.0, 'rgba(130,235,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  _previewDotTex = tex;
  return tex;
}

let _loveEmoteTex = null;
function getLoveEmoteTexture() {
  if (_loveEmoteTex) return _loveEmoteTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  // Warm cream rounded speech bubble with bottom-left tail (matches s_16.jpg / s_19.jpg!)
  ctx.fillStyle = '#fff9ea';
  ctx.strokeStyle = '#d6b682';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(14, 12, 100, 92, 26);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(28, 98);
  ctx.lineTo(14, 118);
  ctx.lineTo(48, 102);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cute purple snake head inside bubble
  ctx.fillStyle = '#8b3be8';
  ctx.strokeStyle = '#4b1a8a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(32, 30, 64, 54, 14);
  ctx.fill();
  ctx.stroke();
  // Open happy mouth
  ctx.fillStyle = '#4a145c';
  ctx.beginPath();
  ctx.roundRect(44, 62, 40, 14, 7);
  ctx.fill();
  // Two bright red hearts for eyes
  const drawHeart = (cx, cy, s) => {
    ctx.fillStyle = '#ff2d55';
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.7);
    ctx.bezierCurveTo(cx - s * 1.1, cy - s * 0.1, cx - s * 0.8, cy - s * 1.0, cx, cy - s * 0.35);
    ctx.bezierCurveTo(cx + s * 0.8, cy - s * 1.0, cx + s * 1.1, cy - s * 0.1, cx, cy + s * 0.7);
    ctx.fill();
  };
  drawHeart(50, 48, 12);
  drawHeart(78, 48, 12);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  _loveEmoteTex = tex;
  return tex;
}

let _flipArrowTex = null;
function getFlipArrowDiscTexture() {
  if (_flipArrowTex) return _flipArrowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  // Glowing lemon-yellow disc with warm golden rim
  const gr = ctx.createRadialGradient(54, 48, 8, 64, 64, 58);
  gr.addColorStop(0, '#fff7a8');
  gr.addColorStop(0.68, '#ffe03d');
  gr.addColorStop(1, '#ffb012');
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, TAU);
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ff8c0a';
  ctx.stroke();

  // Chunky crisp right-pointing (+X) orange-amber arrow (aligned with arrowYaw!)
  const drawArrow = (ox, oy, fill) => {
    ctx.beginPath();
    ctx.moveTo(26 + ox, 52 + oy);
    ctx.lineTo(66 + ox, 52 + oy);
    ctx.lineTo(66 + ox, 34 + oy);
    ctx.lineTo(104 + ox, 64 + oy);
    ctx.lineTo(66 + ox, 94 + oy);
    ctx.lineTo(66 + ox, 76 + oy);
    ctx.lineTo(26 + ox, 76 + oy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  drawArrow(0, 4, '#c45100');
  drawArrow(0, 0, '#ff7b14');

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  _flipArrowTex = tex;
  return tex;
}

const _wallNumTex = new Map();
function getWallNumberTexture(n) {
  const key = String(Math.max(0, n));
  if (_wallNumTex.has(key)) return _wallNumTex.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.font = '400 84px "Lilita One", "Fredoka", ui-rounded, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#623a2c';
  ctx.strokeText(key, 64, 68);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(key, 64, 64);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  _wallNumTex.set(key, tex);
  return tex;
}

const _curtainBadgeTex = new Map();
function getCurtainBadgeTexture(colorHex, n) {
  const key = `${colorHex}:${n}`;
  if (_curtainBadgeTex.has(key)) return _curtainBadgeTex.get(key);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');

  // Bold Snacky Dash style countdown numeral on left (e.g. "18" beside fruit orb — Level 84 & Level 90!)
  ctx.font = '400 76px "Lilita One", "Fredoka", ui-rounded, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#5e2c14';
  ctx.strokeText(String(n), 138, 68);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(n), 138, 64);

  // Glossy 3D fruit color orb on right
  const cx = 186, cy = 64, r = 30;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy + 4, r + 2, 0, TAU);
  ctx.fillStyle = 'rgba(72, 32, 10, 0.35)';
  ctx.fill();
  const gr = ctx.createRadialGradient(cx - 10, cy - 12, 4, cx, cy, r);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.28, colorHex);
  gr.addColorStop(1, colorHex);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#5e2c14';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx - 10, cy - 11, 9, 5, -0.5, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.fill();
  ctx.restore();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  _curtainBadgeTex.set(key, tex);
  return tex;
}

let _secretQTex = null;
function getSecretQuestionTexture() {
  if (_secretQTex) return _secretQTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.font = '400 96px "Lilita One", "Fredoka", ui-rounded, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#8a3400';
  ctx.strokeText('?', 64, 68);
  ctx.fillStyle = '#fff066';
  ctx.fillText('?', 64, 64);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  _secretQTex = tex;
  return tex;
}

function paths(l) {
  const graph = l.shapeAdj || l.adj;
  const lines = [], corners = {};
  const dirs = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
  for (const [k, des] of Object.entries(graph)) {
    const ds = Object.keys(des);
    if (ds.length !== 2) continue;
    const [a, b] = ds.map(d => dirs[d]);
    if (a[0] + b[0] === 0 && a[1] + b[1] === 0) continue;
    const [x, z] = point(k), r = 0.46;
    const A = [x + a[0] * r, z + a[1] * r];
    const B = [x + b[0] * r, z + b[1] * r];
    corners[k] = { [ds[0]]: A, [ds[1]]: B };
    let prev = A;
    for (let i = 1; i <= 6; i++) {
      const t = i / 6, u = 1 - t;
      const pt = [u * u * A[0] + 2 * u * t * x + t * t * B[0], u * u * A[1] + 2 * u * t * z + t * t * B[1]];
      lines.push([...prev, ...pt]);
      prev = pt;
    }
  }
  for (const [k, des] of Object.entries(graph)) {
    for (const [d, j] of Object.entries(des)) {
      if (k >= j) continue;
      const rev = { N: 'S', S: 'N', E: 'W', W: 'E' }[d];
      lines.push([...(corners[k]?.[d] || point(k).slice(0, 2)), ...(corners[j]?.[rev] || point(j).slice(0, 2))]);
    }
  }
  return lines.map(([x, z, X, Z]) => {
    const dx = X - x, dz = Z - z;
    return { x, z, dx, dz, dd: dx * dx + dz * dz || 1 };
  });
}

// Keep a visible green divider when neighboring cells are parallel, disconnected lanes.
function laneRadius(graph) {
  for (const [cell, exits] of Object.entries(graph)) {
    const [x,z,h] = point(cell);
    if (h) continue;
    if ((graph[(x+1)+','+z] && !exits.E) || (graph[x+','+(z+1)] && !exits.S)) return 0.43;
  }
  return 0.62;
}

function bakeRoadIndex(lines) {
  if (!lines.length) return;
  const ranges = lines.map(v => [
    Math.floor(Math.min(v.x, v.x + v.dx) - 2.15),
    Math.floor(Math.min(v.z, v.z + v.dz) - 2.15),
    Math.floor(Math.max(v.x, v.x + v.dx) + 2.15),
    Math.floor(Math.max(v.z, v.z + v.dz) + 2.15)
  ]);
  const minX = Math.min(...ranges.map(r => r[0]));
  const minZ = Math.min(...ranges.map(r => r[1]));
  const maxX = Math.max(...ranges.map(r => r[2]));
  const maxZ = Math.max(...ranges.map(r => r[3]));
  const width = maxX - minX + 1;
  const list = Array.from({ length: width * (maxZ - minZ + 1) }, () => []);
  ranges.forEach(([loX, loZ, hiX, hiZ], i) => {
    for (let x = loX; x <= hiX; x++) {
      for (let z = loZ; z <= hiZ; z++) list[(z - minZ) * width + x - minX].push(lines[i]);
    }
  });
  lines.idx = { minX, minZ, maxX, maxZ, width, list };
}

function near(lines, x, z) {
  let a = 1e6;
  const q = lines.idx;
  let arr = lines;
  if (q) {
    const X = Math.floor(x), Z = Math.floor(z);
    if (X < q.minX || X > q.maxX || Z < q.minZ || Z > q.maxZ) return 1e3;
    arr = q.list[(Z - q.minZ) * q.width + X - q.minX];
  }
  for (const v of arr) {
    const t = Math.max(0, Math.min(1, ((x - v.x) * v.dx + (z - v.z) * v.dz) / v.dd));
    const xx = x - v.x - v.dx * t, zz = z - v.z - v.dz * t;
    a = Math.min(a, xx * xx + zz * zz);
  }
  return Math.sqrt(a);
}

function turfMesh(lines, l, threshold, lo, hi, material, isMobile = false) {
  const area = l.width * l.height;
  const st = area > 850 ? 0.22 : (isMobile ? (area > 320 ? 0.18 : 0.155) : 0.135);
  const x0 = -3, z0 = -3;
  const nx = Math.round((l.width + 5) / st) + 1;
  const nz = Math.round((l.height + 5) / st) + 1;
  const vals = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      vals[j * nx + i] = (i === 0 || j === 0 || i === nx - 1 || j === nz - 1) ? -3 : near(lines, x0 + i * st, z0 + j * st) - threshold;
    }
  }
  const adj = new Map(), pos = new Map();
  const id = p => [Math.round(p[0] * 8192), Math.round(p[1] * 8192)].join(',');
  const link = (a, b) => {
    const A = id(a), B = id(b);
    if (A === B) return;
    pos.set(A, a); pos.set(B, b);
    if (!adj.has(A)) adj.set(A, new Set());
    if (!adj.has(B)) adj.set(B, new Set());
    adj.get(A).add(B); adj.get(B).add(A);
  };
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const k = j * nx + i;
      const vs = [vals[k], vals[k + 1], vals[k + nx + 1], vals[k + nx]];
      const x = x0 + i * st, z = z0 + j * st;
      const ps = [[x, z], [x + st, z], [x + st, z + st], [x, z + st]];
      const cuts = [];
      for (let e = 0; e < 4; e++) {
        const n = (e + 1) % 4;
        if ((vs[e] >= 0) === (vs[n] >= 0)) continue;
        const t = vs[e] / (vs[e] - vs[n]);
        cuts.push([ps[e][0] + t * (ps[n][0] - ps[e][0]), ps[e][1] + t * (ps[n][1] - ps[e][1])]);
      }
      if (cuts.length >= 2) link(cuts[0], cuts[1]);
      if (cuts.length === 4) link(cuts[2], cuts[3]);
    }
  }
  const loops = [];
  while (adj.size) {
    const start = adj.keys().next().value, loop = [];
    let cur = start;
    for (let k = 0; k < 48000; k++) {
      const ns = adj.get(cur);
      if (!ns || !ns.size) break;
      const nw = ns.values().next().value;
      ns.delete(nw); if (!ns.size) adj.delete(cur);
      adj.get(nw)?.delete(cur); if (adj.get(nw)?.size === 0) adj.delete(nw);
      loop.push(pos.get(cur));
      cur = nw;
      if (cur === start) break;
    }
    if (loop.length > 4) {
      const clean = loop.filter((p, i, a) => {
        const m = a[(i + a.length - 1) % a.length], n = a[(i + 1) % a.length];
        return Math.abs((p[0] - m[0]) * (n[1] - p[1]) - (p[1] - m[1]) * (n[0] - p[0])) > 1e-7;
      });
      if (clean.length >= 3) loops.push(clean.map(([x, z]) => new T.Vector2(x, -z)));
    }
  }
  const within = (p, s) => {
    let c = false;
    for (let i = 0, j = s.length - 1; i < s.length; j = i++) {
      const a = s[i], b = s[j];
      if (((a.y > p.y) !== (b.y > p.y)) && (p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x)) c = !c;
    }
    return c;
  };
  loops.sort((a, b) => Math.abs(T.ShapeUtils.area(b)) - Math.abs(T.ShapeUtils.area(a)));
  const objs = [];
  for (const po of loops) {
    const parent = objs.findLast(o => within(po[0], o.po));
    const depth = parent ? parent.depth + 1 : 0;
    let shape;
    if (depth % 2 === 0) { shape = new T.Shape(po); shape.closePath(); }
    else { const h = new T.Path(po); h.closePath(); parent.shape.holes.push(h); }
    objs.push({ po, shape, depth });
  }
  const ge = new T.ExtrudeGeometry(objs.filter(o => o.shape).map(o => o.shape), { depth: hi - lo, bevelEnabled: false, steps: 1, curveSegments: 3 });
  ge.rotateX(-PI / 2);
  const me = new T.Mesh(ge, material);
  me.position.y = lo;
  return me;
}

function batchStatic(root, owned) {
  root.updateMatrixWorld(true);
  const dst = new T.Group();
  const ge = mergeRigid(root);
  owned.push(ge);
  const mesh = new T.Mesh(ge, turfVC);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  dst.add(mesh);
  return dst;
}

// Continuous Whole-Run Corner-Filleted Snake Spine:
// Builds ONE unbroken Quadratic-Bezier-filleted track spine per moving run so the snake head
// and every trailing body segment glide smoothly around 90° bends with ZERO tile-boundary snaps!
function buildContinuousRunSpine(run) {
  const { cells, baseTrail } = run;
  const len = cells.length - 1;
  // Ordered from newest (destination of run) -> oldest (tail end)
  const keys = [];
  for (let i = len; i >= 0; i--) keys.push(cells[i]);
  if (baseTrail?.length > 1) {
    for (let i = 1; i < baseTrail.length; i++) keys.push(baseTrail[i]);
  }
  const spine = buildFilletedSpine(keys);
  // Map each logical cell index k ∈ [0..len] to its exact monotonic arc-length along the spine
  // (k = len is dist 0 at run destination; k = 0 is at the start of the run)
  const cellDists = new Float64Array(len + 1);
  cellDists[len] = 0;
  let cursor = 0;
  for (let k = len - 1; k >= 0; k--) {
    const [tx, tz] = point(cells[k]);
    const [nx, nz] = point(cells[k + 1]);
    const step = Math.hypot(tx - nx, tz - nz) > 1.45 ? 1.0 : Math.hypot(tx - nx, tz - nz);
    const minD = cursor + step * 0.55;
    const maxD = cursor + step * 1.35;
    const found = findNearestDist(spine, tx, tz, minD, maxD);
    cursor = Math.max(cursor + 0.05, found);
    cellDists[k] = cursor;
  }
  return { id: run.id, len, spine, cellDists };
}

function buildLiveTrainSampler(state, frame, cache) {
  const shrink = state.boosters?.shrink > 0;
  const spacing = shrink ? 0.56 : 0.74;
  const moving = !!(frame && frame.moving);

  if (moving && frame.run?.cells && frame.runProgress != null) {
    if (!cache.run || cache.run.id !== frame.run.id) {
      cache.run = buildContinuousRunSpine(frame.run);
    }
    const { len, spine, cellDists } = cache.run;
    const prog = Math.max(0, Math.min(len, frame.runProgress));
    const k = Math.min(len - 1, Math.floor(prog));
    const frac = prog - k;
    const sHead = cellDists[k] + (cellDists[k + 1] - cellDists[k]) * frac;
    return {
      head: () => sampleSpine(spine, sHead, _headPt),
      wagon: i => sampleSpine(spine, sHead + (i + 1) * spacing, _wagonPt),
      tailEnd: n => sampleSpine(spine, sHead + n * spacing + 0.18, _tailPt)
    };
  }

  if (!moving) {
    const trail = state.trail?.length ? state.trail : [state.pos];
    const sig = trail.join('|');
    if (cache.idleSig !== sig) {
      cache.idleSig = sig;
      cache.idleSpine = buildFilletedSpine(trail);
    }
    const spine = cache.idleSpine;
    return {
      head: () => sampleSpine(spine, 0, _headPt),
      wagon: i => sampleSpine(spine, (i + 1) * spacing, _wagonPt),
      tailEnd: n => sampleSpine(spine, n * spacing + 0.18, _tailPt)
    };
  }

  // Cached single-cell continuous drag / tunnel / undo spine (pre-fillets upcoming 90° bends with ZERO GC!)
  const afterPos = frame.afterPos || frame.after?.pos || '';
  const hasAfter = !!(afterPos && afterPos !== frame.to.pos);
  const fromTrail = frame.from?.trail?.length ? frame.from.trail : [frame.from.pos];
  const stepSig = `${afterPos}|${frame.to.pos}|${frame.from.pos}|${fromTrail.length}|${fromTrail[1] || ''}`;
  if (cache.stepSig !== stepSig) {
    const keys = [];
    if (hasAfter) keys.push(afterPos);
    keys.push(frame.to.pos);
    for (const k of fromTrail) keys.push(k);
    const spine = buildFilletedSpine(keys);
    const pTo = point(frame.to.pos);
    const pFrom = point(frame.from.pos);
    const dAfterTo = hasAfter ? (Math.hypot(point(afterPos)[0] - pTo[0], point(afterPos)[1] - pTo[1]) > 1.45 ? 1.0 : Math.hypot(point(afterPos)[0] - pTo[0], point(afterPos)[1] - pTo[1])) : 0;
    const stepDist = Math.hypot(pTo[0] - pFrom[0], pTo[1] - pFrom[1]) > 1.45 ? 1.0 : Math.hypot(pTo[0] - pFrom[0], pTo[1] - pFrom[1]);
    const sTo = hasAfter ? findNearestDist(spine, pTo[0], pTo[1], 0, dAfterTo + 0.5) : 0;
    const sFrom = findNearestDist(spine, pFrom[0], pFrom[1], sTo, sTo + stepDist + 0.5);
    cache.stepSig = stepSig;
    cache.stepSpine = spine;
    cache.stepFrom = sFrom;
    cache.stepTo = sTo;
  }
  const spine = cache.stepSpine;
  const sHead = cache.stepFrom + (cache.stepTo - cache.stepFrom) * frame.t;

  return {
    head: () => sampleSpine(spine, sHead, _headPt),
    wagon: i => sampleSpine(spine, sHead + (i + 1) * spacing, _wagonPt),
    tailEnd: n => sampleSpine(spine, sHead + n * spacing + 0.18, _tailPt)
  };
}

function findNearestDist(spine, tx, tz, minD, maxD) {
  let bestD = minD, bestErr = Infinity;
  for (const pt of spine) {
    if (pt.dist < minD - 0.1 || pt.dist > maxD + 0.1) continue;
    const err = Math.hypot(pt.x - tx, pt.z - tz);
    if (err < bestErr) { bestErr = err; bestD = pt.dist; }
  }
  return bestD;
}

let _headBeamTex = null;
function getHeadlightBeamTexture() {
  if (_headBeamTex) return _headBeamTex;
  const w = 128, h = 256;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    // v = 0 at locomotive nose -> v = 1 at far tip
    const v = y / (h - 1);
    // Smooth ramp-in right at the lamp lens, silky quadratic-exponential fade to 0 at tip
    const rampIn = Math.min(1, v / 0.07);
    const lenFade = rampIn * Math.pow(1 - v, 1.85);
    // Beam softens slightly wider as it travels down the track
    const sigma = 0.25 + v * 0.14;
    for (let x = 0; x < w; x++) {
      const nx = (x / (w - 1) - 0.5) * 2; // -1..+1 across rail width
      const edgeWindow = Math.pow(Math.max(0, 1 - nx * nx), 1.35);
      const core = Math.exp(-(nx * nx) / (2 * 0.14 * 0.14)) * Math.pow(1 - v, 2.6);
      const body = Math.exp(-(nx * nx) / (2 * sigma * sigma));
      const a = Math.min(1, (body * 0.72 + core * 0.58) * lenFade * edgeWindow);
      const idx = (y * w + x) * 4;
      // Warm white-cream core transitioning to rich golden amber glow
      d[idx]     = 255;
      d[idx + 1] = Math.round(218 + 34 * Math.min(1, core + (1 - v) * 0.35));
      d[idx + 2] = Math.round(115 + 125 * Math.min(1, core * 1.15));
      d[idx + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  _headBeamTex = new T.CanvasTexture(cv);
  _headBeamTex.wrapS = T.ClampToEdgeWrapping;
  _headBeamTex.wrapT = T.ClampToEdgeWrapping;
  return _headBeamTex;
}

function createHeadlightBeamRibbon(segs = 20) {
  const geoR = new T.BufferGeometry();
  const verts = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const indices = [];
  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    uvs[i * 4 + 0] = 0; uvs[i * 4 + 1] = v;
    uvs[i * 4 + 2] = 1; uvs[i * 4 + 3] = v;
    if (i < segs) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }
  geoR.setAttribute('position', new T.BufferAttribute(verts, 3));
  geoR.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  geoR.setIndex(indices);
  const matR = new T.MeshBasicMaterial({
    map: getHeadlightBeamTexture(),
    color: '#fff6d1',
    transparent: true,
    opacity: 0.9,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide
  });
  const mesh = new T.Mesh(geoR, matR);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.userData = { segs, verts };
  return mesh;
}

let _trackGlowTex = null;
function getTrackGlowTexture() {
  if (_trackGlowTex) return _trackGlowTex;
  const w = 128, h = 16;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let x = 0; x < w; x++) {
    const nx = (x / (w - 1) - 0.5) * 2; // -1..+1 across track trench
    // Soft warm glow across the sleepers + subtle twin bright peaks right over the two steel rails (nx ~ ±0.38)
    const bed = Math.exp(-(nx * nx) / (2 * 0.44 * 0.44)) * 0.62;
    const railL = Math.exp(-Math.pow((nx + 0.36) / 0.11, 2)) * 0.52;
    const railR = Math.exp(-Math.pow((nx - 0.36) / 0.11, 2)) * 0.52;
    const edge = Math.pow(Math.max(0, 1 - nx * nx), 1.4);
    const a = Math.min(1, (bed + railL + railR) * edge);
    const railBoost = Math.min(1, railL + railR);
    for (let y = 0; y < h; y++) {
      const idx = (y * w + x) * 4;
      d[idx]     = 255;
      d[idx + 1] = Math.round(205 + 42 * railBoost);
      d[idx + 2] = Math.round(118 + 92 * railBoost);
      d[idx + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  _trackGlowTex = new T.CanvasTexture(cv);
  _trackGlowTex.wrapS = T.ClampToEdgeWrapping;
  _trackGlowTex.wrapT = T.ClampToEdgeWrapping;
  return _trackGlowTex;
}

/**
 * Builds a single merged warm light-bed strip along 100% of the railway track in Night Mode
 * so every rail, sleeper, and bend glows crisply against the dark winter backdrop!
 */
function createFullTrackGlowMesh(lines) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const halfW = 0.50;
  const y = 0.052;
  let vi = 0;

  for (const seg of lines) {
    const len = Math.sqrt(seg.dd);
    if (len < 0.03) continue;
    const ux = seg.dx / len, uz = seg.dz / len;
    const rx = -uz * halfW, rz = ux * halfW;
    // Slight overlap at ends (0.045) so mitered corners blend seamlessly with zero gaps!
    const ax = seg.x - ux * 0.045, az = seg.z - uz * 0.045;
    const bx = seg.x + seg.dx + ux * 0.045, bz = seg.z + seg.dz + uz * 0.045;

    positions.push(
      ax - rx, y, az - rz,
      ax + rx, y, az + rz,
      bx - rx, y, bz - rz,
      bx + rx, y, bz + rz
    );
    uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
    indices.push(vi, vi + 2, vi + 1, vi + 1, vi + 2, vi + 3);
    vi += 4;
  }

  const geoG = new T.BufferGeometry();
  geoG.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geoG.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geoG.setIndex(indices);
  const matG = new T.MeshBasicMaterial({
    map: getTrackGlowTexture(),
    color: '#ffe8a8',
    transparent: true,
    opacity: 0.44,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide
  });
  const mesh = new T.Mesh(geoG, matG);
  mesh.renderOrder = 3;
  return mesh;
}

export class RailwayWorld {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance', depth: true, stencil: false });
    if (!gl) throw new Error('WebGL2 unavailable');
    const ex = gl.getExtension('WEBGL_debug_renderer_info');
    const driver = ex ? String(gl.getParameter(ex.UNMASKED_RENDERER_WEBGL)) : '';
    this.soft = /SwiftShader|llvmpipe|software/i.test(driver);
    this.isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    this.renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: !this.soft, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    // Cap mobile DPR at 1.5x (cuts mobile fragment shader fill-rate by ~44% while staying razor-sharp!)
    this.dpr = this.soft ? 1.0 : Math.min(this.isMobile ? 1.5 : 2.0, devicePixelRatio || 1);
    this._dprSteppedDown = false;
    this._slowFrameStreak = 0;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    // On-demand shadow updates + 512px PCF on mobile (cuts mobile shadow fill-rate ~75% & idle shadow cost 100%!)
    this.renderer.shadowMap.enabled = !this.soft;
    this.renderer.shadowMap.type = this.isMobile ? T.PCFShadowMap : T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    // Recover gracefully if iOS Safari / Android Chrome evicts the WebGL context while backgrounded
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); }, false);
    canvas.addEventListener('webglcontextrestored', () => { this.fit(); this.renderer.shadowMap.needsUpdate = true; }, false);

    this.scene = new T.Scene();
    this.camera = new T.OrthographicCamera(-5, 5, 8, -8, 4, 70);
    this.clock = 0;
    this.dirty = true;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Dramatic sunlit 3D cartoon lighting (switched dynamically between Day & Midnight Express!)
    const hemi = new T.HemisphereLight('#fff8eb', '#455978', 0.96);
    const key = new T.DirectionalLight('#fff2d4', 2.35);
    key.castShadow = true;
    const shadowSize = this.soft ? 512 : (this.isMobile ? 1024 : 2048);
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.bias = -0.0012;
    key.shadow.normalBias = 0.065;
    key.shadow.camera.near = 6;
    key.shadow.camera.far = 58;
    this.hemiLight = hemi;
    this.sunLight = key;
    this.sunTarget = new T.Object3D();
    this.scene.add(this.sunTarget);
    key.target = this.sunTarget;

    const rim = new T.DirectionalLight('#b5dcff', 0.58);
    rim.position.set(12, 9, -11);
    this.rimLight = rim;
    this.scene.add(hemi, key, rim);

    // Dynamic moving Locomotive Headlight + Station Lantern PointLights (activated in Night Mode!)
    this.headLight = new T.PointLight('#ffe082', 0, 8.5, 1.5);
    this.scene.add(this.headLight);
    this.nightLights = [];
    this.forceNight = new URLSearchParams(location.search).get('night') === '1';

    this.world = new T.Group();
    this.scene.add(this.world);
    this.vfx = new VfxManager(this.world);

    this.segs = [];
    this.crates = {};
    this.items = {};
    this.staticGeos = [];
    this.transientMaterials = [];
    this.pickRings = [];
    this.dummy = new T.Object3D();
    this.camBase = V();
    this.shakeT = 0;
    this.shakeAmp = 0;
    this.steamTimer = 0;
    this.starSparkTimer = 0;
    this.wheelAngle = 0;
    this.launchT = 0;
    this.brakeT = 0;
    this.brakePower = 1;
    this.shrinkVisScale = 1.0;
    this.moveStretch = 0;
    this.bumpAnim = null;
    this.losePreview = null;
    this.loveEmoteT = 0;
    if (this.snipFlashBatch) this.snipFlashBatch.count = 0;
    if (this.dizzyStars) this.dizzyStars.visible = false;
    if (this.loveEmote) this.loveEmote.visible = false;
    this.swipePickups = 0;
    this.swipeSplashes = 0;
    this.magnetPullIdx = 0;
    this.magnetPullClock = -1;
    this.tailPuffTracker = { lastPos: null, lastSig: null, accum: 0 };
    this.liveTrail = []; // Persistent 60fps snake-smooth breadcrumb path for zero-jitter wagon flow!
    this.biome = BIOMES[0];
    this.renderer.setClearColor('#88d656');
  }

  release() {
    if (this.backdrop) {
      this.scene.remove(this.backdrop);
      this.backdrop = null;
    }
    if (this.texturedStatic) {
      this.scene.remove(this.texturedStatic);
      this.texturedStatic = null;
    }
    for (const nl of (this.nightLights || [])) this.scene.remove(nl);
    this.nightLights = [];
    this.vfx.clear();
    this.clearPickHighlights();
    this.world.traverse(m => { if (m.isInstancedMesh) m.dispose(); });
    while (this.world.children.length) this.world.remove(this.world.children[0]);
    for (const ge of this.staticGeos) ge.dispose();
    this.staticGeos = [];
    for (const m of this.transientMaterials) m.dispose();
    this.transientMaterials = [];
    this.segs = [];
    this.crates = {};
    this.items = {};
    this.liveItems = [];
    this.secretCells = new Set();
    this.secretMeshes = {};
    this.dragRing = null;
    this.magnetRing = null;
    this.snipFlashBatch = null;
    this.snipFlashMat = null;
    this.dizzyStars = null;
    this.loveEmote = null;
    this.loveEmoteT = 0;
    this.collisionBand = null;
    this.losePreview = null;
    this.tailPuffTracker = { lastPos: null, lastSig: null, accum: 0 };
    this._beamSig = null;
  }

  setup(l, idx, s) {
    if (this.l?.sourceId === l.sourceId && this.head && this.wagonBatch) {
      this.l = l;
      this.resetBoard(s);
      return;
    }
    this.release();
    this.l = l;
    this.idx = idx;
    this.waveAt = -10;
    this.waveIndex = s.wave;
    this.pickupBounce = 0;
    this.blockT = 0;
    this.shakeT = 0;
    this.idleTime = 0;
    this.judgyT = 0;
    this.dustTimer = 0;
    this.deliverAimYaw = null;
    this.deliverHoldUntil = -1;
    this.spitRecoil = 0;
    this._spineCache = { run: null, idleSig: '', idleSpine: null };

    const th = this.forceNight ? BIOMES[3] : { ...BIOMES[0], land:'#83c647', rim:'#c2e67c', dark:'#4e732e', edge:'#95c052', road:'#494951' };
    this.biome = th;
    this.isNight = !!th.night;
    const world = this.world;
    const solid = new T.Group();
    const textured = new T.Group();
    const lines = paths(l);

    // Configure Sunlit Clay-Diorama Daylight vs Cozy Twilight lighting
    if (this.isNight) {
      this.hemiLight.color.set('#7aa2e3');
      this.hemiLight.groundColor.set('#222e4f');
      this.hemiLight.intensity = 0.72;
      this.sunLight.color.set('#b8d4ff');
      this.sunLight.intensity = 1.05;
      this.rimLight.color.set('#93c5fd');
      this.rimLight.intensity = 0.55;
      this.headLight.intensity = 7.5;
      cargoVC.emissive.set('#2e2820');
      cargoVC.emissiveIntensity = 0.45;
      cartoonVC.emissive.set('#1a1c28');
      cartoonVC.emissiveIntensity = 0.30;
    } else {
      // Bright airy Nintendo/Apple-Arcade studio daylight — soft shadows, vivid clean colors!
      this.hemiLight.color.set('#ffffff');
      this.hemiLight.groundColor.set('#7a8fa6');
      this.hemiLight.intensity = 1.18;
      this.sunLight.color.set('#fff6e0');
      this.sunLight.intensity = 1.95;
      this.rimLight.color.set('#cce6ff');
      this.rimLight.intensity = 0.68;
      this.headLight.intensity = 0;
      cargoVC.emissive.set('#000000');
      cargoVC.emissiveIntensity = 0;
      cartoonVC.emissive.set('#000000');
      cartoonVC.emissiveIntensity = 0;
    }

    if (l.initialTail?.length) {
      let [x, z] = point(l.start);
      for (const p of l.initialTail) {
        const [u, v] = point(p);
        const dx = u - x, dz = v - z;
        lines.push({ x, z, dx, dz, dd: dx * dx + dz * dz || 1 });
        x = u; z = v;
      }
    }

    bakeRoadIndex(lines);
    this.renderer.setClearColor(th.land);

    // Seamless meadow surround (matches turfMesh top layer so zero seam at angled camera!)
    const surroundMat = mat(th.land, 0.88);
    add(solid, box(160, 0.03, 160, 0.004), surroundMat, l.width / 2, -0.10, l.height / 2);

    const ballastMat = new T.MeshBasicMaterial({ color: th.road, toneMapped: false });
    this.transientMaterials.push(ballastMat);
    add(textured, box(l.width + 4.2, 0.08, l.height + 4.2, 0.035), ballastMat, l.width / 2 - 0.5, -0.045, l.height / 2 - 0.5);

    const min = -2.04, maxX = l.width + 1.12, maxZ = l.height + 1.12;
    for (const [x, z, w, d] of [
      [min - 40, l.height / 2, 80, 180], [maxX + 40, l.height / 2, 80, 180],
      [l.width / 2, min - 40, 180, 80], [l.width / 2, maxZ + 40, 180, 80]
    ]) add(solid, box(w, 0.035, d, 0.009), surroundMat, x, 0.212, z);

    const radius = laneRadius(l.shapeAdj || l.adj);
    for (const [r, y0, y1, color] of [
      [radius, -0.014, 0.095, th.dark],
      [radius + 0.055, 0.098, 0.175, th.rim],
      [radius + 0.165, 0.178, 0.225, th.rim],
      [radius + 0.235, 0.228, 0.244, th.edge],
      [radius + 0.29, 0.246, 0.268, th.land]
    ]) {
      const layer = turfMesh(lines, l, r, y0, y1, mat(color, 0.88), this.isMobile);
      this.staticGeos.push(layer.geometry);
      solid.add(layer);
    }
    for (const cell of l.stop) {
      if (l.targets[cell]) continue;
      const [x,z] = point(cell);
      add(solid, box(0.28, 0.022, 0.28, 0.024), mat('#393842'), x, 0.024, z);
    }

    // Freight Stations & Loading Cars (Docks) + Live 3D Floating Counter Badges
    const used = [];
    for (const [k, target] of Object.entries(l.targets)) {
      const [x, z] = point(k);
      const [anchorX, anchorZ] = target.marker;
      const dx = anchorX - x, dz = anchorZ - z;
      const length = Math.hypot(dx,dz) || 1;
      const outwardX = dx / length, outwardZ = dz / length;
      const otherMarkers = Object.values(l.targets).filter(t => t !== target);
      // A tray can expand into the grass only when its footprint clears other paths and trays.
      const clear = distance => {
        const cx = anchorX + outwardX * distance, cz = anchorZ + outwardZ * distance;
        return near(lines,cx,cz) >= 1.65 && otherMarkers.every(t => Math.hypot(cx-t.marker[0],cz-t.marker[1]) >= 3.4);
      };
      const extended = clear(.85) && clear(1.45);
      const offset = extended ? 1.38 : 0;
      const mx = anchorX + outwardX * offset, mz = anchorZ + outwardZ * offset;
      const pt = { x: mx, z: mz, dx, dz };
      const groups = {};
      const root = new T.Group();
      const size = extended ? 1.88 : 1.12;
      root.position.set(mx, 0, mz);
      root.scale.setScalar(size);
      root.rotation.y = Math.atan2(-dx, -dz);
      root.userData.noCastShadow = true;
      world.add(root);
      shadow(solid, mx, 0.272, mz + 0.08, size * 0.96, size * 1.06);
      add(solid, box(size*1.48, 0.18, size*1.56, 0.12), mat(th.rim), mx, 0.24, mz, 1,1,1,root.rotation.y);
      if (extended) {
        add(solid, box(0.92, 0.05, length + offset * 0.55, 0.03), mat(th.road), (x + mx) / 2 - outwardX * 0.14, 0.022, (z + mz) / 2 - outwardZ * 0.14, 1, 1, 1, root.rotation.y);
      }

      const stack = new T.Group();
      root.add(stack);
      for (let i = 0; i < 2; i++) {
        const shell = createStationShell();
        shell.visible = false;
        stack.add(shell);
      }

      for (const k2 of new Set([...target.order.map(x => x.kind), ...(l.fruitKinds || [])])) {
        if (!k2) continue;
        const car = buildStationCar(k2);
        groups[k2] = car;
        car.visible = false;
        root.add(car);
      }

      // Color-Matched Twin Vertical Shutter Doors on Closed Crates (exact match to Level 84 & Level 90!)
      const closed = new T.Group();
      root.add(closed);
      const shutterRimMat = new T.MeshStandardMaterial({ color: '#ff6699', roughness: 0.42, metalness: 0.05 });
      const shutterDoorMat = new T.MeshStandardMaterial({ color: '#ff85b3', roughness: 0.34, metalness: 0.04 });
      const shutterInsetMat = new T.MeshStandardMaterial({ color: '#ffa8c8', roughness: 0.30, metalness: 0.04 });
      this.transientMaterials.push(shutterRimMat, shutterDoorMat, shutterInsetMat);
      // Colored outer crate body matching the crate stack underneath
      add(closed, box(1.06, 0.34, 1.06, 0.08), shutterRimMat, 0, 0.43, 0);
      add(closed, box(0.94, 0.08, 0.94, 0.02), mat('#3a2c38', 0.8), 0, 0.58, 0);
      // Left & right vertical sliding shutter doors with crisp center seam
      const leftDoor = new T.Group();
      leftDoor.position.set(-0.225, 0.62, 0);
      add(leftDoor, box(0.43, 0.11, 0.88, 0.035), shutterDoorMat, 0, 0, 0);
      add(leftDoor, box(0.28, 0.035, 0.72, 0.018), shutterInsetMat, 0, 0.055, 0);
      closed.add(leftDoor);
      const rightDoor = new T.Group();
      rightDoor.position.set(0.225, 0.62, 0);
      add(rightDoor, box(0.43, 0.11, 0.88, 0.035), shutterDoorMat, 0, 0, 0);
      add(rightDoor, box(0.28, 0.035, 0.72, 0.018), shutterInsetMat, 0, 0.055, 0);
      closed.add(rightDoor);
      closed.visible = false;

      // Warm slatted wooden base pallet revealed when all crates on a dock are completed (Video A 00:44!)
      const pallet = new T.Group();
      root.add(pallet);
      add(pallet, box(0.96, 0.08, 0.96, 0.03), mat('#c27a32', 0.62), 0, 0.25, 0);
      for (let pi = 0; pi < 5; pi++) {
        add(pallet, box(0.15, 0.04, 0.86, 0.012), mat(pi % 2 ? '#e3a552' : '#d6903c', 0.55), -0.34 + pi * 0.17, 0.30, 0);
      }
      pallet.visible = false;

      // Track-side loading reticle painted flush on the charcoal road (glows bright orange when snake carries matching fruit!)
      const badge = new T.Group();
      badge.position.set(x, 0.026, z);
      world.add(badge);
      const retMat = new T.MeshBasicMaterial({ color: '#34333d', transparent: true, opacity: 0.82, toneMapped: false });
      this.transientMaterials.push(retMat);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          add(badge, box(0.20, 0.018, 0.075, 0.012), retMat, sx * 0.20, 0.004, sz * 0.26);
          add(badge, box(0.075, 0.018, 0.20, 0.012), retMat, sx * 0.26, 0.004, sz * 0.20);
        }
      }
      const marker = add(badge, box(0.12, 0.018, 0.12, 0.02), retMat, 0, 0.004, 0);

      this.crates[k] = {
        root, groups, stack, marker, badge, closed, pallet, retMat,
        shutterRimMat, shutterDoorMat, shutterInsetMat, leftDoor, rightDoor, shutterPopT: 0, wasClosed: false, canDeliver: false,
        arrivals: new Float64Array(9), order: -1, shown: 0,
        g: null, loc: pt, remain: target.order[0]?.n || 0, stamp: -9, enter: -9, leave: -9, popped: true, popColor: '#ffcb1f'
      };
      // In Night Mode, add a cozy warm lantern PointLight illuminating each freight station & nearby track!
      if (this.isNight && this.nightLights.length < 4) {
        const sl = new T.PointLight('#ffd166', 6.0, 6.8, 1.5);
        sl.position.set(mx, 1.85, mz);
        this.scene.add(sl);
        this.nightLights.push(sl);
      }
      used.push([mx-size*.83,mz-size*.90], [mx+size*.83,mz+size*.90]);
    }

    // Curved Arched 3D Overpass Bridges & Hydraulic Switch Bridges (full smooth ramps!)
    this.switchBursts = {};
    this.switchBridges = {};
    this.turnoutMeshes = {};
    for (const [k, a] of Object.entries(l.bridges || {})) {
      const [x, z] = point(k);
      const dynamic = Object.hasOwn(l.switchyard?.bridges || {}, k);
      const g = new T.Group();
      world.add(g);
      g.position.set(x, 0, z);
      g.rotation.y = a === 'EW' ? PI / 2 : 0;

      const brMesh = new T.Mesh(getArchedBridgeGeometry(dynamic), cartoonVC);
      if (radius < 0.55) brMesh.scale.x = 0.80;
      brMesh.castShadow = true;
      brMesh.receiveShadow = true;
      g.add(brMesh);
      shadow(solid, x, 0.022, z, a === 'EW' ? 1.18 : 0.62, a === 'EW' ? 0.62 : 1.18);

      if (dynamic) {
        this.switchBridges[k] = { group: g, open: false, y: -BRIDGE_H * 1.15 };
        // Grounded hydraulic bridge base cradle visible in BridgeDownStop state (matches TileCov_Bridge_Switching_LR!)
        const downBase = new T.Group();
        downBase.position.set(x, 0, z);
        downBase.rotation.y = a === 'EW' ? PI / 2 : 0;
        if (radius < 0.55) downBase.scale.x = 0.80;
        const railDarkMat = mat('#d95500', 0.50);
        const railGoldMat = mat('#ffcf2e', 0.34);
        for (const sx of [-0.56, 0.56]) {
          // Grounded hydraulic side rail housings seated flush along grass curbs
          add(downBase, box(0.16, 0.14, 2.08, 0.03), railDarkMat, sx, 0.08, 0);
          add(downBase, box(0.11, 0.04, 1.98, 0.015), railGoldMat, sx, 0.16, 0);
          for (const sz of [-0.98, 0.98]) {
            add(downBase, box(0.24, 0.17, 0.24, 0.03), railDarkMat, sx * 1.03, 0.09, sz);
            add(downBase, box(0.18, 0.04, 0.18, 0.015), railGoldMat, sx * 1.03, 0.185, sz);
          }
        }
        // Crisp StopPoint center indicator square on road surface (matches BridgeDownStop!)
        add(downBase, box(0.46, 0.024, 0.46, 0.03), railGoldMat, 0, 0.020, 0);
        add(downBase, box(0.32, 0.028, 0.32, 0.024), mat('#393842', 0.65), 0, 0.024, 0);
        solid.add(downBase);
      }
    }

    // Track Switch Crosswalk Triggers (5-stripe road pad) & Roadside Universal V-Lever Switch Boxes (matches SwitchUniversal_7863!)
    this.switchVisuals = [];
    const rawSwitches = l.source?.overlays?.switches || [];
    const triggerPorts = {};
    for (const sw of rawSwitches) {
      const sk = `${sw.x},${l.height - 1 - sw.y}`;
      if (sw.form === 'trigger') {
        triggerPorts[sk] = sw.ports || 'EW';
      } else if (sw.form === 'visual') {
        const [vx, vz] = point(sk);
        const vg = new T.Group();
        vg.position.set(vx, 0.24, vz);
        world.add(vg);
        // Chunky chamfered octagonal orange switch housing (matches SwitchUniversal_7863!)
        add(vg, cyl(0.46, 0.52, 0.18, 8), mat('#d95b00', 0.48), 0, 0.09, 0, 1, 1, 1, PI / 8);
        add(vg, cyl(0.39, 0.44, 0.16, 8), mat('#ff8b14', 0.36), 0, 0.23, 0, 1, 1, 1, PI / 8);
        add(vg, box(0.48, 0.10, 0.34, 0.04), mat('#e06400', 0.46), 0, 0.33, 0);
        // Iconic twin-pronged V-shaped yellow toggle lever pivoting left <-> right!
        const paddle = new T.Group();
        paddle.position.set(0, 0.36, 0);
        add(paddle, cyl(0.11, 0.12, 0.14, 10), mat('#c24e00', 0.45), 0, 0.04, 0, 1, 1, 1, 0, PI / 2, 0);
        const armMat = mat('#ffe14d', 0.24);
        const tipMat = mat('#fff8c4', 0.18);
        for (const side of [-1, 1]) {
          const arm = new T.Group();
          arm.rotation.z = side * 0.56;
          add(arm, box(0.12, 0.34, 0.18, 0.03), armMat, 0, 0.17, 0);
          add(arm, box(0.14, 0.08, 0.20, 0.025), tipMat, 0, 0.34, 0);
          paddle.add(arm);
        }
        paddle.rotation.z = -0.26;
        vg.add(paddle);
        shadow(solid, vx, 0.262, vz + 0.05, 0.58, 0.52);
        this.switchVisuals.push({ g: vg, paddle, targetTilt: -0.26, popT: 0 });
      }
    }
    for (const k of Object.keys(l.switchyard?.trigger || {})) {
      const [x, z] = point(k);
      const ports = triggerPorts[k] || 'EW';
      const g = new T.Group();
      g.position.set(x, 0.028, z);
      g.rotation.y = ports === 'NS' ? PI / 2 : 0;
      world.add(g);
      const stripeMat = new T.MeshBasicMaterial({ color: '#d8dae2', toneMapped: false });
      this.transientMaterials.push(stripeMat);
      // 5 crisp parallel crosswalk bars across the dark lane
      for (let si = -2; si <= 2; si++) {
        add(g, box(0.62, 0.022, 0.10, 0.012), stripeMat, 0, 0.006, si * 0.175);
      }
      this.switchBursts[k] = { g, mat: stripeMat, active: false, pulseT: 0 };
    }

    // Grounded Inverted-U Half-Pipe Orange Turnouts (Aiguillage — matches TileCov_Path_Turnout_* / Tube_90 / Tube_Straight!)
    const turnoutElbowGeo = getTurnoutElbowGeometry();
    const turnoutStraightGeo = getTurnoutStraightGeometry();

    for (const [k, spec] of Object.entries(l.switchyard?.turnout || {})) {
      const [x, z] = point(k);
      const g = new T.Group();
      g.position.set(x, 0, z);
      world.add(g);

      const rotGroup = new T.Group();
      g.add(rotGroup);

      // Curved 90° inverted-U orange arch connecting local +X (E) <-> +Z (S) (tileType 43)
      const elbow = new T.Mesh(turnoutElbowGeo, cartoonVC);
      elbow.castShadow = true;
      elbow.receiveShadow = true;
      rotGroup.add(elbow);

      // Straight inverted-U orange half-pipe arch connecting N <-> S (tileType 40/42) or E <-> W
      const straight = new T.Mesh(turnoutStraightGeo, cartoonVC);
      straight.castShadow = true;
      straight.receiveShadow = true;
      straight.visible = false;
      rotGroup.add(straight);

      const straightYaw = (spec.ports && !spec.ports.includes('N') && !spec.ports.includes('S')) ? PI / 2 : 0;
      const initType = spec.routes[0];
      const isInitElbow = Object.hasOwn(ELBOW_YAW, initType);
      elbow.visible = isInitElbow;
      straight.visible = !isInitElbow;
      const initYaw = isInitElbow ? ELBOW_YAW[initType] : straightYaw;
      rotGroup.rotation.y = initYaw;
      shadow(solid, x, 0.024, z + 0.04, 0.72, 0.72);

      this.turnoutMeshes[k] = {
        g, o: rotGroup, elbow, straight, routes: spec.routes, straightYaw,
        curPos: 0, targetYaw: initYaw, popT: 0
      };
    }

    // One-Way Gates: Fixed Wooden Twin-Flap Gates (FixedArrow) vs Orange Circular Arrow Posts (FlippingArrow)!
    this.arrowSlots = {};
    this.starMeshes = {};
    const rawArrowFixed = {};
    for (const a of (l.source?.overlays?.arrows || [])) {
      const ak = `${a.x},${l.height - 1 - a.y}` + (String(a.layer).includes('above') ? ',1' : '');
      rawArrowFixed[ak] = !!a.fixed;
    }
    const gateFlapGeo = geo('gate-wooden-flap-v2', () => {
      // Tapered chamfered wooden wedge door extending from hinge (0,0) inward along +Z
      const sh = new T.Shape();
      sh.moveTo(-0.20, -0.15);
      sh.lineTo(0.20, -0.15);
      sh.lineTo(0.14, 0.44);
      sh.lineTo(-0.14, 0.44);
      sh.closePath();
      const g = new T.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2 });
      g.rotateX(-PI / 2);
      return g;
    });
    const gateChevronGeo = geo('gate-chevron-v2', () => {
      const shape = new T.Shape();
      shape.moveTo(-0.16, -0.36); shape.lineTo(-0.01, -0.36); shape.lineTo(0.20, 0);
      shape.lineTo(-0.01, 0.36); shape.lineTo(-0.16, 0.36); shape.lineTo(0.05, 0); shape.closePath();
      const geometry = new T.ShapeGeometry(shape);
      geometry.rotateX(-PI / 2);
      return geometry;
    });
    const flipDiscFaceGeo = geo('flip-arrow-disc-face-v1', () => {
      const g = new T.CircleGeometry(0.44, 24);
      g.rotateX(-PI / 2);
      return g;
    });
    const flipDiscMat = new T.MeshBasicMaterial({ map: getFlipArrowDiscTexture(), transparent: true, toneMapped: false });
    this.transientMaterials.push(flipDiscMat);
    const flipPostMat = mat('#ff8b14', 0.34);
    const flipBaseMat = mat('#d95b00', 0.48);
    const flipRimMat = mat('#ffb012', 0.26);

    for (const [k, dir] of Object.entries(l.arrows)) {
      const [x, z, u = 0] = point(k), y = u * BRIDGE_H;
      const isFlipping = rawArrowFixed[k] === false || l.groupByCell[k] !== undefined;
      const m = new T.Group();
      m.position.set(x, y + 0.035, z);
      m.rotation.y = arrowYaw(dir);
      world.add(m);

      if (isFlipping) {
        // Snacky Dash Orange Flipping-Arrow Gate Post with Glowing Yellow Directional Arrow Disc (Level 83!)
        m.scale.setScalar(1.18);
        // Twin chunky orange roadside gate posts straddling the track (tall enough to clear spawned fruits!)
        for (const side of [-1, 1]) {
          add(m, box(0.32, 0.14, 0.30, 0.05), flipBaseMat, 0, 0.08, side * 0.46);
          add(m, box(0.26, 0.62, 0.24, 0.06), flipPostMat, 0, 0.42, side * 0.46);
        }
        // Glowing yellow circular arrow coin floating cleanly above the lane & fruits
        const discGroup = new T.Group();
        discGroup.position.set(0, 0.84, 0);
        add(discGroup, cyl(0.46, 0.48, 0.12, 22), flipRimMat, 0, -0.02, 0);
        const face = new T.Mesh(flipDiscFaceGeo, flipDiscMat);
        face.position.y = 0.052;
        face.renderOrder = 10;
        discGroup.add(face);
        m.add(discGroup);
        this.arrowSlots[k] = {
          m, yaw: arrowYaw(dir), isFlipping: true, discGroup, flipPop: 0,
          leftFlap: null, rightFlap: null, openAmt: 0, cellX: x, cellZ: z
        };
      } else {
        // Chunky 3D Wooden One-Way Gate with Twin Hinged Wedge Flaps & Hex Bolts (matches Video A & Level 83!)
        m.scale.setScalar(1.36);
        const plateMat = mat('#7b4822', 0.65);
        add(m, box(0.70, 0.032, 0.78, 0.014), plateMat, -0.05, 0.012, 0);

        const paint = new T.MeshBasicMaterial({ color: '#ffd11a', toneMapped: false });
        this.transientMaterials.push(paint);
        add(m, gateChevronGeo, paint, -0.21, 0.036, 0);
        add(m, gateChevronGeo, paint, 0.04, 0.036, 0);

        const woodMat = mat('#c98442', 0.48);
        const woodRimMat = mat('#965c28', 0.62);
        const boltMat = mat('#95a15a', 0.42);
        const boltCapMat = mat('#adb86e', 0.36);

        const makeFlap = (side) => {
          const pivot = new T.Group();
          pivot.position.set(0.24, 0.05, side * 0.49);
          const flap = new T.Mesh(gateFlapGeo, woodMat);
          flap.scale.set(1, 1, side);
          flap.position.y = 0.02;
          pivot.add(flap);
          add(pivot, box(0.36, 0.07, 0.28, 0.025), woodRimMat, 0, 0.04, 0);
          add(pivot, cyl(0.135, 0.145, 0.11, 6), boltMat, 0, 0.30, 0);
          add(pivot, cyl(0.105, 0.115, 0.035, 6), boltCapMat, 0, 0.36, 0);
          pivot.rotation.y = side * 0.26;
          m.add(pivot);
          return pivot;
        };
        const leftFlap = makeFlap(-1);
        const rightFlap = makeFlap(1);
        this.arrowSlots[k] = {
          m, yaw: arrowYaw(dir), isFlipping: false, discGroup: null, flipPop: 0,
          leftFlap, rightFlap, openAmt: 0, cellX: x, cellZ: z
        };
      }
    }

    // Snacky Dash Elbow-Pipe Tunnel Portals with Color-Coded 12-Sided Collar Rim (matches portal.webp!)
    const TUNNEL_PIPE_COLORS = ['#1d9bf0', '#ff3b52', '#ffcb1f', '#a855f7', '#14b8a6', '#ff8526'];
    const portalRimGeo = geo('portalRimV3', () => {
      const sh = new T.Shape();
      const segs = 12, ro = 0.46, ri = 0.31;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * TAU;
        const x = Math.cos(a) * ro, y = Math.sin(a) * ro;
        if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
      }
      sh.closePath();
      const hole = new T.Path();
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * TAU;
        const x = Math.cos(a) * ri, y = Math.sin(a) * ri;
        if (i === 0) hole.moveTo(x, y); else hole.lineTo(x, y);
      }
      hole.closePath();
      sh.holes.push(hole);
      return new T.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 2 });
    });
    for (const [k, o] of Object.entries(l.tunnels || {})) {
      const [x, z] = point(k);
      const g = new T.Group();
      solid.add(g);
      g.position.set(x, 0, z);
      // arrowYaw points local +X in o.mouth direction
      g.rotation.y = arrowYaw(o.mouth);
      const pairCol = TUNNEL_PIPE_COLORS[(o.pair || 0) % TUNNEL_PIPE_COLORS.length];
      const pipeMat = mat('#9aa4b2', 0.56);
      const pipeDark = mat('#7c8796', 0.68);
      const rimMat = mat(pairCol, 0.28);
      const voidMat = mat('#131b2e', 0.95);

      // Curved grey-blue elbow pipe dipping cleanly behind the portal mouth into the ground
      for (let s = 0; s < 5; s++) {
        const a = (s / 4) * (PI * 0.48);
        const cx = 0.08 - Math.sin(a) * 0.34;
        const cy = 0.42 - (1 - Math.cos(a)) * 0.34;
        const seg = add(g, cyl(0.35, 0.36, 0.24, 12), s % 2 ? pipeDark : pipeMat, cx, cy, 0);
        seg.rotation.z = PI / 2 + a;
      }
      // Thick 12-sided colored plastic collar rim facing +X (toward road entry)
      const rim = new T.Mesh(portalRimGeo, rimMat);
      rim.rotation.y = PI / 2;
      rim.position.set(0.08, 0.42, 0);
      g.add(rim);
      // Deep dark circular tunnel opening inside the collar
      const holeDisk = add(g, cyl(0.31, 0.31, 0.06, 12), voidMat, 0.14, 0.42, 0);
      holeDisk.rotation.z = PI / 2;
      shadow(solid, x, 0.03, z + 0.05, 0.62, 0.62);
    }

    // Extra Route Locked Debris Rocks & Octagonal RoadBlocker Plinth (matches View_ExtraPath_Overlay & Blocker!)
    this.extraMesh = null;
    if (l.extraRoute) {
      const k = l.extraRoute.lock;
      const g = new T.Group();
      world.add(g);
      const [x, z] = point(k);
      const rockLight = mat('#c6b6a8', 0.66);
      const rockMid = mat('#a69689', 0.72);
      const rockDark = mat('#82746a', 0.78);
      // Scatter deterministic polygonal rock debris clusters along every locked extra-path cell (matches View_ExtraPath_Overlay!)
      const rockGeo = rock();
      for (const p of l.extraRoute.cells) {
        const [u, v] = point(p);
        const hSeed = Math.abs((u * 37 + v * 17) % 7);
        if (p !== k) {
          add(g, rockGeo, rockMid, u - 0.18, 0.14, v - 0.14, 0.25, 0.16, 0.22, hSeed * 0.6);
          add(g, rockGeo, rockLight, u + 0.22, 0.11, v + 0.12, 0.20, 0.14, 0.23, hSeed * 0.9 + 1);
          add(g, rockGeo, rockDark, u + 0.16, 0.08, v - 0.23, 0.14, 0.09, 0.13, hSeed * 0.4);
          add(g, rockGeo, rockLight, u - 0.24, 0.07, v + 0.21, 0.12, 0.09, 0.13, hSeed * 1.2);
          add(g, rockGeo, rockMid, u + 0.02, 0.06, v + 0.02, 0.10, 0.07, 0.09, hSeed * 0.7);
        }
      }
      // Chamfered octagonal RoadBlocker plinth + golden unlock padlock on the lock cell!
      add(g, cyl(0.48, 0.54, 0.26, 8), rockDark, x, 0.13, z, 1, 1, 1, PI / 8);
      add(g, cyl(0.42, 0.46, 0.12, 8), rockLight, x, 0.30, z, 1, 1, 1, PI / 8);
      add(g, box(0.46, 0.24, 0.40, 0.06), mat('#f59e0b', 0.30), x, 0.46, z + 0.04);
      add(g, box(0.14, 0.10, 0.05, 0.02), mat('#78350f', 0.6), x, 0.47, z + 0.24);
      const lockRing = add(g, geo('extraLockRing', () => new T.TorusGeometry(0.14, 0.042, 8, 18)), mat('#fef08a', 0.24), x, 0.61, z - 0.02);
      lockRing.rotation.x = -PI / 2;
      this.extraMesh = g;
    }

    // Snacky Dash Barriers: Numbered Sandstone Barricades (Level 83!), Beveled Stone Pistons, Slatted Wood Curtains
    this.barrierMeshes = { walls: {}, rising: {}, curtains: {} };
    const barrier = l.barriers || {};
    const wallBadgeGeo = geo('wall-num-badge-v1', () => {
      const g = new T.PlaneGeometry(0.82, 0.82);
      g.rotateX(-PI / 2);
      return g;
    });
    const curtainBadgeGeo = geo('curtain-badge-v2', () => {
      const g = new T.PlaneGeometry(1.56, 0.78);
      g.rotateX(-PI / 2);
      return g;
    });
    const addSandstoneCluster = (targetGroup, x, z, isEnd = false) => {
      const mainMat = mat(isEnd ? '#c99888' : '#c6988b', 0.68);
      const capMat = mat(isEnd ? '#edd3c9' : '#dcb6aa', 0.60);
      const baseMat = mat('#a6786b', 0.74);
      if (isEnd) {
        // Distinct blocky numbered stone end pillar (matches Level 83 '6' and '3' pillars!)
        add(targetGroup, box(0.90, 0.16, 0.90, 0.07), baseMat, x, 0.09, z);
        add(targetGroup, box(0.84, 0.44, 0.84, 0.10), mainMat, x, 0.34, z);
        add(targetGroup, box(0.70, 0.09, 0.70, 0.05), capMat, x, 0.56, z);
      } else {
        // Chunky beveled sandstone roadblock boulder + stepping pebbles
        add(targetGroup, box(0.78, 0.38, 0.64, 0.11), mainMat, x, 0.22, z - 0.04, 1, 1, 1, ((x * 7 + z * 13) % 5 - 2) * 0.05);
        add(targetGroup, box(0.58, 0.10, 0.44, 0.06), capMat, x, 0.42, z - 0.05);
        add(targetGroup, cyl(0.13, 0.17, 0.22, 6), baseMat, x - 0.26, 0.13, z + 0.25);
        add(targetGroup, cyl(0.14, 0.18, 0.24, 6), mainMat, x + 0.02, 0.14, z + 0.28);
        add(targetGroup, cyl(0.12, 0.16, 0.20, 6), capMat, x + 0.27, 0.12, z + 0.23);
      }
    };
    if (barrier.unmatchedWall?.length) {
      for (const cell of barrier.unmatchedWall) {
        const [x, z] = point(cell);
        addSandstoneCluster(solid, x, z, false);
      }
    }
    for (const [id, b] of Object.entries(barrier.walls || {})) {
      const g = new T.Group();
      for (const cell of b.cells) {
        const [x, z] = point(cell);
        const isEnd = b.ends.includes(cell);
        addSandstoneCluster(g, x, z, isEnd);
      }
      const ge = mergeRigid(g);
      this.staticGeos.push(ge);
      const mesh = new T.Mesh(ge, cartoonVC);
      world.add(mesh);

      // Live crisp white countdown numbers mounted on each DestructibleWall end pillar!
      const endBadges = [];
      for (const endCell of b.ends) {
        const [ex, ez] = point(endCell);
        const bm = new T.MeshBasicMaterial({
          map: getWallNumberTexture(b.health),
          transparent: true,
          depthWrite: false,
          toneMapped: false
        });
        this.transientMaterials.push(bm);
        const badge = new T.Mesh(wallBadgeGeo, bm);
        badge.position.set(ex, 0.635, ez);
        badge.renderOrder = 14;
        badge.userData.noCastShadow = true;
        world.add(badge);
        endBadges.push({ mesh: badge, mat: bm, x: ex, z: ez, popT: 0 });
      }
      const midCell = point(b.cells[Math.floor(b.cells.length / 2)]);
      this.barrierMeshes.walls[id] = {
        mesh, open: false, health: b.health, endBadges,
        cx: midCell[0], cz: midCell[1], shakeT: 0
      };
    }

    // Beveled Octagonal Stone Piston Rising Blocks (matches rising.webp!)
    const pistonBaseMat = mat('#9d8c70', 0.64);
    const pistonMidMat = mat('#a88a92', 0.56);
    const pistonTopMat = mat('#f7e0df', 0.42);
    const pistonInsetMat = mat('#edd0ce', 0.50);
    for (const [id, b] of Object.entries(barrier.rising || {})) {
      const [x, z] = point(b.p);
      // Dark recessed socket flush in the charcoal road
      add(solid, box(0.84, 0.032, 0.84, 0.08), mat('#32313b', 0.72), x, 0.028, z);
      const g = new T.Group();
      g.position.set(x, 0, z);
      world.add(g);
      // Tapered khaki-stone octagonal base -> dusty-mauve bevel collar -> blush-cream top pad
      add(g, cyl(0.40, 0.46, 0.26, 8), pistonBaseMat, 0, 0.14, 0, 1, 1, 1, PI / 8);
      add(g, cyl(0.37, 0.40, 0.11, 8), pistonMidMat, 0, 0.32, 0, 1, 1, 1, PI / 8);
      add(g, cyl(0.35, 0.37, 0.07, 8), pistonTopMat, 0, 0.40, 0, 1, 1, 1, PI / 8);
      add(g, cyl(0.25, 0.25, 0.025, 8), pistonInsetMat, 0, 0.435, 0, 1, 1, 1, PI / 8);
      this.barrierMeshes.rising[id] = { group: g, open: false, y: 0 };
    }

    // Seamless Perimeter-Bordered Golden-Wood Slatted Curtains (rectangles & L-shapes — matches Level 41, 84, 90!)
    const frameWoodMat = mat('#8f3b22', 0.54);
    const frameDarkMat = mat('#662614', 0.64);
    const slatHiMat = mat('#f5be47', 0.42);
    const slatLoMat = mat('#e3a025', 0.48);
    const slatBackMat = mat('#b86e1c', 0.60);
    for (const [id, v] of Object.entries(barrier.curtains || {})) {
      const g = new T.Group();
      const cellSet = new Set(v.cells);
      for (const px of v.cells) {
        const [x, z] = point(px);
        // Solid continuous backing slab + 4 wall-to-wall seamless horizontal golden planks (ZERO vertical grid lines!)
        add(g, box(1.01, 0.16, 1.01, 0.008), slatBackMat, x, 0.20, z);
        for (let si = 0; si < 4; si++) {
          const sz = z - 0.375 + si * 0.25;
          add(g, box(1.01, 0.06, 0.215, 0.014), si % 2 === 0 ? slatHiMat : slatLoMat, x, 0.305, sz);
        }
        // Thick beveled mahogany outer frame rails ONLY along exterior perimeter edges!
        const hasN = cellSet.has(`${x},${z - 1}`);
        const hasS = cellSet.has(`${x},${z + 1}`);
        const hasW = cellSet.has(`${x - 1},${z}`);
        const hasE = cellSet.has(`${x + 1},${z}`);
        if (!hasN) {
          add(g, box(1.06, 0.28, 0.19, 0.045), frameDarkMat, x, 0.25, z - 0.46);
          add(g, box(1.04, 0.08, 0.15, 0.03), frameWoodMat, x, 0.39, z - 0.46);
        }
        if (!hasS) {
          add(g, box(1.06, 0.28, 0.19, 0.045), frameDarkMat, x, 0.25, z + 0.46);
          add(g, box(1.04, 0.08, 0.15, 0.03), frameWoodMat, x, 0.39, z + 0.46);
        }
        if (!hasW) {
          add(g, box(0.19, 0.28, 1.06, 0.045), frameDarkMat, x - 0.46, 0.25, z);
          add(g, box(0.15, 0.08, 1.04, 0.03), frameWoodMat, x - 0.46, 0.39, z);
        }
        if (!hasE) {
          add(g, box(0.19, 0.28, 1.06, 0.045), frameDarkMat, x + 0.46, 0.25, z);
          add(g, box(0.15, 0.08, 1.04, 0.03), frameWoodMat, x + 0.46, 0.39, z);
        }
      }
      const ge = mergeRigid(g);
      this.staticGeos.push(ge);
      const mesh = new T.Mesh(ge, cartoonVC);
      world.add(mesh);

      // Find best interior cell closest to centroid (handles rectangles AND L-shapes like Level 90 cleanly!)
      let sumX = 0, sumZ = 0;
      for (const px of v.cells) { const [cx0, cz0] = point(px); sumX += cx0; sumZ += cz0; }
      const avgX = sumX / Math.max(1, v.cells.length);
      const avgZ = sumZ / Math.max(1, v.cells.length);
      let bestX = avgX, bestZ = avgZ, bestScore = -1e9;
      for (const px of v.cells) {
        const [cx0, cz0] = point(px);
        const deg = (cellSet.has(`${cx0},${cz0 - 1}`) ? 1 : 0) + (cellSet.has(`${cx0},${cz0 + 1}`) ? 1 : 0)
          + (cellSet.has(`${cx0 - 1},${cz0}`) ? 1 : 0) + (cellSet.has(`${cx0 + 1},${cz0}`) ? 1 : 0);
        const score = deg * 2.2 - Math.hypot(cx0 - avgX, cz0 - avgZ);
        if (score > bestScore) { bestScore = score; bestX = cx0; bestZ = cz0; }
      }
      // If centroid itself is strictly inside a large rectangle, use exact centroid for pixel-symmetry
      if (cellSet.has(`${Math.round(avgX)},${Math.round(avgZ)}`)) { bestX = avgX; bestZ = avgZ; }

      const kindColor = COLORS[v.kind] || '#ff3355';
      const cbm = new T.MeshBasicMaterial({
        map: getCurtainBadgeTexture(kindColor, v.count),
        transparent: true,
        depthWrite: false,
        toneMapped: false
      });
      this.transientMaterials.push(cbm);
      const cBadge = new T.Mesh(curtainBadgeGeo, cbm);
      cBadge.position.set(bestX, 0.46, bestZ);
      const bScale = v.cells.length >= 24 ? 1.48 : 1.12;
      cBadge.scale.setScalar(bScale);
      cBadge.renderOrder = 14;
      cBadge.userData.noCastShadow = true;
      world.add(cBadge);
      this.barrierMeshes.curtains[id] = {
        mesh, badge: cBadge, badgeMat: cbm, baseScale: bScale, kindColor, remaining: v.count,
        open: false, cx: bestX, cz: bestZ, popT: 0
      };
    }

    const goalPositions = used.slice();

    this.backdrop = batchStatic(solid, this.staticGeos);
    this.texturedStatic = textured;
    this.texturedStatic.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
    this.scene.add(this.texturedStatic, this.backdrop);

    // Instanced Cargo on Track & On Wagons (all casting real 3D shadows!)
    this.field = {};
    this.bodyCargo = {};
    const all = l.candidateCells && l.fruitKinds
      ? l.candidateCells.flatMap(k => l.fruitKinds.map(c => [k, c]))
      : [...new Set(l.wave.flatMap(w => Object.entries(w).map(([k, c]) => k + ':' + c)))].map(v => v.split(':'));

    const mkInst = (ge, ma, len, cast = true) => {
      const im = new T.InstancedMesh(ge, ma, Math.max(1, len));
      im.frustumCulled = false;
      im.castShadow = cast;
      im.receiveShadow = cast;
      im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      world.add(im);
      return im;
    };

    this.shadowCloud = mkInst(geo('sp', () => new T.PlaneGeometry(2, 2)), shmat, all.length, false);
    for (const kind of new Set(all.map(v => v[1]))) {
      const cGeo = getCargoGeometry(kind);
      this.field[kind] = { mesh: mkInst(cGeo, getCargoMaterial(kind), all.filter(e => e[1] === kind).length, true), n: 0 };
      this.bodyCargo[kind] = mkInst(cGeo, getCargoMaterial(kind), l.tot + 4, true);
      this.bodyCargo[kind].count = 0;
    }

    all.forEach(([k, kind], global) => {
      const [x, z, bh = 0] = point(k);
      this.items[k + ':' + kind] = {
        key: k, x, z, bh, kind,
        angle: (x * 1.4 + z * 0.7) % TAU,
        id: this.field[kind].n++,
        global,
        live: kind === s.left[k]
      };
    });
    this.placeCargo();

    // Hero 3D Cartoon Locomotive & Instanced Flatcar Wagons (real cast + receive shadows!)
    this.head = buildLocomotive();
    this.head.traverse(o => {
      if (o.isMesh && o.material?.side !== T.BackSide && o.material?.depthWrite !== false) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    world.add(this.head);
    this.hs = shadow(world, 0, 0.028, 0, 0.56, 0.48);
    this.wagonBatch = mkInst(getWagonGeometry(), getWagonMaterial(), l.tot + l.initialTail.length + 4, true);
    this.wagonShadows = mkInst(geo('sp', () => new T.PlaneGeometry(2, 2)), shmat, l.tot + l.initialTail.length + 4, false);
    this.wagonBatch.count = this.wagonShadows.count = 0;

    // Bright white-yellow flashing overlay shells for snippable tail segments during NO WAY OUT! / SNIP TAIL!
    const snipFlashMat = new T.MeshBasicMaterial({
      color: '#fffce2',
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      toneMapped: false
    });
    this.transientMaterials.push(snipFlashMat);
    const snipFlashGeo = geo('snipFlashShellV1', () => {
      const g = box(0.68, 0.56, 0.68, 0.14);
      g.translate(0, 0.28, 0);
      return g;
    });
    this.snipFlashBatch = mkInst(snipFlashGeo, snipFlashMat, l.tot + l.initialTail.length + 4, false);
    this.snipFlashBatch.count = 0;
    this.snipFlashBatch.renderOrder = 21;
    this.snipFlashBatch.userData.noCastShadow = true;
    this.snipFlashMat = snipFlashMat;

    // 3 orbiting golden dizzy stars around the snake head on tail collision (exact match to media_1796213980319.jpg!)
    const dizzyGroup = new T.Group();
    const dizzyStarGeo = geo('dizzyStarMeshV1', () => {
      const sh = new T.Shape();
      for (let i = 0; i < 10; i++) {
        const a = i * PI * 0.2, r = i % 2 ? 0.095 : 0.20;
        const x = Math.sin(a) * r, z = Math.cos(a) * r;
        if (i === 0) sh.moveTo(x, z); else sh.lineTo(x, z);
      }
      sh.closePath();
      const g = new T.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false });
      g.rotateX(-PI / 2);
      return g;
    });
    const dizzyMat = new T.MeshBasicMaterial({ color: '#ffe033', toneMapped: false });
    this.transientMaterials.push(dizzyMat);
    for (let i = 0; i < 3; i++) {
      const st = new T.Mesh(dizzyStarGeo, dizzyMat);
      st.renderOrder = 24;
      st.userData.noCastShadow = true;
      dizzyGroup.add(st);
    }
    dizzyGroup.visible = false;
    dizzyGroup.userData.noCastShadow = true;
    world.add(dizzyGroup);
    this.dizzyStars = dizzyGroup;

    // Cute heart-eyes Love emote bubble floating next to head after SNIP TAIL! rescue (s_16.jpg / s_19.jpg!)
    const loveMat = new T.SpriteMaterial({
      map: getLoveEmoteTexture(),
      transparent: true,
      opacity: 1,
      depthWrite: false,
      depthTest: false
    });
    this.transientMaterials.push(loveMat);
    const loveSp = new T.Sprite(loveMat);
    loveSp.scale.set(1.25, 1.25, 1);
    loveSp.renderOrder = 26;
    loveSp.visible = false;
    world.add(loveSp);
    this.loveEmote = loveSp;
    this.loveEmoteT = 0;

    // Track-hugging volumetric headlight ribbon (follows straight & 90° curved railway lines smoothly!)
    this.headBeamRibbon = createHeadlightBeamRibbon(20);
    this.staticGeos.push(this.headBeamRibbon.geometry);
    this.transientMaterials.push(this.headBeamRibbon.material);
    world.add(this.headBeamRibbon);

    // Sleek Gecko-style translucent white touch-drag guide ring on the 3D board
    const dragGroup = new T.Group();
    const dragOuterMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.78, depthWrite: false, toneMapped: false });
    const dragFillMat = new T.MeshBasicMaterial({ color: '#e9d5ff', transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false });
    this.transientMaterials.push(dragOuterMat, dragFillMat);
    const dragRim = new T.Mesh(geo('dragGuideRing', () => new T.RingGeometry(0.36, 0.48, 28)), dragOuterMat);
    dragRim.rotation.x = -PI / 2;
    dragRim.renderOrder = 22;
    const dragDisc = new T.Mesh(geo('dragGuideDisc', () => new T.CircleGeometry(0.36, 24)), dragFillMat);
    dragDisc.rotation.x = -PI / 2;
    dragDisc.renderOrder = 21;
    dragGroup.add(dragDisc, dragRim);
    dragGroup.visible = false;
    dragGroup.userData.noCastShadow = true;
    world.add(dragGroup);
    this.dragRing = dragGroup;

    // Pooled luminous Path Preview Dots + Destination Junction Ring for Tap-to-Go (zero per-frame GC!)
    const previewDotGeo = geo('tapPreviewDotV1', () => {
      const g = new T.PlaneGeometry(0.46, 0.46);
      g.rotateX(-PI / 2);
      return g;
    });
    const previewDotMat = new T.MeshBasicMaterial({
      map: getPreviewDotTexture(),
      color: '#ffffff',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      toneMapped: false
    });
    this.transientMaterials.push(previewDotMat);
    this.previewDots = new T.InstancedMesh(previewDotGeo, previewDotMat, 64);
    this.previewDots.count = 0;
    this.previewDots.frustumCulled = false;
    this.previewDots.renderOrder = 20;
    this.previewDots.userData.noCastShadow = true;
    this.previewDots.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < 64; i++) this.previewDots.setColorAt(i, _tmpPreviewTapCol);
    if (this.previewDots.instanceColor) this.previewDots.instanceColor.needsUpdate = true;
    world.add(this.previewDots);

    const destGroup = new T.Group();
    const destRingMat = new T.MeshBasicMaterial({ color: '#9df4ff', transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false });
    const destFillMat = new T.MeshBasicMaterial({ color: '#8ef0ff', transparent: true, opacity: 0.24, depthWrite: false, toneMapped: false });
    this.transientMaterials.push(destRingMat, destFillMat);
    const destRingMesh = new T.Mesh(geo('tapDestRingV1', () => new T.RingGeometry(0.27, 0.39, 28)), destRingMat);
    destRingMesh.rotation.x = -PI / 2;
    destRingMesh.renderOrder = 20;
    const destFillMesh = new T.Mesh(geo('tapDestFillV1', () => new T.CircleGeometry(0.27, 24)), destFillMat);
    destFillMesh.rotation.x = -PI / 2;
    destFillMesh.renderOrder = 19;
    destGroup.add(destFillMesh, destRingMesh);
    destGroup.visible = false;
    destGroup.userData.noCastShadow = true;
    world.add(destGroup);
    this.previewDestRing = destGroup;
    this.previewDestRingMat = destRingMat;
    this.previewDestFillMat = destFillMat;
    this.previewDotMat = previewDotMat;

    // Prominent warm golden waypoint marker highlighting the exact tapped cell along the path preview!
    const tapGroup = new T.Group();
    const tapRingMat = new T.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.96, depthWrite: false, toneMapped: false });
    const tapFillMat = new T.MeshBasicMaterial({ color: '#ffca28', transparent: true, opacity: 0.34, depthWrite: false, toneMapped: false });
    const tapCoreMat = new T.MeshBasicMaterial({ color: '#fffef0', transparent: true, opacity: 0.98, depthWrite: false, toneMapped: false });
    this.transientMaterials.push(tapRingMat, tapFillMat, tapCoreMat);
    const tapRingMesh = new T.Mesh(geo('tapTouchRingV1', () => new T.RingGeometry(0.30, 0.44, 28)), tapRingMat);
    tapRingMesh.rotation.x = -PI / 2;
    tapRingMesh.renderOrder = 22;
    const tapFillMesh = new T.Mesh(geo('tapTouchFillV1', () => new T.CircleGeometry(0.30, 24)), tapFillMat);
    tapFillMesh.rotation.x = -PI / 2;
    tapFillMesh.renderOrder = 21;
    const tapCoreMesh = new T.Mesh(geo('tapTouchCoreV1', () => new T.CircleGeometry(0.145, 20)), tapCoreMat);
    tapCoreMesh.rotation.x = -PI / 2;
    tapCoreMesh.renderOrder = 23;
    tapGroup.add(tapFillMesh, tapRingMesh, tapCoreMesh);
    tapGroup.visible = false;
    tapGroup.userData.noCastShadow = true;
    world.add(tapGroup);
    this.previewTapMarker = tapGroup;
    this.previewTapRingMat = tapRingMat;
    this.previewTapFillMat = tapFillMat;
    this.previewTapCoreMat = tapCoreMat;

    // Rotating cyan-gold Magnet pull aura ring around snake head (auto-hidden inside tunnels!)
    const magGroup = new T.Group();
    const magOuterMat = new T.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.72, depthWrite: false, toneMapped: false });
    const magInnerMat = new T.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false });
    this.transientMaterials.push(magOuterMat, magInnerMat);
    const magRadius = l.boosterConfig?.magnetRadius ?? 5;
    const magRingMesh = new T.Mesh(new T.RingGeometry(Math.max(1.2, magRadius - 0.18), magRadius, 48), magOuterMat);
    magRingMesh.rotation.x = -PI / 2;
    magRingMesh.renderOrder = 17;
    const magDiscMesh = new T.Mesh(new T.CircleGeometry(Math.max(1.2, magRadius - 0.18), 40), magInnerMat);
    magDiscMesh.rotation.x = -PI / 2;
    magDiscMesh.renderOrder = 16;
    this.staticGeos.push(magRingMesh.geometry, magDiscMesh.geometry);
    magGroup.add(magDiscMesh, magRingMesh);
    magGroup.visible = false;
    magGroup.userData.noCastShadow = true;
    world.add(magGroup);
    this.magnetRing = magGroup;
    this.magnetOuterMat = magOuterMat;
    this.magnetInnerMat = magInnerMat;
    this.tapPreview = { cells: [], tapIdx: -1, headIdx: 0, alpha: 0, fading: false };

    // In Night Mode, illuminate 100% of the railway track with a continuous warm light-bed
    // plus spatially-balanced PointLights so every rail & cargo item pops against the dark snow!
    if (this.isNight) {
      const trackGlow = createFullTrackGlowMesh(lines);
      this.staticGeos.push(trackGlow.geometry);
      this.transientMaterials.push(trackGlow.material);
      world.add(trackGlow);

      if (this.head.userData.beam?.material) {
        this.head.userData.beam.material.opacity = 0.92;
        this.head.userData.beam.scale.set(0.68, 0.68, 1);
      }
      this.headBeamRibbon.material.opacity = 0.92;

      // Farthest-point greedy coverage so EVERY section of the railway (left, right, top, bottom) is evenly lit!
      // On mobile GPUs, cap at 6 wider-radius PointLights (+ 1-draw-call full-track light-bed) for silky 60fps!
      const trackPts = Object.keys(l.adj).map(k => point(k));
      const covered = this.nightLights.map(nl => [nl.position.x, nl.position.z]);
      const maxLights = this.isMobile ? 6 : 12;
      const lightDist = this.isMobile ? 9.0 : 7.2;
      const lightDecay = this.isMobile ? 1.18 : 1.35;
      const lightInt = this.isMobile ? 4.0 : 3.6;
      while (this.nightLights.length < maxLights && trackPts.length > 0) {
        let bestPt = trackPts[0], bestMinD2 = -1;
        for (const tp of trackPts) {
          let minD2 = Infinity;
          for (const cp of covered) {
            const d2 = (tp[0] - cp[0]) * (tp[0] - cp[0]) + (tp[1] - cp[1]) * (tp[1] - cp[1]);
            if (d2 < minD2) minD2 = d2;
          }
          if (!covered.length) minD2 = 1e9;
          if (minD2 > bestMinD2) { bestMinD2 = minD2; bestPt = tp; }
        }
        if (covered.length && bestMinD2 < (this.isMobile ? 6.5 : 4.5)) break;
        const tl = new T.PointLight('#ffe29a', lightInt, lightDist, lightDecay);
        tl.position.set(bestPt[0], 1.45, bestPt[1]);
        this.scene.add(tl);
        this.nightLights.push(tl);
        covered.push(bestPt);
      }
    } else {
      if (this.head.userData.beam?.material) {
        this.head.userData.beam.material.opacity = 0.42;
        this.head.userData.beam.scale.set(0.42, 0.42, 1);
      }
      this.headBeamRibbon.material.opacity = 0.34;
    }
    world.traverse(o => {
      if (o.isMesh && o.material !== shmat && o.material?.side !== T.BackSide && o.material?.depthWrite !== false) {
        let skipCast = false;
        for (let p = o; p; p = p.parent) {
          if (p.userData?.noCastShadow) { skipCast = true; break; }
        }
        o.castShadow = !skipCast;
        o.receiveShadow = true;
      }
    });

    this.dirty = true;
    this.headYaw = s.face === 'W' ? -PI / 2 : s.face === 'E' ? PI / 2 : s.face === 'S' ? 0 : PI;
    const curtainPts = Object.values(barrier.curtains || {}).flatMap(v => v.cells.map(point));
    const bounds = Object.keys(l.adj).map(point).concat(goalPositions, l.initialTail.map(point), curtainPts);
    this.bounds = {
      minX: Math.min(...bounds.map(p => p[0])) - 0.68,
      maxX: Math.max(...bounds.map(p => p[0])) + 0.72,
      minZ: Math.min(...bounds.map(p => p[1])) - 0.85,
      maxZ: Math.max(...bounds.map(p => p[1])) + 0.75
    };
    this.cam = null;
    this.fit(true, s);
    this.sync(s);
    this.snap(s);
  }

  resetBoard(s) {
    this.vfx.clear();
    this.clearPickHighlights();
    this.clearTapPathPreview(true);
    if (this.collisionBand) { this.world.remove(this.collisionBand); this.collisionBand = null; }
    this.headYaw = s.face === 'W' ? -PI / 2 : s.face === 'E' ? PI / 2 : s.face === 'S' ? 0 : PI;
    this.waveAt = -10;
    this.waveIndex = s.wave;
    this.pickupBounce = this.blockT = this.shakeT = 0;
    this.idleTime = this.judgyT = this.dustTimer = this.spitRecoil = 0;
    this.shrinkVisScale = s.boosters?.shrink > 0 ? ANIM_SPEC.shrinkTargetScale : 1.0;
    this.moveStretch = 0;
    this.bumpAnim = null;
    this.losePreview = null;
    this.loveEmoteT = 0;
    if (this.snipFlashBatch) this.snipFlashBatch.count = 0;
    if (this.dizzyStars) this.dizzyStars.visible = false;
    if (this.loveEmote) this.loveEmote.visible = false;
    this.swipePickups = 0;
    this.swipeSplashes = 0;
    this.magnetPullIdx = 0;
    this.magnetPullClock = -1;
    this.tailPuffTracker = { lastPos: null, lastSig: null, accum: 0 };
    if (this.magnetRing) this.magnetRing.visible = false;
    this.deliverAimYaw = null;
    this.deliverHoldUntil = -1;
    this._spineCache = { run: null, idleSig: '', idleSpine: null };
    this.segs = [];
    for (const c of Object.values(this.crates)) {
      c.arrivals.fill(0);
      c.stamp = -9; c.enter = -9; c.leave = -9; c.punchT = 0; c.popped = true; c.root.position.y = 0;
      if (c.g) c.g.scale.setScalar(1);
    }
    this.sync(s);
    for (const a of Object.values(this.arrowSlots || {})) {
      a.m.rotation.y = a.yaw;
      a.openAmt = 0;
      a.flipPop = 0;
      if (a.leftFlap) a.leftFlap.rotation.y = -0.26;
      if (a.rightFlap) a.rightFlap.rotation.y = 0.26;
    }
    for (const t of Object.values(this.turnoutMeshes || {})) {
      t.o.rotation.y = t.targetYaw;
      t.popT = 0;
    }
    for (const sb of Object.values(this.switchBursts || {})) sb.pulseT = 0;
    for (const sv of this.switchVisuals || []) { sv.paddle.rotation.z = sv.targetTilt; sv.popT = 0; }
    for (const w of Object.values(this.barrierMeshes?.walls || {})) {
      w.shakeT = 0; w.mesh.position.set(0, 0, 0);
      for (const eb of w.endBadges || []) eb.popT = 0;
    }
    this.snap(s);
    this.cam = null;
    this.fit(true, s);
  }

  /**
   * Called on the player's first move (tap, swipe, drag, or key) so:
   *  - Big Levels smoothly exit full-board overview into active 18..24-col follow zoom
   *  - Vertical Levels cleanly interrupt intro reveal pan if the player starts moving early
   */
  notifyFirstMove(state = null) {
    const cam = this.cam;
    if (!cam) return;
    if (cam.mode === 'big' && cam.phase === 'overview') {
      cam.phase = 'follow';
      cam.firstMoved = true;
      const headPos = state?.pos ? point(state.pos) : [this.head?.position.x ?? cam.midX, this.head?.position.z ?? cam.midZ];
      const carried = state?.tail?.length || 0;
      const targetCols = computeBigTargetCols(carried);
      cam.targetFw = Math.min(cam.layout.overviewFw, targetCols / 0.94);
      const r = computeClampedRange(this.bounds, cam.layout, cam.targetFw);
      cam.targetX = clampVal(headPos[0], r.minX, r.maxX);
      cam.targetZ = clampVal(headPos[1], r.minZ, r.maxZ);
      this.dirty = true;
    } else if (cam.mode === 'vertical' && cam.phase === 'reveal') {
      cam.phase = 'follow';
      const headPos = state?.pos ? point(state.pos) : [this.head?.position.x ?? cam.midX, this.head?.position.z ?? cam.midZ];
      const r = computeClampedRange(this.bounds, cam.layout, cam.fw);
      cam.targetZ = clampVal(headPos[1], r.minZ, r.maxZ);
      this.dirty = true;
    }
  }

  /**
   * Triggers native 0.25s non-stacking booster/Magnet/Lose-InBoard zoom tween (`GetBoosterOrthographicSizeOffset 0x1eb7c5c`):
   * Booster focus = +7, Magnet = +10, Lose InBoard = +6. Takes Math.max (never stacks to 17 or 23!).
   */
  _syncBoosterOrthoTween() {
    const cam = this.cam;
    if (!cam) return;
    const desired = getBoosterOrthoOffset(cam.boosterFocus, cam.magnetActive, cam.loseInBoard);
    const currentTarget = cam.orthoTween ? cam.orthoTween.to : cam.orthoOffset;
    if (Math.abs(desired - currentTarget) < 1e-4) return;
    if (this.reduced) {
      cam.orthoOffset = desired;
      cam.orthoTween = null;
      this._applyCameraTransform(0, 0);
      return;
    }
    cam.orthoTween = {
      from: cam.orthoOffset,
      to: desired,
      elapsed: 0,
      duration: BOOSTER_ZOOM_TWEEN_SEC
    };
    this.dirty = true;
  }

  /** Called when entering or exiting booster target-picking mode (Shovel/Tunnel, Boomerang/Cannon, Extra Crate). */
  setBoosterFocus(active) {
    const cam = this.cam;
    if (!cam) return;
    const next = !!active;
    if (cam.boosterFocus === next) return;
    cam.boosterFocus = next;
    if (!next) cam.panning = false;
    this._syncBoosterOrthoTween();
  }

  /** Lose InBoard +6 orthographic zoom out (`InBoard.ShowAsync 0x1c81850`) + clean stop on close/revive/retry. */
  setLoseInBoardZoom(active) {
    const cam = this.cam;
    if (!cam) return;
    const next = !!active;
    if (cam.loseInBoard === next) return;
    cam.loseInBoard = next;
    this._syncBoosterOrthoTween();
  }

  /** Pulsing bright white-yellow tail preview during Lose InBoard / NO WAY OUT! without mutating board state. */
  setLosePreview(active, fromSegment = 0) {
    if (!active) {
      this.losePreview = null;
      if (this.snipFlashBatch) this.snipFlashBatch.count = 0;
      return;
    }
    this.losePreview = { from: Math.max(0, fromSegment || 0), t0: this.clock };
    this.dirty = true;
  }

  /** Pops the cute heart-eyes Love speech bubble beside the snake head after SNIP TAIL! rescue (s_16.jpg!) */
  showLoveEmote(duration = 1.9) {
    if (this.reduced) return;
    this.loveEmoteT = Math.max(this.loveEmoteT || 0, duration);
    this.dirty = true;
  }

  /** Reset per-swipe pickup splash budget (`ShouldPlaySplash 0x1ec1ff0`). */
  resetSwipeVfxBudget() {
    this.swipePickups = 0;
    this.swipeSplashes = 0;
  }

  /** Returns snake head's live viewport client coordinates for pre-use booster icon flight (`0x1b8cfe8`). */
  getHeadScreenPos() {
    if (!this.head || !this.camera || !this.renderer?.domElement) return null;
    const cr = this.renderer.domElement.getBoundingClientRect();
    const v = V(this.head.position.x, this.head.position.y + 0.45, this.head.position.z).project(this.camera);
    return {
      x: cr.left + (v.x * 0.5 + 0.5) * cr.width,
      y: cr.top + (1 - (v.y * 0.5 + 0.5)) * cr.height
    };
  }

  /** Returns live camera view center in world XZ for Shuffle vortex placement (`0x1f394ac`). */
  getViewCenterWorld() {
    if (this.cam) return { x: this.cam.x, z: this.cam.z };
    if (this.bounds) return { x: (this.bounds.minX + this.bounds.maxX) * 0.5, z: (this.bounds.minZ + this.bounds.maxZ) * 0.5 };
    return { x: 0, z: 0 };
  }

  /**
   * Native `PanBy` + `ClampToBoosterPanRange` (0x1ea9ec0) during booster target selection on scrolling levels.
   * Allows inspecting off-screen targets without moving the snake head.
   */
  panBoosterCamera(dxPx, dyPx) {
    const cam = this.cam;
    if (!cam || !cam.boosterFocus || cam.mode === 'normal') return false;
    const layout = cam.layout;
    const effFw = applyBoosterOrthoOffset(cam.fw, layout.aspect, cam.orthoOffset);
    const fh = effFw / layout.aspect;
    const r = computeClampedRange(this.bounds, layout, effFw);
    const canPanX = cam.mode === 'big' && (r.maxX - r.minX) > 0.05;
    const canPanZ = (r.maxZ - r.minZ) > 0.05;
    if (!canPanX && !canPanZ) return false;
    cam.panning = true;
    if (canPanX) {
      const worldDx = -(dxPx / layout.w) * effFw;
      cam.x = cam.targetX = clampVal(cam.x + worldDx, r.minX, r.maxX);
    }
    if (canPanZ) {
      const worldDz = -(dyPx / layout.h) * (fh / layout.cosTilt);
      cam.z = cam.targetZ = clampVal(cam.z + worldDz, r.minZ, r.maxZ);
    }
    this._applyCameraTransform(0, 0);
    this.dirty = true;
    return true;
  }

  fit(initMode = false, initState = null) {
    this.dirty = true;
    if (!this.l) return;
    const c = this.renderer.domElement, w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    this.renderer.getSize(_tmpDim2);
    if (w !== _tmpDim2.x || h !== _tmpDim2.y) this.renderer.setSize(w, h, false);

    // Dynamically measure actual top HUD (+ fruit counter tray) & bottom Booster Dock clearance so
    // the 3D board always centers cleanly inside the playable gap on EVERY mobile aspect ratio!
    const cr = c.getBoundingClientRect();
    let topPx = h <= 670 ? 84 : 104;
    let botPx = h <= 670 ? 74 : 90;
    const hudEl = document.querySelector('#screen-play .hud-top') || document.querySelector('#screen-play .play-hud');
    const ordersEl = document.getElementById('hud-orders');
    const dockEl = document.querySelector('#screen-play .booster-dock');
    if (hudEl && cr.height > 0) {
      const hr = hudEl.getBoundingClientRect();
      let hudBot = hr.bottom;
      if (ordersEl && !ordersEl.hidden) {
        const or = ordersEl.getBoundingClientRect();
        if (or.height > 0) hudBot = Math.max(hudBot, or.bottom);
      }
      if (hudBot > cr.top) topPx = Math.max(76, Math.min(h * 0.24, hudBot - cr.top + 26));
    }
    if (dockEl && cr.height > 0) {
      const dr = dockEl.getBoundingClientRect();
      if (dr.height > 0 && cr.bottom > dr.top) botPx = Math.max(56, Math.min(h * 0.24, cr.bottom - dr.top + 6));
    }

    const b = this.bounds;
    const isBig = !!(this.l.isBigLevel || this.l.source?.flags?.big);
    const isVertical = !!(this.l.isVertical || this.l.source?.flags?.vertical);
    const layout = computeCameraLayout({ bounds: b, width: w, height: h, topPx, botPx, isVertical, isBigLevel: isBig });
    const startCell = initState?.pos || this.l.start;
    const [headX, headZ] = startCell ? point(startCell) : [layout.midX, layout.midZ];
    const initMagnet = (initState?.boosters?.magnet || 0) > 0;

    const needInit = initMode || !this.cam || this.cam.mode !== layout.mode;
    if (needInit) {
      const baseExtra = {
        boosterFocus: false,
        magnetActive: initMagnet,
        loseInBoard: false,
        orthoOffset: getBoosterOrthoOffset(false, initMagnet, false),
        orthoTween: null,
        panning: false
      };
      if (layout.mode === 'big') {
        // Big Level: full-board overview until first move, then smooth 18..24-col 2D follow!
        this.cam = {
          mode: 'big',
          phase: 'overview',
          firstMoved: false,
          layout,
          fw: layout.overviewFw,
          targetFw: layout.overviewFw,
          x: layout.midX,
          z: layout.midZ,
          targetX: layout.midX,
          targetZ: layout.midZ,
          ...baseExtra
        };
      } else if (layout.mode === 'vertical') {
        // Vertical Level: keep horizontal width readable + reveal pan from far/crate end to snake head!
        const r = computeClampedRange(b, layout, layout.vertFw);
        const headClampedZ = clampVal(headZ, r.minZ, r.maxZ);
        const revealFromZ = headZ > layout.midZ ? r.minZ : r.maxZ;
        const doReveal = !this.reduced && Math.abs(revealFromZ - headClampedZ) > 2.2;
        this.cam = {
          mode: 'vertical',
          phase: doReveal ? 'reveal' : 'follow',
          layout,
          fw: layout.vertFw,
          targetFw: layout.vertFw,
          x: layout.midX,
          z: doReveal ? revealFromZ : headClampedZ,
          targetX: layout.midX,
          targetZ: headClampedZ,
          revealT: 0,
          revealHold: 0.36,
          revealDur: 1.05,
          revealFromZ,
          revealToZ: headClampedZ,
          ...baseExtra
        };
      } else {
        // Normal Level: static full-board fit cleanly framed between HUD and booster dock
        this.cam = {
          mode: 'normal',
          phase: 'static',
          layout,
          fw: layout.overviewFw,
          targetFw: layout.overviewFw,
          x: layout.midX,
          z: layout.midZ,
          targetX: layout.midX,
          targetZ: layout.midZ,
          ...baseExtra
        };
      }
    } else {
      // Viewport or HUD layout settled/resized: update layout metrics while preserving live follow/reveal/booster state!
      const cam = this.cam;
      cam.layout = layout;
      const effFw = applyBoosterOrthoOffset(cam.fw, layout.aspect, cam.orthoOffset);
      if (cam.mode === 'normal') {
        cam.fw = cam.targetFw = layout.overviewFw;
        cam.x = cam.targetX = layout.midX;
        cam.z = cam.targetZ = layout.midZ;
      } else if (cam.mode === 'vertical') {
        cam.fw = cam.targetFw = layout.vertFw;
        const r = computeClampedRange(b, layout, applyBoosterOrthoOffset(cam.fw, layout.aspect, cam.orthoOffset));
        cam.x = cam.targetX = layout.midX;
        if (cam.phase === 'reveal') {
          cam.revealFromZ = headZ > layout.midZ ? r.minZ : r.maxZ;
          cam.revealToZ = clampVal(headZ, r.minZ, r.maxZ);
          cam.targetZ = cam.revealToZ;
          if (cam.revealT <= 0.05) cam.z = cam.revealFromZ;
        } else {
          cam.targetZ = clampVal(cam.targetZ, r.minZ, r.maxZ);
          cam.z = clampVal(cam.z, r.minZ, r.maxZ);
        }
      } else if (cam.mode === 'big') {
        if (cam.phase === 'overview') {
          cam.fw = cam.targetFw = layout.overviewFw;
          cam.x = cam.targetX = layout.midX;
          cam.z = cam.targetZ = layout.midZ;
        } else {
          cam.targetFw = Math.min(layout.overviewFw, cam.targetFw);
          cam.fw = Math.min(layout.overviewFw, cam.fw);
          const r = computeClampedRange(b, layout, effFw);
          cam.targetX = clampVal(cam.targetX, r.minX, r.maxX);
          cam.targetZ = clampVal(cam.targetZ, r.minZ, r.maxZ);
          cam.x = clampVal(cam.x, r.minX, r.maxX);
          cam.z = clampVal(cam.z, r.minZ, r.maxZ);
        }
      }
    }

    this._applyCameraTransform(0, 0);

    // Soft overhead-front sun shadow frustum covering the board cleanly
    if (this.sunLight && this.sunTarget) {
      const half = Math.max(layout.spanX, layout.spanZ) * 0.65 + 4;
      this.sunLight.position.set(layout.midX - 4.5, 26, layout.midZ + 7.5);
      this.sunTarget.position.set(layout.midX, 0, layout.midZ);
      this.sunTarget.updateMatrixWorld();
      const sc = this.sunLight.shadow.camera;
      sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half;
      sc.updateProjectionMatrix();
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  _applyCameraTransform(shakeX = 0, shakeZ = 0) {
    const cam = this.cam;
    if (!cam) return;
    const { aspect, topPx, botPx, h, cosTilt, sinTilt } = cam.layout;
    const fw = applyBoosterOrthoOffset(cam.fw, aspect, cam.orthoOffset || 0);
    const fh = fw / aspect;
    this.camera.left = -fw * 0.5;
    this.camera.right = fw * 0.5;
    this.camera.top = fh * 0.5;
    this.camera.bottom = -fh * 0.5;
    const zShift = -(((topPx - botPx) * 0.5) / h) * (fh / cosTilt);
    const tx = cam.x;
    const tz = cam.z + 0.16 + zShift;
    const dist = 26;
    this.camBase.set(tx, dist * cosTilt, tz + dist * sinTilt);
    if (!this.camTarget) this.camTarget = V(tx, 0.14, tz);
    else this.camTarget.set(tx, 0.14, tz);
    this.camera.position.set(this.camBase.x + shakeX, this.camBase.y, this.camBase.z + shakeZ);
    this.camera.lookAt(this.camTarget);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  _updateCamera(dt, state, headPt, isMoving) {
    const cam = this.cam;
    if (!cam) return;
    let shakeX = 0, shakeZ = 0;
    if (this.shakeT > 0) {
      this.shakeT = Math.max(0, this.shakeT - dt);
      const s = (this.shakeT / 0.25) * this.shakeAmp;
      shakeX = (Math.random() - 0.5) * s;
      shakeZ = (Math.random() - 0.5) * s;
    }

    // Automatically track Magnet booster active state (+10 orthoSize, non-stacking with +7 booster focus!)
    const magOn = (state?.boosters?.magnet || 0) > 0;
    if (magOn !== cam.magnetActive) {
      cam.magnetActive = magOn;
      this._syncBoosterOrthoTween();
    }

    // Advance 0.25s booster/Magnet orthographic offset tween
    let tweenMoved = false;
    if (cam.orthoTween) {
      cam.orthoTween.elapsed += dt;
      const u = Math.min(1, cam.orthoTween.elapsed / Math.max(0.01, cam.orthoTween.duration));
      const ease = 1 - Math.pow(1 - u, 3);
      cam.orthoOffset = cam.orthoTween.from + (cam.orthoTween.to - cam.orthoTween.from) * ease;
      tweenMoved = true;
      if (u >= 1) {
        cam.orthoOffset = cam.orthoTween.to;
        cam.orthoTween = null;
      }
    }

    const b = this.bounds;
    const layout = cam.layout;

    if (cam.mode === 'normal') {
      if (tweenMoved) {
        this._applyCameraTransform(shakeX, shakeZ);
      } else if (shakeX || shakeZ) {
        this.camera.position.set(this.camBase.x + shakeX, this.camBase.y, this.camBase.z + shakeZ);
      } else if (this.camBase) {
        this.camera.position.copy(this.camBase);
      }
      return;
    }

    if (cam.mode === 'vertical') {
      if (isMoving && cam.phase === 'reveal') {
        cam.phase = 'follow';
      }
      const effFw = applyBoosterOrthoOffset(cam.fw, layout.aspect, cam.orthoOffset);
      const r = computeClampedRange(b, layout, effFw);
      if (cam.boosterFocus) {
        // Hold focus stable (or user-panned position) and clamp cleanly as +7/+10 zoom widens
        cam.targetZ = clampVal(cam.targetZ, r.minZ, r.maxZ);
        cam.z = cam.panning ? clampVal(cam.z, r.minZ, r.maxZ) : stepDampedAxis(cam.z, cam.targetZ, 8.0, VERTICAL_MAX_SPEED, dt);
      } else if (cam.phase === 'reveal') {
        cam.revealT += dt;
        const t = Math.max(0, cam.revealT - cam.revealHold) / Math.max(0.01, cam.revealDur);
        if (t >= 1) {
          cam.z = cam.targetZ = clampVal(cam.revealToZ, r.minZ, r.maxZ);
          cam.phase = 'follow';
        } else if (t > 0) {
          const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          cam.z = clampVal(cam.revealFromZ + (cam.revealToZ - cam.revealFromZ) * ease, r.minZ, r.maxZ);
        }
      } else {
        const deadZ = r.visZ * DEADZONE_FRACTION;
        const lookAlpha = this.reduced ? 1 : (1 - Math.exp(-8 * dt));
        const goalLookZ = isMoving ? (headPt.dz || 0) * 1.1 : 0;
        cam.lookZ = (cam.lookZ || 0) + (goalLookZ - (cam.lookZ || 0)) * lookAlpha;
        const focusZ = headPt.z + cam.lookZ;
        cam.targetZ = applyDeadzoneAxis(cam.targetZ, focusZ, deadZ, r.minZ, r.maxZ);
        cam.z = stepDampedAxis(cam.z, cam.targetZ, 6.2, VERTICAL_MAX_SPEED, dt);
      }
      this._applyCameraTransform(shakeX, shakeZ);
      return;
    }

    if (cam.mode === 'big') {
      if (isMoving && cam.phase === 'overview') {
        this.notifyFirstMove(state);
      }
      // `CanChangePlayZoom` (0x1eb5970): only step tail-length zoom when in active follow and NOT in booster focus/tween!
      const canChangePlayZoom = cam.phase === 'follow' && !cam.boosterFocus && !cam.orthoTween;
      if (canChangePlayZoom) {
        const carried = state?.tail?.length || 0;
        const targetCols = computeBigTargetCols(carried);
        cam.targetFw = Math.min(layout.overviewFw, targetCols / 0.94);
        cam.fw += (cam.targetFw - cam.fw) * (1 - Math.exp(-(dt / ZOOM_SMOOTH_TIME) * 1.5));
      } else if (cam.phase === 'overview') {
        cam.targetFw = layout.overviewFw;
        cam.fw = layout.overviewFw;
      }

      const effFw = applyBoosterOrthoOffset(cam.fw, layout.aspect, cam.orthoOffset);
      const r = computeClampedRange(b, layout, effFw);

      if (cam.phase === 'overview' && !cam.boosterFocus) {
        cam.targetX = cam.x = layout.midX;
        cam.targetZ = cam.z = layout.midZ;
      } else if (cam.boosterFocus) {
        // Hold focus stable (or user-panned position) and clamp cleanly as +7/+10 zoom widens
        cam.targetX = clampVal(cam.targetX, r.minX, r.maxX);
        cam.targetZ = clampVal(cam.targetZ, r.minZ, r.maxZ);
        cam.x = cam.panning ? clampVal(cam.x, r.minX, r.maxX) : stepDampedAxis(cam.x, cam.targetX, 8.0, BIG_MAX_SPEED, dt);
        cam.z = cam.panning ? clampVal(cam.z, r.minZ, r.maxZ) : stepDampedAxis(cam.z, cam.targetZ, 8.0, BIG_MAX_SPEED, dt);
      } else {
        const deadX = r.visX * DEADZONE_FRACTION;
        const deadZ = r.visZ * DEADZONE_FRACTION;
        const lookAlpha = this.reduced ? 1 : (1 - Math.exp(-8 * dt));
        const goalLookX = isMoving ? (headPt.dx || 0) * 1.15 : 0;
        const goalLookZ = isMoving ? (headPt.dz || 0) * 1.15 : 0;
        cam.lookX = (cam.lookX || 0) + (goalLookX - (cam.lookX || 0)) * lookAlpha;
        cam.lookZ = (cam.lookZ || 0) + (goalLookZ - (cam.lookZ || 0)) * lookAlpha;
        const focusX = headPt.x + cam.lookX;
        const focusZ = headPt.z + cam.lookZ;
        cam.targetX = applyDeadzoneAxis(cam.targetX, focusX, deadX, r.minX, r.maxX);
        cam.targetZ = applyDeadzoneAxis(cam.targetZ, focusZ, deadZ, r.minZ, r.maxZ);
        cam.x = stepDampedAxis(cam.x, cam.targetX, 6.2, BIG_MAX_SPEED, dt);
        cam.z = stepDampedAxis(cam.z, cam.targetZ, 6.2, BIG_MAX_SPEED, dt);
      }
      this._applyCameraTransform(shakeX, shakeZ);
    }
  }

  setDragTarget(wx, wz, active = true) {
    if (!this.dragRing) return;
    this.dragRing.visible = !!active;
    if (active) {
      this.dragRing.position.set(wx, 0.14, wz);
      this.dirty = true;
    }
  }

  setTapPathPreview(cells, tapIdx = -1) {
    if (!this.tapPreview || !this.previewDots) return;
    const list = Array.isArray(cells) ? cells.slice(0, 64) : [];
    if (!list.length) {
      this.clearTapPathPreview(true);
      return;
    }
    const tp = this.tapPreview;
    // Skip redundant reset if the active non-fading trail already matches the exact same upcoming cells
    const rem = tp.cells.length - tp.headIdx;
    if (!tp.fading && tp.alpha >= 0.99 && tp.tapIdx === tapIdx && rem === list.length
      && tp.cells[tp.headIdx] === list[0] && tp.cells[tp.cells.length - 1] === list[list.length - 1]) {
      return;
    }
    tp.cells = list;
    tp.tapIdx = tapIdx;
    tp.headIdx = 0;
    tp.alpha = 1;
    tp.fading = false;
    this.dirty = true;
  }

  advanceTapPathPreview(posKey) {
    const tp = this.tapPreview;
    if (!tp || !tp.cells.length || !posKey) return;
    const prevHead = tp.headIdx;
    const flatPos = posKey.split(',').slice(0, 2).join(',');
    // Advance headIdx past the current tile so the locomotive smoothly "eats" the preview dots
    for (let i = tp.headIdx; i < Math.min(tp.cells.length, tp.headIdx + 4); i++) {
      const ck = tp.cells[i];
      if (ck === posKey || ck.split(',').slice(0, 2).join(',') === flatPos) {
        tp.headIdx = i + 1;
        break;
      }
    }
    // Subtle golden confirmation pulse the instant the snake passes through the user's tapped waypoint!
    if (tp.tapIdx >= 0 && prevHead <= tp.tapIdx && tp.headIdx > tp.tapIdx && tp.cells[tp.tapIdx]) {
      const [tx, tz, th = 0] = point(tp.cells[tp.tapIdx]);
      this.vfx.spawnRing(tx, th * BRIDGE_H + 0.10, tz, '#ffe14d', 1.18, 0.22);
    }
    if (tp.headIdx >= tp.cells.length) {
      tp.fading = true;
    }
  }

  clearTapPathPreview(immediate = false) {
    const tp = this.tapPreview;
    if (!tp) return;
    if (immediate || tp.alpha <= 0.01) {
      tp.cells = [];
      tp.headIdx = 0;
      tp.alpha = 0;
      tp.fading = false;
      if (this.previewDots) this.previewDots.count = 0;
      if (this.previewDestRing) this.previewDestRing.visible = false;
      if (this.previewTapMarker) this.previewTapMarker.visible = false;
    } else {
      tp.fading = true;
    }
  }

  _updateTapPreview(dt) {
    const tp = this.tapPreview;
    if (!tp || !this.previewDots || !this.previewDestRing) return;
    if (!tp.cells.length || tp.alpha <= 0.005) {
      if (this.previewDots.count !== 0) this.previewDots.count = 0;
      if (this.previewDestRing.visible) this.previewDestRing.visible = false;
      if (this.previewTapMarker?.visible) this.previewTapMarker.visible = false;
      tp.alpha = 0;
      return;
    }
    if (tp.fading) {
      tp.alpha = Math.max(0, tp.alpha - dt / 0.35);
      if (tp.alpha <= 0.005) {
        tp.cells = [];
        tp.headIdx = 0;
        tp.alpha = 0;
        tp.fading = false;
        this.previewDots.count = 0;
        this.previewDestRing.visible = false;
        if (this.previewTapMarker) this.previewTapMarker.visible = false;
        return;
      }
    }

    const fadeOp = tp.alpha;
    if (this.previewDotMat) this.previewDotMat.opacity = 0.78 * fadeOp;

    const tmp = this.dummy;
    let count = 0;
    const total = tp.cells.length;
    for (let i = tp.headIdx; i < total && count < 64; i++) {
      const [cx, cz, ch = 0] = point(tp.cells[i]);
      const isTapSpot = tp.tapIdx >= 0 && i === tp.tapIdx;
      const isCoast = tp.tapIdx >= 0 && i > tp.tapIdx;
      const isLast = i === total - 1;
      // Traveling wave forward from locomotive toward destination so travel direction reads instantaneously!
      const wave = this.reduced ? 1 : (0.86 + 0.22 * Math.sin(this.clock * 11.5 - i * 0.75));
      const baseScale = isTapSpot ? 1.32 : (isLast ? 1.05 : (isCoast ? 0.76 : 0.92));
      const sc = baseScale * wave * (0.72 + 0.28 * fadeOp);
      tmp.position.set(cx, ch * BRIDGE_H + 0.095, cz);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.set(sc, 1, sc);
      tmp.updateMatrix();
      this.previewDots.setMatrixAt(count, tmp.matrix);
      this.previewDots.setColorAt(count, isTapSpot ? _tmpPreviewTouchCol : (isCoast ? _tmpPreviewCoastCol : _tmpPreviewTapCol));
      count++;
    }
    this.previewDots.count = count;
    this.previewDots.instanceMatrix.needsUpdate = true;
    if (this.previewDots.instanceColor) this.previewDots.instanceColor.needsUpdate = true;

    // Prominent golden waypoint highlight on the exact cell the player touched (stays lit until the snake passes through it!)
    const showTapPin = this.previewTapMarker && tp.tapIdx >= 0 && tp.tapIdx < total && tp.tapIdx >= tp.headIdx;
    if (showTapPin) {
      const [tx, tz, th = 0] = point(tp.cells[tp.tapIdx]);
      this.previewTapMarker.visible = true;
      this.previewTapMarker.position.set(tx, th * BRIDGE_H + 0.105, tz);
      const tapPulse = this.reduced ? 1 : (0.94 + 0.14 * Math.sin(this.clock * 9.6));
      this.previewTapMarker.scale.setScalar(tapPulse * (0.85 + 0.15 * fadeOp));
      if (this.previewTapRingMat) this.previewTapRingMat.opacity = 0.96 * fadeOp;
      if (this.previewTapFillMat) this.previewTapFillMat.opacity = 0.34 * fadeOp;
      if (this.previewTapCoreMat) this.previewTapCoreMat.opacity = 0.98 * fadeOp;
    } else if (this.previewTapMarker) {
      this.previewTapMarker.visible = false;
    }

    // Soft pulsing cyan destination ring at the final junction / crate stop cell (hidden if identical to the golden tap pin)
    const tapIsFinal = showTapPin && tp.tapIdx === total - 1;
    if (tapIsFinal) {
      this.previewDestRing.visible = false;
    } else {
      const [dx, dz, dh = 0] = point(tp.cells[total - 1]);
      this.previewDestRing.visible = true;
      this.previewDestRing.position.set(dx, dh * BRIDGE_H + 0.098, dz);
      const ringPulse = this.reduced ? 1 : (0.94 + 0.12 * Math.sin(this.clock * 8.2));
      this.previewDestRing.scale.setScalar(ringPulse * (0.85 + 0.15 * fadeOp));
      if (this.previewDestRingMat) this.previewDestRingMat.opacity = 0.82 * fadeOp;
      if (this.previewDestFillMat) this.previewDestFillMat.opacity = 0.22 * fadeOp;
    }
  }

  clearPickHighlights() {
    const disposed = new Set();
    for (const r of this.pickRings) {
      this.world.remove(r);
      r.traverse?.(ch => {
        if (ch.material && !disposed.has(ch.material)) {
          disposed.add(ch.material);
          ch.material.dispose?.();
        }
      });
    }
    this.pickRings.length = 0;
  }

  showPickHighlights(cells, color = '#38bdf8', useTrays = true, style = 'ring') {
    this.clearPickHighlights();
    if (!cells.length) return;
    if (style === 'arrow') {
      // Chunky 3D golden-orange target arrow pointing directly into each crate (exact match to b_11..b_20!)
      const arrowGeo = geo('boomerangTargetArrowV1', () => {
        const sh = new T.Shape();
        const sw = 0.28, hw = 0.74, tailY = -0.82, neckY = 0.04, tipY = 0.90;
        sh.moveTo(-sw + 0.08, tailY);
        sh.lineTo(sw - 0.08, tailY);
        sh.quadraticCurveTo(sw, tailY, sw, tailY + 0.09);
        sh.lineTo(sw, neckY);
        sh.lineTo(hw - 0.08, neckY);
        sh.quadraticCurveTo(hw + 0.04, neckY, hw - 0.03, neckY + 0.14);
        sh.lineTo(0.11, tipY - 0.06);
        sh.quadraticCurveTo(0, tipY + 0.06, -0.11, tipY - 0.06);
        sh.lineTo(-hw + 0.03, neckY + 0.14);
        sh.quadraticCurveTo(-hw - 0.04, neckY, -hw + 0.08, neckY);
        sh.lineTo(-sw, neckY);
        sh.lineTo(-sw, tailY + 0.09);
        sh.quadraticCurveTo(-sw, tailY, -sw + 0.08, tailY);
        const g = new T.ExtrudeGeometry(sh, {
          depth: 0.16,
          bevelEnabled: true,
          bevelThickness: 0.045,
          bevelSize: 0.04,
          bevelSegments: 2
        });
        g.rotateX(-PI / 2);
        return g;
      });
      const rimMat = new T.MeshStandardMaterial({ color: '#c2410c', roughness: 0.55, metalness: 0.05 });
      const bodyMat = new T.MeshStandardMaterial({
        color: '#ffa812',
        emissive: '#ff8800',
        emissiveIntensity: 0.28,
        roughness: 0.28,
        metalness: 0.04
      });
      const topMat = new T.MeshBasicMaterial({ color: '#ffe34d', toneMapped: false });
      const glowMat = new T.MeshBasicMaterial({ color: '#ffd43b', transparent: true, opacity: 0.34, depthWrite: false, toneMapped: false });
      const glowGeo = geo('boomArrowGlowDiscV1', () => {
        const g = new T.CircleGeometry(0.92, 24);
        g.rotateX(-PI / 2);
        return g;
      });
      for (const k of cells) {
        const c = this.crates[k];
        const [mx, mz] = point(k);
        const cx = c ? c.loc.x : mx;
        const cz = c ? c.loc.z : mz - 1;
        let dx = cx - mx, dz = cz - mz;
        const len = Math.hypot(dx, dz);
        if (len < 0.05) { dx = 0; dz = -1; } else { dx /= len; dz /= len; }
        const ax = mx - dx * 0.30;
        const az = mz - dz * 0.30;
        const grp = new T.Group();
        grp.position.set(ax, 0.76, az);
        grp.rotation.y = Math.atan2(-dx, -dz);
        grp.scale.setScalar(1.24);
        grp.userData = { cell: k, style: 'arrow', baseX: ax, baseY: 0.76, baseZ: az, ux: dx, uz: dz, baseScale: 1.24 };

        const rim = new T.Mesh(arrowGeo, rimMat);
        rim.position.set(0, -0.06, 0.05);
        rim.scale.set(1.11, 0.95, 1.11);
        rim.renderOrder = 22;
        const body = new T.Mesh(arrowGeo, bodyMat);
        body.position.set(0, 0, 0);
        body.renderOrder = 23;
        const cap = new T.Mesh(arrowGeo, topMat);
        cap.position.set(0, 0.16, 0.02);
        cap.scale.set(0.74, 0.24, 0.74);
        cap.renderOrder = 24;
        const glow = new T.Mesh(glowGeo, glowMat);
        glow.position.set(0, -0.58, 0.05);
        glow.renderOrder = 20;
        grp.add(glow, rim, body, cap);
        this.world.add(grp);
        this.pickRings.push(grp);
      }
      this.dirty = true;
      return;
    }
    if (style === 'shovel') {
      // Glowing white flat-top hexagonal exit rings matching Snacky Dash Shovel Mode (28_gameplay_shovel_mode.png)
      const makeHexRingGeo = (rIn, rOut, key) => geo(key, () => {
        const outer = new T.Shape();
        for (let i = 0; i < 6; i++) {
          const a = (i * PI) / 3;
          const px = Math.cos(a) * rOut;
          const py = Math.sin(a) * rOut;
          if (i === 0) outer.moveTo(px, py); else outer.lineTo(px, py);
        }
        outer.closePath();
        const hole = new T.Path();
        for (let i = 0; i < 6; i++) {
          const a = (i * PI) / 3;
          const px = Math.cos(a) * rIn;
          const py = Math.sin(a) * rIn;
          if (i === 0) hole.moveTo(px, py); else hole.lineTo(px, py);
        }
        hole.closePath();
        outer.holes.push(hole);
        const g = new T.ShapeGeometry(outer);
        g.rotateX(-PI / 2);
        return g;
      });
      const hexFillGeo = geo('shovelHexFillV2', () => {
        const sh = new T.Shape();
        for (let i = 0; i < 6; i++) {
          const a = (i * PI) / 3;
          const px = Math.cos(a) * 0.72;
          const py = Math.sin(a) * 0.72;
          if (i === 0) sh.moveTo(px, py); else sh.lineTo(px, py);
        }
        sh.closePath();
        const g = new T.ShapeGeometry(sh);
        g.rotateX(-PI / 2);
        return g;
      });
      const ringGeo = makeHexRingGeo(0.62, 0.85, 'shovelHexRingV3');
      const glowGeo = makeHexRingGeo(0.54, 0.99, 'shovelHexGlowV3');
      const fillMat = new T.MeshBasicMaterial({ color: '#d4a35d', transparent: true, opacity: 0.44, depthWrite: false, toneMapped: false });
      const glowMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.36, depthWrite: false, toneMapped: false });
      const ringMat = new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
      for (const k of cells) {
        const [x, z] = point(k);
        const grp = new T.Group();
        grp.position.set(x, 0.56, z);
        grp.userData = { cell: k, style: 'shovel', baseScale: 1 };
        const fill = new T.Mesh(hexFillGeo, fillMat);
        fill.position.y = -0.02;
        fill.renderOrder = 21;
        const glow = new T.Mesh(glowGeo, glowMat);
        glow.position.y = -0.01;
        glow.renderOrder = 22;
        const ring = new T.Mesh(ringGeo, ringMat);
        ring.renderOrder = 23;
        grp.add(fill, glow, ring);
        this.world.add(grp);
        this.pickRings.push(grp);
      }
      this.dirty = true;
      return;
    }
    const ringGeo = geo('pickTargetRing', () => new T.TorusGeometry(0.50, 0.06, 8, 28));
    const ringMat = new T.MeshBasicMaterial({ color });
    for (const k of cells) {
      const c = useTrays && this.crates[k];
      const [x, z] = c ? [c.loc.x, c.loc.z] : point(k);
      const m = new T.Mesh(ringGeo, ringMat);
      m.rotation.x = -PI / 2;
      m.userData.cell = k;
      m.position.set(x, 0.26, z);
      this.world.add(m);
      this.pickRings.push(m);
    }
    this.dirty = true;
  }

  ensure(n) {
    while (this.segs.length < n) {
      this.segs.push({ yaw: this.headYaw || 0, bank: 0, stun: 0, pop: 0, vx: 0, vy: 0, vz: 0, hasPos: false });
    }
  }

  placeCargo(shadows = true) {
    const tmp = this.dummy;
    for (const v of Object.values(this.field)) v.mesh.count = 0;
    if (shadows) this.shadowCloud.count = 0;
    const list = this.liveItems || Object.values(this.items);
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const { x, z, bh, angle, kind, live } = a;
      if (!live) continue;
      const isSec = this.secretCells?.has(a.key);
      const t = this.clock - this.waveAt - 0.008 * (a.global % 18);
      const p = this.reduced ? 1 : Math.min(1, Math.max(0, t / 0.18));
      const overshoot = this.reduced || p <= 0 || t >= 0.30 ? 1 : 1 + 0.18 * Math.sin(PI * Math.min(1, Math.max(0, (t - 0.12) / 0.18)));
      const lift = t < 0.32 && p > 0 ? 0.24 * Math.sin(PI * Math.min(1, t / 0.32)) : 0;
      const bob = !this.soft && !this.reduced ? 0.024 * Math.sin(this.clock * 2.8 + x * 1.5 + z * 0.5) : 0;
      if (p > 0 && !isSec) {
        tmp.rotation.set(0, angle + (this.reduced ? 0 : this.clock * 0.20), 0);
        tmp.position.set(x, bh * BRIDGE_H + 0.35 + lift + bob, z);
        tmp.scale.setScalar(1.72 * p * overshoot);
        tmp.updateMatrix();
        const mesh = this.field[kind].mesh;
        mesh.setMatrixAt(mesh.count++, tmp.matrix);
      }
      if (shadows) {
        tmp.rotation.set(-PI / 2, 0, 0);
        tmp.position.set(x, bh * BRIDGE_H + 0.03, z + 0.03);
        tmp.scale.set(0.38, 0.28, 1);
        tmp.updateMatrix();
        this.shadowCloud.setMatrixAt(this.shadowCloud.count++, tmp.matrix);
      }
    }
    for (const v of Object.values(this.field)) v.mesh.instanceMatrix.needsUpdate = true;
    if (shadows) this.shadowCloud.instanceMatrix.needsUpdate = true;
  }

  sync(s) {
    this.dirty = true;
    if (s.wave !== this.waveIndex) { this.waveIndex = s.wave; this.waveAt = this.clock; }

    // Sync Orange Mystery '?' SecretCollectible pouches on track (matches Level 84 + 109 secret boards!)
    this.secretCells = new Set();
    for (const k of Object.keys(s.left || {})) {
      if (isSecret(this.l, s, { at: k, wave: s.wave })) this.secretCells.add(k);
    }
    this.secretMeshes ||= {};
    for (const [k, m] of Object.entries(this.secretMeshes)) {
      if (!this.secretCells.has(k)) { this.world.remove(m); delete this.secretMeshes[k]; }
    }
    const secretQGeo = geo('secret-q-plane-v1', () => {
      const g = new T.PlaneGeometry(0.64, 0.64);
      g.rotateX(-PI / 2);
      return g;
    });
    for (const k of this.secretCells) {
      if (!this.secretMeshes[k]) {
        const [sx, sz, sbh = 0] = point(k);
        const sg = new T.Group();
        sg.position.set(sx, sbh * BRIDGE_H, sz);
        // Chunky rounded bright-orange mystery gift pouch/sack (matches Level 84 orange '?' blocks!)
        add(sg, box(0.66, 0.16, 0.66, 0.06), mat('#cc5200', 0.48), 0, 0.12, 0);
        add(sg, box(0.62, 0.42, 0.62, 0.13), mat('#ff8b14', 0.30), 0, 0.34, 0);
        add(sg, cyl(0.24, 0.30, 0.10, 10), mat('#ffaa26', 0.28), 0, 0.56, 0);
        const qMat = new T.MeshBasicMaterial({
          map: getSecretQuestionTexture(), transparent: true, depthWrite: false, toneMapped: false
        });
        this.transientMaterials.push(qMat);
        const qMesh = new T.Mesh(secretQGeo, qMat);
        qMesh.position.set(0, 0.65, 0);
        qMesh.renderOrder = 14;
        sg.add(qMesh);
        sg.userData = { baseY: sbh * BRIDGE_H, phase: (sx * 1.3 + sz * 0.8) % TAU };
        this.world.add(sg);
        this.secretMeshes[k] = sg;
      }
    }

    this.liveItems = [];
    for (const a of Object.values(this.items)) {
      a.live = s.left[a.key] === a.kind;
      if (a.live) this.liveItems.push(a);
    }
    this.placeCargo();

    for (const [k, c] of Object.entries(this.crates)) {
      const info = s.crates[k];
      if (!info) { c.root.visible = false; continue; }
      c.remain = info.n;
      c.root.visible = true;
      const isExtraLocked = !info.kind && this.l.targets[k]?.extra;
      const isClosed = !info.done && (info.closed || info.covered || isExtraLocked);
      const showShutter = isClosed && !info.covered;
      c.closed.visible = !!showShutter;
      if (showShutter !== c.wasClosed) {
        c.wasClosed = showShutter;
        c.shutterPopT = 0.26;
      }
      if (c.shutterRimMat && showShutter) {
        const baseHex = isExtraLocked ? '#64748b' : (COLORS[info.kind] || '#ff6699');
        _tmpCol.set(baseHex);
        c.shutterRimMat.color.copy(_tmpCol).multiplyScalar(0.84);
        c.shutterDoorMat.color.copy(_tmpCol).lerp(_tmpWhite, 0.12);
        c.shutterInsetMat.color.copy(_tmpCol).lerp(_tmpWhite, 0.34);
      }
      if (c.pallet) c.pallet.visible = !!info.done && !isClosed;
      if (c.badge) c.badge.visible = !info.done && !info.covered;
      c.canDeliver = !info.done && !isClosed && s.tail.some(t => t.kind === info.kind);
      if (c.retMat) {
        if (c.canDeliver) {
          c.retMat.color.set('#ff8c1a');
          c.retMat.opacity = 0.96;
        } else {
          c.retMat.color.set('#34333d');
          c.retMat.opacity = 0.72;
        }
      }
      const old = c.g;
      c.g = c.groups[info.kind] || null;
      for (const g of Object.values(c.groups)) g.visible = g === c.g && !isClosed;
      const orders = s.dockOrders?.[k] || this.l.targets[k].order;
      const nextCount = Math.max(0, Math.min(c.stack.children.length, orders.length - info.index - 1));
      c.stack.children.forEach((shell, i) => {
        shell.visible = !info.done && !info.covered && !isExtraLocked && i < nextCount;
        if (!shell.visible) return;
        const upcoming = orders[info.index + i + 1];
        setStationShell(shell, upcoming.kind, upcoming.n);
        // Each lower stack crate occupies its own exact 0.173u vertical slice strictly below the top crate
        // with a tiny 1.6% progressive XZ inset so outer walls & inner rims NEVER coplanar Z-fight!
        const sy = 0.34;
        const inset = 1 - (i + 1) * 0.016;
        const baseY = 0.29 + (nextCount - i - 1) * 0.175;
        shell.scale.set(inset, sy, inset);
        shell.position.set(0, baseY - 0.29 * sy, 0);
      });
      if (c.g) c.g.position.y = nextCount * 0.175;
      if (c.closed) c.closed.position.y = nextCount * 0.175;
      const filled = info.cap - info.n;
      const slots = c.g?.userData.setCapacity?.(info.cap) || 9;
      if (c.order !== info.index || filled < c.filled) c.arrivals.fill(0);
      c.order = info.index;
      c.filled = filled;
      c.shown = filled > 0 ? 1 + (filled - 1) % slots : 0;
      if (old && old !== c.g) { c.enter = this.clock; c.stamp = this.clock - 0.25; }
    }

    if (this.extraMesh) this.extraMesh.visible = !s.extraRouteOpen;

    const b = s.barriers || {};
    for (const [k, o] of Object.entries(this.barrierMeshes.walls)) {
      const ws = b.walls?.[k];
      const nowOpen = !!ws?.open;
      const curHealth = ws?.health ?? 0;
      if (nowOpen && !o.open) {
        this.vfx.spawnRockShatter(o.cx, 0.35, o.cz);
        for (const eb of o.endBadges || []) this.vfx.spawnWhiteDustBurst(eb.x, 0.50, eb.z);
        this.triggerShake(0.24, 0.16);
      } else if (!nowOpen && curHealth !== o.health) {
        for (const eb of o.endBadges || []) {
          eb.mat.map = getWallNumberTexture(curHealth);
          eb.mat.needsUpdate = true;
          eb.popT = 0.28;
        }
        o.shakeT = 0.22;
      }
      o.health = curHealth;
      o.open = nowOpen;
      const wallSpec = this.l.barriers?.walls?.[k];
      const wallUnderCurtain = !!wallSpec?.cells?.length && wallSpec.cells.every(c =>
        (this.l.barriers?.curtainByCell?.[c] || []).some(cid => !b.curtains?.[cid]?.open)
      );
      o.mesh.visible = !nowOpen && !wallUnderCurtain;
      for (const eb of o.endBadges || []) {
        const ebCell = `${Math.round(eb.x)},${Math.round(eb.z)}`;
        const ebCovered = (this.l.barriers?.curtainByCell?.[ebCell] || []).some(cid => !b.curtains?.[cid]?.open);
        eb.mesh.visible = !nowOpen && !ebCovered;
      }
    }
    for (const [k, o] of Object.entries(this.barrierMeshes.rising)) {
      o.open = !!b.rising?.[k]?.open;
    }
    for (const [k, o] of Object.entries(this.barrierMeshes.curtains)) {
      const cs = b.curtains?.[k];
      const nowOpen = !!cs?.open;
      const curRem = cs?.remaining ?? 0;
      if (nowOpen && !o.open) {
        this.vfx.spawnRing(o.cx, 0.25, o.cz, '#efb53c', 2.6, 0.42);
        this.vfx.spawnConfetti(o.cx, 0.58, o.cz, 14);
        this.vfx.spawnPopText(o.cx, 1.0, o.cz, 'CLEARED!', { bg: '#fef3c7', border: '#b45309', color: '#78350f' });
      } else if (!nowOpen && curRem !== o.remaining && o.badgeMat) {
        o.badgeMat.map = getCurtainBadgeTexture(o.kindColor, curRem);
        o.badgeMat.needsUpdate = true;
        o.popT = 0.26;
      }
      o.remaining = curRem;
      o.open = nowOpen;
      o.mesh.visible = !nowOpen;
      if (o.badge) o.badge.visible = !nowOpen;
    }

    for (const [k, slot] of Object.entries(this.arrowSlots || {})) {
      const d = s.arrowDirections?.[k] || this.l.arrows[k];
      const nextYaw = arrowYaw(d);
      if (slot.isFlipping && Math.abs(Math.atan2(Math.sin(nextYaw - slot.yaw), Math.cos(nextYaw - slot.yaw))) > 0.2) {
        slot.flipPop = 0.30;
      }
      slot.yaw = nextYaw;
      const flatK = k.split(',').slice(0, 2).join(',');
      const underCurtain = (this.l.barriers?.curtainByCell?.[flatK] || []).some(cid => !b.curtains?.[cid]?.open);
      slot.m.visible = !s.stars?.destroyedGates?.[flatK] && !underCurtain;
    }

    const sw = s.switchyard || {};
    for (const [k, o] of Object.entries(this.switchBridges || {})) o.open = !!sw.bridges?.[k]?.open;
    let anySwitchActive = false;
    let switchChanged = false;
    for (const [k, sb] of Object.entries(this.switchBursts || {})) {
      const act = !!sw.switches?.[k];
      if (act) anySwitchActive = true;
      if (act !== sb.active) {
        sb.active = act;
        sb.pulseT = 0.34;
        switchChanged = true;
      }
    }
    for (const sv of this.switchVisuals || []) {
      sv.targetTilt = anySwitchActive ? 0.28 : -0.26;
      if (switchChanged) sv.popT = 0.30;
    }
    for (const [k, g] of Object.entries(this.turnoutMeshes || {})) {
      const t = sw.turnouts?.[k];
      g.g.visible = !t?.removed;
      const pos = t?.position ?? 0;
      const tileType = g.routes?.[pos] ?? g.routes?.[0] ?? 43;
      const isElbow = Object.hasOwn(ELBOW_YAW, tileType);
      if (g.elbow) g.elbow.visible = isElbow;
      if (g.straight) g.straight.visible = !isElbow;
      g.targetYaw = isElbow ? ELBOW_YAW[tileType] : (g.straightYaw || 0);
      if (pos !== g.curPos) {
        g.curPos = pos;
        g.popT = 0.30;
      }
    }

    const st = s.stars?.road || {};
    for (const [k, m] of Object.entries(this.starMeshes || {})) {
      if (!st[k]) { this.world.remove(m); delete this.starMeshes[k]; }
    }
    for (const k of Object.keys(st)) {
      if (!this.starMeshes[k]) {
        const starGeo = geo('turboStarMeshV2', () => {
          const sh = new T.Shape();
          for (let i = 0; i < 10; i++) {
            const a = i * PI * 0.2, r = i % 2 ? 0.17 : 0.36;
            const x = Math.sin(a) * r, z = Math.cos(a) * r;
            if (i === 0) sh.moveTo(x, z); else sh.lineTo(x, z);
          }
          sh.closePath();
          const g = new T.ExtrudeGeometry(sh, { depth: 0.11, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2 });
          g.rotateX(-PI / 2);
          return g;
        });
        const [x, z, sh = 0] = point(k);
        const baseY = sh * BRIDGE_H + 0.28;
        const sm = add(this.world, starGeo, mat('#ffcb1f', 0.18), x, baseY, z);
        sm.userData.baseY = baseY;
        this.starMeshes[k] = sm;
      }
    }

    this.ensure(s.tail.length);
  }

  _seedLiveTrail(s) {
    const keys = s?.trail?.length ? s.trail : [s.pos];
    const spine = buildFilletedSpine(keys);
    this.liveTrail = spine.map(pt => ({ x: pt.x, z: pt.z, h: pt.h, warp: pt.warp, dist: pt.dist }));
  }

  _pushLiveHead(x, z, h, isWarp = false) {
    if (!this.liveTrail.length) {
      this.liveTrail.push({ x, z, h, warp: false, dist: 0 });
      return;
    }
    const head = this.liveTrail[0];
    const d = Math.hypot(x - head.x, z - head.z);
    if (!isWarp && d < 0.018 && Math.abs(h - head.h) < 0.01) return;
    const warp = isWarp || d > 1.35;
    // Prepend live head position & recompute cumulative distances cheaply
    this.liveTrail.unshift({ x, z, h, warp: false, dist: 0 });
    if (warp && this.liveTrail[1]) this.liveTrail[1].warp = true;
    const step = warp ? 1.0 : d;
    for (let i = 1; i < this.liveTrail.length; i++) {
      this.liveTrail[i].dist += step;
    }
    // Keep trail trimmed to max needed length (250 wagons * 0.72 + buffer)
    const maxNeeded = Math.max(24, (this.segs.length + 6) * 0.85);
    while (this.liveTrail.length > 4 && this.liveTrail[this.liveTrail.length - 2].dist > maxNeeded) {
      this.liveTrail.pop();
    }
  }

  snap(s) {
    const [x, z, h = 0] = point(s.pos);
    this.head.position.set(x, h * BRIDGE_H, z);
    this.hs.position.set(x, 0.028 + h * BRIDGE_H, z + 0.035);
    this.head.rotation.y = this.headYaw;
    this._seedLiveTrail(s);
    for (const seg of this.segs) seg.hasPos = false;
    this.tailPuffTracker = { lastPos: null, lastSig: null, accum: 0 };
    this.dirty = true;
  }

  triggerShake(duration = 0.2, amp = 0.12) {
    if (this.reduced) return;
    this.shakeT = Math.max(this.shakeT, duration);
    this.shakeAmp = Math.max(this.shakeAmp, amp);
  }

  /** Called when locomotive launches from rest: crisp backward pitch & burst of steam */
  triggerLaunchInertia() {
    if (this.reduced) return;
    this.launchT = 0.22;
    this.brakeT = 0;
  }

  /** Called when locomotive brakes to a halt: forward nose-dip + accordion wave down wagons */
  triggerStopInertia(runLen = 2) {
    if (this.reduced) return;
    this.brakeT = 0.32;
    this.brakePower = Math.min(1.4, 0.65 + runLen * 0.14);
  }

  feedback(type, f, s) {
    if (type === 'eat') {
      const [x, z, h = 0] = point(s.pos);
      this.swipePickups = (this.swipePickups || 0) + 1;
      const canSplash = this.swipeSplashes < ANIM_SPEC.pickupSplashMaxPerSwipe && (
        this.swipeSplashes === 0 && this.swipePickups >= ANIM_SPEC.pickupSplashGuaranteeAt
        || this.swipePickups === 1
        || Math.random() < 0.45
      );
      if (canSplash) {
        this.swipeSplashes++;
        this.vfx.spawnPickupBurst(x, h * BRIDGE_H + 0.44, z, f.kind);
      } else {
        this.vfx.spawnFlash(x, h * BRIDGE_H + 0.44, z, COLORS[f.kind] || '#fff299', 0.85, 0.16);
      }
      this.pickupBounce = 0.18;
      if (this.segs.length) this.segs[this.segs.length - 1].pop = 0.22;
    } else if (type === 'pre-eat') {
      this.pickupBounce = 0.18;
      if (this.head) this.vfx.spawnFlash(this.head.position.x, this.head.position.y + 0.48, this.head.position.z, '#fff299', 1.15, 0.20);
    } else if (type === 'magnet-pull') {
      const [fx, fz, fh = 0] = point(f.from);
      const [tx, tz, th = 0] = point(s.pos);
      if (this.clock - (this.magnetPullClock || -1) > 0.25) this.magnetPullIdx = 0;
      this.magnetPullClock = this.clock;
      const stagger = (this.magnetPullIdx++) * ANIM_SPEC.magnetStaggerSec;
      this.vfx.spawnMagnetPull(fx, fh * BRIDGE_H + 0.42, fz, tx, th * BRIDGE_H + 0.48, tz, f.kind, stagger);
      this.pickupBounce = 0.14;
    } else if (type === 'cannon-charge') {
      const c = this.crates[f.to];
      if (c) this.vfx.spawnRing(c.loc.x, 0.30, c.loc.z, '#ffe066', 2.4, 0.42);
      for (const item of (f.batch || [])) {
        const [fx, fz, fh = 0] = point(item.from);
        this.vfx.spawnCannonCharge(item.batchId, fx, fh * BRIDGE_H + 0.50, fz, item.kind, ANIM_SPEC.cannonLiftSec);
      }
      this.dirty = true;
    } else if (type === 'deliver') {
      const c = this.crates[f.to];
      if (c) {
        const isSnip = !!f.snip;
        const isCannon = !!f.cannon;
        let mouthX, mouthY, mouthZ;
        if ((isSnip || isCannon) && f.from) {
          const [fx, fz, fh = 0] = point(f.from);
          mouthX = fx;
          mouthY = fh * BRIDGE_H + 0.56;
          mouthZ = fz;
        } else {
          const [hx, hz, hh = 0] = point(s.pos);
          const dx = c.loc.x - hx, dz = c.loc.z - hz;
          const dLen = Math.hypot(dx, dz) || 1;
          this.deliverHoldUntil = this.clock + 0.24;
          this.spitRecoil = 0.085;
          mouthX = hx + (dx / dLen) * 0.24;
          mouthY = hh * BRIDGE_H + 0.46;
          mouthZ = hz + (dz / dLen) * 0.24;
        }

        const tray = c.groups[f.kind];
        const cap = s.crates[f.to]?.cap || 9;
        const slots = tray?.userData.setCapacity?.(cap) || 9;
        const slot = Math.max(0, (cap - (f.remaining || 0) - 1) % slots);
        c.root.updateMatrixWorld(true);
        const well = !f.stacked ? tray?.userData.wells[slot] : null;
        const target = well ? well.getWorldPosition(V()) : V(c.loc.x, 0.92, c.loc.z);

        const flightDist = Math.hypot(target.x - mouthX, target.z - mouthZ);
        if (isCannon) {
          const flyDur = 0.54;
          const totalFly = this.reduced ? 0.12 : flyDur;
          if (!f.stacked) c.arrivals[slot] = this.clock + totalFly;
          this.vfx.launchCannonFruit(f.batchId, mouthX, mouthY, mouthZ, target.x, target.y, target.z, f.kind, {
            duration: flyDur,
            arcHeight: Math.max(2.05, flightDist * 0.24),
            peakScale: ANIM_SPEC.cannonPeakScale,
            onLand: () => { c.punchT = ANIM_SPEC.boxPunchSec; }
          });
          c.stamp = this.clock;
        } else {
          const prof = isSnip
            ? { duration: Math.max(0.42, Math.min(0.68, computeDeliveryFlight(flightDist).duration)), arcHeight: Math.max(1.9, flightDist * 0.22), peakScale: 1.88 }
            : computeDeliveryFlight(flightDist);
          const totalFly = this.reduced ? 0.14 : prof.duration;

          if (!f.stacked) c.arrivals[slot] = this.clock + totalFly;
          this.vfx.spawnCargoFlight(mouthX, mouthY, mouthZ, target.x, target.z, f.kind, prof.arcHeight, target.y, {
            duration: prof.duration,
            peakScale: prof.peakScale,
            onLand: () => { c.punchT = ANIM_SPEC.boxPunchSec; }
          });
          c.stamp = this.clock;
        }
      }
    } else if (type === 'snip-pop') {
      if (f.from) {
        const [fx, fz, fh = 0] = point(f.from);
        this.vfx.spawnPickupBurst(fx, fh * BRIDGE_H + 0.48, fz, f.kind);
      }
    } else if (type === 'crate-full') {
      const c = this.crates[f.to];
      if (c) {
        c.leave = this.clock;
        c.popped = false;
        c.popColor = COLORS[f.kind] || '#ffcb1f';
        this.vfx.spawnRing(c.loc.x, 0.26, c.loc.z, c.popColor, 2.5, 0.38);
      }
    } else if (type === 'crate-next') {
      const c = this.crates[f.to];
      if (c) {
        if (!c.popped) {
          c.popped = true;
          this.vfx.spawnCratePopBurst(c.loc.x, 0.96, c.loc.z, c.popColor || '#ffcb1f');
        }
        c.enter = this.clock;
        c.leave = -9;
      }
    } else if (type === 'tunnel') {
      const [fx, fz, fh = 0] = point(f.from || s.pos);
      const [tx, tz, th = 0] = point(f.to || s.pos);
      this.vfx.spawnTunnelCloseRing(fx, fh * BRIDGE_H + 0.06, fz, '#38bdf8', ANIM_SPEC.tunnelCloseSec);
      this.vfx.spawnTunnelCloseRing(tx, th * BRIDGE_H + 0.06, tz, '#ffe066', ANIM_SPEC.tunnelCloseSec);
    } else if (type === 'shuffle') {
      const vc = this.getViewCenterWorld();
      this.vfx.spawnShuffleVortex(vc.x, 0.18, vc.z, ANIM_SPEC.shufflePreDelaySec);
    } else if (type === 'curtain-progress') {
      for (const c of Object.values(this.barrierMeshes?.curtains || {})) {
        if (f.id == null || String(c.id) === String(f.id)) c.popT = ANIM_SPEC.curtainBounceSec;
      }
    } else if (type === 'hit') {
      const [x, z] = point(f.hit);
      if (this.collisionBand) this.world.remove(this.collisionBand);
      const band = new T.Mesh(geo('impactRing', () => new T.TorusGeometry(0.46, 0.048, 6, 28)), mat('#ff3b52', 0.25));
      band.rotation.x = -PI / 2;
      band.position.set(x, 0.11, z);
      this.world.add(band);
      this.collisionBand = band;
      this.vfx.spawnRing(x, 0.12, z, '#ff3b52', 2.6, 0.44);
      this.vfx.spawnCollisionDust(x, 0.12, z);
      this.triggerShake(0.30, 0.20);
      if (this.segs[f.segment]) this.segs[f.segment].stun = 0.6;
    } else if (type === 'blocked' || type === 'wrong' || type === 'dock-blocked') {
      this.vfx.spawnRing(this.head.position.x, 0.10, this.head.position.z, '#ff6b6b', 1.65, 0.25);
      this.blockT = 0.16;
      this.judgyT = 0.90;
      const isArrow = !!f?.arrow;
      const yaw = this.headYaw || 0;
      this.bumpAnim = {
        t: 0,
        outSec: ANIM_SPEC.bumpOutSec,
        backSec: ANIM_SPEC.bumpBackSec,
        dist: isArrow ? ANIM_SPEC.bumpDistArrow : ANIM_SPEC.bumpDistNormal,
        dx: Math.sin(yaw),
        dz: Math.cos(yaw)
      };
      this.triggerShake(0.10, 0.06);
    } else if (type === 'wave') {
      const [x, z] = point(s.pos);
      this.vfx.spawnRing(x, 0.10, z, '#2dd45c', 2.8, 0.46);
      this.vfx.spawnPopText(x, 1.25, z, `WAVE ${s.wave + 1}!`, { bg: '#fef08a', border: '#ca8a04', color: '#713f12' });
    } else if (type === 'wall-damage') {
      for (const endCell of (f.ends || [])) {
        const [ex, ez] = point(endCell);
        this.vfx.spawnWhiteDustBurst(ex, 0.56, ez);
      }
      this.triggerShake(0.11, 0.055);
    } else if (type === 'switch-toggle') {
      if (f.at) {
        const [sx, sz] = point(f.at);
        this.vfx.spawnRing(sx, 0.08, sz, '#ffbd2e', 1.7, 0.28);
      }
    } else if (type === 'turnout-toggle') {
      if (f.at) {
        const [tx, tz] = point(f.at);
        this.vfx.spawnRing(tx, 0.12, tz, '#ff9814', 2.0, 0.32);
      }
    } else if (type === 'arrow-flip') {
      for (const cell of (f.cells || [])) {
        const [ax, az] = point(cell);
        this.vfx.spawnRing(ax, 0.14, az, '#ffe03d', 1.65, 0.26);
      }
    } else if (type === 'secret-pickup') {
      const [sx, sz, sh = 0] = point(f.at || s.pos);
      this.vfx.spawnFlash(sx, sh * BRIDGE_H + 0.55, sz, '#fff066', 1.55, 0.24);
      this.vfx.spawnRing(sx, sh * BRIDGE_H + 0.12, sz, '#ff9814', 1.75, 0.30);
    } else if (type === 'dock-unlock') {
      const c = this.crates[f.target];
      if (c) {
        c.enter = this.clock;
        this.vfx.spawnRing(c.loc.x, 0.32, c.loc.z, COLORS[f.kind] || '#2dd45c', 2.4, 0.40);
        this.vfx.spawnFlash(c.loc.x, 0.85, c.loc.z, COLORS[f.kind] || '#ffe066', 1.4, 0.24);
      }
    } else if (type === 'dock-state') {
      const c = this.crates[f.target];
      if (c) this.vfx.spawnRing(c.loc.x, 0.26, c.loc.z, f.mode === 'open' ? '#6ce82e' : '#ffe066', 2.0, 0.28);
    } else if (type === 'win') {
      for (const c of Object.values(this.crates)) this.vfx.spawnConfetti(c.loc.x, 1.0, c.loc.z, 18);
      this.vfx.spawnConfetti(this.head.position.x, 1.15, this.head.position.z, 24);

    }
  }

  render(dt, state, frame) {
    this.clock += dt;
    const isMoving = !!(frame && frame.moving);
    const moveSpeed = isMoving ? (frame.speed ?? 1.0) : 0;

    this.pickupBounce = Math.max(0, this.pickupBounce - dt);
    this.blockT = Math.max(0, this.blockT - dt);
    this.judgyT = Math.max(0, (this.judgyT || 0) - dt);
    this.spitRecoil = Math.max(0, (this.spitRecoil || 0) - dt);
    this.launchT = Math.max(0, (this.launchT || 0) - dt);
    this.brakeT = Math.max(0, (this.brakeT || 0) - dt);
    const deliveringNow = frame?.event === 'deliver' || this.clock < (this.deliverHoldUntil || -1);
    if (isMoving || deliveringNow || state.done !== 'ready') this.idleTime = 0;
    else this.idleTime = (this.idleTime || 0) + dt;

    for (const r of this.pickRings) {
      if (r.userData?.style === 'arrow') {
        const bs = r.userData.baseScale || 1;
        const bob = this.reduced ? 0 : Math.sin(this.clock * 6.2) * 0.20;
        const sc = bs * (this.reduced ? 1 : (1 + 0.06 * Math.sin(this.clock * 6.2)));
        r.position.set(r.userData.baseX + r.userData.ux * bob, r.userData.baseY + Math.abs(bob) * 0.14, r.userData.baseZ + r.userData.uz * bob);
        r.scale.setScalar(sc);
      } else if (r.userData?.style === 'shovel') {
        r.scale.setScalar(this.reduced ? 1 : 1 + 0.07 * Math.sin(this.clock * 5.2));
      } else {
        r.scale.setScalar(this.reduced ? 1 : 1 + 0.15 * Math.sin(this.clock * 6.5));
      }
    }
    if (this.dragRing?.visible) {
      this.dragRing.scale.setScalar(this.reduced ? 1 : 1 + 0.08 * Math.sin(this.clock * 9.0));
    }

    // Continuous whole-run filleted spline: ZERO tile-boundary snaps or corner kinks!
    const sampler = buildLiveTrainSampler(state, frame, this._spineCache);
    const h = this.head;
    const p = sampler.head();
    this._updateCamera(dt, state, p, isMoving);

    // Directional light bump offset (`HandleBump 0x1e30dec`: 0.10u normal / 0.15u arrow, 0.08s out / 0.05s back)
    let bumpX = 0, bumpZ = 0;
    if (this.bumpAnim && !this.reduced) {
      this.bumpAnim.t += dt;
      const b = this.bumpAnim;
      const tot = b.outSec + b.backSec;
      if (b.t >= tot) {
        this.bumpAnim = null;
      } else {
        const amt = b.t < b.outSec
          ? Math.sin((b.t / b.outSec) * (PI * 0.5))
          : 1 - (b.t - b.outSec) / b.backSec;
        bumpX = b.dx * b.dist * amt;
        bumpZ = b.dz * b.dist * amt;
      }
    }

    h.position.x = p.x + bumpX;
    h.position.z = p.z + bumpZ;
    this.hs.position.set(p.x + bumpX, 0.028 + p.h * BRIDGE_H, p.z + bumpZ + 0.035);

    // Smooth head facing along the continuous spline tangent (keeps natural Video A arrival heading while spitting!)
    if (isMoving && Math.hypot(p.dx, p.dz) > 0.002) {
      const tar = Math.atan2(p.dx, p.dz);
      const dif = Math.atan2(Math.sin(tar - this.headYaw), Math.cos(tar - this.headYaw));
      this.headYaw += dif * (1 - Math.exp(-34 * dt));
    }
    h.rotation.y = this.headYaw;

    // Update smooth track-hugging volumetric headlight ribbon & dynamic PointLight right along the track line!
    this.headBeamRibbon.visible = this.isNight;
    if (this.isNight) this._updateHeadlightBeam(h, p, state, frame);

    // Tactile flat Snacky Dash gliding + PlayerView 0.095s squash/stretch (`level2 #3461`)
    const bounce = this.pickupBounce > 0 ? Math.sin((this.pickupBounce / 0.18) * PI) * 0.12 : 0;
    const spitPump = this.spitRecoil > 0 ? Math.sin((this.spitRecoil / 0.085) * PI) * 0.11 : 0;
    const wobble = this.blockT > 0 ? Math.sin((this.blockT / 0.16) * TAU) * 0.085 : 0;
    const brakeSquash = this.brakeT > 0 && !this.reduced ? -0.055 * Math.sin((this.brakeT / 0.32) * PI) : 0;
    const targetStretch = isMoving ? moveSpeed * 0.048 : brakeSquash;
    const stretchRate = 1 / Math.max(0.02, ANIM_SPEC.moveSquashTweenSec);
    this.moveStretch += (targetStretch - this.moveStretch) * (1 - Math.exp(-stretchRate * dt));

    h.position.y = p.h * BRIDGE_H + bounce * 0.28 + spitPump * 0.22;
    h.rotation.x = this.reduced ? 0 : (-spitPump * 0.18);
    h.rotation.z = wobble;

    // Smooth Shrink tween to 0.80 (`TriggerShrink 0x1e00244`, scaled by clamp(N/30, 0.5, 2))
    const shrinkActive = (state.boosters?.shrink || 0) > 0;
    const targetShrink = shrinkActive ? ANIM_SPEC.shrinkTargetScale : 1.0;
    if (this.reduced) {
      this.shrinkVisScale = targetShrink;
    } else if (Math.abs(this.shrinkVisScale - targetShrink) > 0.001) {
      const shrinkDur = computeShrinkDuration(state.tail.length, !shrinkActive);
      const step = (Math.abs(1 - ANIM_SPEC.shrinkTargetScale) / Math.max(0.1, shrinkDur)) * dt;
      if (this.shrinkVisScale < targetShrink) this.shrinkVisScale = Math.min(targetShrink, this.shrinkVisScale + step);
      else this.shrinkVisScale = Math.max(targetShrink, this.shrinkVisScale - step);
    }
    const shrinkScale = this.shrinkVisScale;
    const form = 1.32 * shrinkScale * (p.fade ?? 1);
    const stretchZ = 1 + this.moveStretch + spitPump * 0.09;
    const squashXY = 1 / Math.sqrt(Math.max(0.84, stretchZ));
    h.scale.set(
      squashXY * (1 - bounce * 0.12 + spitPump * 0.06) * form,
      squashXY * (1 + bounce * 0.20 + spitPump * 0.08) * form,
      stretchZ * (1 - bounce * 0.06) * form
    );

    // Magnet pull aura ring around snake head (auto-hidden inside tunnels when p.fade < 0.7!)
    if (this.magnetRing) {
      const showMag = (state.boosters?.magnet || 0) > 0 && (p.fade ?? 1) > 0.7;
      this.magnetRing.visible = showMag;
      if (showMag) {
        this.magnetRing.position.set(p.x, p.h * BRIDGE_H + 0.30, p.z);
        if (!this.reduced) {
          this.magnetRing.rotation.y = this.clock * 1.4;
          const pulse = 1 + 0.03 * Math.sin(this.clock * 6.5);
          this.magnetRing.scale.setScalar(pulse);
          if (this.magnetOuterMat) this.magnetOuterMat.opacity = 0.58 + 0.24 * (0.5 + 0.5 * Math.sin(this.clock * 6.5));
        }
      }
    }

    // MegaStar Turbo Aura + Trail Sparks + Full 7-Pose Character Expressions & Tongue
    const starActive = (state.stars?.activeTimer || 0) > 0;
    h.userData.animateFace(this.clock, {
      hit: state.done === 'hit' || state.done === 'loop' || !!this.collisionBand,
      star: starActive,
      judgy: (this.judgyT || 0) > 0,
      sleepy: !isMoving && !deliveringNow && (this.idleTime || 0) > 6.5,
      delivering: deliveringNow,
      pickup: this.pickupBounce / 0.18,
      reduced: this.reduced
    });
    h.userData.aura.visible = starActive;
    if (starActive) {
      h.userData.aura.rotation.z = this.clock * 4.5;
      h.userData.aura.scale.setScalar(1 + 0.12 * Math.sin(this.clock * 12));
      this.starSparkTimer -= dt;
      if (this.starSparkTimer <= 0) {
        this.starSparkTimer = 0.05;
        this.vfx.spawnSparkleDot(h.position.x, h.position.y + 0.4, h.position.z, '#ffcb1f', 0.10);
      }
    }

    // Orbiting 3D golden dizzy stars around head on collision (media_1796213980319.jpg & s_04.jpg!)
    if (this.dizzyStars) {
      const showDizzy = state.done === 'hit' || state.done === 'loop' || !!this.losePreview;
      this.dizzyStars.visible = showDizzy;
      if (showDizzy) {
        this.dizzyStars.position.set(h.position.x, h.position.y + 0.96, h.position.z);
        const spin = this.reduced ? 0 : this.clock * 4.4;
        for (let si = 0; si < this.dizzyStars.children.length; si++) {
          const st = this.dizzyStars.children[si];
          const a = spin + (si * TAU) / 3;
          st.position.set(Math.cos(a) * 0.56, Math.sin(a * 2) * 0.08, Math.sin(a) * 0.42);
          st.rotation.y = -spin * 1.5;
        }
      }
    }

    // Cute heart-eyes Love emote bubble beside head after SNIP TAIL! rescue (s_16.jpg / s_19.jpg!)
    if (this.loveEmote) {
      if (this.loveEmoteT > 0) {
        this.loveEmoteT = Math.max(0, this.loveEmoteT - dt);
        this.loveEmote.visible = this.loveEmoteT > 0;
        if (this.loveEmote.visible) {
          const age = 1.9 - this.loveEmoteT;
          const pop = age < 0.22 ? (age / 0.22) * (1 + 0.25 * Math.sin((age / 0.22) * PI)) : 1;
          const fade = this.loveEmoteT < 0.28 ? this.loveEmoteT / 0.28 : 1;
          const bob = Math.sin(this.clock * 5.2) * 0.07;
          this.loveEmote.position.set(h.position.x + 0.82, h.position.y + 1.15 + bob, h.position.z - 0.55);
          this.loveEmote.scale.setScalar(1.32 * pop);
          this.loveEmote.material.opacity = fade;
        }
      } else {
        this.loveEmote.visible = false;
      }
    }

    // Trailing snake segments with TailFeelHandler smoothing (`level2 #3612`: pos 16, rot 17, bank <= 10°)
    // so detaching a fruit during delivery glides trailing wagons forward along curved rails with ZERO teleport!
    this.wagonBatch.count = this.wagonShadows.count = state.tail.length;
    if (this.snipFlashBatch) this.snipFlashBatch.count = 0;
    if (this.snipFlashMat && this.losePreview) {
      const wave = 0.5 + 0.5 * Math.sin((this.clock - this.losePreview.t0) * 8.5);
      this.snipFlashMat.opacity = this.reduced ? 0.65 : (0.28 + 0.66 * wave);
    }
    for (const im of Object.values(this.bodyCargo)) im.count = 0;
    const tmp = this.dummy;
    const posAlpha = this.reduced ? 1 : (1 - Math.exp(-ANIM_SPEC.tailPosSpeed * dt));
    const rotAlpha = this.reduced ? 1 : (1 - Math.exp(-ANIM_SPEC.tailRotSpeed * dt));
    const maxBank = ANIM_SPEC.tailMaxBankRad;
    let lastTailWorld = null;
    for (let i = 0; i < state.tail.length; i++) {
      const seg = state.tail[i];
      const rot = this.segs[i];
      const pp = sampler.wagon(i);

      if (Math.hypot(pp.dx, pp.dz) > 0.001) {
        const goal = Math.atan2(pp.dx, pp.dz);
        const d = Math.atan2(Math.sin(goal - rot.yaw), Math.cos(goal - rot.yaw));
        rot.yaw += d * rotAlpha;
        rot.bank = !this.reduced ? Math.max(-maxBank, Math.min(maxBank, -d * 0.26)) : 0;
      } else {
        rot.bank *= Math.exp(-16 * dt);
      }

      rot.stun = Math.max(0, rot.stun - dt);
      rot.pop = Math.max(0, rot.pop - dt);
      const targetY = pp.h * BRIDGE_H + (rot.stun > 0 ? 0.12 * Math.abs(Math.sin(rot.stun * 28)) : 0);

      // During continuous rail travel, lock wagons directly onto the C1-continuous filleted spline
      // (zero frame-dt lag oscillation relative to the head!); use smooth TailFeel catch-up when stationary/delivering!
      const jumpDist = rot.hasPos ? Math.hypot(pp.x - rot.vx, pp.z - rot.vz) : 99;
      if (!rot.hasPos || isMoving || jumpDist > 1.55 || (pp.fade ?? 1) < 0.6) {
        rot.vx = pp.x; rot.vy = targetY; rot.vz = pp.z;
        rot.hasPos = true;
      } else {
        rot.vx += (pp.x - rot.vx) * posAlpha;
        rot.vy += (targetY - rot.vy) * posAlpha;
        rot.vz += (pp.z - rot.vz) * posAlpha;
      }

      // Lose InBoard / NO WAY OUT! bright white-yellow pulsing snip-preview overlay on segments i >= cutIdx!
      let losePulseScale = 1;
      let loseLift = 0;
      const isSnipMarked = !!(this.losePreview && i >= this.losePreview.from);
      if (isSnipMarked && !this.reduced) {
        const blink = 0.5 + 0.5 * Math.sin((this.clock - this.losePreview.t0) * 8.5);
        losePulseScale = 1 + 0.06 * blink;
        loseLift = 0.04 * blink;
      }

      const popScale = rot.pop > 0 ? 1 + 0.24 * Math.sin((rot.pop / 0.22) * PI) : 1;
      // Tiny 3-phase micro-stagger (~0.15%) eliminates coplanar Z-fighting where 0.95u wagons overlap at 0.72u spacing!
      const tier = i % 3;
      const wScale = 1.24 * (1 - tier * 0.0018) * shrinkScale * (pp.fade ?? 1) * popScale * losePulseScale;
      const wy = rot.vy + loseLift - tier * 0.0016;
      tmp.position.set(rot.vx, wy, rot.vz);
      tmp.rotation.set(0, rot.yaw, rot.bank, 'YXZ');
      tmp.scale.setScalar(wScale);
      tmp.updateMatrix();
      this.wagonBatch.setMatrixAt(i, tmp.matrix);

      if (isSnipMarked && this.snipFlashBatch) {
        tmp.position.set(rot.vx, wy + 0.04, rot.vz);
        tmp.rotation.set(0, rot.yaw, rot.bank, 'YXZ');
        tmp.scale.setScalar(wScale * 1.07);
        tmp.updateMatrix();
        this.snipFlashBatch.setMatrixAt(this.snipFlashBatch.count++, tmp.matrix);
      }

      const cargoIm = this.bodyCargo[seg.kind];
      if (cargoIm) {
        tmp.position.y = wy + 0.44 * wScale;
        tmp.scale.setScalar(0.94 * wScale);
        tmp.updateMatrix();
        cargoIm.setMatrixAt(cargoIm.count++, tmp.matrix);
      }

      tmp.position.set(rot.vx, 0.026 + pp.h * BRIDGE_H, rot.vz + 0.03);
      tmp.rotation.set(-PI / 2, 0, 0);
      tmp.scale.set(0.40 * shrinkScale, 0.32 * shrinkScale, 1);
      tmp.updateMatrix();
      this.wagonShadows.setMatrixAt(i, tmp.matrix);

      if (i === state.tail.length - 1 && (pp.fade ?? 1) > 0.7) {
        lastTailWorld = { x: rot.vx, y: pp.h * BRIDGE_H, z: rot.vz };
      }
    }
    this.wagonBatch.instanceMatrix.needsUpdate = this.wagonShadows.instanceMatrix.needsUpdate = true;
    if (this.snipFlashBatch) this.snipFlashBatch.instanceMatrix.needsUpdate = true;
    for (const im of Object.values(this.bodyCargo)) im.instanceMatrix.needsUpdate = true;

    // Distance-based tail-end puff trail (`SnakeTrailController.LateTick 0x1e81748` + `EmitAlong 0x1e81ab0`):
    // 1 bright cream-white puff per 0.55u of continuous tail-end travel!
    // Resets cleanly on empty tail, tail shrinkage (delivery/snip), or discontinuity > 1.0u,
    // while staying continuous when the tail grows by eating fruit along a lane!
    if (!this.reduced) {
      const curLen = state.tail.length;
      if (this._prevPuffTailLen !== undefined && curLen < this._prevPuffTailLen) {
        this.tailPuffTracker.lastPos = null;
        this.tailPuffTracker.lastSig = null;
        this.tailPuffTracker.accum = 0;
      }
      this._prevPuffTailLen = curLen;
      const tailSig = lastTailWorld && curLen > 0 ? 'live' : null;
      const puffs = stepTailPuffEmitter(this.tailPuffTracker, lastTailWorld, tailSig);
      for (const pt of puffs) {
        this.vfx.spawnRoadDust(pt.x + 0.06, pt.y + 0.34, pt.z + 0.14, 0.48);
      }
    }

    // Smoothly animate mechanics (wooden gates, orange flipping arrow discs, orange switching pipes, switch pads, stone badges!)
    for (const a of Object.values(this.arrowSlots || {})) {
      const q = Math.atan2(Math.sin(a.yaw - a.m.rotation.y), Math.cos(a.yaw - a.m.rotation.y));
      a.m.rotation.y += q * (1 - Math.exp(-18 * dt));
      if (a.isFlipping && a.discGroup) {
        if (a.flipPop > 0) a.flipPop = Math.max(0, a.flipPop - dt);
        const pop = a.flipPop > 0 && !this.reduced ? 1 + 0.26 * Math.sin((a.flipPop / 0.30) * PI) : 1;
        a.discGroup.scale.setScalar(pop);
        a.discGroup.position.y = 0.84 + (pop - 1) * 0.45;
      }
      if (a.leftFlap && a.rightFlap) {
        let occupiedBySnake = Math.hypot(p.x - a.cellX, p.z - a.cellZ) < 0.92;
        if (!occupiedBySnake && state.tail.length > 0) {
          for (let ti = 0; ti < state.tail.length; ti += 2) {
            const tp = sampler.wagon(ti);
            if (Math.hypot(tp.x - a.cellX, tp.z - a.cellZ) < 0.78) { occupiedBySnake = true; break; }
          }
        }
        const targetOpen = occupiedBySnake ? 1 : 0;
        a.openAmt += (targetOpen - a.openAmt) * (1 - Math.exp((occupiedBySnake ? -28 : -14) * dt));
        a.leftFlap.rotation.y = -0.26 - a.openAmt * 1.05;
        a.rightFlap.rotation.y = 0.26 + a.openAmt * 1.05;
      }
    }
    for (const sb of Object.values(this.switchBursts || {})) {
      if (sb.pulseT > 0) {
        sb.pulseT = Math.max(0, sb.pulseT - dt);
        const u = Math.sin((sb.pulseT / 0.34) * PI);
        sb.mat.color.set('#d8dae2').lerp(_tmpFlash, u * 0.85);
      } else {
        sb.mat.color.set('#d8dae2');
      }
    }
    for (const sv of this.switchVisuals || []) {
      sv.paddle.rotation.z += (sv.targetTilt - sv.paddle.rotation.z) * (1 - Math.exp(-16 * dt));
      if (sv.popT > 0) {
        sv.popT = Math.max(0, sv.popT - dt);
        const pop = !this.reduced ? 1 + 0.18 * Math.sin((sv.popT / 0.30) * PI) : 1;
        sv.g.scale.set(pop, pop, pop);
      } else {
        sv.g.scale.setScalar(1);
      }
    }
    for (const t of Object.values(this.turnoutMeshes || {})) {
      const q = Math.atan2(Math.sin(t.targetYaw - t.o.rotation.y), Math.cos(t.targetYaw - t.o.rotation.y));
      t.o.rotation.y += q * (1 - Math.exp(-18 * dt));
      if (t.popT > 0) {
        t.popT = Math.max(0, t.popT - dt);
        const pop = !this.reduced ? 1 + 0.16 * Math.sin((t.popT / 0.30) * PI) : 1;
        t.o.scale.set(pop, pop, pop);
      } else {
        t.o.scale.setScalar(1);
      }
    }
    for (const w of Object.values(this.barrierMeshes.walls || {})) {
      if (w.shakeT > 0) {
        w.shakeT = Math.max(0, w.shakeT - dt);
        const amp = (w.shakeT / 0.22) * 0.06;
        w.mesh.position.set((Math.random() - 0.5) * amp, 0, (Math.random() - 0.5) * amp);
      } else {
        w.mesh.position.set(0, 0, 0);
      }
      for (const eb of w.endBadges || []) {
        if (eb.popT > 0) {
          eb.popT = Math.max(0, eb.popT - dt);
          const pop = !this.reduced ? 1 + 0.34 * Math.sin((eb.popT / 0.28) * PI) : 1;
          eb.mesh.scale.setScalar(pop);
        } else {
          eb.mesh.scale.setScalar(1);
        }
      }
    }
    for (const c of Object.values(this.barrierMeshes.curtains || {})) {
      const baseSc = c.baseScale || 1;
      if (c.badge && c.popT > 0) {
        c.popT = Math.max(0, c.popT - dt);
        const pop = !this.reduced ? 1 + (ANIM_SPEC.curtainBounceScale - 1) * Math.sin((c.popT / ANIM_SPEC.curtainBounceSec) * PI) : 1;
        c.badge.scale.setScalar(baseSc * pop);
      } else if (c.badge) {
        c.badge.scale.setScalar(baseSc);
      }
    }
    for (const sm of Object.values(this.secretMeshes || {})) {
      const bob = !this.reduced ? 0.032 * Math.sin(this.clock * 3.4 + (sm.userData.phase || 0)) : 0;
      sm.position.y = (sm.userData.baseY || 0) + bob;
    }
    for (const c of Object.values(this.crates || {})) {
      if (c.shutterPopT > 0 && c.closed) {
        c.shutterPopT = Math.max(0, c.shutterPopT - dt);
        const pop = !this.reduced ? 1 + 0.09 * Math.sin((c.shutterPopT / 0.26) * PI) : 1;
        c.closed.scale.set(pop, pop, pop);
      } else if (c.closed) {
        c.closed.scale.setScalar(1);
      }
      if (c.canDeliver && c.retMat && !this.reduced) {
        c.retMat.opacity = 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(this.clock * 6.5));
      }
    }
    for (const b of Object.values(this.switchBridges || {})) {
      const targetY = b.open ? 0 : -BRIDGE_H * 1.15;
      b.y += (targetY - b.y) * (1 - Math.exp(-14 * dt));
      b.group.position.y = b.y;
      b.group.visible = b.y > -BRIDGE_H * 1.06;
    }
    for (const r of Object.values(this.barrierMeshes.rising || {})) {
      const targetY = r.open ? -0.36 : 0;
      r.y += (targetY - r.y) * (1 - Math.exp(-16 * dt));
      r.group.position.y = r.y;
      r.group.visible = r.y > -0.34;
    }
    for (const sm of Object.values(this.starMeshes || {})) {
      sm.rotation.y += dt * 2.6;
      sm.position.y = (sm.userData.baseY ?? 0.28) + Math.sin(this.clock * 4.5) * 0.07;
    }

    // Animate Crates: PunchFruitsOnLand (0.40s) + BoxFeedbackView lid-beat (0.30s) -> seal/lift (0.20s) -> exit pop (Video A 00:22!)
    for (const c of Object.values(this.crates)) {
      if (c.punchT > 0) c.punchT = Math.max(0, c.punchT - dt);
      if (c.g) {
        const wells = c.g.userData.wells;
        for (let i = 0; i < wells.length; i++) wells[i].visible = i < c.shown && this.clock >= c.arrivals[i];
        const pu = c.punchT > 0 && !this.reduced ? 1 - c.punchT / ANIM_SPEC.boxPunchSec : 1;
        const punchWave = c.punchT > 0 && !this.reduced ? Math.sin(pu * PI) * Math.exp(-2.2 * pu) : 0;
        const landScaleX = 1 + 0.16 * punchWave;
        const landScaleY = 1 - 0.14 * punchWave;
        const landDipY = -ANIM_SPEC.boxPunchDrop * punchWave;

        const leaveAge = this.clock - (c.leave || -9);
        const lidDelay = ANIM_SPEC.boxLidDelaySec;
        const lidEnd = lidDelay + ANIM_SPEC.boxLidTweenSec;
        const exitEnd = lidEnd + ANIM_SPEC.boxExitScaleSec;
        if (leaveAge >= 0 && leaveAge < exitEnd && !this.reduced) {
          if (leaveAge < lidDelay) {
            // Phase 0: Crisp lid/seal anticipation beat (0.30s)
            const u = leaveAge / lidDelay;
            const squish = 1 + 0.08 * Math.sin(u * PI);
            c.g.scale.set(squish, 1 / squish, squish);
            c.root.position.y = 0;
          } else if (leaveAge < lidEnd) {
            // Phase 1: Full crate lifts boldly upward & swells before popping (0.20s)
            const liftU = 1 - Math.pow(1 - (leaveAge - lidDelay) / ANIM_SPEC.boxLidTweenSec, 2.2);
            c.root.position.y = liftU * 0.42;
            const sc = 1 + liftU * 0.16;
            c.g.scale.set(sc, sc, sc);
          } else {
            // Phase 2: White flash + colored puff cloud burst & crisp vanish (0.30s)
            if (!c.popped) {
              c.popped = true;
              this.vfx.spawnCratePopBurst(c.loc.x, 1.0, c.loc.z, c.popColor || '#ffcb1f');
            }
            const popU = Math.min(1, (leaveAge - lidEnd) / ANIM_SPEC.boxExitScaleSec);
            const sc = Math.max(0.01, (1 - popU) * 1.16);
            c.g.scale.set(sc, sc, sc);
            c.root.position.y = 0.42 * (1 - popU);
          }
        } else {
          const enterAge = this.clock - (c.enter || -9);
          const u = Math.max(0, Math.min(1, enterAge / 0.22));
          const popIn = enterAge >= 0 && enterAge < 0.22 && !this.reduced ? 0.88 + 0.12 * (1 - Math.pow(1 - u, 3)) + 0.08 * Math.sin(u * PI) : 1;
          c.g.scale.set(popIn * landScaleX, popIn * landScaleY, popIn * landScaleX);
          c.root.position.y = (this.reduced ? 0 : Math.pow(1 - u, 3) * 0.18) + landDipY;
        }
      }
    }

    if (!this.reduced) this.placeCargo(false);
    this._updateTapPreview(dt);

    if (this.isNight) this.vfx.updateAtmosphere(dt, this.bounds, this.biome.particle);
    this.vfx.update(dt);

    // On-demand shadow pass: update shadow map ONLY while moving, delivering, or right after sync/VFX!
    if (this.renderer.shadowMap.enabled && (isMoving || deliveringNow || this.dirty || this.vfx.items.length > 0)) {
      this.renderer.shadowMap.needsUpdate = true;
      this.dirty = false;
    }

    // Adaptive Mobile DPR Guard: smoothly step DPR down once if a low-end phone struggles during active motion
    if (this.isMobile && !this._dprSteppedDown && (isMoving || deliveringNow)) {
      if (dt > 0.028) {
        this._slowFrameStreak = (this._slowFrameStreak || 0) + 1;
        if (this._slowFrameStreak >= 24 && this.dpr > 1.05) {
          this._dprSteppedDown = true;
          this.dpr = Math.max(1.0, +(this.dpr * 0.78).toFixed(2));
          this.renderer.setPixelRatio(this.dpr);
        }
      } else {
        this._slowFrameStreak = Math.max(0, (this._slowFrameStreak || 0) - 1);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  /** Returns true whenever any animation/VFX/transition requires full 60fps; false allows 30fps mobile idle pacing. */
  hasActiveMotion() {
    if (this.dirty || this.pickRings.length > 0 || this.vfx.items.length > 0 || (this.tapPreview && this.tapPreview.alpha > 0.01) || this.shakeT > 0 || this.pickupBounce > 0 || this.blockT > 0 || this.bumpAnim || this.losePreview || this.loveEmoteT > 0 || this.dizzyStars?.visible || this.spitRecoil > 0 || this.clock < (this.deliverHoldUntil || -1)) return true;
    const cam = this.cam;
    if (cam) {
      if (cam.orthoTween) return true;
      if (cam.mode !== 'normal') {
        if (cam.phase === 'reveal') return true;
        if (Math.abs(cam.fw - cam.targetFw) > 0.02 || Math.abs(cam.x - cam.targetX) > 0.02 || Math.abs(cam.z - cam.targetZ) > 0.02) return true;
      }
    }
    if (this.clock - (this.waveAt || -10) < 0.65) return true;
    for (const c of Object.values(this.crates || {})) {
      if (c.shutterPopT > 0 || c.punchT > 0 || (this.clock - (c.leave || -9) < 0.85) || (this.clock - (c.enter || -9) < 0.30)) return true;
    }
    return false;
  }

  /**
   * Projects a silky, feathered volumetric headlight ribbon AND dynamic PointLight
   * smoothly along the exact upcoming railway line (curving seamlessly around 90° bends!).
   */
  _updateHeadlightBeam(h, p, state, frame) {
    const ribbon = this.headBeamRibbon;
    if (!ribbon || !this.l) return;

    const fade = p.fade ?? 1;
    if (!this.isNight || fade < 0.25) {
      ribbon.visible = false;
      return;
    }
    ribbon.visible = true;

    const sin = Math.sin(this.headYaw), cos = Math.cos(this.headYaw);
    const moving = !!(frame && frame.moving);
    const graph = this.l.shapeAdj || this.l.adj;

    // Stationary fast-path: skip spline & geometry rebuild when train hasn't moved (0ms CPU, 0 GC!)
    const beamSig = `${moving ? 1 : 0}|${h.position.x.toFixed(3)}|${h.position.z.toFixed(3)}|${this.headYaw.toFixed(3)}|${state.pos}|${frame?.after?.pos || ''}`;
    if (this._beamSig === beamSig) {
      const shimmer = this.reduced ? 1 : (0.94 + 0.06 * Math.sin(this.clock * 7.5));
      ribbon.material.opacity = (this.isNight ? 0.92 : 0.34) * shimmer * fade;
      return;
    }
    this._beamSig = beamSig;

    // 1. Build upcoming cell chain along the actual railway graph
    const curKey = moving ? frame.to.pos : state.pos;
    const prevKey = moving
      ? frame.from.pos
      : (state.trail && state.trail.length > 1 && state.trail[1] !== curKey ? state.trail[1] : null);

    const chain = [];
    if (prevKey) chain.push(prevKey);
    if (curKey && curKey !== prevKey) chain.push(curKey);
    if (moving && frame.after?.pos && frame.after.pos !== curKey && frame.after.pos !== prevKey) {
      chain.push(frame.after.pos);
    }

    // Trace up to 4 more track cells ahead along straight rails & 90° corners
    const visited = new Set(chain);
    for (let step = 0; step < 4 && chain.length > 0; step++) {
      const lastKey = chain[chain.length - 1];
      const backKey = chain.length >= 2 ? chain[chain.length - 2] : null;
      const [lx, lz] = point(lastKey);

      let fx = sin, fz = cos;
      if (backKey) {
        const [bx, bz] = point(backKey);
        const dl = Math.hypot(lx - bx, lz - bz);
        if (dl > 0.01 && dl < 1.45) { fx = (lx - bx) / dl; fz = (lz - bz) / dl; }
      }

      const adj = graph[lastKey];
      if (!adj) break;

      const cands = [];
      for (const nk of Object.values(adj)) {
        if (nk === backKey || visited.has(nk)) continue;
        const [nx, nz] = point(nk);
        const dl = Math.hypot(nx - lx, nz - lz);
        if (dl < 0.01 || dl > 1.45) continue; // skip tunnel jumps
        const dot = ((nx - lx) / dl) * fx + ((nz - lz) / dl) * fz;
        cands.push({ nk, dot });
      }
      if (!cands.length) break;
      cands.sort((a, b) => b.dot - a.dot);

      // Prefer straight continuation; follow a 90° bend smoothly if it's the only forward exit
      if (cands[0].dot > 0.55 || (cands.length === 1 && cands[0].dot > -0.35)) {
        chain.push(cands[0].nk);
        visited.add(cands[0].nk);
      } else {
        break;
      }
    }

    // 2. Build corner-filleted spine matching exact steel rail geometry (FILLET_R = 0.46)
    const spine = chain.length >= 2 ? buildFilletedSpine(chain) : null;
    const segs = ribbon.userData.segs;
    const verts = ribbon.userData.verts;

    let useSpine = false;
    let sStart = 0, sEnd = 0;
    if (spine && spine.length >= 2) {
      // Continuously project live locomotive position onto the filleted spine (60fps zero-jitter!)
      let bestS = 0, bestD2 = Infinity;
      const hx = h.position.x, hz = h.position.z;
      for (let i = 0; i < spine.length - 1; i++) {
        const a = spine[i], b = spine[i + 1];
        if (b.warp) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        const dd = dx * dx + dz * dz;
        if (dd < 1e-6) continue;
        const t = Math.max(0, Math.min(1, ((hx - a.x) * dx + (hz - a.z) * dz) / dd));
        const px = a.x + dx * t, pz = a.z + dz * t;
        const d2 = (hx - px) * (hx - px) + (hz - pz) * (hz - pz);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestS = a.dist + (b.dist - a.dist) * t;
        }
      }
      const maxD = spine[spine.length - 1].dist;
      sStart = bestS + 0.36;
      sEnd = Math.min(maxD + 0.14, sStart + 2.35);
      if (sEnd - sStart >= 0.42) useSpine = true;
    }

    // 3. Populate smooth feathered light ribbon vertices in-place
    const baseY = p.h * BRIDGE_H;
    let lightX = h.position.x + sin * 0.95;
    let lightZ = h.position.z + cos * 0.95;
    let lightY = baseY + 1.15;

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      let cx, cz, ch, rx, rz;

      if (useSpine) {
        const s = sStart + (sEnd - sStart) * u;
        const sp = sampleSpine(spine, s);
        cx = sp.x; cz = sp.z; ch = sp.h;
        const len = Math.hypot(sp.dx, sp.dz);
        if (len > 1e-4) {
          rx = -sp.dz / len;
          rz = sp.dx / len;
        } else {
          rx = cos; rz = -sin;
        }
        if (i === Math.floor(segs * 0.42)) {
          lightX = cx; lightZ = cz; lightY = ch * BRIDGE_H + 1.15;
        }
      } else {
        // Dead-end fallback: soft short 0.85-unit glow straight ahead from the lamp
        const dist = 0.36 + u * 0.85;
        cx = h.position.x + sin * dist;
        cz = h.position.z + cos * dist;
        ch = p.h;
        rx = cos; rz = -sin;
      }

      // Flaring width hugs the exact railway trench (0.20 at lamp -> 0.56 along rails)
      const halfW = 0.20 + Math.pow(u, 0.78) * 0.36;
      // Gently slopes from headlight height (0.36) down to hug the rails (0.085)
      const y = ch * BRIDGE_H + 0.085 + 0.275 * Math.pow(1 - u, 2.3);

      const vi = i * 6;
      verts[vi + 0] = cx - rx * halfW;
      verts[vi + 1] = y;
      verts[vi + 2] = cz - rz * halfW;
      verts[vi + 3] = cx + rx * halfW;
      verts[vi + 4] = y;
      verts[vi + 5] = cz + rz * halfW;
    }

    ribbon.geometry.attributes.position.needsUpdate = true;

    // Gentle living filament shimmer + fade support
    const shimmer = this.reduced ? 1 : (0.94 + 0.06 * Math.sin(this.clock * 7.5));
    const baseOp = this.isNight ? 0.92 : 0.34;
    ribbon.material.opacity = baseOp * shimmer * fade;

    // Keep real-time 3D Headlight PointLight aligned right along the curved track line!
    if (this.isNight && this.headLight) {
      this.headLight.position.set(lightX, lightY, lightZ);
    }
  }
}
