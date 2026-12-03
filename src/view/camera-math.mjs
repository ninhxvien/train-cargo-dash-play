/**
 * Exact camera framing, deadzone follow, tail-length zoom, and booster/Magnet offset math
 * matched to Snacky Dash Android 1.17.0 (build 891):
 *  - Orthographic ~20° tilt (`CAMERA_TILT_RAD`)
 *  - Normal: full-board fit within HUD-free PlayArea (`max(Bx*H/(2*Px), By*H/(2*Py))`)
 *  - Vertical (`isVertical`): width-priority readable zoom if excess height > ActivationMargin (1.0),
 *    intro reveal pan to head, Y-only damped follow (`MaxSpeed=13`, `Deadzone=0.10`), clamped at board ends
 *  - Big (`isBigLevel`): full-board overview until first swipe -> smooth 2D follow (`MaxSpeed=25`,
 *    `Deadzone=0.10`) with tail-length zoom (18 cols base, +1 col per 5 carried fruits above 10, max 24,
 *    capped at full-board overview width, `ZoomSmoothTime=0.30s`)
 *  - Booster Focus (+7 orthoSize) & Magnet (+10 orthoSize): 0.25s tween, non-stacking `Math.max(7, 10)`
 *    (exact match to `GetBoosterOrthographicSizeOffset 0x1eb7c5c`, NEVER 7+10=17!).
 */

export const CAMERA_TILT_RAD = (20 * Math.PI) / 180;
export const BIG_BASE_COLS = 18;
export const BIG_MAX_COLS = 24;
export const BIG_TAIL_THRESHOLD = 10;
export const BIG_FRUITS_PER_COL = 5;

export const VERTICAL_MAX_SPEED = 13;
export const BIG_MAX_SPEED = 25;
export const ACTIVATION_MARGIN = 1.0;
export const DEADZONE_FRACTION = 0.10;
export const ZOOM_SMOOTH_TIME = 0.30;

export const BOOSTER_FOCUS_ORTHO_OFFSET = 7;
export const MAGNET_ORTHO_OFFSET = 10;
export const LOSE_INBOARD_ORTHO_OFFSET = 6;
export const BOOSTER_ZOOM_TWEEN_SEC = 0.25;

export function clampVal(v, lo, hi) {
  return lo >= hi ? (lo + hi) * 0.5 : Math.max(lo, Math.min(hi, v));
}

/**
 * Exact packaged Big-Level tail-zoom formula (`GetTailLengthPlayWidth 0x1eab12c`):
 * 18 target columns up to 10 carried fruits; +1 column per additional 5 carried fruits, capped at 24.
 */
export function computeBigTargetCols(carriedCount = 0) {
  const n = Math.max(0, Math.floor(carriedCount || 0));
  const extra = n > BIG_TAIL_THRESHOLD ? Math.floor((n - BIG_TAIL_THRESHOLD) / BIG_FRUITS_PER_COL) : 0;
  return Math.min(BIG_MAX_COLS, BIG_BASE_COLS + extra);
}

/**
 * Exact `GetBoosterOrthographicSizeOffset` (0x1eb7c5c) + Lose InBoard (+6):
 * Booster focus = +7 orthoSize, Magnet = +10 orthoSize, Lose InBoard = +6 orthoSize.
 * When multiple are active, takes Math.max (never stacks to 17 or 23!).
 */
export function getBoosterOrthoOffset(boosterFocusActive = false, magnetActive = false, loseInBoardActive = false) {
  const focusOff = boosterFocusActive ? BOOSTER_FOCUS_ORTHO_OFFSET : 0;
  const magnetOff = magnetActive ? MAGNET_ORTHO_OFFSET : 0;
  const loseOff = loseInBoardActive ? LOSE_INBOARD_ORTHO_OFFSET : 0;
  return Math.max(focusOff, magnetOff, loseOff);
}

/**
 * Converts a Unity orthographic half-height offset (+7 / +10) into frustum width (`fw`) delta:
 * `orthoSize = (fw / aspect) / 2` => `newFw = baseFw + 2 * orthoOffset * aspect`.
 */
export function applyBoosterOrthoOffset(baseFw, aspect, orthoOffset = 0) {
  if (!orthoOffset) return baseFw;
  return baseFw + 2 * orthoOffset * aspect;
}

/**
 * Computes orthographic framing metrics for a level given its world bounds, viewport size,
 * HUD top/bottom clearance, and level flags (`isVertical`, `isBigLevel`).
 */
export function computeCameraLayout({ bounds, width, height, topPx, botPx, isVertical = false, isBigLevel = false }) {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const aspect = w / h;
  const cosTilt = Math.cos(CAMERA_TILT_RAD);
  const sinTilt = Math.sin(CAMERA_TILT_RAD);
  const usable = Math.max(0.48, Math.min(0.84, (h - topPx - botPx) / h));

  const spanX = Math.max(2, bounds.maxX - bounds.minX);
  const spanZ = Math.max(2, bounds.maxZ - bounds.minZ);
  const midX = (bounds.minX + bounds.maxX) * 0.5;
  const midZ = (bounds.minZ + bounds.maxZ) * 0.5;

  const projH = spanZ * cosTilt + 0.95;
  const fwHoriz = spanX / 0.95;
  const fwVert = (projH * aspect) / usable;
  const overviewFw = Math.max(fwHoriz, fwVert);

  // Width-priority framing for Vertical levels: keeps horizontal lanes crisp & readable
  const vertFw = spanX / 0.94;
  const vertVisZ = ((vertFw / aspect) * usable) / cosTilt;

  let mode = 'normal';
  if (isBigLevel) {
    mode = 'big';
  } else if (isVertical && spanZ > vertVisZ + ACTIVATION_MARGIN) {
    mode = 'vertical';
  }

  return {
    mode,
    w, h, aspect, topPx, botPx, usable,
    cosTilt, sinTilt,
    spanX, spanZ, midX, midZ,
    overviewFw,
    vertFw,
    vertVisZ
  };
}

/**
 * Computes clamped camera target bounds [minX, maxX, minZ, maxZ] and visible world extents
 * for a given live orthographic frustum width `fw`.
 */
export function computeClampedRange(bounds, layout, fw) {
  const fh = fw / layout.aspect;
  const visX = fw * 0.94;
  const visZ = (fh * layout.usable) / layout.cosTilt;
  const marginX = 0.32;
  const marginZ = 0.35;
  const minX = bounds.minX + visX * 0.5 - marginX;
  const maxX = bounds.maxX - visX * 0.5 + marginX;
  const minZ = bounds.minZ + visZ * 0.5 - marginZ;
  const maxZ = bounds.maxZ - visZ * 0.5 + marginZ;
  return {
    visX,
    visZ,
    minX: minX > maxX ? layout.midX : minX,
    maxX: minX > maxX ? layout.midX : maxX,
    minZ: minZ > maxZ ? layout.midZ : minZ,
    maxZ: minZ > maxZ ? layout.midZ : maxZ
  };
}

/**
 * Deadzone follow step on a single axis: leaves `target` untouched while `focus` stays inside
 * `[target - deadHalf, target + deadHalf]`, then slides smoothly and clamps to `[minV, maxV]`.
 */
export function applyDeadzoneAxis(currentTarget, focus, deadHalf, minV, maxV) {
  let next = currentTarget;
  if (focus < currentTarget - deadHalf) next = focus + deadHalf;
  else if (focus > currentTarget + deadHalf) next = focus - deadHalf;
  return clampVal(next, minV, maxV);
}

/**
 * Damped step capped by native `MaxSpeed` (13 vertical / 25 big) so camera glides smoothly without snapping.
 */
export function stepDampedAxis(current, target, rate, maxSpeed, dt) {
  const desired = current + (target - current) * (1 - Math.exp(-rate * dt));
  const maxDelta = maxSpeed * Math.max(0.001, dt);
  const delta = desired - current;
  if (Math.abs(delta) > maxDelta) return current + Math.sign(delta) * maxDelta;
  return desired;
}
