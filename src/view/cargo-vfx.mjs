import { T, PI, TAU, COLORS, V, box, rock, mat, add, makeTextSprite } from './materials.mjs';
import { spawnCargoMesh } from './train-models.mjs';

const CONFETTI_COLORS = ['#ff3b52', '#ffcb1f', '#2dd45c', '#2980ff', '#b05cff', '#ff8526'];
const TEX_CACHE = new Map();

/** Soft painterly cartoon puff cloud sprite (replaces low-poly spheres) */
function getSmokeTex() {
  if (TEX_CACHE.has('smoke')) return TEX_CACHE.get('smoke');
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const puffs = [[64, 64, 42], [44, 70, 30], [84, 68, 28], [58, 46, 26], [76, 48, 24]];
  for (const [x, y, r] of puffs) {
    const gr = ctx.createRadialGradient(x - r * 0.2, y - r * 0.25, r * 0.1, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.65, 'rgba(240,246,255,0.92)');
    gr.addColorStop(1, 'rgba(215,228,245,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  TEX_CACHE.set('smoke', tex);
  return tex;
}

/** Razor-sharp glowing 4-point cartoon starburst sparkle sprite */
function getStarTex() {
  if (TEX_CACHE.has('star')) return TEX_CACHE.get('star');
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(64, 64, 4, 64, 64, 56);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(64, 6);
  ctx.quadraticCurveTo(68, 56, 122, 64);
  ctx.quadraticCurveTo(68, 72, 64, 122);
  ctx.quadraticCurveTo(60, 72, 6, 64);
  ctx.quadraticCurveTo(60, 56, 64, 6);
  ctx.closePath();
  ctx.fill();
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  TEX_CACHE.set('star', tex);
  return tex;
}

/** Smooth radial bloom glow orb for flashes & comet trails */
function getGlowTex() {
  if (TEX_CACHE.has('glow')) return TEX_CACHE.get('glow');
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.32, 'rgba(255,255,255,0.75)');
  gr.addColorStop(0.7, 'rgba(255,255,255,0.22)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  TEX_CACHE.set('glow', tex);
  return tex;
}

/** Smooth anti-aliased glowing shockwave ring */
function getRingTex() {
  if (TEX_CACHE.has('ring')) return TEX_CACHE.get('ring');
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(64, 64, 34, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,0)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.25)');
  gr.addColorStop(0.68, 'rgba(255,255,255,1)');
  gr.addColorStop(0.84, 'rgba(255,255,255,0.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  TEX_CACHE.set('ring', tex);
  return tex;
}

/** Luminous white-gold crescent wind-swirl ring for Boomerang hover & curved ribbon flight (b_21..b_30!) */
function getSwirlTex() {
  if (TEX_CACHE.has('swirl')) return TEX_CACHE.get('swirl');
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  // Soft warm golden center halo
  const gr = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
  gr.addColorStop(0, 'rgba(255, 244, 170, 0.55)');
  gr.addColorStop(0.55, 'rgba(255, 214, 70, 0.28)');
  gr.addColorStop(1, 'rgba(255, 200, 50, 0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 128, 128);

  // Two bold swirling white-cream wind crescents
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const a0 = i * Math.PI + 0.15;
    const a1 = a0 + Math.PI * 0.78;
    ctx.strokeStyle = 'rgba(255, 252, 232, 0.96)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(64, 64, 43, a0, a1);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 218, 86, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(64, 64, 32, a0 + 0.35, a1 + 0.15);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  TEX_CACHE.set('swirl', tex);
  return tex;
}

const ringPlaneGeo = new T.PlaneGeometry(1.4, 1.4);

export const CARGO_FLIGHT_SECONDS = 0.42;

export class VfxManager {
  constructor(worldGroup) {
    this.world = worldGroup;
    this.items = [];
    this.cannonPending = new Map();
    this.ambient = [];
    this.ambientTimer = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  clear() {
    this.cannonPending.clear();
    for (const fx of this.items) {
      this.world.remove(fx.mesh);
      if (fx.disposeTex) fx.disposeTex.dispose();
      if (fx.mat && fx.mat.dispose) fx.mat.dispose();
      if (fx.mats) for (const m of fx.mats) m?.dispose?.();
    }
    for (const a of this.ambient) {
      this.world.remove(a.mesh);
      if (a.mat && a.mat.dispose) a.mat.dispose();
    }
    this.items = [];
    this.ambient = [];
  }

  /** Soft painterly cartoon steam puff rising from locomotive smokestack */
  spawnSteam(x, y, z, scale = 0.28, dark = false) {
    if (this.reduced || this.items.length > 110) return;
    const sm = new T.SpriteMaterial({
      map: getSmokeTex(),
      color: dark ? '#4b5063' : '#ffffff',
      transparent: true,
      opacity: dark ? 0.88 : 0.82,
      depthWrite: false
    });
    const sp = new T.Sprite(sm);
    sp.position.set(x + (Math.random() - 0.5) * 0.08, y, z + (Math.random() - 0.5) * 0.08);
    sp.scale.setScalar(scale * 0.8);
    sp.renderOrder = 14;
    this.world.add(sp);
    this.items.push({
      type: 'steam',
      mesh: sp,
      mat: sm,
      t: 0,
      len: dark ? 0.72 : 0.60,
      startScale: scale * 0.85,
      endScale: scale * 2.55,
      vx: (Math.random() - 0.5) * 0.38,
      vy: dark ? 1.05 : 0.85 + Math.random() * 0.28,
      vz: (Math.random() - 0.5) * 0.35
    });
  }

  /** Crisp bright cream-white puff cloud emitted every 0.55u behind the snake tail (matches l6_14.jpg!) */
  spawnRoadDust(x, y, z, scale = 0.48) {
    if (this.reduced || this.items.length > 110) return;
    const sm = new T.SpriteMaterial({
      map: getSmokeTex(),
      color: '#f7f9ff',
      transparent: true,
      opacity: 0.88,
      depthWrite: false
    });
    const sp = new T.Sprite(sm);
    sp.position.set(x + (Math.random() - 0.5) * 0.10, y, z + (Math.random() - 0.5) * 0.10);
    sp.scale.setScalar(scale * 0.85);
    sp.renderOrder = 16;
    this.world.add(sp);
    this.items.push({
      type: 'steam',
      mesh: sp,
      mat: sm,
      t: 0,
      len: 0.56,
      startScale: scale * 0.88,
      endScale: scale * 2.20,
      vx: (Math.random() - 0.5) * 0.20,
      vy: 0.46 + Math.random() * 0.16,
      vz: (Math.random() - 0.5) * 0.20
    });
  }

  /** Puffy warm beige dust cloud burst on tail collision (exact match to media_1796213980319.jpg!) */
  spawnCollisionDust(x, y, z) {
    if (this.reduced) return;
    const puffs = [
      [0, 0.24, 0, 0.62],
      [-0.42, 0.28, 0.18, 0.54],
      [0.44, 0.30, -0.16, 0.56],
      [-0.24, 0.26, -0.36, 0.48],
      [0.28, 0.24, 0.34, 0.50],
      [0.08, 0.38, -0.08, 0.46]
    ];
    for (const [ox, oy, oz, sc] of puffs) {
      const sm = new T.SpriteMaterial({
        map: getSmokeTex(),
        color: '#eedbc0',
        transparent: true,
        opacity: 0.92,
        depthWrite: false
      });
      const sp = new T.Sprite(sm);
      sp.position.set(x + ox * 0.6, y + oy, z + oz * 0.6);
      sp.scale.setScalar(sc * 0.72);
      sp.renderOrder = 21;
      this.world.add(sp);
      this.items.push({
        type: 'steam',
        mesh: sp,
        mat: sm,
        t: 0,
        len: 0.95,
        startScale: sc * 0.78,
        endScale: sc * 2.25,
        vx: ox * 1.1,
        vy: 0.55 + Math.random() * 0.22,
        vz: oz * 1.1
      });
    }
  }

  /** Bright additive bloom flash orb */
  spawnFlash(x, y, z, color = '#fff299', maxScale = 1.45, len = 0.24) {
    if (this.reduced || this.items.length > 120) return;
    const sm = new T.SpriteMaterial({
      map: getGlowTex(),
      color,
      transparent: true,
      opacity: 0.95,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const sp = new T.Sprite(sm);
    sp.position.set(x, y, z);
    sp.scale.setScalar(0.35);
    sp.renderOrder = 18;
    this.world.add(sp);
    this.items.push({ type: 'flash', mesh: sp, mat: sm, t: 0, len, maxScale });
  }

  /** Glowing 4-point cartoon sparkle star left along flight / Turbo trails */
  spawnSparkleDot(x, y, z, color = '#fff499', scale = 0.26) {
    if (this.reduced || this.items.length > 120) return;
    const sm = new T.SpriteMaterial({
      map: getStarTex(),
      color,
      transparent: true,
      opacity: 0.95,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const sp = new T.Sprite(sm);
    sp.position.set(x + (Math.random() - 0.5) * 0.1, y + (Math.random() - 0.5) * 0.1, z + (Math.random() - 0.5) * 0.1);
    sp.scale.setScalar(scale);
    sp.renderOrder = 17;
    this.world.add(sp);
    this.items.push({ type: 'dot', mesh: sp, mat: sm, t: 0, len: 0.30, startScale: scale });
  }

  /** Floating bouncy 3D cartoon pop text ("LOADED!", "WAVE 2!", "OPEN!") */
  spawnPopText(x, y, z, text, { bg = '#fff9ec', border = '#4d260e', color = '#4d260e' } = {}) {
    if (this.reduced) return;
    const sp = makeTextSprite(text, { bg, border, color, fontSize: 40 });
    sp.position.set(x, y, z);
    sp.scale.set(0.1, 0.1, 1);
    this.world.add(sp);
    this.items.push({
      type: 'poptext',
      mesh: sp,
      t: 0,
      len: 0.95,
      startY: y,
      mat: sp.material,
      disposeTex: sp.material.map
    });
  }

  /**
   * Parabolic 3D fruit flight (Box VO #29603 & Cannon #336 + Video A):
   * Uses exact 4*h*t*(1-t) parabolic arc, distance-scaled duration (0.40..0.70s),
   * mid-arc scale swell (1.5..2.0x), optional Cannon lift+hover phase, and onLand callback.
   */
  spawnCargoFlight(fromX, fromY, fromZ, toX, toZ, kind, arcHeight = 1.45, toY = 0.88, opts = {}) {
    const {
      duration = CARGO_FLIGHT_SECONDS,
      peakScale = 1.58,
      liftSec = 0,
      hoverSec = 0,
      delay = 0,
      onLand = null
    } = opts;
    const g = new T.Group();
    g.position.set(fromX, fromY, fromZ);
    spawnCargoMesh(g, kind, 0, 0, 0, 1.0, Math.random() * TAU);
    g.scale.setScalar(0.86);
    if (delay > 0) g.visible = false;
    this.world.add(g);
    if (delay <= 0) this.spawnFlash(fromX, fromY, fromZ, COLORS[kind] || '#fff299', 0.65, 0.14);
    this.items.push({
      type: 'fly',
      mesh: g,
      t: -delay,
      len: Math.max(0.18, this.reduced ? 0.14 : duration),
      liftSec: this.reduced ? 0 : liftSec,
      hoverSec: this.reduced ? 0 : hoverSec,
      liftY: fromY + 1.35,
      x: fromX, y: fromY, z: fromZ,
      toX, toY, toZ,
      kind,
      peakScale: this.reduced ? 1.0 : peakScale,
      trailTick: 0,
      flashedStart: delay <= 0,
      arc: this.reduced ? 0.2 : arcHeight,
      spin: (Math.random() > 0.5 ? 1 : -1) * 7.2,
      onLand
    });
  }

  /** Trailing white-gold crescent wind-swirl ring left along Boomerang fruit streams (b_24..b_30!) */
  spawnSwirlEcho(x, y, z, scale = 1.05, color = '#ffdf6b', len = 0.22) {
    if (this.reduced || this.items.length > 150) return;
    const sm = new T.SpriteMaterial({
      map: getSwirlTex(),
      color,
      transparent: true,
      opacity: 0.56,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    sm.rotation = Math.random() * TAU;
    const sp = new T.Sprite(sm);
    sp.position.set(x, y, z);
    sp.scale.setScalar(scale);
    sp.renderOrder = 22;
    this.world.add(sp);
    this.items.push({
      type: 'swirl-echo',
      mesh: sp,
      mat: sm,
      t: 0,
      len,
      startScale: scale,
      endScale: scale * 0.48,
      rotSpeed: 8.5
    });
  }

  /**
   * Boomerang Phase 1 (`b_21..b_22`): All delivered fruits detach from their purple wagons
   * simultaneously, lift & hover in place wrapped in luminous golden-white energy swirls!
   */
  spawnCannonCharge(batchId, x, y, z, kind, liftSec = 0.45) {
    const g = new T.Group();
    g.position.set(x, y, z);
    spawnCargoMesh(g, kind, 0, 0, 0, 1.05, Math.random() * TAU);

    const mats = [];
    let glowSp = null;
    let swirlSp = null;
    if (!this.reduced) {
      const glowMat = new T.SpriteMaterial({
        map: getGlowTex(),
        color: '#ffd43b',
        transparent: true,
        opacity: 0.36,
        blending: T.AdditiveBlending,
        depthWrite: false
      });
      glowSp = new T.Sprite(glowMat);
      glowSp.position.set(0, -0.02, 0);
      glowSp.scale.setScalar(1.22);
      glowSp.renderOrder = 18;
      g.add(glowSp);
      mats.push(glowMat);

      const swirlMat = new T.SpriteMaterial({
        map: getSwirlTex(),
        color: '#fff3b0',
        transparent: true,
        opacity: 0.72,
        blending: T.AdditiveBlending,
        depthWrite: false
      });
      swirlMat.rotation = Math.random() * TAU;
      swirlSp = new T.Sprite(swirlMat);
      swirlSp.position.set(0, 0.04, 0);
      swirlSp.scale.setScalar(1.22);
      swirlSp.renderOrder = 21;
      g.add(swirlSp);
      mats.push(swirlMat);
    }

    g.scale.setScalar(0.95);
    this.world.add(g);
    const fx = {
      type: 'cannon-hover',
      batchId,
      mesh: g,
      mats,
      glowSp,
      swirlSp,
      t: 0,
      len: 12.0, // Safety TTL until launchCannonFruit transitions it to 'cannon-fly'
      liftSec: this.reduced ? 0.04 : liftSec,
      x, y, z,
      liftY: y + 0.56,
      kind,
      phase: Math.random() * TAU,
      spin: 6.4,
      sparkTick: Math.random() * 0.16
    };
    this.items.push(fx);
    this.cannonPending.set(batchId, fx);
  }

  /**
   * Boomerang Phase 2 (`b_23..b_31`): Launches a hovering fruit along a sweeping clockwise
   * vortex Bezier ribbon (`(-dz, dx)`) with 1.95x mid-arc swell + white-gold swirl trails!
   */
  launchCannonFruit(batchId, fromX, fromY, fromZ, toX, toY, toZ, kind, opts = {}) {
    const {
      duration = 0.54,
      arcHeight = 2.0,
      peakScale = 1.95,
      onLand = null
    } = opts;
    let fx = this.cannonPending.get(batchId);
    if (fx) {
      this.cannonPending.delete(batchId);
    } else {
      // Fallback if batch wasn't pre-charged (e.g. direct call)
      this.spawnCannonCharge(batchId, fromX, fromY + 0.45, fromZ, kind, 0.01);
      fx = this.cannonPending.get(batchId);
      this.cannonPending.delete(batchId);
    }
    const sx = fx.mesh.position.x;
    const sy = fx.mesh.position.y;
    const sz = fx.mesh.position.z;
    const dx = toX - sx;
    const dz = toZ - sz;
    const dist = Math.hypot(dx, dz) || 1;
    // Clockwise perpendicular control point reproduces the exact sweeping ribbon arcs in b_24..b_30!
    const px = -dz / dist;
    const pz = dx / dist;
    const curveAmp = this.reduced ? 0 : Math.max(1.35, Math.min(3.45, dist * 0.44));
    fx.type = 'cannon-fly';
    fx.t = 0;
    fx.liftSec = 0;
    fx.hoverSec = 0;
    fx.len = Math.max(0.16, this.reduced ? 0.12 : duration);
    fx.x = sx; fx.y = sy; fx.z = sz;
    fx.cx = (sx + toX) * 0.5 + px * curveAmp;
    fx.cz = (sz + toZ) * 0.5 + pz * curveAmp;
    fx.toX = toX; fx.toY = toY; fx.toZ = toZ;
    fx.arc = this.reduced ? 0.2 : arcHeight;
    fx.peakScale = this.reduced ? 1.0 : peakScale;
    fx.trailTick = 0;
    fx.swirlTick = 0;
    fx.onLand = onLand;
    this.spawnFlash(sx, sy, sz, '#fff299', 0.95, 0.16);
  }

  /**
   * Magnet parabolic fruit pull (`resources.assets #37678`):
   * Staggered 0.065s launch, 0.45s InOutSine pull, high jump arc & peak ×1.7 swell into snake tail.
   */
  spawnMagnetPull(fromX, fromY, fromZ, toX, toY, toZ, kind, delay = 0) {
    if (this.reduced) return;
    const g = new T.Group();
    g.position.set(fromX, fromY, fromZ);
    spawnCargoMesh(g, kind, 0, 0, 0, 1.0, Math.random() * TAU);
    g.scale.setScalar(0.95);
    if (delay > 0) g.visible = false;
    this.world.add(g);
    this.items.push({
      type: 'magnet-fruit',
      mesh: g,
      t: -delay,
      len: 0.45,
      x: fromX, y: fromY, z: fromZ,
      toX, toY, toZ,
      kind,
      trailTick: 0,
      flashedStart: false,
      spin: (Math.random() > 0.5 ? 1 : -1) * 9.5
    });
  }

  /** Shuffle vortex swirl at visible board center (`OnTriggeringBooster 0x1f381f8`, 0.75s pre-shuffle) */
  spawnShuffleVortex(x, y, z, len = 0.75) {
    if (this.reduced) return;
    const g = new T.Group();
    g.position.set(x, y, z);
    const ringMat = new T.MeshBasicMaterial({
      map: getRingTex(),
      color: '#38bdf8',
      transparent: true,
      opacity: 0.9,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const r1 = new T.Mesh(ringPlaneGeo, ringMat);
    r1.rotation.x = -PI / 2;
    g.add(r1);
    const innerMat = new T.MeshBasicMaterial({
      map: getRingTex(),
      color: '#ffe066',
      transparent: true,
      opacity: 0.9,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const r2 = new T.Mesh(ringPlaneGeo, innerMat);
    r2.rotation.x = -PI / 2;
    r2.position.y = 0.08;
    r2.scale.setScalar(0.65);
    g.add(r2);
    this.world.add(g);
    this.items.push({
      type: 'vortex',
      mesh: g,
      mats: [ringMat, innerMat],
      t: 0,
      len,
      sparkTick: 0
    });
  }

  /** Tunnel portal ring closing scale -> 0 over 0.50s (`HideEntrance / HideExit`) */
  spawnTunnelCloseRing(x, y, z, color = '#38bdf8', len = 0.50) {
    if (this.reduced) return;
    const m = new T.Mesh(
      ringPlaneGeo,
      new T.MeshBasicMaterial({
        map: getRingTex(),
        color,
        transparent: true,
        opacity: 0.95,
        blending: T.AdditiveBlending,
        depthWrite: false
      })
    );
    m.rotation.x = -PI / 2;
    m.position.set(x, y + 0.06, z);
    m.scale.setScalar(1.35);
    m.renderOrder = 15;
    this.world.add(m);
    this.items.push({ type: 'tunnel-close', mesh: m, mat: m.material, t: 0, len });
  }

  /** Bright white flash + colored cartoon puff cloud burst + confetti on full crate clear (Video A 00:22) */
  spawnCratePopBurst(x, y, z, color = '#ff8526') {
    if (this.reduced) return;
    this.spawnFlash(x, y + 0.15, z, '#ffffff', 2.45, 0.28);
    // 5 puffy colored clouds matching the completed crate's fruit color
    const offsets = [[0, 0.18, 0, 0.52], [-0.28, 0.24, -0.14, 0.40], [0.28, 0.22, -0.12, 0.38], [-0.18, 0.20, 0.22, 0.36], [0.22, 0.24, 0.18, 0.36]];
    for (const [ox, oy, oz, sc] of offsets) {
      const sm = new T.SpriteMaterial({
        map: getSmokeTex(),
        color,
        transparent: true,
        opacity: 0.94,
        depthWrite: false
      });
      const sp = new T.Sprite(sm);
      sp.position.set(x + ox, y + oy, z + oz);
      sp.scale.setScalar(sc * 0.65);
      sp.renderOrder = 16;
      this.world.add(sp);
      this.items.push({
        type: 'steam',
        mesh: sp,
        mat: sm,
        t: 0,
        len: 0.48,
        startScale: sc * 0.72,
        endScale: sc * 2.15,
        vx: ox * 1.45,
        vy: 0.95 + Math.random() * 0.35,
        vz: oz * 1.45
      });
    }
    this.spawnConfetti(x, y + 0.12, z, 18);
  }

  /** Smooth anti-aliased glowing shockwave halo ring on ground */
  spawnRing(x, y, z, color = '#ffe566', maxScale = 2.1, len = 0.38) {
    const m = new T.Mesh(
      ringPlaneGeo,
      new T.MeshBasicMaterial({
        map: getRingTex(),
        color,
        transparent: true,
        opacity: 0.95,
        blending: T.AdditiveBlending,
        depthWrite: false
      })
    );
    m.rotation.x = -PI / 2;
    m.position.set(x, y + 0.04, z);
    m.renderOrder = 12;
    this.world.add(m);
    this.items.push({ type: 'ring', mesh: m, t: 0, len, maxScale, mat: m.material });
  }

  /** Radial cartoon 4-point starburst + bloom flash on cargo pickup */
  spawnPickupBurst(x, y, z, kind) {
    if (this.reduced) return;
    const col = COLORS[kind] || '#ffd644';
    this.spawnFlash(x, y, z, col, 1.25, 0.22);
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6 + Math.random() * 0.35;
      const spd = 1.15 + Math.random() * 0.55;
      const sm = new T.SpriteMaterial({
        map: getStarTex(),
        color: i % 2 === 0 ? '#fff9c4' : col,
        transparent: true,
        opacity: 1,
        blending: T.AdditiveBlending,
        depthWrite: false
      });
      const sp = new T.Sprite(sm);
      sp.position.set(x, y, z);
      sp.scale.setScalar(0.32);
      sp.renderOrder = 19;
      this.world.add(sp);
      this.items.push({
        type: 'starburst',
        mesh: sp,
        mat: sm,
        t: 0,
        len: 0.36,
        vx: Math.cos(a) * spd,
        vy: 1.25 + Math.random() * 0.45,
        vz: Math.sin(a) * spd,
        startScale: 0.34
      });
    }
  }

  /** Multi-colored tumbling 3D confetti celebration + golden flash */
  spawnConfetti(x, y, z, count = 20) {
    if (this.reduced) return;
    this.spawnFlash(x, y, z, '#fff099', 1.85, 0.30);
    const g = new T.Group();
    g.position.set(x, y, z);
    this.world.add(g);
    const chipGeo = box(0.13, 0.024, 0.085, 0.006);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const spd = 0.85 + Math.random() * 1.35;
      const c = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      const chip = add(g, chipGeo, mat(c, 0.25), 0, 0, 0);
      chip.userData.v = V(Math.cos(a) * spd, 1.75 + Math.random() * 1.0, Math.sin(a) * spd);
      chip.userData.rx = (Math.random() - 0.5) * 20;
      chip.userData.ry = (Math.random() - 0.5) * 20;
    }
    this.items.push({ type: 'confetti', mesh: g, t: 0, len: 0.82 });
  }

  /** Chunky rock debris + dust puffs + orange flash when destructible wall shatters */
  spawnRockShatter(x, y, z) {
    if (this.reduced) return;
    this.spawnFlash(x, y + 0.3, z, '#ff9f43', 2.0, 0.28);
    this.spawnSteam(x, y + 0.3, z, 0.45, false);
    this.spawnSteam(x + 0.2, y + 0.25, z - 0.15, 0.38, false);
    const g = new T.Group();
    g.position.set(x, y, z);
    this.world.add(g);
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * TAU;
      const spd = 0.9 + Math.random() * 1.15;
      const c = i % 3 === 0 ? '#e08b55' : i % 2 === 0 ? '#b06448' : '#854d3b';
      const chunk = add(g, rock(), mat(c, 0.85, true), 0, 0, 0, 0.12 + Math.random() * 0.06, 0.11, 0.12);
      chunk.userData.v = V(Math.cos(a) * spd, 1.55 + Math.random() * 0.8, Math.sin(a) * spd);
      chunk.userData.rx = (Math.random() - 0.5) * 14;
      chunk.userData.ry = (Math.random() - 0.5) * 14;
    }
    this.items.push({ type: 'confetti', mesh: g, t: 0, len: 0.65 });
    this.spawnRing(x, y + 0.05, z, '#ff9f43', 2.4, 0.42);
    this.spawnPopText(x, y + 1.0, z, 'OPEN!', { bg: '#ffedd5', border: '#ea580c', color: '#9a3412' });
  }

  /** Puffy white dust burst around numbered stone barricade pillars on every crate-clear countdown */
  spawnWhiteDustBurst(x, y, z) {
    if (this.reduced || this.items.length > 110) return;
    const offsets = [[0, 0.10, 0, 0.42], [-0.26, 0.14, 0.16, 0.34], [0.26, 0.16, -0.14, 0.34], [0.06, 0.20, 0.24, 0.28]];
    for (const [ox, oy, oz, sc] of offsets) {
      const sm = new T.SpriteMaterial({
        map: getSmokeTex(),
        color: '#fffaf5',
        transparent: true,
        opacity: 0.92,
        depthWrite: false
      });
      const sp = new T.Sprite(sm);
      sp.position.set(x + ox, y + oy, z + oz);
      sp.scale.setScalar(sc * 0.72);
      sp.renderOrder = 16;
      this.world.add(sp);
      this.items.push({
        type: 'steam',
        mesh: sp,
        mat: sm,
        t: 0,
        len: 0.52,
        startScale: sc * 0.75,
        endScale: sc * 2.25,
        vx: ox * 1.15,
        vy: 0.62 + Math.random() * 0.28,
        vz: oz * 1.15
      });
    }
  }

  /** Glowing energy comet flying between two positions (magnet / curtain) */
  spawnBolt(fromX, fromZ, toX, toZ, color = '#38bdf8') {
    if (this.reduced) return;
    const sm = new T.SpriteMaterial({
      map: getGlowTex(),
      color,
      transparent: true,
      opacity: 1,
      blending: T.AdditiveBlending,
      depthWrite: false
    });
    const sp = new T.Sprite(sm);
    sp.position.set(fromX, 0.55, fromZ);
    sp.scale.setScalar(0.55);
    sp.renderOrder = 19;
    this.world.add(sp);
    this.items.push({ type: 'bolt', mesh: sp, mat: sm, t: 0, len: 0.28, x: fromX, z: fromZ, toX, toZ });
  }

  /** Subtle sunlit floating petals/motes drifting softly around the pastel diorama */
  updateAtmosphere(dt, bounds, color) {
    if (this.reduced || !bounds) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0 && this.ambient.length < 10) {
      this.ambientTimer = 0.55 + Math.random() * 0.55;
      const x = T.MathUtils.lerp(bounds.minX - 1, bounds.maxX + 1, Math.random());
      const z = T.MathUtils.lerp(bounds.minZ - 1, bounds.maxZ + 1, Math.random());
      const sm = new T.SpriteMaterial({
        map: getGlowTex(),
        color: color || '#fff8d6',
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const sp = new T.Sprite(sm);
      sp.position.set(x, 3.2 + Math.random() * 1.8, z);
      sp.scale.setScalar(0.16 + Math.random() * 0.14);
      sp.renderOrder = 16;
      this.world.add(sp);
      this.ambient.push({
        mesh: sp, mat: sm, t: 0,
        len: 4.2 + Math.random() * 2.4,
        vx: (Math.random() - 0.35) * 0.35,
        vy: -(0.65 + Math.random() * 0.45),
        vz: 0.18 + Math.random() * 0.22,
        phase: Math.random() * TAU
      });
    }
    for (let i = this.ambient.length - 1; i >= 0; i--) {
      const a = this.ambient[i];
      a.t += dt;
      const p = a.t / a.len;
      a.mesh.position.x += (a.vx + Math.sin(a.t * 2.4 + a.phase) * 0.24) * dt;
      a.mesh.position.y += a.vy * dt;
      a.mesh.position.z += a.vz * dt;
      a.mat.opacity = Math.sin(PI * Math.min(1, p)) * 0.85;
      if (p >= 1 || a.mesh.position.y < 0.05) {
        this.world.remove(a.mesh);
        a.mat.dispose();
        this.ambient.splice(i, 1);
      }
    }
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const fx = this.items[i];
      fx.t += dt;
      if (fx.t < 0) continue;
      if (!fx.mesh.visible) {
        fx.mesh.visible = true;
        if (!fx.flashedStart && (fx.type === 'fly' || fx.type === 'magnet-fruit')) {
          fx.flashedStart = true;
          this.spawnFlash(fx.x, fx.y, fx.z, COLORS[fx.kind] || '#fff299', 0.65, 0.14);
        }
      }
      const totalLen = fx.len + (fx.liftSec || 0) + (fx.hoverSec || 0);
      const p = Math.min(1, fx.t / Math.max(0.001, totalLen));

      if (fx.type === 'steam') {
        const ease = 1 - (1 - p) * (1 - p);
        fx.mesh.position.x += fx.vx * dt;
        fx.mesh.position.y += fx.vy * dt * (1 - p * 0.4);
        fx.mesh.position.z += fx.vz * dt;
        fx.mesh.scale.setScalar(T.MathUtils.lerp(fx.startScale, fx.endScale, ease));
        fx.mat.opacity = (1 - p) * (1 - p) * 0.85;
      } else if (fx.type === 'flash') {
        const ease = 1 - Math.pow(1 - p, 2.5);
        fx.mesh.scale.setScalar(0.35 + (fx.maxScale - 0.35) * ease);
        fx.mat.opacity = (1 - p) * 0.95;
      } else if (fx.type === 'dot') {
        fx.mesh.scale.setScalar(fx.startScale * (1 - p));
        fx.mat.opacity = (1 - p) * 0.95;
      } else if (fx.type === 'swirl-echo') {
        fx.mesh.scale.setScalar(T.MathUtils.lerp(fx.startScale, fx.endScale, p));
        fx.mat.rotation += fx.rotSpeed * dt;
        fx.mat.opacity = (1 - p) * (1 - p) * 0.85;
      } else if (fx.type === 'cannon-hover') {
        const lu = Math.min(1, fx.t / Math.max(0.01, fx.liftSec));
        const ease = 1 - Math.pow(1 - lu, 3);
        const bob = this.reduced ? 0 : Math.sin(fx.t * 9.5 + fx.phase) * 0.08 * lu;
        fx.mesh.position.set(fx.x, T.MathUtils.lerp(fx.y, fx.liftY, ease) + bob, fx.z);
        fx.mesh.rotation.y += fx.spin * 0.55 * dt;
        const sc = 0.95 + 0.18 * ease + (this.reduced ? 0 : 0.05 * Math.sin(fx.t * 11 + fx.phase));
        fx.mesh.scale.setScalar(sc);
        if (fx.swirlSp) {
          fx.swirlSp.material.rotation += dt * 7.5;
          fx.swirlSp.scale.setScalar(1.15 + 0.16 * Math.sin(fx.t * 8 + fx.phase));
        }
        if (fx.glowSp) {
          fx.glowSp.material.opacity = 0.28 + 0.16 * Math.sin(fx.t * 9 + fx.phase);
        }
        fx.sparkTick += dt;
        if (fx.sparkTick > 0.24 && this.items.length < 130) {
          fx.sparkTick = 0;
          this.spawnSparkleDot(fx.x, fx.mesh.position.y + 0.1, fx.z, '#fff7cc', 0.22);
        }
      } else if (fx.type === 'cannon-fly') {
        const fp = Math.min(1, fx.t / Math.max(0.001, fx.len));
        const u = fp < 0.5 ? 2 * fp * fp : 1 - Math.pow(-2 * fp + 2, 2) / 2;
        const omt = 1 - u;
        const nx = omt * omt * fx.x + 2 * omt * u * fx.cx + u * u * fx.toX;
        const nz = omt * omt * fx.z + 2 * omt * u * fx.cz + u * u * fx.toZ;
        const ny = T.MathUtils.lerp(fx.y, fx.toY, u) + 4 * fx.arc * fp * (1 - fp);
        fx.mesh.position.set(nx, ny, nz);
        fx.mesh.rotation.y += fx.spin * 1.35 * dt;
        const swell = 4 * fp * (1 - fp);
        const arcScale = 1.04 + (fx.peakScale - 1.04) * swell;
        fx.mesh.scale.setScalar(arcScale);
        if (fx.swirlSp) {
          fx.swirlSp.material.rotation += dt * 13.5;
          fx.swirlSp.scale.setScalar(1.38 + 0.34 * swell);
        }
        if (fx.glowSp) {
          fx.glowSp.scale.setScalar(1.30 + 0.30 * swell);
          fx.glowSp.material.opacity = 0.44;
        }
        fx.swirlTick += dt;
        if (fx.swirlTick > 0.068) {
          fx.swirlTick = 0;
          this.spawnSwirlEcho(nx, ny, nz, 0.98 + 0.28 * swell, '#ffdf6b', 0.20);
        }
        fx.trailTick += dt;
        if (fx.trailTick > 0.045) {
          fx.trailTick = 0;
          this.spawnSparkleDot(nx, ny, nz, '#fffbe6', 0.26);
        }
        if (fp >= 1) {
          this.spawnFlash(fx.toX, fx.toY, fx.toZ, '#ffe066', 1.35, 0.20);
          this.spawnSwirlEcho(fx.toX, fx.toY + 0.08, fx.toZ, 1.45, '#fff5b8', 0.26);
          fx.onLand?.();
        }
      } else if (fx.type === 'starburst') {
        fx.mesh.position.x += fx.vx * dt;
        fx.mesh.position.y += fx.vy * dt;
        fx.mesh.position.z += fx.vz * dt;
        fx.vy -= 3.8 * dt;
        fx.mesh.scale.setScalar(fx.startScale * (1 - p * 0.75));
        fx.mat.opacity = 1 - p * p;
      } else if (fx.type === 'poptext') {
        const pop = p < 0.22 ? (p / 0.22) * (1 + 0.25 * Math.sin((p / 0.22) * PI)) : 1;
        fx.mesh.scale.set(1.75 * pop, 0.76 * pop, 1);
        fx.mesh.position.y = fx.startY + p * 0.92;
        fx.mat.opacity = p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1;
      } else if (fx.type === 'fly') {
        const liftEnd = fx.liftSec || 0;
        const hoverEnd = liftEnd + (fx.hoverSec || 0);
        if (fx.t < liftEnd) {
          // Cannon lift phase (InCubic upward swell)
          const lu = fx.t / liftEnd;
          const ease = lu * lu * lu;
          fx.mesh.position.set(fx.x, T.MathUtils.lerp(fx.y, fx.liftY, ease), fx.z);
          fx.mesh.rotation.y += fx.spin * 0.6 * dt;
          fx.mesh.scale.setScalar(0.86 + (fx.peakScale * 0.65 - 0.86) * ease);
        } else if (fx.t < hoverEnd) {
          // Cannon hover beat before launch
          const hu = (fx.t - liftEnd) / Math.max(0.001, fx.hoverSec);
          fx.mesh.position.set(fx.x, fx.liftY + Math.sin(hu * PI) * 0.14, fx.z);
          fx.mesh.rotation.y += fx.spin * 0.9 * dt;
          fx.mesh.scale.setScalar(fx.peakScale * 0.65);
        } else {
          // Box VO / Cannon parabolic flight: InOutQuad XZ + exact 4*h*t*(1-t) arc + mid-arc scale swell
          const fp = Math.min(1, (fx.t - hoverEnd) / Math.max(0.001, fx.len));
          const u = fp < 0.5 ? 2 * fp * fp : 1 - Math.pow(-2 * fp + 2, 2) / 2;
          const sy = liftEnd > 0 ? fx.liftY : fx.y;
          const nx = T.MathUtils.lerp(fx.x, fx.toX, u);
          const ny = T.MathUtils.lerp(sy, fx.toY, u) + 4 * fx.arc * fp * (1 - fp);
          const nz = T.MathUtils.lerp(fx.z, fx.toZ, u);
          fx.mesh.position.set(nx, ny, nz);
          fx.mesh.rotation.y += fx.spin * dt;
          const swell = 4 * fp * (1 - fp);
          const arcScale = 0.92 + (fx.peakScale - 0.92) * swell + 0.08 * fp;
          fx.mesh.scale.setScalar(arcScale);
          fx.trailTick += dt;
          if (fx.trailTick > 0.048) {
            fx.trailTick = 0;
            this.spawnSparkleDot(nx, ny, nz, COLORS[fx.kind] || '#fff499', 0.20);
          }
          if (fp >= 1) {
            this.spawnFlash(fx.toX, fx.toY, fx.toZ, COLORS[fx.kind] || '#fff299', 1.05, 0.18);
            fx.onLand?.();
          }
        }
      } else if (fx.type === 'magnet-fruit') {
        // Magnet #37678: 0.45s InOutSine pull, high jump parabola & peak ×1.7 swell
        const fp = Math.min(1, fx.t / fx.len);
        const u = 0.5 * (1 - Math.cos(PI * fp));
        const nx = T.MathUtils.lerp(fx.x, fx.toX, u);
        const ny = T.MathUtils.lerp(fx.y, fx.toY, u) + 4 * 1.95 * fp * (1 - fp);
        const nz = T.MathUtils.lerp(fx.z, fx.toZ, u);
        fx.mesh.position.set(nx, ny, nz);
        fx.mesh.rotation.y += fx.spin * dt;
        const swell = 4 * fp * (1 - fp);
        fx.mesh.scale.setScalar(0.90 + 0.80 * swell);
        fx.trailTick += dt;
        if (fx.trailTick > 0.055) {
          fx.trailTick = 0;
          this.spawnSparkleDot(nx, ny, nz, '#38bdf8', 0.18);
        }
        if (fp >= 1) {
          this.spawnFlash(fx.toX, fx.toY, fx.toZ, COLORS[fx.kind] || '#38bdf8', 0.95, 0.16);
        }
      } else if (fx.type === 'vortex') {
        const pulse = Math.sin(PI * p);
        fx.mesh.rotation.y += dt * 9.5;
        fx.mesh.scale.setScalar(0.8 + 2.6 * pulse);
        for (const m of fx.mats) m.opacity = pulse * 0.92;
        fx.sparkTick += dt;
        if (fx.sparkTick > 0.06) {
          fx.sparkTick = 0;
          const a = Math.random() * TAU;
          const r = 0.8 + Math.random() * 1.6;
          this.spawnSparkleDot(fx.mesh.position.x + Math.cos(a) * r, fx.mesh.position.y + 0.35, fx.mesh.position.z + Math.sin(a) * r, '#ffe066', 0.28);
        }
      } else if (fx.type === 'tunnel-close') {
        const s = Math.max(0.01, (1 - p) * 1.35);
        fx.mesh.scale.set(s, s, 1);
        fx.mat.opacity = (1 - p) * 0.95;
      } else if (fx.type === 'bolt') {
        fx.mesh.position.set(
          T.MathUtils.lerp(fx.x, fx.toX, p),
          0.55 + 0.9 * Math.sin(PI * p),
          T.MathUtils.lerp(fx.z, fx.toZ, p)
        );
        fx.mesh.scale.setScalar(0.55 * (1 - 0.4 * p));
      } else if (fx.type === 'ring') {
        const ease = 1 - Math.pow(1 - p, 2.2);
        fx.mesh.scale.setScalar(0.55 + (fx.maxScale - 0.55) * ease);
        fx.mat.opacity = (1 - p) * 0.92;
      } else if (fx.type === 'confetti') {
        for (const ch of fx.mesh.children) {
          const v = ch.userData.v;
          ch.position.x += v.x * dt;
          ch.position.y += v.y * dt;
          ch.position.z += v.z * dt;
          v.y -= 4.8 * dt;
          ch.rotation.x += ch.userData.rx * dt;
          ch.rotation.y += ch.userData.ry * dt;
          const s = Math.max(0.01, 1 - Math.max(0, (p - 0.55) / 0.45));
          ch.scale.setScalar(s);
        }
      }

      if (p >= 1) {
        if (fx.type === 'cannon-hover' && fx.batchId !== undefined) this.cannonPending.delete(fx.batchId);
        this.world.remove(fx.mesh);
        if (fx.disposeTex) fx.disposeTex.dispose();
        if (fx.mat && fx.mat.dispose) fx.mat.dispose();
        if (fx.mats) for (const m of fx.mats) m?.dispose?.();
        this.items.splice(i, 1);
      }
    }
  }
}
