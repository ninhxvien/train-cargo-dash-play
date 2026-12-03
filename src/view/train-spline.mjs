import { point } from './materials.mjs';

const FILLET_R = 0.46; // Matches exact corner fillet radius of 3D railway tracks in world.mjs
const ARC_STEPS = 8;

/**
 * Builds a continuous, corner-filleted 3D polyline from a sequence of grid cell keys
 * (ordered from newest/head to oldest/tail).
 * Every 90-degree bend is rounded with a Quadratic Bezier arc of radius FILLET_R so the
 * locomotive and every cargo wagon glide smoothly along the exact curved steel rails!
 *
 * Returns an array of sample points: { x, z, h, dist, warp }
 * where `dist` is cumulative arc-length from index 0, and `warp: true` marks a tunnel jump.
 */
export function buildFilletedSpine(cellKeys) {
  if (!cellKeys || !cellKeys.length) return [];

  // Deduplicate consecutive identical keys and parse to [x, z, h]
  const pts = [];
  for (const k of cellKeys) {
    const p = point(k);
    const x = p[0], z = p[1], h = p[2] || 0;
    const prev = pts[pts.length - 1];
    if (prev && Math.hypot(prev[0] - x, prev[1] - z) < 1e-4 && Math.abs(prev[2] - h) < 1e-4) continue;
    pts.push([x, z, h]);
  }
  if (!pts.length) return [];
  if (pts.length === 1) return [{ x: pts[0][0], z: pts[0][1], h: pts[0][2], dist: 0, warp: false }];

  const raw = [];
  const pushPt = (x, z, h, warp = false) => {
    const prev = raw[raw.length - 1];
    if (prev && !warp && Math.hypot(prev.x - x, prev.z - z) < 1e-4 && Math.abs(prev.h - h) < 1e-4) return;
    raw.push({ x, z, h, warp });
  };

  pushPt(pts[0][0], pts[0][1], pts[0][2], false);

  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];

    const dx1 = curr[0] - prev[0], dz1 = curr[1] - prev[1];
    const d1 = Math.hypot(dx1, dz1);
    const dx2 = next[0] - curr[0], dz2 = next[1] - curr[1];
    const d2 = Math.hypot(dx2, dz2);

    // Tunnel jump detection: do not fillet across a teleport
    if (d1 > 1.45) {
      pushPt(curr[0], curr[1], curr[2], true);
      continue;
    }
    if (d2 > 1.45) {
      pushPt(curr[0], curr[1], curr[2], false);
      continue;
    }

    const ux1 = dx1 / d1, uz1 = dz1 / d1;
    const ux2 = dx2 / d2, uz2 = dz2 / d2;
    const dot = ux1 * ux2 + uz1 * uz2;

    // Straight continuation (or 180°): no fillet needed
    if (Math.abs(dot) > 0.92) {
      pushPt(curr[0], curr[1], curr[2], false);
      continue;
    }

    // 90° (or angled) corner -> replace sharp vertex with smooth Quadratic Bezier arc!
    const r = Math.min(FILLET_R, d1 * 0.48, d2 * 0.48);
    const ax = curr[0] - ux1 * r, az = curr[1] - uz1 * r;
    const bx = curr[0] + ux2 * r, bz = curr[1] + uz2 * r;
    const ah = curr[2] + (prev[2] - curr[2]) * (r / d1);
    const bh = curr[2] + (next[2] - curr[2]) * (r / d2);

    for (let s = 0; s <= ARC_STEPS; s++) {
      const t = s / ARC_STEPS;
      const u = 1 - t;
      const qx = u * u * ax + 2 * u * t * curr[0] + t * t * bx;
      const qz = u * u * az + 2 * u * t * curr[1] + t * t * bz;
      const qh = u * ah + t * bh;
      pushPt(qx, qz, qh, false);
    }
  }

  // Final point
  const last = pts[pts.length - 1];
  const pen = pts[pts.length - 2];
  const lastWarp = Math.hypot(last[0] - pen[0], last[1] - pen[1]) > 1.45;
  pushPt(last[0], last[1], last[2], lastWarp);

  // Compute cumulative arc-length distances
  let acc = 0;
  raw[0].dist = 0;
  for (let i = 1; i < raw.length; i++) {
    const a = raw[i - 1], b = raw[i];
    // Give tunnel warps a clean fixed logical step length (1.0) so wagons pass through at steady pace
    const segLen = b.warp ? 1.0 : Math.hypot(b.x - a.x, b.z - a.z);
    acc += segLen;
    b.dist = acc;
  }
  return raw;
}

const _posA = { x: 0, z: 0 };
const _posB = { x: 0, z: 0 };

/**
 * Samples position (x, z, h), smooth forward tangent (dx, dz) pointing toward head (dist=0),
 * and tunnel fade factor [0..1] at an exact arc-length distance `s` from the start of the spine.
 * Pass an optional reusable `out` object to avoid per-frame GC allocations on mobile!
 */
export function sampleSpine(spine, s, out = { x: 0, z: 0, h: 0, dx: 0, dz: 1, fade: 1 }) {
  if (!spine || !spine.length) {
    out.x = 0; out.z = 0; out.h = 0; out.dx = 0; out.dz = 1; out.fade = 1;
    return out;
  }
  if (spine.length === 1 || s <= 0) {
    const a = spine[0], b = spine[1] || a;
    out.x = a.x; out.z = a.z; out.h = a.h; out.dx = a.x - b.x; out.dz = a.z - b.z; out.fade = 1;
    return out;
  }
  const maxDist = spine[spine.length - 1].dist;
  if (s >= maxDist) {
    const b = spine[spine.length - 1], a = spine[spine.length - 2] || b;
    out.x = b.x; out.z = b.z; out.h = b.h; out.dx = a.x - b.x; out.dz = a.z - b.z; out.fade = 1;
    return out;
  }

  // Binary search for segment containing `s`
  let lo = 0, hi = spine.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (spine[mid].dist <= s) lo = mid; else hi = mid;
  }
  const a = spine[lo], b = spine[hi];
  const span = Math.max(1e-5, b.dist - a.dist);
  const f = (s - a.dist) / span;

  // Tunnel warp segment: shrink smoothly into portal A, then emerge out of portal B
  if (b.warp) {
    const v = f < 0.5 ? a : b;
    out.x = v.x; out.z = v.z; out.h = v.h; out.dx = 0; out.dz = 0;
    out.fade = Math.max(0.01, Math.abs(1 - 2 * f));
    return out;
  }

  const x = a.x + (b.x - a.x) * f;
  const z = a.z + (b.z - a.z) * f;
  const hLin = a.h + (b.h - a.h) * f;
  // Match exact broad-crowned smooth arch curve of 3D bridges (h=0 flush at road, h=1 smooth crown clearing underpass!)
  let h = 0;
  if (hLin >= 1) h = 1;
  else if (hLin > 0) {
    const w = Math.max(0, Math.min(1, ((1 - hLin) - 0.34) / 0.66));
    h = 0.5 * (1 + Math.cos(Math.PI * w));
  }

  // Smooth tangent pointing FORWARD (toward decreasing distance `s - eps` -> `s + eps`)
  const eps = 0.08;
  samplePosOnly(spine, Math.max(0, s - eps), _posA);
  samplePosOnly(spine, Math.min(maxDist, s + eps), _posB);
  let dx = _posA.x - _posB.x;
  let dz = _posA.z - _posB.z;
  if (Math.hypot(dx, dz) < 1e-4) {
    dx = a.x - b.x;
    dz = a.z - b.z;
  }
  out.x = x; out.z = z; out.h = h; out.dx = dx; out.dz = dz; out.fade = 1;
  return out;
}

function samplePosOnly(spine, s, out) {
  let lo = 0, hi = spine.length - 1;
  if (s <= 0) { out.x = spine[0].x; out.z = spine[0].z; return; }
  if (s >= spine[hi].dist) { out.x = spine[hi].x; out.z = spine[hi].z; return; }
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (spine[mid].dist <= s) lo = mid; else hi = mid;
  }
  const a = spine[lo], b = spine[hi];
  if (b.warp) {
    const v = (s - a.dist) / Math.max(1e-5, b.dist - a.dist) < 0.5 ? a : b;
    out.x = v.x; out.z = v.z; return;
  }
  const f = (s - a.dist) / Math.max(1e-5, b.dist - a.dist);
  out.x = a.x + (b.x - a.x) * f;
  out.z = a.z + (b.z - a.z) * f;
}
