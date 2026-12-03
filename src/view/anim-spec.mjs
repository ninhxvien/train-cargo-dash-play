/**
 * Exact Snacky Dash Android 1.17.0 (build 891) animation, popup, booster,
 * tutorial, and snake-trail/delivery timing parameters & pure formulas.
 */

export const ANIM_SPEC = Object.freeze({
  // 01 Popup Base & Win (BasePopupView + WinScreenConfig #344 + Prefab #31231)
  popupFadeInSec: 0.35,
  popupFadeOutSec: 0.15,
  winDelayBaseSec: 0.35,
  winDelayComboExtraSec: 0.85,
  winComboDelaySec: 0.75,
  winComboScaleInSec: 0.35,
  winComboHoldSec: 0.45,
  winComboFlySec: 0.50,
  winComboMergeSec: 0.45,
  winComboPulseSec: 0.40,
  winProgressDelaySec: 1.50,
  winProgressFillSec: 0.75,
  winIconPunchSec: 0.60,

  // 02 Lose InBoard (#2325) & Rescue / EGP (#33530)
  loseInBoardBodyFadeSec: 0.35,
  loseInBoardTutScaleSec: 0.25,
  losePeekHoldSec: 0.35,
  losePeekScale: 1.24,

  // 03 Boosters & Pre-Use (level2 #3231, #336, #37678)
  preUseFlySec: 0.50,
  preUseEatLeadSec: 0.30,
  preUseSinkSec: 0.20,
  shufflePreDelaySec: 0.75,
  cannonLiftSec: 0.45,
  cannonHoverSec: 0.20,
  cannonLaunchStaggerSec: 0.06,
  cannonFlightSec: 0.65,
  cannonPeakScale: 2.0,
  tunnelCloseSec: 0.50,
  shrinkTargetScale: 0.80,
  shrinkDurationSec: 0.75,
  shrinkRegrowSec: 1.50,
  undoPresetSec: 1.50,
  undoSpeedFactor: 0.60,
  magnetStaggerSec: 0.065,
  magnetPullSec: 0.45,
  magnetPeakScale: 1.7,

  // 04 Tutorial, FTUE & LDF (0x1eb127c, #1326, #1334, #30766, #38651)
  ldfTapGateSec: 2.00,
  handSwipeLoopSec: 0.50,
  tutoMsgBounceSec: 0.50,
  coachArrowBobSec: 0.30,
  waveForecastHoldSec: 0.30,

  // 05 In-Board & HUD feedback (#3461, #29616, #37515, #3421)
  moveSquashTweenSec: 0.095,
  bumpDistNormal: 0.10,
  bumpDistArrow: 0.15,
  bumpOutSec: 0.08,
  bumpBackSec: 0.05,
  pickupSfxCooldownSec: 0.06,
  pickupSplashMaxPerSwipe: 3,
  pickupSplashGuaranteeAt: 4,
  curtainBounceScale: 1.5,
  curtainBounceSec: 0.25,

  // 06 Snake Tail Trail, Feel & Box Delivery (#29624, #3612, #29603)
  puffStepDist: 0.55,
  puffMaxContinuousDist: 1.0,
  tailPosSpeed: 16,
  tailRotSpeed: 17,
  tailMaxBankRad: (10 * Math.PI) / 180,
  deliverCadenceSec: 0.048,
  deliverFlightMinSec: 0.40,
  deliverFlightMaxSec: 0.70,
  deliverDistMin: 4.0,
  deliverDistMax: 20.0,
  boxPunchScale: 0.40,
  boxPunchDrop: 0.22,
  boxPunchSec: 0.40,
  boxLidDelaySec: 0.30,
  boxLidTweenSec: 0.20,
  boxExitMoveSec: 0.175,
  boxExitScaleSec: 0.30
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Box VO #29603 distance-based fruit delivery flight parameters.
 * Interpolates flight duration [0.40..0.70s], parabolic arc height, and mid-arc swell over [4..20] world units.
 */
export function computeDeliveryFlight(dist) {
  const u = clamp((dist - ANIM_SPEC.deliverDistMin) / (ANIM_SPEC.deliverDistMax - ANIM_SPEC.deliverDistMin), 0, 1);
  return {
    duration: ANIM_SPEC.deliverFlightMinSec + (ANIM_SPEC.deliverFlightMaxSec - ANIM_SPEC.deliverFlightMinSec) * u,
    arcHeight: 1.35 + 1.35 * u,
    peakScale: 1.50 + 0.45 * u
  };
}

/**
 * Tunnel traversal durations scaled by tail length L (`HandleTunnelTraversal 0x1e31980`).
 */
export function computeTunnelTiming(tailLength = 0) {
  const L = Math.max(0, tailLength || 0);
  const enter = clamp(0.015 * L, 0.25, 0.50);
  const under = clamp(0.015 * L, 0.10, 0.20);
  const exit = clamp(0.010 * L, 0.10, 0.20);
  return { enter, under, exit, total: enter + under + exit };
}

/**
 * Shrink / regrow duration scaled by occupied tail count N (`TriggerShrink 0x1e0045c`):
 * N > 0 => base * clamp(N / 30, 0.5, 2.0); N = 0 => base * 1.
 */
export function computeShrinkDuration(occupiedSegments = 0, regrow = false) {
  const base = regrow ? ANIM_SPEC.shrinkRegrowSec : ANIM_SPEC.shrinkDurationSec;
  const n = Math.max(0, occupiedSegments || 0);
  const factor = n > 0 ? clamp(n / 30, 0.5, 2.0) : 1.0;
  return base * factor;
}

/**
 * Undo rewind duration (`0x1f2b288`):
 * Uses distance / (max(moveSpeed, 0.01) * 0.60), bounded cleanly for crisp H5 responsiveness while respecting preset.
 */
export function computeUndoDuration(distCells = 1, moveSpeed = 15.8) {
  const d = Math.max(0, distCells || 0);
  const byDist = d / (Math.max(moveSpeed, 0.01) * ANIM_SPEC.undoSpeedFactor);
  return clamp(Math.max(0.28, byDist), 0.28, ANIM_SPEC.undoPresetSec);
}

/**
 * Distance-based tail-end puff emitter (`SnakeTrailController.LateTick 0x1e81748` + `EmitAlong 0x1e81ab0`):
 * Emits 1 puff every 0.55 world units along continuous motion (step <= 1.0u), preserving remainder across frames.
 * Resets cleanly on discontinuity (jump > 1.0u, empty tail, or tail-end segment change) without drawing a streak.
 */
export function stepTailPuffEmitter(tracker, tailEndPos, tailSignature) {
  const points = [];
  if (!tailEndPos || !tailSignature) {
    tracker.lastPos = null;
    tracker.lastSig = null;
    tracker.accum = 0;
    return points;
  }
  if (!tracker.lastPos || tracker.lastSig !== tailSignature) {
    tracker.lastPos = { x: tailEndPos.x, y: tailEndPos.y, z: tailEndPos.z };
    tracker.lastSig = tailSignature;
    tracker.accum = 0;
    return points;
  }
  const dx = tailEndPos.x - tracker.lastPos.x;
  const dy = tailEndPos.y - tracker.lastPos.y;
  const dz = tailEndPos.z - tracker.lastPos.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 1e-4) return points;
  if (dist > ANIM_SPEC.puffMaxContinuousDist) {
    tracker.lastPos = { x: tailEndPos.x, y: tailEndPos.y, z: tailEndPos.z };
    tracker.accum = 0;
    return points;
  }
  const x0 = tracker.lastPos.x;
  const y0 = tracker.lastPos.y;
  const z0 = tracker.lastPos.z;
  const step = ANIM_SPEC.puffStepDist;
  let offset = step - tracker.accum;
  while (offset <= dist) {
    const t = clamp(offset / dist, 0, 1);
    points.push({
      x: x0 + dx * t,
      y: y0 + dy * t,
      z: z0 + dz * t
    });
    offset += step;
  }
  tracker.accum = (tracker.accum + dist) % step;
  tracker.lastPos = { x: tailEndPos.x, y: tailEndPos.y, z: tailEndPos.z };
  return points;
}
