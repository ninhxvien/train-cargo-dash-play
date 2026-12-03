import {
  T, PI, BRIDGE_H, geo, box, mat, add, mergeRigid
} from './materials.mjs';

import { originalCrateMaterials, originalMesh, originalPart } from './original-models.mjs';
export { preloadOriginalModels } from './original-models.mjs';

export function getCargoGeometry(kind) {
  return originalPart(kind).geometry;
}

export function getCargoMaterial(kind) {
  return originalPart(kind).material;
}

export function spawnCargoMesh(parent, kind, x = 0, y = 0, z = 0, scale = 1, ry = 0) {
  const mesh = originalMesh(kind);
  mesh.position.set(x, y, z);
  mesh.scale.setScalar(scale);
  mesh.rotation.y = ry;
  parent.add(mesh);
  return mesh;
}

// X rotation from Unity's streamed Euler keys on Pivot/Snake_Head_Top.
const openDegrees = 17.611;
function deliveryProgress(opening, t) {
  t = Math.max(0, t);
  if (opening) {
    if (t >= 8 / 60) return 1;
    return (61077.898 * t - 12215.58) * t * t / (openDegrees - 90);
  }
  if (t >= 16 / 60) return 1;
  let degrees;
  if (t < 5 / 60) {
    degrees = (-377.609 * t + 73.424) * t * t + 17.32;
  } else {
    const u = t - 5 / 60;
    degrees = ((-23365.004 * u + 6413.456) * u + 4.37) * u + openDegrees;
  }
  return (degrees - 17.32) / (90 - 17.32);
}

export function buildLocomotive() {
  const root = new T.Group();
  root.name = 'SnakeHead_VO';
  root.add(originalMesh('headLower'));
  const jaw = new T.Group();
  jaw.name = 'Snake_Head_Top';
  jaw.position.set(0, 0.317018859, -0.400483811);
  const top = originalMesh('headUpper');
  top.position.copy(jaw.position).multiplyScalar(-1);
  jaw.add(top);
  const eyes = {};
  for (const state of ['Open', 'Closed', 'Stunned', 'StarPower', 'Judgy', 'Sad', 'Sleepy']) {
    const mesh = originalMesh('Eyes_' + state);
    mesh.position.copy(top.position);
    mesh.visible = state === 'Open';
    jaw.add(mesh);
    eyes[state] = mesh;
  }
  const tongue = originalMesh('Tongue');
  tongue.visible = false;
  root.add(tongue);
  root.add(jaw);
  const aura = new T.Mesh(geo('star-aura', () => new T.TorusGeometry(0.54, 0.055, 6, 30)), mat('#ffd039'));
  aura.rotation.x = -PI / 2;
  aura.position.y = 0.10;
  aura.visible = false;
  root.add(aura);
  root.userData.aura = aura;
  let current = 'Open';
  let opening = false, started = -Infinity, from = 0;
  const openAngle = (openDegrees - 90) * PI / 180;
  function jawAngle(time) {
    const progress = deliveryProgress(opening, time - started);
    return from + ((opening ? openAngle : 0) - from) * progress;
  }
  root.userData.animateFace = (time, { hit, star, judgy = false, sad = false, sleepy = false, pickup = 0, reduced, delivering = false }) => {
    const blinking = !reduced && time % 3.65 > 3.51;
    const next = hit ? 'Stunned'
      : star ? 'StarPower'
      : sad ? 'Sad'
      : judgy ? 'Judgy'
      : blinking ? 'Closed'
      : sleepy ? 'Sleepy'
      : 'Open';
    if (next !== current) {
      eyes[current].visible = false;
      eyes[next].visible = true;
      current = next;
    }
    if (delivering !== opening) {
      from = jawAngle(time);
      started = time;
      opening = delivering;
    }
    const eating = -0.24 * Math.sin(PI * Math.min(1, Math.max(0, pickup)));
    jaw.rotation.x = reduced ? 0 : Math.min(eating, jawAngle(time));
    const mouthOpen = jaw.rotation.x < -0.14;
    tongue.visible = mouthOpen;
    if (mouthOpen && !reduced) {
      tongue.rotation.z = Math.sin(time * 22) * 0.08;
    }
  };
  return root;
}

export function getWagonGeometry() {
  return originalPart('tail').geometry;
}

export function getWagonMaterial() {
  return originalPart('tail').material;
}

export function createStationShell() {
  return originalMesh('crate9');
}

export function setStationShell(mesh, kind, capacity) {
  const slots = capacity === 6 ? 6 : 9;
  if (mesh.userData.kind === kind && mesh.userData.slots === slots) return;
  mesh.userData.kind = kind;
  mesh.userData.slots = slots;
  mesh.geometry = originalPart('crate' + slots).geometry;
  mesh.material = originalCrateMaterials(slots, kind);
}

export function buildStationCar(kind) {
  const group = new T.Group();
  const shell = originalMesh('crate9');
  group.add(shell);
  const wells = Array.from({ length: 9 }, () => {
    const fruit = spawnCargoMesh(group, kind, 0, 0, 0, 0.65);
    fruit.visible = false;
    return fruit;
  });
  const materials = {
    6: originalCrateMaterials(6, kind),
    9: originalCrateMaterials(9, kind)
  };
  let slots;
  group.userData.wells = wells;
  group.userData.setCapacity = capacity => {
    const next = capacity === 6 ? 6 : 9;
    if (slots === next) return slots;
    slots = next;
    shell.geometry = originalPart('crate' + slots).geometry;
    shell.material = materials[slots];
    for (let i = 0; i < wells.length; i++) {
      const x = (i % 3 - 1) * 0.76;
      const z = (slots === 6 ? 0.375 : 0.75) - Math.floor(i / 3) * 0.75 - 0.012;
      wells[i].position.set(x * 0.53, 0.29 + 0.6 * 0.53, z * 0.53);
      if (i >= slots) wells[i].visible = false;
    }
    return slots;
  };
  group.userData.setCapacity(9);
  return group;
}

/**
 * Clean Architectural Toy-Diorama Railway Tracks!
 * Soft muted pale-oak sleepers (low contrast = zero zebra noise!) + sleek gleaming steel rails
 * so the track graph reads like a clean Nintendo / Railbound puzzle board!
 */
export function addRailwayTracks(solidGroup, lines) {
  const sleeperMat = mat('#cfc2ab', 0.82);
  const sleeperHi = mat('#d9ceb9', 0.78);
  const railMat = mat('#7c8fa6', 0.22);
  const railTop = mat('#eef5fc', 0.15);
  const sleeperGeo = box(0.54, 0.030, 0.095, 0.015);

  for (const seg of lines) {
    const len = Math.sqrt(seg.dd);
    if (len < 0.04) continue;
    const yaw = Math.atan2(seg.dx, seg.dz);
    const mx = seg.x + seg.dx * 0.5;
    const mz = seg.z + seg.dz * 0.5;

    const railGeo = new T.BoxGeometry(0.056, 0.036, len + 0.05);
    const railCapGeo = new T.BoxGeometry(0.032, 0.014, len + 0.05);
    const nx = -seg.dz / len;
    const nz = seg.dx / len;
    for (const side of [-0.19, 0.19]) {
      add(solidGroup, railGeo, railMat, mx + nx * side, 0.026, mz + nz * side, 1, 1, 1, yaw);
      add(solidGroup, railCapGeo, railTop, mx + nx * side, 0.046, mz + nz * side, 1, 1, 1, yaw);
    }

    const step = 0.30;
    const count = Math.max(1, Math.round(len / step));
    for (let i = 0; i < count; i++) {
      const f = (i + 0.5) / count;
      add(solidGroup, sleeperGeo, i % 2 ? sleeperMat : sleeperHi, seg.x + seg.dx * f, 0.011, seg.z + seg.dz * f, 1, 1, 1, yaw);
    }
  }
}

/**
 * Shared smooth broad-crowned arch height profile for 3D bridges & train elevation:
 * Flat high crown over the full underpass lane (|z| <= 0.34) so snakes passing underneath
 * are 100% hidden with generous vertical clearance, then smooth cosine slope flush to y=0 at |z|=1.0!
 */
export function bridgeArchCurve(distFromCenter) {
  const u = Math.max(0, Math.min(1, Math.abs(distFromCenter)));
  const w = Math.max(0, Math.min(1, (u - 0.34) / 0.66));
  return 0.5 * (1 + Math.cos(PI * w));
}

/**
 * Seamless Continuous Extruded 3D Snacky Dash Arched Bridge (spans z ∈ [-1.24, +1.24])!
 * Matches bridge.webp (smooth warm peach-sand deck flush with adjacent road cells +
 * twin continuous leafy-green arched side walls/guardrails anchored cleanly into the grass curbs)
 * and lift.webp (golden-yellow arched deck + tangerine-orange guardrails with flared foot tabs).
 */
export function getArchedBridgeGeometry(dynamic = false) {
  const key = dynamic ? 'archedBridgeLiftSDV3' : 'archedBridgeStaticSDV3';
  return geo(key, () => {
    const g = new T.Group();
    const deckMat = mat(dynamic ? '#ffe135' : '#f8ca8b', 0.44);
    const deckUnderMat = mat(dynamic ? '#e8aa08' : '#dca058', 0.56);
    const railSideMat = mat(dynamic ? '#eb6c05' : '#58b316', 0.44);
    const railTopMat = mat(dynamic ? '#ffa724' : '#84e234', 0.32);
    const footMat = mat(dynamic ? '#d95500' : '#458c10', 0.54);

    const N = 28;
    const halfApron = 1.24;
    const halfRail = 1.20;

    const yDeckTop = z => {
      const a = Math.abs(z);
      if (a >= 1.0) {
        const t = Math.min(1, (a - 1.0) / (halfApron - 1.0));
        return 0.024 * (1 - t) + 0.005 * t;
      }
      return bridgeArchCurve(a) * BRIDGE_H + 0.024;
    };

    const yArchUnder = (z, thickness) => {
      const a = Math.abs(z);
      const raw = Math.max(0.0, yDeckTop(z) - thickness);
      if (a <= 0.58) return raw;
      if (a >= 0.72) return 0.0;
      const t = (a - 0.58) / 0.14;
      const smooth = t * t * (3 - 2 * t);
      return raw * (1 - smooth);
    };

    const yRailTop = z => {
      const a = Math.abs(z);
      if (a <= 1.0) {
        return yDeckTop(z) + 0.23 + 0.05 * bridgeArchCurve(a);
      }
      const t = Math.min(1, (a - 1.0) / (halfRail - 1.0));
      return 0.254 * (1 - t) + 0.228 * t;
    };

    // Helper: extrude a 2D (z, y) side profile across width along X (centered at X=0)
    const extrudeSpan = (shape, width, bevel = 0) => {
      const eg = new T.ExtrudeGeometry(shape, {
        depth: width,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 1,
        curveSegments: 1
      });
      eg.translate(0, 0, -width * 0.5);
      eg.rotateY(PI / 2);
      return eg;
    };

    // 1. Seamless Continuous Warm Peach-Sand Arched Road Deck (zero vertical plank seams!)
    const deckShape = new T.Shape();
    for (let i = 0; i <= N; i++) {
      const z = -halfApron + (2 * halfApron * i) / N;
      const y = yDeckTop(z);
      if (i === 0) deckShape.moveTo(z, y);
      else deckShape.lineTo(z, y);
    }
    for (let i = N; i >= 0; i--) {
      const z = -halfApron + (2 * halfApron * i) / N;
      const y = Math.min(yDeckTop(z) - 0.004, yArchUnder(z, 0.14));
      deckShape.lineTo(z, Math.max(0.0, y));
    }
    deckShape.closePath();
    add(g, extrudeSpan(deckShape, 0.96, 0), deckMat, 0, 0, 0);

    // Subtle darker underside arch soffit lip so the tunnel opening reads cleanly from 3D angle
    const underShape = new T.Shape();
    const uSpan = 0.64;
    for (let i = 0; i <= 14; i++) {
      const z = -uSpan + (2 * uSpan * i) / 14;
      const y = yArchUnder(z, 0.125);
      if (i === 0) underShape.moveTo(z, y);
      else underShape.lineTo(z, y);
    }
    for (let i = 14; i >= 0; i--) {
      const z = -uSpan + (2 * uSpan * i) / 14;
      const y = Math.max(0.0, yArchUnder(z, 0.165));
      underShape.lineTo(z, y);
    }
    underShape.closePath();
    add(g, extrudeSpan(underShape, 0.94, 0), deckUnderMat, 0, 0, 0);

    // 2. Twin Continuous Leafy-Green (or Tangerine-Orange) Sculpted Arched Guardrails & Piers
    const railShape = new T.Shape();
    for (let i = 0; i <= N; i++) {
      const z = -halfRail + (2 * halfRail * i) / N;
      const y = yRailTop(z);
      if (i === 0) railShape.moveTo(z, y);
      else railShape.lineTo(z, y);
    }
    for (let i = N; i >= 0; i--) {
      const z = -halfRail + (2 * halfRail * i) / N;
      const y = yArchUnder(z, 0.18);
      railShape.lineTo(z, Math.max(0.0, y));
    }
    railShape.closePath();
    const railGeo = extrudeSpan(railShape, 0.155, 0.014);

    // Sunlit top highlight ribbon along the curved top of each guardrail (exact bridge.webp look!)
    const capShape = new T.Shape();
    for (let i = 0; i <= N; i++) {
      const z = -halfRail + (2 * halfRail * i) / N;
      const y = yRailTop(z) + 0.022;
      if (i === 0) capShape.moveTo(z, y);
      else capShape.lineTo(z, y);
    }
    for (let i = N; i >= 0; i--) {
      const z = -halfRail + (2 * halfRail * i) / N;
      const y = yRailTop(z) - 0.048;
      capShape.lineTo(z, y);
    }
    capShape.closePath();
    const capGeo = extrudeSpan(capShape, 0.145, 0);

    for (const sx of [-0.54, 0.54]) {
      add(g, railGeo, railSideMat, sx, 0, 0);
      add(g, capGeo, railTopMat, sx, 0, 0);
    }

    // Flared anchor feet on the 4 outer corners (connects flush into surrounding grass curbs!)
    if (dynamic) {
      for (const sx of [-0.58, 0.58]) {
        for (const sz of [-1.02, 1.02]) {
          add(g, box(0.24, 0.22, 0.26, 0.03), footMat, sx, 0.11, sz);
          add(g, box(0.22, 0.05, 0.24, 0.02), railTopMat, sx, 0.23, sz);
        }
      }
    } else {
      for (const sx of [-0.55, 0.55]) {
        for (const sz of [-1.06, 1.06]) {
          add(g, box(0.18, 0.20, 0.24, 0.025), footMat, sx, 0.10, sz);
        }
      }
    }

    const packed = mergeRigid(g);
    g.clear();
    return packed;
  });
}

function makeUArchProfile(ri, ro, legH, arcSegs = 10) {
  const sh = new T.Shape();
  sh.moveTo(-ro, 0);
  sh.lineTo(-ro, legH);
  for (let i = 0; i <= arcSegs; i++) {
    const a = PI - (PI * i) / arcSegs;
    sh.lineTo(Math.cos(a) * ro, legH + Math.sin(a) * ro);
  }
  sh.lineTo(ro, 0);
  sh.lineTo(ri, 0);
  sh.lineTo(ri, legH);
  for (let i = 0; i <= arcSegs; i++) {
    const a = (PI * i) / arcSegs;
    sh.lineTo(Math.cos(a) * ri, legH + Math.sin(a) * ri);
  }
  sh.lineTo(-ri, 0);
  sh.closePath();
  return sh;
}

function extrudeUArch(ri, ro, legH, depth) {
  const g = new T.ExtrudeGeometry(makeUArchProfile(ri, ro, legH, 10), {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 1,
    curveSegments: 1
  });
  g.translate(0, 0, -depth * 0.5);
  return g;
}

/**
 * Inverted-U Half-Pipe 90° Curved Switching Turnout (connects East +X <-> South +Z, tileType 43).
 * Grounded legs at y=0, open bottom archway (inner clearance y=0.90) so the snake glides
 * cleanly INSIDE the curved orange canopy — exact match to TileCov_Path_Turnout_Left / Tube_90_Prefab!
 */
export function getTurnoutElbowGeometry() {
  return geo('turnoutElbowHalfPipeV3', () => {
    const g = new T.Group();
    const bodyMat = mat('#ff9b16', 0.28);
    const cuffMat = mat('#ef6b04', 0.34);

    // Swept inverted-U cross-section along quarter-circle around inner corner (0.58, 0.58)
    const ri = 0.44, ro = 0.55, legH = 0.46, arcSegs = 10;
    const prof = [];
    prof.push([-ro, 0], [-ro, legH]);
    for (let i = 1; i < arcSegs; i++) {
      const a = PI - (PI * i) / arcSegs;
      prof.push([Math.cos(a) * ro, legH + Math.sin(a) * ro]);
    }
    prof.push([ro, legH], [ro, 0]);
    prof.push([ri, 0], [ri, legH]);
    for (let i = 1; i < arcSegs; i++) {
      const a = (PI * i) / arcSegs;
      prof.push([Math.cos(a) * ri, legH + Math.sin(a) * ri]);
    }
    prof.push([-ri, legH], [-ri, 0]);

    const S = 14, R = 0.58, M = prof.length;
    const positions = [];
    const indices = [];
    for (let s = 0; s <= S; s++) {
      const th = (s / S) * (PI / 2);
      const cs = Math.cos(th), sn = Math.sin(th);
      for (let j = 0; j < M; j++) {
        const [u, y] = prof[j];
        const rad = R + u;
        positions.push(R - rad * cs, y, R - rad * sn);
      }
    }
    for (let s = 0; s < S; s++) {
      const rowA = s * M, rowB = (s + 1) * M;
      for (let j = 0; j < M; j++) {
        const jn = (j + 1) % M;
        indices.push(rowA + j, rowB + jn, rowA + jn);
        indices.push(rowA + j, rowB + j, rowB + jn);
      }
    }
    const sweepGeo = new T.BufferGeometry();
    sweepGeo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    sweepGeo.setIndex(indices);
    sweepGeo.computeVertexNormals();
    add(g, sweepGeo, bodyMat, 0, 0, 0);

    // Chunky orange inverted-U collar flanges framing the East (+X) and South (+Z) openings
    const cuffGeo = extrudeUArch(0.43, 0.62, legH, 0.14);
    add(g, cuffGeo, cuffMat, 0.56, 0, 0, 1, 1, 1, PI / 2);
    add(g, cuffGeo, cuffMat, 0, 0, 0.56, 1, 1, 1, 0);

    const packed = mergeRigid(g);
    g.clear();
    return packed;
  });
}

/**
 * Inverted-U Half-Pipe Straight Switching Turnout (connects North -Z <-> South +Z, tileType 40/42).
 * Matches Tube_Straight_Prefab / HalfPipe_Straight!
 */
export function getTurnoutStraightGeometry() {
  return geo('turnoutStraightHalfPipeV3', () => {
    const g = new T.Group();
    const bodyMat = mat('#ff9b16', 0.28);
    const cuffMat = mat('#ef6b04', 0.34);
    const legH = 0.46;
    add(g, extrudeUArch(0.44, 0.55, legH, 1.12), bodyMat, 0, 0, 0);
    const cuffGeo = extrudeUArch(0.43, 0.62, legH, 0.14);
    add(g, cuffGeo, cuffMat, 0, 0, -0.54);
    add(g, cuffGeo, cuffMat, 0, 0, 0.54);
    const packed = mergeRigid(g);
    g.clear();
    return packed;
  });
}
