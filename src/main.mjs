import { WEEKLY_LEVEL, PASS_LEVEL, LOCAL_PASS, collectEventReward, activeWeek, claimMission, weeklyDay, weeklyDouble, weeklyCoins, weeklyBooster, weeklyEnd, weeklyStatus } from './meta/event-progress.mjs';
import { weeklyDays, weeklyChests } from './meta/weekly-template.mjs';
import { attachAccountExample } from './ui/event-review.mjs';
import { bindFeaturePreviews, liveWeeklyBoard, weeklyRulesOverlayHtml, weeklyRewardMeta } from './ui/feature-previews.mjs';
import { coinPackSamples } from './ui/native-offers.mjs';
import { serviceGroups, serviceViews, additionalViews, renderPassMilestones, renderServicePanel, serviceArtworkView } from './ui/service-panels.mjs';
import M, { forecastNextWave } from './engine/model.mjs';
import B from './engine/boosters.mjs';
import { LevelStore } from './engine/level-loader.mjs';
import { preloadOriginalModels } from './view/train-models.mjs';
import { RailwayWorld, T, point } from './view/world.mjs';
import { SVG_ICONS } from './ui/icons.mjs';
import {
  getAvatarSrc,
  buildWinPopupHtml, animateWinPopup, buildLosePopupHtml,
  buildDialogHtml, buildProfileModalHtml, buildSettingsModalHtml,
  buildHelpSupportModalHtml, buildTermsPrivacyModalHtml,
  buildLivesModalHtml, buildUnlockPopupHtml, buildOfferModalHtml,
  buildNoAdsModalHtml, buildShopModalHtml, buildDemoPurchaseModalHtml
} from './ui/popups.mjs';
import { CARGO_META } from './view/materials.mjs';
import { ANIM_SPEC, computeTunnelTiming, computeUndoDuration } from './view/anim-spec.mjs';
import { SoundEngine } from './view/sound.mjs';
import { platform } from './platform/sdk.mjs';
import {
  initMobileFullscreen, toggleFullscreen, isFullscreenActive,
  canRequestFullscreen, isIOSDevice, isStandalonePwa
} from './ui/fullscreen.mjs';
import {
  MAX_LIVES, SUPPORTED_LANGUAGES, BOOSTER_CATALOG, DAILY_GIFTS, MECHANIC_INTROS, STARTER_BUNDLE, STORE_PACKS,
  createDefaultProfile, sanitizeProfile, tickLifeRegen, spendLife,
  recordLevelWin, canClaimDailyGift, claimDailyGift, buyBoosterItem, claimFreeShopGift, buyStarterBundle, applyStorePack
} from './meta/player.mjs';

const { O, init, go, stepCell, finishDrag, findDragStep, nextSteerStep, findTapRoute, previewDirPath, previewCurrentCoast, wouldSelfHitDir, corridorLeadsToTail, computeSnipCutIndex, snipTail } = M;
const { applyBooster } = B;
const $ = id => document.getElementById(id);

const store = new LevelStore('./data/levels/');
const sound = new SoundEngine();

let profile = createDefaultProfile();
let world = null;
let currentAddr = null;
let level = null;
let state = null;
let anim = null;
let lastSwipe = null;
let pickBoost = null;
let pickPan = null;
let pointer = null;
let dragVelocity = 0;
let dragMovedCells = 0;
let dragSessionStopped = false;
let tapRoute = [];
let pendingTap = null;
let pendingSteerDir = null;
let pendingSteerUntil = 0;
const _rayP = new T.Vector3();
const _rayQ = new T.Vector3();
let queuedInput = null;
let queuedAt = 0;
let toastTimer = null;
let praiseTimer = null;
let modalCloseTimer = null;
let modalGeneration = 0;
let modalFadeOut = false;
let modalCleanup = null;
let winAnimCtrl = null;
let introGateTimer = null;
let preUseBusy = false;
let lastFailSegment = 0;
let lastFailHitTail = true;
let peekHoldTimer = null;
let peekHoldToken = 0;
let crateStreak = 0;
let levelComboCoins = 0;
let waveThresholds = [];
let pickupCombo = 0;
let deliverCombo = 0;
let prevTime = performance.now();
let modalOpen = false;
let transitioning = false;
let activeScreen = 'splash';

let session = 0;
let resultTimer = 0;
let weeklyRefreshTimer = 0;
let resultShown = false;
let boostSignature = '';
let hudSignature = '';
let nightMode = new URLSearchParams(location.search).get('night') === '1';

const BOOSTER_ORDER = ['tunnel', 'cannon', 'undo', 'magnet', 'shrink', 'shuffle'];
const DOCK_BOOSTERS = ['tunnel', 'cannon', 'undo', 'magnet'];
const MAGNET_UNLOCK_LEVEL = 16;
const HEIST_UNLOCK_LEVEL = 35;

function avatarSprite(id = 5) {
  return getAvatarSrc(id);
}

let homeToastTimer = null;
function showHomeToast(msg, ms = 2600) {
  const el = $('home-toast');
  if (!el) { showToast(msg, false, ms); return; }
  el.textContent = msg;
  el.hidden = false;
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
  clearTimeout(homeToastTimer);
  homeToastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function saveProfile() {
  platform.saveData('profile', profile);
}

function showToast(msg, warn = false, ms = 2400) {
  const el = $('play-toast');
  el.textContent = msg;
  el.classList.toggle('warn', warn);
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function showPraise(text, bonus = 0, { tier = 1, mode = 'combo', subLabel = '' } = {}) {
  const el = $('praise-banner');
  el.hidden = true;
  el.className = `praise-banner praise-t${Math.max(1, Math.min(4, tier))} praise-${mode}`;
  const sparkCount = mode === 'danger' ? 0 : (tier >= 3 || mode === 'total' ? 8 : 6);
  const angles = [-158, -125, -55, -22, 22, 158, -90, 90];
  const sparks = Array.from({ length: sparkCount }, (_, i) => {
    const a = angles[i % angles.length];
    const dist = 19 + (i % 3) * 5;
    const sc = (0.76 + (i % 3) * 0.22).toFixed(2);
    return `<i style="--a:${a}deg;--d:${dist}cqw;--s:${sc};--dl:${i * 22}ms"></i>`;
  }).join('');
  const badgeHtml = bonus > 0
    ? `<small class="praise-bonus"><img src="./assets/ui/wallet-coin.webp" alt=""><span>+${bonus}</span></small>`
    : (subLabel ? `<small class="praise-bonus praise-sub"><span>${subLabel}</span></small>` : '');
  el.innerHTML = `
    ${mode !== 'danger' ? '<div class="praise-rays" aria-hidden="true"></div><div class="praise-ring" aria-hidden="true"></div>' : ''}
    ${sparks ? `<div class="praise-sparks" aria-hidden="true">${sparks}</div>` : ''}
    <div class="praise-word">
      <span class="praise-back" aria-hidden="true">${text}</span>
      <span class="praise-front">${text}</span>
    </div>
    ${badgeHtml}
  `;
  void el.offsetWidth; // restart keyframe cleanly
  el.hidden = false;
  clearTimeout(praiseTimer);
  praiseTimer = setTimeout(() => { el.hidden = true; }, mode === 'total' ? 1150 : 1020);
}

function animateComboCoinFlight(crateKey) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const screen = $('screen-play');
  const pill = $('hud-combo-pill');
  const canvas = $('game-canvas');
  if (!screen || !pill || !canvas || !world) return;
  const sb = screen.getBoundingClientRect();
  const cb = canvas.getBoundingClientRect();
  const pb = pill.getBoundingClientRect();
  const c = world.crates?.[crateKey];
  let sx = sb.width * 0.5;
  let sy = sb.height * 0.28;
  if (c) {
    const v = new T.Vector3(c.loc.x, 0.85, c.loc.z).project(world.camera);
    sx = (cb.left - sb.left) + (v.x * 0.5 + 0.5) * cb.width;
    sy = (cb.top - sb.top) + (-v.y * 0.5 + 0.5) * cb.height;
  }
  const ex = (pb.left - sb.left) + pb.width * 0.25;
  const ey = (pb.top - sb.top) + pb.height * 0.5;
  const coin = document.createElement('img');
  coin.className = 'combo-coin-fly';
  coin.alt = '';
  coin.src = './assets/ui/wallet-coin.webp';
  coin.style.left = `${sx}px`;
  coin.style.top = `${sy}px`;
  screen.append(coin);
  const animCoin = coin.animate([
    { transform: 'translate(-50%, -50%) scale(0.5)', opacity: 0.9 },
    { transform: `translate(${(ex - sx) * 0.35}px, ${(ey - sy) * 0.35 - 32}px) scale(1.18)`, opacity: 1, offset: 0.42 },
    { transform: `translate(${ex - sx}px, ${ey - sy}px) scale(0.55)`, opacity: 0.1 }
  ], { duration: 480, easing: 'cubic-bezier(0.22, 0.8, 0.36, 1)' });
  animCoin.onfinish = () => coin.remove();
}

function clearPraise() {
  clearTimeout(praiseTimer);
  $('praise-banner').hidden = true;
}

async function runTransition(fn) {
  if (transitioning) return;
  transitioning = true;
  const curtain = $('scene-curtain');
  curtain.hidden = false;
  void curtain.offsetWidth;
  curtain.classList.add('show');
  await new Promise(r => setTimeout(r, 210));
  try {
    await fn();
  } finally {
    await new Promise(r => setTimeout(r, 60));
    curtain.classList.remove('show');
    setTimeout(() => { curtain.hidden = true; transitioning = false; }, 220);
  }
}

function showScreen(name, review = false) {
  closeForecast();
  clearCoach();
  activeScreen = name;
  $('screen-home').hidden = name !== 'home';
  if ($('screen-shop')) $('screen-shop').hidden = name !== 'shop';
  $('screen-play').hidden = name !== 'play';
  if (name === 'home') {
    session++;
    clearTimeout(resultTimer);
    clearPraise();
    platform.gameplayStop();
    renderHome(!review);
    if (!review && profile.currentLevel >= 22 && !profile.seenFeatures.includes('core-streak')) {
      profile.seenFeatures.push('core-streak');
      saveProfile();
      showCoreStreak();
    } else if (!review && profile.coreCelebration) {
      profile.coreCelebration = false; saveProfile();
      showChoice('Five wins!', 'star-plate', 'D.A.S.H.’s Boost · Five levels won in a row!', 'CONTINUE', () => closeModal());
    }
  } else if (name === 'shop') {
    clearTimeout(resultTimer);
    clearPraise();
    platform.gameplayStop();
  }
}

function showCoreStreak() {
  showChoice("D.A.S.H.’S BOOST", 'streak',
    `Win five levels in a row. Current streak: ${profile.coreWins}/5.`, 'CONTINUE', () => closeModal());
}

function cleanupLoseInBoard() {
  world?.setLosePreview(false);
  world?.setLoseInBoardZoom(false);
  $('booster-bar')?.classList.remove('dimmed');
  $('screen-play')?.classList.remove('peek-hiding-dock');
}

function resetPeekHold() {
  peekHoldToken++;
  clearTimeout(peekHoldTimer);
  peekHoldTimer = null;
  $('btn-peek-board')?.classList.remove('holding');
  $('modal-backdrop')?.classList.remove('peeking');
  $('screen-play')?.classList.remove('peek-hiding-dock');
}

function runModalCleanup() {
  if (!modalCleanup) return;
  const fn = modalCleanup;
  modalCleanup = null;
  try { fn(); } catch {}
}

function bindModalDismiss(onDismiss, { backdrop = false } = {}) {
  runModalCleanup();
  const onKey = e => {
    if (e.key === 'Escape' && modalOpen) {
      e.preventDefault();
      onDismiss();
    }
  };
  const bd = $('modal-backdrop');
  const onBdClick = e => {
    if (backdrop && e.target === bd && modalOpen) onDismiss();
  };
  window.addEventListener('keydown', onKey);
  if (backdrop) bd?.addEventListener('click', onBdClick);
  modalCleanup = () => {
    window.removeEventListener('keydown', onKey);
    if (backdrop) bd?.removeEventListener('click', onBdClick);
  };
}

function openModal(html, opts = {}) {
  runModalCleanup();
  closeForecast();
  clearCoach();
  clearTimeout(weeklyRefreshTimer);
  clearTimeout(introGateTimer);
  introGateTimer = null;
  winAnimCtrl?.snapAndStop?.();
  winAnimCtrl = null;
  resetPeekHold();
  modalGeneration++;
  const { peekBoard = false, fadeIn = true, fadeOut = true } = typeof opts === 'boolean' ? { peekBoard: false } : opts;
  clearTimeout(modalCloseTimer);
  const bd = $('modal-backdrop');
  const card = $('modal-card');
  const wasOpen = !bd.hidden && !bd.classList.contains('closing');
  modalOpen = true;
  modalFadeOut = !!fadeOut;
  cancelPointer();
  queuedInput = null;
  bd.classList.remove('closing', 'peeking', 'fade-in', 'no-fade-in', 'backdrop-stay');
  card.classList.remove('modal-anim-in', 'modal-anim-swap', 'modal-anim-out');
  card.classList.add('wood-mode');
  card.innerHTML = html;
  const isInboard = !!card.querySelector('.inboard-choices');
  if (!isInboard && !peekBoard) cleanupLoseInBoard();
  bd.classList.toggle('rescue-screen', peekBoard);
  bd.classList.toggle('profile-screen', !!card.querySelector('.sd-profile-card'));
  bd.classList.toggle('settings-screen', !!card.querySelector('.sd-settings'));
  bd.classList.toggle('inboard-screen', isInboard);
  bd.classList.toggle('rewards-screen', !!card.querySelector('.claim-stage'));
  const isPrefab = !!card.querySelector('.prefab-stage');
  bd.classList.toggle('prefab-screen', isPrefab);
  bd.classList.toggle('victory-screen', !!card.querySelector('.result-stage'));
  bd.classList.toggle('discovery-screen', !!card.querySelector('.discovery-stage'));
  bd.classList.toggle('unlock-screen', !!card.querySelector('.unlock-stage'));
  bd.classList.toggle('offer-screen', !!card.querySelector('.sd-offer-card'));
  bd.classList.toggle('shop-screen', !!card.querySelector('.sd-shop-shell'));
  bd.classList.toggle('weekly-screen', !isPrefab && !!card.querySelector('.sd-weekly-shell'));
  bd.classList.toggle('weekly-rules-screen', !isPrefab && !!card.querySelector('.sd-weekly-rules') && !card.querySelector('.sd-weekly-shell'));
  const peek = $('btn-peek-board');
  if (peek) peek.hidden = !peekBoard;
  bd.hidden = false;
  if (fadeIn) {
    // Force reflow so consecutive popup-to-popup swaps always replay crisp spring entrance
    void card.offsetWidth;
    if (wasOpen) {
      bd.classList.add('backdrop-stay');
      card.classList.add('modal-anim-swap');
    } else {
      bd.classList.add('fade-in');
      card.classList.add('modal-anim-in');
    }
  } else {
    bd.classList.add('no-fade-in');
  }
}

async function waitForRewardedAd() {
  const generation = modalGeneration;
  const spinner = document.createElement('i');
  spinner.className = 'awaiting-reward';
  spinner.setAttribute('role', 'status');
  spinner.setAttribute('aria-label', 'Waiting for reward');
  const timer = setTimeout(() => {
    if (generation === modalGeneration && modalOpen) $('modal-card').append(spinner);
  }, 350);
  try {
    return await platform.showRewardedAd();
  } finally {
    clearTimeout(timer);
    spinner.remove();
  }
}

function closeModal(immediate = false) {
  runModalCleanup();
  clearTimeout(weeklyRefreshTimer);
  clearTimeout(introGateTimer);
  introGateTimer = null;
  winAnimCtrl?.snapAndStop?.();
  winAnimCtrl = null;
  resetPeekHold();
  cleanupLoseInBoard();
  modalGeneration++;
  const bd = $('modal-backdrop');
  if (bd.hidden) { modalOpen = false; return; }
  clearTimeout(modalCloseTimer);
  bd.classList.remove('peeking');
  const peek = $('btn-peek-board');
  if (peek) peek.hidden = true;
  if (immediate || !modalFadeOut || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    modalOpen = false;
    bd.classList.remove('closing', 'fade-in', 'backdrop-stay');
    $('modal-card')?.classList.remove('modal-anim-in', 'modal-anim-swap', 'modal-anim-out');
    bd.hidden = true;
    if (activeScreen === 'play') $('game-canvas').focus({ preventScroll: true });
    return;
  }
  const card = $('modal-card');
  bd.classList.remove('fade-in', 'backdrop-stay');
  card?.classList.remove('modal-anim-in', 'modal-anim-swap');
  void bd.offsetWidth;
  bd.classList.add('closing');
  card?.classList.add('modal-anim-out');
  modalCloseTimer = setTimeout(() => {
    modalOpen = false;
    bd.classList.remove('closing');
    card?.classList.remove('modal-anim-out');
    bd.hidden = true;
    if (activeScreen === 'play') $('game-canvas').focus({ preventScroll: true });
  }, Math.max(200, Math.round(ANIM_SPEC.popupFadeOutSec * 1000)));
}

/* ==================== HOME SCREEN ==================== */
let homeLifeTimer;
let homePreviewOverrides = null;

function formatLifeCountdown(until, now = Date.now()) {
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

function formatOfferCountdown(until, now = Date.now()) {
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatWeeklyCountdown(until, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((until - now) / 1000));
  const days = Math.floor(seconds / 86400);
  const hrs = Math.floor((seconds % 86400) / 3600);
  return `${days}D ${String(hrs).padStart(2, '0')}H`;
}

function remainingLifeTime(until, now = Date.now()) {
  return formatLifeCountdown(until, now);
}

function countWeeklyClaimable(run, now = Date.now()) {
  if (!run) return 0;
  let total = 0;
  for (let d = 0; d < weeklyDays.length; d++) {
    for (const m of weeklyDays[d]) {
      if (weeklyStatus(run, d, m, now) === 'Claim') total++;
    }
  }
  for (const c of weeklyChests) {
    if (run.energy >= c.energy && !run.chestClaims.includes(c.energy)) total++;
  }
  return total;
}

function ensureStarterTimer(now = Date.now()) {
  if (!profile.starterEndsAt || profile.starterEndsAt <= now) {
    profile.starterEndsAt = now + (8 * 3600 + 44 * 60 + 42) * 1000;
  }
  return profile.starterEndsAt;
}

function renderHomeLives() {
  clearTimeout(homeLifeTimer);
  const now = Date.now();
  const active = profile.unlimitedLivesUntil > now;
  const livesEl = $('home-lives');
  const regenEl = $('home-regen');
  const plusEl = $('home-lives-plus');
  const pillEl = $('btn-lives-pill');
  if (livesEl) {
    livesEl.textContent = active ? '∞' : String(profile.lives);
    livesEl.classList.toggle('is-infinity', active);
  }
  if (plusEl) plusEl.hidden = active;
  if (pillEl) pillEl.classList.toggle('is-unlimited', active);
  if (regenEl) {
    regenEl.textContent = active
      ? formatLifeCountdown(profile.unlimitedLivesUntil, now)
      : profile.lives >= MAX_LIVES
        ? 'FULL'
        : formatLifeCountdown(profile.regenAt, now);
  }
  const offerVal = $('offer-timer-val');
  const offerTimerStr = homePreviewOverrides?.offerTimer || formatOfferCountdown(ensureStarterTimer(now), now);
  if (offerVal) offerVal.textContent = offerTimerStr;
  const offerPopupTimer = modalOpen && $('offer-popup-timer');
  if (offerPopupTimer && !offerPopupTimer.dataset.fixed) offerPopupTimer.textContent = offerTimerStr;
  const clock = modalOpen && $('unlimited-clock');
  if (clock && active) clock.textContent = regenEl?.textContent || '';
  if (clock && !active) showLivesModal();
  if (activeScreen === 'home' && !homePreviewOverrides) {
    homeLifeTimer = setTimeout(() => {
      if (activeScreen !== 'home') return;
      const t = Date.now();
      if (profile.unlimitedLivesUntil && t >= profile.unlimitedLivesUntil) tickLifeRegen(profile, t);
      else if (profile.lives < MAX_LIVES && profile.regenAt && t >= profile.regenAt) tickLifeRegen(profile, t);
      renderHomeLives();
    }, 1000);
  }
}

function renderHome(persist = true) {
  const now = Date.now();
  if (persist) { tickLifeRegen(profile, now); activeWeek(profile, now); ensureStarterTimer(now); saveProfile(); }
  renderHomeLives();
  const avImg = $('home-avatar-img') || $('btn-profile')?.querySelector('img');
  if (avImg) avImg.src = avatarSprite(profile.avatarId);
  $('home-coins').textContent = profile.coins;
  $('home-streak').hidden = profile.currentLevel < 22;
  $('home-streak-val').textContent = Math.min(5, profile.coreWins) + '/5';

  // Left Rail #1: Weekly Adventure (CLAIM + green count badge OR purple timer 4D 08H OR locked LEVEL 15)
  const weeklyBtn = $('btn-weekly');
  const weeklyBadge = $('weekly-claim-badge');
  const weeklyPill = $('weekly-pill-lbl');
  if (weeklyBtn && weeklyPill) {
    const run = profile.currentLevel >= WEEKLY_LEVEL ? activeWeek(profile, now) : null;
    const claimCount = homePreviewOverrides?.weeklyClaimCount ?? countWeeklyClaimable(run, now);
    const weeklyTimer = homePreviewOverrides?.weeklyTimer || (run ? formatWeeklyCountdown(weeklyEnd(run.start), now) : '4D 08H');
    if (profile.currentLevel < WEEKLY_LEVEL && homePreviewOverrides?.weeklyClaimCount == null && !homePreviewOverrides?.weeklyTimer) {
      if (weeklyBadge) weeklyBadge.hidden = true;
      weeklyPill.className = 'side-event-pill side-pill-purple side-pill-locked';
      weeklyPill.innerHTML = `<i class="pill-lock-ico">${SVG_ICONS.lockGold}</i><span>LEVEL ${WEEKLY_LEVEL}</span>`;
      weeklyBtn.setAttribute('aria-label', `Weekly Adventure, unlocks at level ${WEEKLY_LEVEL}`);
    } else if (claimCount > 0) {
      if (weeklyBadge) { weeklyBadge.textContent = String(claimCount); weeklyBadge.hidden = false; }
      weeklyPill.className = 'side-event-pill side-pill-claim';
      weeklyPill.textContent = 'CLAIM';
      weeklyBtn.setAttribute('aria-label', `Weekly Adventure, ${claimCount} rewards ready to claim`);
    } else {
      if (weeklyBadge) weeklyBadge.hidden = true;
      weeklyPill.className = 'side-event-pill side-pill-timer';
      weeklyPill.innerHTML = `<i class="pill-clock-ico">${SVG_ICONS.clockBadge}</i><span>${weeklyTimer}</span>`;
      weeklyBtn.setAttribute('aria-label', `Weekly Adventure, ${weeklyTimer} remaining`);
    }
  }

  // Left Rail #2: Jungle Heist (gold padlock + purple LEVEL 35 until level 35)
  const heistBtn = $('btn-lava');
  const heistPill = $('heist-pill-lbl');
  if (heistBtn && heistPill) {
    const locked = profile.currentLevel < HEIST_UNLOCK_LEVEL;
    heistPill.className = locked ? 'side-event-pill side-pill-purple side-pill-locked' : 'side-event-pill side-pill-purple';
    heistPill.innerHTML = locked
      ? `<i class="pill-lock-ico">${SVG_ICONS.lockGold}</i><span>LEVEL ${HEIST_UNLOCK_LEVEL}</span>`
      : 'HEIST';
    heistBtn.setAttribute('aria-label', locked ? `Jungle Heist, unlocks at level ${HEIST_UNLOCK_LEVEL}` : 'Jungle Heist');
  }

  // Right Rail #1: Starter Pack (floating golden apple + purple timer)
  const offerBtn = $('btn-offer');
  if (offerBtn) offerBtn.hidden = !!profile.starterBought;

  // Right Rail #2: No Ads
  const noadsBtn = $('btn-noads');
  if (noadsBtn) noadsBtn.hidden = !!profile.noAdsBought;

  const next = store.resolveCampaignLevel(profile.currentLevel);
  const diff = next.meta?.difficulty || 'Normal';
  $('btn-play-label').textContent = next.isLoop ? `Loop ${next.slot}` : `Level ${next.levelNum}`;
  const playBtn = $('btn-play');
  playBtn.classList.remove('hard', 'superhard');
  if (/super/i.test(diff)) playBtn.classList.add('superhard');
  else if (/hard/i.test(diff)) playBtn.classList.add('hard');
}

/* ==================== GAMEPLAY START ==================== */
async function startLevel(addr, useCurtain = true) {
  if (!addr) return;
  const load = async () => {
    const request = ++session;
    pendingIntro = null;
    preUseBusy = false;
    lastFailSegment = 0;
    lastFailHitTail = true;
    cleanupLoseInBoard();
    clearTimeout(resultTimer);
    clearTimeout(toastTimer);
    $('play-toast').hidden = true;
    cancelPointer();
    anim = null;
    state = null;
    closeModal(true);
    clearPraise();
    showScreen('play');
    try {
      const [runtime] = await Promise.all([store.getRuntimeLevel(addr.id), preloadOriginalModels()]);
      if (request !== session) return;
      if (!world) world = new RailwayWorld($('game-canvas'));

      if (world.forceNight !== nightMode) { world.forceNight = nightMode; world.l = null; }
      currentAddr = addr;
      level = { ...runtime, slot: addr.levelNum || addr.slot || 0 };
      level.boosterStock = { ...profile.stock, addTime: 0 };

      state = init(level);
      state.boosters.stock = { ...profile.stock, addTime: 0 };

      anim = null;
      lastSwipe = null;
      pickBoost = null;
      queuedInput = null;
      dragVelocity = 0;
      dragMovedCells = 0;
      dragSessionStopped = false;
      tapRoute = [];
      pendingTap = null;
      pendingSteerDir = null;
      pendingSteerUntil = 0;
      pickupCombo = 0;
      deliverCombo = 0;
      crateStreak = 0;
      levelComboCoins = 0;
      waveThresholds = [];
      let accWave = 0;
      for (let wi = 0; wi < level.waves.length - 1; wi++) {
        accWave += level.waves[wi].count || 0;
        if (accWave > 0 && accWave < level.tot) waveThresholds.push(accWave);
      }
      const msWrap = $('hud-milestones');
      if (msWrap) {
        msWrap.innerHTML = waveThresholds.map(th =>
          `<span class="hud-milestone" data-th="${th}" style="left:${(100 * th) / Math.max(1, level.tot)}%"></span>`
        ).join('');
      }
      const comboPill = $('hud-combo-pill');
      if (comboPill) comboPill.hidden = true;
      resultShown = false;
      boostSignature = hudSignature = '';
      $('target-pill').hidden = true;
      $('screen-play')?.classList.remove('booster-picking');
      $('booster-bar').scrollLeft = 0;

      world.setup(level, level.slot || level.sourceId, state);
      renderHud();
      renderBoosters();
      world.fit();
      world.render(0, state, null);
      requestAnimationFrame(() => { world?.fit(); positionBoardLocks(); });

      sound.cue('ready');
      platform.gameplayStart();

      const tutEl = $('swipe-tutorial');
      const tutLbl = $('tut-label-text');
      const openDir = (M.allowed(level, state) || [])[0] || 'E';
      tutEl.dataset.dir = openDir;
      if (tutLbl) tutLbl.textContent = openDir === 'E' ? 'Swipe right to collect fruit' : 'Tap, drag, or swipe to guide snake';
      tutEl.hidden = !(addr.levelNum === 1 && !profile.completedLevels.includes(1));

      pendingIntro = selectIntro(addr, runtime);
      if (!pendingIntro && level.needsCannon) {
        showToast('Stations across the gap! Collect fruit, then use Boomerang.', false, 4200);
      }
    } catch (err) {
      if (request !== session) return;
      console.error(err);
      showScreen('home');
      showChoice(navigator.onLine ? 'Could not load level' : 'Connection required', 'offline',
        'Check your connection and try loading this track again.', 'RETRY', () => startLevel(addr));
    }
  };
  if (useCurtain && activeScreen !== 'splash') await runTransition(load);
  else await load();
}

/* ==================== HUD & BOOSTERS ==================== */
function renderHud() {
  if (!level || !state) return;
  const delivered = Object.values(state.delivered).reduce((a, b) => a + b, 0);
  $('hud-level').textContent = currentAddr?.levelNum
    ? (currentAddr.isLoop ? `Loop #${currentAddr.slot}` : `Level ${currentAddr.levelNum}`)
    : `Track #${level.sourceId}`;
  const forecastButton = $('forecast-hold');
  forecastButton.hidden = true;
  forecastButton.textContent = profile.seenFeatures.includes('wave-forecast') ? 'Next wave' : 'Hold · next wave';
  $('hud-wave').textContent = `W${state.wave + 1}/${level.waves.length}`;
  $('hud-count').textContent = `${delivered} / ${level.tot}`;
  const pct = Math.min(100, (100 * delivered) / Math.max(1, level.tot));
  $('hud-bar-fill').style.width = `${pct}%`;
  const msWrap = $('hud-milestones');
  if (msWrap && waveThresholds.length) {
    msWrap.querySelectorAll('.hud-milestone').forEach(dot => {
      dot.classList.toggle('done', delivered >= Number(dot.dataset.th));
    });
  }
  const comboPill = $('hud-combo-pill');
  if (comboPill) {
    comboPill.hidden = levelComboCoins <= 0;
    if (levelComboCoins > 0) $('hud-combo-val').textContent = `+${levelComboCoins}`;
  }

  const fruitEntries = Object.entries(level.counts || {});
  const signature = fruitEntries.map(([k, total]) => `${k}:${Math.max(0, total - (state.delivered[k] || 0))}`).join('|');
  if (signature === hudSignature) return;
  hudSignature = signature;
  const ordersEl = $('hud-orders');
  if (ordersEl) {
    ordersEl.hidden = fruitEntries.length < 2;
    ordersEl.innerHTML = fruitEntries.map(([k, total]) => {
      const m = CARGO_META[k] || CARGO_META.a;
      const rem = Math.max(0, total - (state.delivered[k] || 0));
      const done = rem === 0;
      return `<span class="order-chip${done ? ' is-done' : ''}" title="${m.name}: ${rem} left">
        <span class="order-fruit" style="--fcol:${m.color};--flight:${m.light};--fdark:${m.dark}"></span>
        <b class="order-num">${done ? '✓' : rem}</b>
      </span>`;
    }).join('');
  }
}

function renderBoosters() {
  if (!level || !state) return;
  const bar = $('booster-bar');
  const activeLv = currentAddr?.levelNum || profile.currentLevel || 1;
  const magnetLocked = activeLv < MAGNET_UNLOCK_LEVEL;
  const undoDimmed = !lastSwipe || !!state.boosters.magnet || !!state.boosters.shrink;
  const signature = [!!anim, preUseBusy, state.done, pickBoost, magnetLocked, undoDimmed, ...DOCK_BOOSTERS.map(id => state.boosters.stock[id]), state.boosters.magnet, state.boosters.shrink, state.extraRouteOpen, ...Object.keys(state.extraDockUnlocked || {})].join('|');
  if (signature === boostSignature) return;
  boostSignature = signature;
  bar.innerHTML = '';

  for (const id of DOCK_BOOSTERS) {
    const spec = BOOSTER_CATALOG[id];
    const count = state.boosters?.stock?.[id] ?? 0;
    const isLocked = id === 'magnet' && magnetLocked;
    const isDimmed = id === 'undo' && undoDimmed;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', isLocked ? `${spec.label}, unlocks at level ${MAGNET_UNLOCK_LEVEL}` : `${spec.label}, ${count}`);
    btn.dataset.tool = id;
    btn.className = 'boost-btn'
      + (pickBoost === id ? ' active' : '')
      + (isDimmed ? ' is-dimmed' : '')
      + (isLocked ? ' is-locked' : '');
    btn.disabled = !!anim || preUseBusy || state.done !== 'ready';
    const activeTimer = id === 'magnet' ? state.boosters.magnet : 0;
    if (isLocked) {
      btn.innerHTML = `
        <img class="boost-art boost-art-ghost" src="./assets/ui/${id}.webp" alt="">
        <span class="boost-lock-ico" aria-hidden="true">${SVG_ICONS.lockGold}</span>
        <span class="boost-lock-pill">LVL. ${MAGNET_UNLOCK_LEVEL}</span>
        <span class="boost-lbl">${spec.label}</span>
      `;
    } else {
      btn.innerHTML = `
        ${activeTimer > 0 ? `<span class="boost-timer">${activeTimer}</span>` : ''}
        <span class="boost-cnt ${count === 0 ? 'zero' : ''}">${count > 0 ? count : '+'}</span>
        <img class="boost-art${id === 'undo' ? ' boost-art-undo' : ''}" src="./assets/ui/${id}.webp" alt="">
        <span class="boost-lbl">${spec.label}</span>
      `;
    }
    btn.onclick = () => onBoosterTap(id);
    bar.append(btn);
  }

  // Extra Route / Extra Station unlock bar when available on the map
  const extraBar = $('extra-bar');
  extraBar.innerHTML = '';
  const hasExtraRoute = level.extraRoute && !state.extraRouteOpen;
  const lockedDocks = Object.keys(level.targets).filter(k => level.targets[k].extra && !state.extraDockUnlocked?.[k]);
  const hasExtraDock = lockedDocks.length > 0;
  renderBoardLocks(lockedDocks, hasExtraRoute);
  if (hasExtraRoute) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'extra-btn'; b.dataset.extra = 'route'; b.textContent = '🔓 Open Extra Track';
    b.onclick = () => {
      if (anim || modalOpen || state.done !== 'ready') return;
      showChoice('EXTRA PATH', 'extra-path', 'Open this shortcut on the board?', '▶ OPEN PATH', async button => {
        const generation = modalGeneration;
        const owner = session;
        button.disabled = true;
        const ok = await waitForRewardedAd();
        if (generation !== modalGeneration || owner !== session) return;
        if (!ok) { button.disabled = false; return; }
        closeModal(true);
        const r = M.unlockRoute(level, state, level.extraRoute.lock);
        if (r?.frames?.length) runActionFrames(r, 'extra-route');
      });
    };
    extraBar.append(b);
  }
  if (hasExtraDock) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'extra-btn';
    b.textContent = pickBoost === 'extra' ? '✓ Tap Extra Station' : '🔓 Unlock Extra Station';
    b.onclick = () => {
      if (anim || state.done !== 'ready') return;
      if (pickBoost === 'extra') { cancelPick(); return; }
      pickBoost = 'extra';
      const cells = Object.keys(level.targets).filter(k => level.targets[k].extra && !state.extraDockUnlocked?.[k]);
      world.showPickHighlights(cells, '#f59e0b');
      world.setBoosterFocus(true);
      showTargetPill('EXTRA CRATE', 'Tap the glowing crate to open it.');
      renderBoosters();
    };
    extraBar.append(b);
  }
  extraBar.hidden = !extraBar.children.length;
}

function renderBoardLocks(docks, route) {
  const layer = $('board-locks');
  layer.replaceChildren();
  if (pickBoost || anim || state.done !== 'ready') return;
  const keys = route ? [...docks, level.extraRoute.lock] : docks;
  for (const key of keys) {
    const marker = document.createElement('span');
    marker.dataset.cell = key;
    marker.dataset.kind = docks.includes(key) ? 'dock' : 'route';
    marker.textContent = 'Tap to unlock';
    layer.append(marker);
  }
  positionBoardLocks();
}

function positionBoardLocks() {
  const layer = $('board-locks');
  if (!world || !layer.childElementCount) return;
  const canvas = $('game-canvas').getBoundingClientRect();
  const frame = layer.getBoundingClientRect();
  for (const marker of layer.children) {
    const key = marker.dataset.cell;
    const tray = marker.dataset.kind === 'dock' && world.crates[key];
    const [x,z] = tray ? [tray.loc.x, tray.loc.z] : point(key);
    const v = coachPoint.set(x, .55, z).project(world.camera);
    marker.style.left = (canvas.left - frame.left + (1 + v.x) * canvas.width / 2) + 'px';
    marker.style.top = (canvas.top - frame.top + (1 - v.y) * canvas.height / 2) + 'px';
  }
}

function tapBoardLock(x, y) {
  if (anim || pickBoost || modalOpen || state?.done !== 'ready') return false;
  for (const marker of $('board-locks').children) {
    const r = marker.getBoundingClientRect();
    if (x < r.left - 3 || x > r.right + 3 || y < r.top - 6 || y > r.bottom + 6) continue;
    if (marker.dataset.kind === 'dock') executeBooster('extra', marker.dataset.cell);
    else $('extra-bar').querySelector('[data-extra="route"]')?.click();
    return true;
  }
  return false;
}

function cancelPick() {
  clearCoach();
  pickBoost = null;
  pickPan = null;
  $('target-pill').hidden = true;
  $('screen-play')?.classList.remove('booster-picking');
  world?.clearPickHighlights();
  world?.setBoosterFocus(false);
  renderBoosters();
}

function showTargetPill(title, text, useHtml = false) {
  $('target-use').hidden = true;
  const tEl = $('target-pill-title');
  if (tEl) tEl.textContent = title;
  const bodyEl = $('target-pill-text');
  if (useHtml) bodyEl.innerHTML = text;
  else bodyEl.textContent = text;
  $('target-pill').hidden = false;
  $('screen-play')?.classList.add('booster-picking');
}

// The guide is armed until a valid target exists. Boomerang often opens on an
// empty tail, so the board must stay playable while the player gathers cargo.
let coachTool = null;
let coachTarget = null;
let lastCoachState = null;
const coachPoint = new T.Vector3();

function clearCoach() {
  coachTool = coachTarget = lastCoachState = null;
  $('coach-layer').hidden = true;
}

function positionCoach() {
  const layer = $('coach-layer');
  if (layer.hidden) return;
  const bounds = layer.getBoundingClientRect();
  let x, y, size;
  if (coachTarget) {
    const ring = world.pickRings.find(r => r.userData.cell === coachTarget);
    if (!ring) { clearCoach(); return; }
    const canvas = $('game-canvas').getBoundingClientRect();
    ring.getWorldPosition(coachPoint).project(world.camera);
    x = canvas.left + (coachPoint.x + 1) * canvas.width / 2;
    y = canvas.top + (1 - coachPoint.y) * canvas.height / 2;
    size = Math.max(42, bounds.width * 0.13);
  } else {
    const button = $('booster-bar').querySelector(`[data-tool="${coachTool}"]`);
    if (!button) { clearCoach(); return; }
    button.scrollIntoView({block:'nearest', inline:'nearest'});
    const r = button.getBoundingClientRect();
    x = r.left + r.width / 2; y = r.top + r.height / 2;
    size = Math.max(44, r.width + 8);
  }
  layer.style.setProperty('--guide-x', (x - bounds.left) + 'px');
  layer.style.setProperty('--guide-y', (y - bounds.top) + 'px');
  layer.style.setProperty('--guide-size', size + 'px');
  layer.classList.toggle('guide-target', !!coachTarget);
  $('coach-hole').setAttribute('aria-label', coachTarget ? 'Use booster on the highlighted target' : 'Select ' + BOOSTER_CATALOG[coachTool].label);
}

function eligibleDocks() {
  return Object.keys(state.crates).filter(key => {
    const dock = state.crates[key];
    return dock && dock.n > 0 && !dock.done && !dock.closed && !dock.covered && state.tail.some(t => t.kind === dock.kind);
  });
}

function offerCoachStep() {
  if (!coachTool || !$('coach-layer').hidden || anim || pointer || pickBoost || modalOpen || transitioning || state?.done !== 'ready') return;
  if (!state.boosters.stock[coachTool]) { clearCoach(); return; }
  if (coachTool === 'cannon' && !eligibleDocks().length) return;
  if (coachTool === 'tunnel' && !Object.keys(level.adj).some(key => B.canTunnel(level, state, key))) return;
  $('coach-layer').hidden = false;
  positionCoach();
}

async function onBoosterTap(id) {
  if (!state || anim || preUseBusy || modalOpen || state.done !== 'ready') return;
  sound.unlock();
  sound.cue('click');
  $('booster-bar').querySelector('.hint-tool')?.classList.remove('hint-tool');
  const activeLv = currentAddr?.levelNum || profile.currentLevel || 1;
  if (id === 'magnet' && activeLv < MAGNET_UNLOCK_LEVEL) {
    sound.cue('blocked');
    showToast(`Unlock Magnet from Level ${MAGNET_UNLOCK_LEVEL}!`, true);
    return;
  }
  if (id === 'undo' && !lastSwipe) {
    sound.cue('blocked');
    showToast('Make a move first before using Undo.', true);
    return;
  }
  const count = state.boosters?.stock?.[id] ?? 0;
  if (count <= 0) {
    showShopModal(true);
    return;
  }
  if (pickBoost === id) { cancelPick(); return; }
  if (pickBoost) cancelPick();
  if (id === 'cannon' || id === 'tunnel') {
    if (id === 'cannon') {
      const openDocks = eligibleDocks();
      if (!openDocks.length) {
        sound.cue('blocked');
        showToast('Collect matching cargo first before using Boomerang!', true);
        return;
      }
      // Exact video flow (b_09..b_13): Boomerang immediately flies into snake head first,
      // then camera zooms out +7 with BOOMERANG banner & giant bouncing golden-orange arrow!
      const ownerSession = session;
      const wasCoaching = coachTool === 'cannon';
      $('coach-layer').hidden = true;
      preUseBusy = true;
      try {
        sound.cue('wave');
        const ok = await playBoosterPreUse('cannon', ownerSession);
        if (!ok || ownerSession !== session || activeScreen !== 'play' || state?.done !== 'ready') return;
      } finally {
        if (ownerSession === session) preUseBusy = false;
      }
      const liveDocks = eligibleDocks();
      if (!liveDocks.length) { renderBoosters(); return; }
      if (wasCoaching) clearCoach();
      pickBoost = 'cannon';
      world.showPickHighlights(liveDocks, '#ffa812', true, 'arrow');
      showTargetPill('BOOMERANG', '<span class="target-accent">CLICK ARROW</span> TO DELIVER<br>YOUR FRUITS!', true);
      world?.setBoosterFocus(true);
      renderBoosters();
      return;
    } else {
      pickBoost = id;
      const spots = Object.keys(level.adj).filter(k => B.canTunnel(level, state, k));
      if (!spots.length) {
        pickBoost = null;
        sound.cue('blocked');
        showToast('No open junction available for Shovel.', true);
        return;
      }
      world.showPickHighlights(spots, '#ffffff', false, 'shovel');
      showTargetPill('SHOVEL', 'DIG A TUNNEL TO ESCAPE!<br><span class="target-accent">CLICK A CIRCLE</span> TO SELECT YOUR EXIT POINT', true);
    }
    if (id !== 'tunnel') world?.setBoosterFocus(true);
    renderBoosters();
    if (coachTool === id && world.pickRings.length) {
      let nearest = Infinity;
      for (const ring of world.pickRings) {
        ring.getWorldPosition(coachPoint).project(world.camera);
        const score = coachPoint.x * coachPoint.x + coachPoint.y * coachPoint.y;
        if (score < nearest) { nearest = score; coachTarget = ring.userData.cell; }
      }
      $('coach-layer').hidden = false;
      positionCoach();
    }
    return;
  }
  pickBoost = id;
  world?.setBoosterFocus(true);
  showTargetPill(BOOSTER_CATALOG[id].label.toUpperCase(), BOOSTER_CATALOG[id].desc);
  $('target-use').hidden = false;
  renderBoosters();
}

/**
 * Pre-use booster icon flight (`PlayPreUseThenAsync 0x1b8cfe8`, `level2 #3231`):
 * Flies the booster icon + glowing trail from the button to the snake head over 0.50s
 * (X InOutCubic, Y OutQuad arc, scale 1 -> 0.35), triggers head eat cue at 0.30s lead,
 * and sinks 0.20s linear to scale 0 before committing the booster effect.
 */
async function playBoosterPreUse(id, ownerSession) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
  const btn = $('booster-bar')?.querySelector(`[data-tool="${id}"]`);
  const target = world?.getHeadScreenPos();
  if (!btn || !target) return true;
  const br = btn.getBoundingClientRect();
  const sx = br.left + br.width * 0.5;
  const sy = br.top + br.height * 0.5;
  const ex = target.x;
  const ey = target.y;

  const isCannon = id === 'cannon';
  const wrap = document.createElement('div');
  wrap.className = isCannon ? 'booster-preuse-fly cannon-fly' : 'booster-preuse-fly';
  wrap.innerHTML = `<img src="./assets/ui/${id}.webp" alt="">`;
  wrap.style.left = `${sx}px`;
  wrap.style.top = `${sy}px`;
  document.body.append(wrap);

  const flyMs = Math.round((isCannon ? 0.54 : ANIM_SPEC.preUseFlySec) * 1000);
  const sinkMs = Math.round(ANIM_SPEC.preUseSinkSec * 1000);
  const eatLeadMs = Math.max(80, flyMs - Math.round(ANIM_SPEC.preUseEatLeadSec * 1000));
  const start = performance.now();
  let ate = false;
  let lastTrail = 0;
  const trails = [];

  return new Promise(resolve => {
    function step(now) {
      if (ownerSession !== session || activeScreen !== 'play') {
        wrap.remove();
        for (const tr of trails) tr.remove();
        resolve(false);
        return;
      }
      const elapsed = now - start;
      if (elapsed < flyMs) {
        const p = elapsed / flyMs;
        const ux = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        const uy = 1 - (1 - p) * (1 - p);
        const curveX = isCannon ? -Math.min(110, window.innerWidth * 0.24) * Math.sin(Math.PI * p) : 0;
        const cx = sx + (ex - sx) * ux + curveX;
        const cy = sy + (ey - sy) * uy - (isCannon ? 34 : 44) * Math.sin(Math.PI * p);
        const sc = isCannon ? (1.35 - 0.85 * p) : (1.0 - 0.65 * p);
        const rot = isCannon ? Math.round(p * 620) : 0;
        wrap.style.left = `${cx}px`;
        wrap.style.top = `${cy}px`;
        wrap.style.transform = `translate(-50%, -50%) scale(${sc.toFixed(3)}) rotate(${rot}deg)`;
        if (!ate && elapsed >= eatLeadMs) {
          ate = true;
          world?.feedback('pre-eat', {}, state);
          sound.cue('eat', 0);
        }
        if (now - lastTrail > (isCannon ? 28 : 45)) {
          lastTrail = now;
          const tr = document.createElement('i');
          tr.className = isCannon ? 'booster-preuse-trail cannon-trail' : 'booster-preuse-trail';
          tr.style.left = `${cx}px`;
          tr.style.top = `${cy}px`;
          document.body.append(tr);
          trails.push(tr);
          tr.animate([
            { opacity: 0.92, transform: 'translate(-50%,-50%) scale(1.15)' },
            { opacity: 0, transform: 'translate(-50%,-50%) scale(0.22)' }
          ], { duration: isCannon ? 320 : 240, easing: 'ease-out' }).onfinish = () => tr.remove();
        }
        requestAnimationFrame(step);
      } else if (elapsed < flyMs + sinkMs) {
        const sp = (elapsed - flyMs) / sinkMs;
        const sc = Math.max(0.01, (isCannon ? 0.50 : 0.35) * (1 - sp));
        wrap.style.left = `${ex}px`;
        wrap.style.top = `${ey}px`;
        wrap.style.transform = `translate(-50%, -50%) scale(${sc.toFixed(3)}) rotate(${isCannon ? 680 : 0}deg)`;
        wrap.style.opacity = String(1 - sp);
        requestAnimationFrame(step);
      } else {
        wrap.remove();
        resolve(true);
      }
    }
    requestAnimationFrame(step);
  });
}

async function executeBooster(id, target) {
  if (preUseBusy || anim || state?.done !== 'ready') return;
  if (id === 'extra') {
    if (!level.targets[target]?.extra || state.extraDockUnlocked?.[target]) return;
    showChoice('EXTRA CRATE', 'extra-crate', 'Open this crate for the next delivery?', 'OPEN CRATE', () => {
      closeModal(true);
      const r = M.unlockExtra(level, state, target);
      if (r?.frames?.length) { cancelPick(); runActionFrames(r, 'extra-dock'); }
    }, () => { closeModal(true); cancelPick(); });
    return;
  }
  const m = applyBooster(level, state, id, {
    target,
    previous: lastSwipe,
    hooks: {
      cannon: (s, k, e) => M.deliverCannon(level, s, k, e),
      tunnel: (s, k, e) => M.canUseBoosterTunnel(level, s, k, e),
      settle: (s, e) => M.settle(level, s, e)
    }
  });
  if (m.result === 'blocked' || !m.frames.length) {
    sound.cue('blocked');
    const msg = m.code === 'no-previous-swipe' ? 'Make a move first before using Undo.'
      : m.code === 'undo-temporary-locked' ? 'Undo is locked while Magnet/Shrink is active.'
      : 'Cannot use ' + BOOSTER_CATALOG[id].label + ' here.';
    showToast(msg, true);
    renderBoosters();
    return;
  }
  const ownerSession = session;
  preUseBusy = true;
  cancelPick();
  // Persist booster spend into player profile once validated
  if (currentAddr?.levelNum) weeklyBooster(profile,id);
  profile.stock[id] = Math.max(0, (profile.stock[id] || 0) - 1);
  saveProfile();
  if (id === 'undo') lastSwipe = null;
  sound.cue('wave');

  try {
    // Boomerang already flew into the snake's head upon dock tap (b_09..b_10), so clicking the arrow launches immediately!
    if (id !== 'cannon') {
      const ok = await playBoosterPreUse(id, ownerSession);
      if (!ok || ownerSession !== session || activeScreen !== 'play') return;
    }
    if (id === 'shuffle' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      world?.feedback('shuffle', {}, state);
      await new Promise(r => setTimeout(r, Math.round(ANIM_SPEC.shufflePreDelaySec * 1000)));
      if (ownerSession !== session || activeScreen !== 'play') return;
    }
    runActionFrames(m, id);
  } finally {
    if (ownerSession === session) {
      preUseBusy = false;
      renderBoosters();
    }
  }
}

function runActionFrames(res, label) {
  anim = { frames: res.frames, final: res.state, at: 0, t: 0, pre: state, from: state, lockInput: true };
  prepareFrame();
  renderBoosters();
}

/* Events that keep the current swipe in motion. */
const INLINE_NON_STOP_EVENTS = new Set([
  'spawn-free', 'arrow-flip', 'switch-toggle',
  'turnout-toggle', 'switch-bridge', 'curtain-open', 'curtain-progress',
  'rising-open', 'rising-close', 'secret-pickup'
]);

/* C1-continuous trapezoidal velocity schedule across an entire swipe run (ZERO tile-boundary velocity jerks!) */
function buildRunSchedule(len) {
  const V = 15.8; // cells/sec matching Video A's crisp, silky glide speed
  const tA = 0.085;
  const tD = 0.105;
  const dA = 0.5 * V * tA;
  const dD = 0.5 * V * tD;

  if (len <= dA + dD) {
    // Smooth symmetric cubic S-curve for 1-tile (or tiny) moves
    const total = Math.max(0.125, Math.sqrt((2 * len) / (V / 0.095)));
    const distAt = t => {
      const u = Math.max(0, Math.min(1, t / total));
      return len * (3 * u * u - 2 * u * u * u);
    };
    const speedAt = t => {
      const u = Math.max(0, Math.min(1, t / total));
      return (6 * len / total) * u * (1 - u) / V;
    };
    const times = [0];
    for (let k = 1; k <= len; k++) {
      let lo = 0, hi = total;
      for (let it = 0; it < 16; it++) {
        const mid = 0.5 * (lo + hi);
        if (distAt(mid) < k) lo = mid; else hi = mid;
      }
      times.push(0.5 * (lo + hi));
    }
    return { total, times, distAt, speedAt };
  }

  const dC = len - dA - dD;
  const tC = dC / V;
  const total = tA + tC + tD;
  const distAt = t => {
    if (t <= 0) return 0;
    if (t < tA) return 0.5 * (V / tA) * t * t;
    if (t < tA + tC) return dA + V * (t - tA);
    if (t < total) {
      const rem = total - t;
      return len - 0.5 * (V / tD) * rem * rem;
    }
    return len;
  };
  const speedAt = t => {
    if (t <= 0 || t >= total) return 0;
    if (t < tA) return t / tA;
    if (t < tA + tC) return 1;
    return (total - t) / tD;
  };
  const timeForDist = d => {
    if (d <= 0) return 0;
    if (d <= dA) return Math.sqrt((2 * d * tA) / V);
    if (d <= dA + dC) return tA + (d - dA) / V;
    if (d < len) return total - Math.sqrt((2 * (len - d) * tD) / V);
    return total;
  };
  const times = [];
  for (let k = 0; k <= len; k++) times.push(timeForDist(k));
  return { total, times, distAt, speedAt };
}

let globalRunSeq = 0;

function buildRunMeta(frames, startPos, startTrail = []) {
  const runMeta = new Array(frames.length).fill(null);
  let i = 0;
  while (i < frames.length) {
    const prevPos = i === 0 ? startPos : frames[i - 1].state.pos;
    if (frames[i].state.pos !== prevPos && frames[i].event !== 'tunnel') {
      const movingIndices = [];
      const cells = [prevPos];
      const baseTrail = i === 0 ? (startTrail?.length ? startTrail : [startPos]) : (frames[i - 1].state.trail || [prevPos]);
      let j = i;
      while (j < frames.length) {
        const p = j === 0 ? startPos : frames[j - 1].state.pos;
        const ev = frames[j].event;
        if (ev === 'tunnel') break;
        if (frames[j].state.pos !== p) {
          movingIndices.push(j);
          cells.push(frames[j].state.pos);
          j++;
        } else if (INLINE_NON_STOP_EVENTS.has(ev)) {
          // Inline switch/arrow/spawn events do NOT interrupt momentum!
          j++;
        } else {
          break;
        }
      }
      const len = movingIndices.length;
      const schedule = buildRunSchedule(len);
      const id = ++globalRunSeq;
      for (let k = 0; k < len; k++) {
        runMeta[movingIndices[k]] = { id, idx: k, len, cells, baseTrail, schedule };
      }
      i = j;
    } else {
      i++;
    }
  }
  return runMeta;
}

/* ==================== MOVEMENT & ANIMATION LOOP ==================== */
function command(dir) {
  if (forecastVisible || pendingIntro || preUseBusy) return false;
  if (activeScreen !== 'play' || modalOpen || !state || state.done !== 'ready') return false;
  sound.unlock();
  if (pickBoost) cancelPick();

  if (anim) {
    if (anim.lockInput) return false;
    if (anim.isDragStep) {
      tapRoute = [];
      pendingTap = null;
      pendingSteerDir = dir;
      pendingSteerUntil = performance.now() + 420;
      refreshUpcomingPreview(null, dir, anim.f?.state || state);
    }
    queuedInput = dir;
    queuedAt = world.clock;
    return true;
  }
  const res = go(level, state, dir);
  if (!res.frames.length) {
    world.feedback('blocked', {}, state);
    sound.cue('blocked');
    const rev = state.face && O[state.face] === dir && state.tail.length;
    showToast(rev ? 'Your tail blocks that direction!' : 'No track in that direction.', true, 1600);
    return false;
  }
  $('swipe-tutorial').hidden = true;
  lastSwipe = structuredClone(state);
  pickupCombo = 0;
  deliverCombo = 0;
  world?.resetSwipeVfxBudget();
  sound.cue('move');
  world?.notifyFirstMove(state);
  const previewCells = [];
  let prevCell = state.pos;
  for (const fr of res.frames) {
    if (fr.state.pos !== prevCell) {
      previewCells.push(fr.state.pos);
      prevCell = fr.state.pos;
    }
  }
  if (previewCells.length) world?.setTapPathPreview(previewCells, -1);
  const runMeta = buildRunMeta(res.frames, state.pos, state.trail);
  anim = { frames: res.frames, runMeta, final: res.state, at: 0, t: 0, pre: state, from: state, lockInput: false };
  prepareFrame();
  renderBoosters();
  return true;
}

function prepareFrame() {
  if (!anim) return;
  const f = anim.frames[anim.at];
  const run = anim.runMeta?.[anim.at] || null;
  anim.f = f;
  anim.run = run;
  anim.t = 0;
  anim.from = state;
  anim.moving = state.pos !== f.state.pos;
  // Look ahead past inline zero-distance events such as switch toggles so 90° bends NEVER stutter!
  let afterState = f.state;
  for (let k = anim.at + 1; k < anim.frames.length; k++) {
    const nf = anim.frames[k];
    if (nf.event === 'tunnel' || nf.event === 'deliver') break;
    if (nf.state.pos !== f.state.pos) { afterState = nf.state; break; }
  }
  anim.after = afterState;

  const durations = {
    deliver: ANIM_SPEC.deliverCadenceSec, 'crate-full': 0.56, 'crate-next': 0.14, wave: 0.20,
    'cannon-charge': ANIM_SPEC.cannonLiftSec + ANIM_SPEC.cannonHoverSec,
    'spawn-free': 0.012, 'magnet-pull': ANIM_SPEC.magnetStaggerSec, 'booster-used': 0.02,
    'booster-tick': 0.012, 'booster-expire': 0.02, wrong: 0.18,
    'wall-damage': 0.05, 'wall-open': 0.12, 'curtain-progress': 0.012,
    'secret-pickup': 0.012, 'dock-state': 0.04, 'dock-unlock': 0.22,
    'snip-pop': 0.036, 'snip-done': 0.04,
    hit: 0.30, loop: 0.24, win: 0.18
  };

  if (f.event === 'tunnel') {
    anim.duration = computeTunnelTiming(state.tail.length).total;
  } else if (f.event === 'undo') {
    const rewindDist = Math.max(1, (anim.from?.trail?.length || 1) - (f.state?.trail?.length || 0));
    anim.duration = computeUndoDuration(rewindDist, CRUISE_SPEED);
  } else if (anim.isDragStep && anim.moving) {
    // Rock-steady continuous glide speed per tile (ZERO stop-and-go stutter while dragging like Gecko Out!)
    anim.duration = Math.max(0.045, 1 / Math.max(8, anim.dragSpeed || 14.5));
  } else if (anim.moving && run?.schedule) {
    // Exact C1-continuous duration slice for this tile along the smooth run schedule
    const { idx, schedule } = run;
    anim.duration = Math.max(0.012, schedule.times[idx + 1] - schedule.times[idx]);
  } else if (anim.moving) {
    anim.duration = 0.085;
  } else if (f.event === 'deliver') {
    // Box VO #29603 0.048s rapid-fire cadence (Cannon 0.060s stagger; Snip Tail 0.042s peel cascade)
    const prevEv = anim.at > 0 ? anim.frames[anim.at - 1].event : null;
    if (f.snip) anim.duration = 0.042;
    else if (f.cannon) anim.duration = ANIM_SPEC.cannonLaunchStaggerSec;
    else anim.duration = prevEv === 'deliver' ? ANIM_SPEC.deliverCadenceSec : 0.105;
  } else {
    anim.duration = durations[f.event] || 0.10;
  }

  if (anim.moving && run && run.idx === 0) {
    world?.triggerLaunchInertia();
  }

  if (['cannon-charge', 'deliver', 'crate-full', 'crate-next', 'wave', 'snip-pop', 'snip-done', 'hit', 'loop', 'win'].includes(f.event)) {
    anim.lockInput = true;
    queuedInput = null;
  }
  if (f.event === 'cannon-charge') {
    // Immediately detach delivered purple wagons & float all fruits in place with golden swirl aura (b_21..b_22!)
    state = f.state;
    anim.from = state;
    world.sync(state);
    world.feedback('cannon-charge', f, state);
    sound.cue('wave');
  } else if (f.event === 'dock-unlock') {
    state = f.state;
    anim.from = state;
    world.sync(state);
    world.feedback('dock-unlock', f, state);
    sound.cue('wave');
  } else if (f.event === 'deliver') {
    world.feedback('deliver', f, state);
    sound.cue('deliver', deliverCombo++);
  } else if (f.event === 'snip-pop') {
    world.feedback('snip-pop', f, state);
  } else if (f.event === 'hit' || f.event === 'loop') {
    if (f.event === 'hit') {
      lastFailHitTail = f.segment == null || f.segment >= 0;
      lastFailSegment = lastFailHitTail ? computeSnipCutIndex(state.tail.length, f.segment) : 0;
      if (lastFailHitTail) world.setLosePreview(true, lastFailSegment);
    } else {
      lastFailHitTail = false;
      lastFailSegment = 0;
    }
    showPraise(f.event === 'loop' ? 'ROUND AGAIN!' : 'NO WAY OUT!', 0, { tier: 1, mode: 'danger' });
    world.feedback(f.event, f, state);
    sound.cue(f.event);
  } else if (f.event === 'tunnel') {
    world.feedback('tunnel', { from: state.pos, to: f.state.pos }, state);
    sound.cue('wave');
  }
}

function commitFrame() {
  const f = anim.f;
  state = f.state;
  world.sync(state);
  world.advanceTapPathPreview(state.pos);

  if (f.event === 'undo') {
    world.snap(state);
  } else if (f.event === 'eat') {
    world.feedback('eat', f, state);
    sound.cue('eat', pickupCombo++);
  } else if (f.event === 'deliver') {
    const bar = $('hud-bar-fill')?.parentElement;
    if (bar) { bar.classList.remove('punch'); void bar.offsetWidth; bar.classList.add('punch'); }
  } else if (f.event === 'magnet-pull' && f.kind) {
    world.feedback('magnet-pull', f, state);
    sound.cue('eat', pickupCombo++);
  } else if (f.event === 'crate-full') {
    if (!f.stacked) world.feedback('crate-full', f, state);
    else if (world.crates[f.to]) world.vfx.spawnConfetti(world.crates[f.to].loc.x, 1.0, world.crates[f.to].loc.z, 14);
    sound.cue('crate');
    crateStreak++;
    levelComboCoins += crateStreak;
    const comboPill = $('hud-combo-pill');
    if (comboPill) {
      comboPill.hidden = false;
      $('hud-combo-val').textContent = `+${levelComboCoins}`;
      comboPill.classList.remove('pop');
      void comboPill.offsetWidth;
      comboPill.classList.add('pop');
    }
    animateComboCoinFlight(f.to);
    const words = ['NICE!', 'GREAT!', 'TASTY!', 'CRUNCHY!', 'SUPER!'];
    if (state.done === 'ready') {
      sound.cue('combo', crateStreak);
      showPraise(words[Math.min(words.length - 1, crateStreak - 1)], crateStreak, {
        tier: Math.min(4, crateStreak),
        mode: 'combo'
      });
    }
  } else if (f.event === 'crate-next') {
    world.feedback('crate-next', f, state);
  } else if (f.event === 'wall-damage') {
    world.feedback('wall-damage', f, state);
    sound.cue('click');
  } else if (f.event === 'wall-open') {
    sound.cue('wall');
    showToast('Barricade shattered! New tracks open!', false, 2000);
  } else if (f.event === 'switch-toggle') {
    world.feedback('switch-toggle', f, state);
    sound.cue('click');
  } else if (f.event === 'turnout-toggle') {
    world.feedback('turnout-toggle', f, state);
    sound.cue('click');
  } else if (f.event === 'arrow-flip') {
    world.feedback('arrow-flip', f, state);
    sound.cue('click');
  } else if (f.event === 'secret-pickup') {
    world.feedback('secret-pickup', f, state);
  } else if (f.event === 'dock-state') {
    world.feedback('dock-state', f, state);
    sound.cue('click');
  } else if (f.event === 'curtain-progress') {
    world.feedback('curtain-progress', f, state);
  } else if (f.event === 'curtain-open') {
    sound.cue('wave');
    showToast('Tarpaulin cleared!', false, 1800);
  } else if (f.event === 'wave') {
    world.feedback('wave', f, state);
    if (f.spawnCount > 0) sound.cue('spawn');
    showToast(`Wave ${state.wave + 1} cargo arrived!`, false, 1600);
  } else if (f.event === 'megastar-collected') {
    sound.cue('star');
    showToast('MegaStar active! Smash through gates.', false, 2400);

  } else if (f.event === 'snip-done') {
    world?.showLoveEmote(1.9);
    sound.cue('combo', 2);
    showToast('Tail snipped! Keep going!', false, 2000);
  } else if (f.event === 'win') {
    world.feedback('win', f, state);
    sound.cue('win');
    platform.happyMoment();
  } else if (f.event === 'wrong') {
    world.feedback('wrong', f, state);
    sound.cue('blocked');
    const m = CARGO_META[f.kind];
    showToast(`This station needs ${m ? m.name : 'matching fruit'}!`, true, 2000);
  } else if (f.event === 'dock-blocked') {
    world.feedback('dock-blocked', f, state);
    sound.cue('blocked');
    showToast('This station is closed — deliver to an open one!', true, 2000);
  }

  renderHud();
  renderBoosters();

  // Trigger brake-pitch & wagon accordion settle when a moving run finishes
  if (anim.moving && anim.run && anim.run.idx === anim.run.len - 1) {
    world?.triggerStopInertia(anim.run.len);
  }

  anim.pre = anim.from;
  anim.at++;
  if (anim.at < anim.frames.length) {
    prepareFrame();
    return;
  }
  const finishedWasDrag = !!anim.isDragStep;
  const finishedStopped = !!anim.dragStopped;
  anim = null;
  renderBoosters();
  if (state.done !== 'ready') {
    if (pointer) {
      try { $('game-canvas').releasePointerCapture(pointer.id); } catch {}
      pointer = null;
    }
    queuedInput = null;
    dragVelocity = 0;
    dragMovedCells = 0;
    tapRoute = [];
    pendingTap = null;
    pendingSteerDir = null;
    pendingSteerUntil = 0;
    world?.setDragTarget(0, 0, false);
    world?.clearTapPathPreview(true);
    const endedSession = session;
    const resultAt = Date.now();
    const won = state.done === 'win';
    if (won) {
      const totalFruit = Object.values(state.delivered).reduce((a, b) => a + b, 0);
      showPraise('TOTAL', levelComboCoins > 0 ? levelComboCoins : 0, {
        tier: 4,
        mode: 'total',
        subLabel: levelComboCoins > 0 ? '' : `${totalFruit} FRUITS!`
      });
    }
    const winDelayMs = Math.round((ANIM_SPEC.winDelayBaseSec + (levelComboCoins > 0 ? ANIM_SPEC.winDelayComboExtraSec : 0)) * 1000);
    resultTimer = setTimeout(() => {
      if (endedSession !== session || activeScreen !== 'play' || resultShown) return;
      if (won) showWinModal(); else showFailModal(resultAt);
    }, won ? winDelayMs : 820);
  } else if (finishedWasDrag) {
    if (finishedStopped) {
      dragVelocity = 0;
      dragMovedCells = 0;
      tapRoute = [];
      pendingTap = null;
      pendingSteerDir = null;
      pendingSteerUntil = 0;
      dragSessionStopped = true;
      world?.clearTapPathPreview();
    } else if (pendingTap) {
      const pt = pendingTap;
      pendingTap = null;
      triggerTapMove(pt.wx, pt.wz);
    } else if (!pointer?.engaged && !tapRoute.length) {
      // Coast past tapped spot / release to the nearest junction/stop ahead; if already at stop, finalize cleanly!
      const hasBufferedTurn = pendingSteerDir && performance.now() <= pendingSteerUntil;
      if (!hasBufferedTurn && !nextSteerStep(level, state, null)) {
        finalizeDragSession();
      }
    }
  } else if (queuedInput) {
    const nextDir = queuedInput;
    queuedInput = null;
    if (world.clock - queuedAt <= 1) command(nextDir);
    else world?.clearTapPathPreview();
  } else {
    world?.clearTapPathPreview();
  }
}

function finalizeDragSession() {
  tapRoute = [];
  pendingSteerDir = null;
  pendingSteerUntil = 0;
  world?.clearTapPathPreview();
  if (dragMovedCells <= 0 || !level || !state || state.done !== 'ready') {
    dragVelocity = 0;
    dragMovedCells = 0;
    return;
  }
  const res = finishDrag(level, state, true);
  const moved = dragMovedCells;
  dragVelocity = 0;
  dragMovedCells = 0;
  if (res.result !== 'ready' && res.frames.length) {
    runActionFrames(res, 'finish-drag');
    return;
  }
  state = res.state;
  world?.sync(state);
  world?.triggerStopInertia(Math.min(6, moved));
  renderHud();
  renderBoosters();
}

const CRUISE_SPEED = 15.8; // Exact classic Snacky Dash cruise speed (cells/sec)

function triggerTapMove(wx, wz) {
  if (!level || !state || state.done !== 'ready' || preUseBusy || modalOpen || transitioning) return false;
  if (anim) {
    if (!anim.lockInput) {
      tapRoute = [];
      pendingSteerDir = null;
      pendingSteerUntil = 0;
      pendingTap = { wx, wz };
      world?.clearTapPathPreview();
    }
    return false;
  }
  // If the player taps directly on an open crate box while the snake head is already parked on its dock cell, deliver right away!
  const headFlat = state.pos.split(',').slice(0, 2).join(',');
  for (const [dk, t] of Object.entries(level.targets || {})) {
    const dInfo = state.crates?.[dk];
    if (!dInfo || dInfo.done || dInfo.closed || dInfo.covered) continue;
    if (dk.split(',').slice(0, 2).join(',') !== headFlat) continue;
    const [mx, mz] = t.marker;
    const [dx, dz] = point(dk);
    if (Math.hypot(wx - mx, wz - mz) < 1.55 || Math.hypot(wx - dx, wz - dz) < 0.85) {
      const res = M.deliverAtPos(level, state, dk);
      if (res?.frames?.length) {
        deliverCombo = 0;
        runActionFrames(res, 'deliver-at-pos');
        return true;
      }
    }
  }
  const route = findTapRoute(level, state, wx, wz);
  if (!route || !route.dirs.length) {
    world?.clearTapPathPreview();
    world?.vfx.spawnRing(wx, 0.10, wz, '#ff6b6b', 1.15, 0.24);
    sound.cue('blocked');
    return false;
  }
  const [tx, tz, th = 0] = point(route.targetCell);
  world?.vfx.spawnRing(tx, th * 1.32 + 0.09, tz, '#ffe14d', 1.60, 0.32);
  world?.setTapPathPreview(route.cells, route.tapIdx);
  tapRoute = route.dirs.slice();
  pendingSteerDir = null;
  pendingSteerUntil = 0;
  dragSessionStopped = false;
  return tryContinueSteer(0);
}

function refreshUpcomingPreview(dir = null, biasDir = null, fromState = state) {
  if (!level || !fromState || !world || fromState.done !== 'ready') return;
  const p = dir
    ? previewDirPath(level, fromState, dir, biasDir)
    : previewCurrentCoast(level, fromState, biasDir);
  if (p?.cells?.length) {
    world.setTapPathPreview(p.cells, -1);
  }
}

function launchSteerStep(step, overflowSec = 0, showBlockedOnFail = false) {
  if (!step || !level || !state || state.done !== 'ready' || modalOpen || transitioning) return false;
  const res = stepCell(level, state, step.dir);
  if (!res.frames.length) {
    if (showBlockedOnFail) {
      world.feedback('blocked', {}, state);
      sound.cue('blocked');
      const rev = state.face && O[state.face] === step.dir && state.tail.length;
      showToast(rev ? 'Your tail blocks that direction!' : 'No track in that direction.', true, 1600);
    }
    return false;
  }
  if (dragMovedCells === 0) {
    $('swipe-tutorial').hidden = true;
    lastSwipe = structuredClone(state);
    pickupCombo = 0;
    deliverCombo = 0;
    world?.resetSwipeVfxBudget();
    sound.cue('move');
    world?.notifyFirstMove(state);
    world?.triggerLaunchInertia();
  }
  // Always keep upcoming path preview live when choosing a branch at a junction, swiping, or dragging!
  if (!step.fromTap && !res.stopped) {
    const biasDir = (pointer?.engaged && pointer.steerDir)
      || (pendingSteerDir && performance.now() <= pendingSteerUntil ? pendingSteerDir : null);
    const tp = world?.tapPreview;
    const hasLiveTapCoast = tp && !tp.fading && tp.tapIdx >= 0 && tp.headIdx < tp.cells.length;
    if (!hasLiveTapCoast || biasDir) {
      refreshUpcomingPreview(step.dir, biasDir, state);
    }
  }
  dragMovedCells++;
  // Crisp launch on tile 1 (13.6) -> locked full Snacky Dash speed (15.8 cells/sec) on every tile after!
  dragVelocity = dragMovedCells === 1 ? 13.6 : CRUISE_SPEED;
  let afterPos = step.lookAheadCell || null;
  if (!res.stopped) {
    if (tapRoute.length > 0) {
      afterPos = level.adj[res.state.pos]?.[tapRoute[0]] || afterPos;
    } else {
      const afterStep = nextSteerStep(level, res.state, (pointer && pointer.engaged) ? pointer : null);
      if (afterStep?.nextCell) afterPos = afterStep.nextCell;
    }
  } else {
    afterPos = null;
  }
  anim = {
    frames: res.frames, final: res.state, at: 0, t: 0, pre: state, from: state,
    lockInput: false, isDragStep: true, dragStopped: !!res.stopped,
    afterPos,
    dragSpeed: dragVelocity
  };
  prepareFrame();
  if (overflowSec > 0 && anim && anim.moving) {
    anim.t = Math.min(0.95, overflowSec / anim.duration);
  }
  return true;
}

function tryContinueSteer(overflowSec = 0) {
  if (dragSessionStopped || anim || !level || !state || state.done !== 'ready' || modalOpen || transitioning) {
    return false;
  }
  // 0) Instant mid-run swipe redirect: if player flicked a new direction while Tap-to-Go or coasting, take it ASAP
  //    (tail-safe guard: never execute a stale buffered flick straight into our own tail when a safe exit exists!)
  if (pendingSteerDir) {
    if (performance.now() > pendingSteerUntil) {
      pendingSteerDir = null;
      pendingSteerUntil = 0;
    } else {
      const want = pendingSteerDir;
      const isRev = state.face && O[state.face] === want && state.tail.length > 0;
      const legalDirs = M.allowed(level, state).filter(d => !state.face || O[state.face] !== d);
      if (!isRev && legalDirs.includes(want)) {
        const hitsTail = wouldSelfHitDir(level, state, want);
        const safeOthers = legalDirs.filter(d => d !== want && !wouldSelfHitDir(level, state, d) && !corridorLeadsToTail(level, state, d, 8));
        if (hitsTail || (safeOthers.length > 0 && corridorLeadsToTail(level, state, want, 8))) {
          pendingSteerDir = null;
          pendingSteerUntil = 0;
        } else {
          pendingSteerDir = null;
          pendingSteerUntil = 0;
          tapRoute = [];
          return launchSteerStep({ dir: want, lookAheadCell: null }, overflowSec, false);
        }
      }
    }
  }
  // 1) Follow active Tap-to-Go shortest forward path first (stopping cleanly if tail unexpectedly grew into next cell!)
  if (tapRoute.length > 0) {
    const dir = tapRoute.shift();
    if (M.allowed(level, state).includes(dir) && !wouldSelfHitDir(level, state, dir)) {
      return launchSteerStep({ dir, lookAheadCell: null, fromTap: true }, overflowSec, false);
    }
    tapRoute = [];
    world?.clearTapPathPreview();
    if (dragMovedCells > 0) finalizeDragSession();
    return false;
  }
  const activeSteer = (pointer && pointer.engaged) ? pointer : null;
  // Don't start coasting out of nowhere when idle (only coast if a glide session is already underway!)
  if (!activeSteer && dragMovedCells <= 0) return false;
  const step = nextSteerStep(level, state, activeSteer);
  if (!step) {
    if (!activeSteer && dragMovedCells > 0) finalizeDragSession();
    else if (dragVelocity > 0) {
      dragVelocity = 0;
      world?.clearTapPathPreview();
      world?.triggerStopInertia(Math.min(5, dragMovedCells));
    }
    return false;
  }
  return launchSteerStep(step, overflowSec, false);
}

let lastIdleRender = 0;

function tick(now) {
  requestAnimationFrame(tick);
  if (document.hidden || forecastVisible || activeScreen !== 'play' || !world || !state) {
    prevTime = now;
    return;
  }
  if (modalOpen) {
    const bd = $('modal-backdrop');
    const liveBehindModal = bd && (bd.classList.contains('inboard-screen') || bd.classList.contains('peeking'));
    if (!liveBehindModal) {
      prevTime = now;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
    prevTime = now;
    world.render(dt, state, null);
    return;
  }
  if (pendingIntro && !transitioning && $('splash').hidden) {
    const { intro, key } = pendingIntro;
    pendingIntro = null;
    profile.seenFeatures.push(key);
    profile.seenIntros.push(intro.level);
    saveProfile();
    showIntroModal(intro);
    return;
  }
  if (coachTool && !anim && !pointer && !modalOpen && !transitioning && state !== lastCoachState) {
    lastCoachState = state;
    offerCoachStep();
  }
  if (pointer?.engaged && (now - pointer.t0) >= 120) {
    world.setDragTarget(pointer.wx, pointer.wz, true);
  }
  if ((pointer?.engaged || tapRoute.length > 0 || dragMovedCells > 0) && !anim && state.done === 'ready') {
    tryContinueSteer(0);
  }

  // Mobile battery & thermal optimization: smoothly pace completely idle frames to ~30fps,
  // snapping instantaneously back to full 60/120fps on any touch, drag, animation, or VFX!
  if (world.isMobile && !anim && !pointer && !tapRoute.length && dragMovedCells === 0 && !world.hasActiveMotion() && (now - lastIdleRender) < 31) {
    return;
  }
  const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
  prevTime = now;
  lastIdleRender = now;

  if (anim) {
    anim.t += dt / anim.duration;
    let guard = 0;
    while (anim && !modalOpen && anim.t >= 1 && guard++ < 8) {
      const overflow = (anim.t - 1) * anim.duration;
      const wasDrag = !!anim.isDragStep;
      commitFrame();
      if (anim) {
        anim.t = overflow / anim.duration;
      } else if (wasDrag && state.done === 'ready' && !dragSessionStopped) {
        // Zero-gap seamless chain straight into the next tile at full 15.8 cells/sec (through junctions OR coasting to next stop!)
        tryContinueSteer(overflow);
      }
    }
  }
  let renderFrame = null;
  if (anim) {
    const rawT = Math.min(1, anim.t);
    let easedT = rawT;
    let speed = 1.0;
    let runProgress = null;
    if (anim.moving && anim.run?.schedule) {
      const { idx, schedule } = anim.run;
      const tGlobal = schedule.times[idx] + rawT * anim.duration;
      const totalDist = schedule.distAt(tGlobal);
      easedT = Math.max(0, Math.min(1, totalDist - idx));
      runProgress = totalDist;
      speed = schedule.speedAt(tGlobal);
    } else if (anim.isDragStep && anim.moving) {
      speed = (anim.dragSpeed || CRUISE_SPEED) / CRUISE_SPEED;
    }
    renderFrame = {
      from: anim.from, to: anim.f.state, pre: anim.pre, after: anim.after, afterPos: anim.afterPos || null,
      moving: anim.moving, event: anim.f.event, t: easedT, speed,
      run: anim.run, runProgress
    };
  }
  world.render(dt, state, renderFrame);
  if (world.cam && (world.cam.mode !== 'normal' || world.cam.orthoTween)) {
    positionBoardLocks();
    positionCoach();
  }
}

/* ==================== POINTER & KEYBOARD INPUT ==================== */
function screenToBoard(clientX, clientY) {
  if (!world) return [0, 0];
  const br = $('game-canvas').getBoundingClientRect();
  const sx = ((clientX - br.left) / br.width) * 2 - 1;
  const sy = 1 - ((clientY - br.top) / br.height) * 2;
  _rayP.set(sx, sy, -1).unproject(world.camera);
  _rayQ.set(sx, sy, 1).unproject(world.camera);
  const f = -_rayP.y / (_rayQ.y - _rayP.y);
  return [_rayP.x + (_rayQ.x - _rayP.x) * f, _rayP.z + (_rayQ.z - _rayP.z) * f];
}

function cancelPointer() {
  if (pointer) {
    try { $('game-canvas').releasePointerCapture(pointer.id); } catch {}
    pointer = null;
  }
  world?.setDragTarget(0, 0, false);
  // If finger lifts while paused at a junction (no more coasting), finalize cleanly; otherwise let it coast to next natural stop!
  if (!anim && dragMovedCells > 0 && state?.done === 'ready') {
    if (!tryContinueSteer(0)) finalizeDragSession();
  }
}

function pickWorldTarget(clientX, clientY, isTouch = false) {
  if (!pickBoost || !world) return false;
  const [wx, wz] = screenToBoard(clientX, clientY);

  const sorted = world.pickRings.map(ring => {
    const k = ring.userData.cell;
    const [x, z] = point(k);
    const c = world.crates?.[k];
    let distance = Math.min(Math.hypot(x - wx, z - wz), Math.hypot(ring.position.x - wx, ring.position.z - wz));
    if (c?.loc) distance = Math.min(distance, Math.hypot(c.loc.x - wx, c.loc.z - wz));
    return [k, distance];
  }).sort((a, b) => a[1] - b[1]);
  const isArrow = pickBoost === 'cannon';
  const maxHit = isArrow ? (isTouch ? 2.45 : 2.05) : (isTouch ? 2.1 : 1.65);
  if (!sorted.length || sorted[0][1] > maxHit) {
    showToast(isArrow ? 'Tap the orange arrow to deliver your fruits!' : 'Tap directly on a glowing ring target.', true);
    return true;
  }
  executeBooster(pickBoost, sorted[0][0]);
  return true;
}

let forecastTimer = null;
let forecastPointer = null;
let forecastVisible = false;

function closeForecast() {
  clearTimeout(forecastTimer);
  forecastPointer = null;
  forecastVisible = false;
  $('forecast-hold')?.classList.remove('holding');
  $('wave-ghosts').hidden = true;
  $('wave-ghosts').replaceChildren();
}

function showForecast() {
  if (!forecastPointer || anim || pendingIntro || pickBoost || modalOpen || transitioning || state?.done !== 'ready') return;
  const preview = forecastNextWave(level, state);
  if (!preview) return;
  const ghosts = $('wave-ghosts');
  const canvas = $('game-canvas').getBoundingClientRect();
  ghosts.hidden = false;
  const bounds = ghosts.getBoundingClientRect();
  for (const [cell,kind] of Object.entries(preview.cells)) {
    const [x,z,h] = point(cell);
    const v = coachPoint.set(x, (h || 0) + .45, z).project(world.camera);
    const fruit = document.createElement('i');
    fruit.className = 'forecast-fruit';
    fruit.style.left = (canvas.left - bounds.left + (1 + v.x) * canvas.width / 2) + 'px';
    fruit.style.top = (canvas.top - bounds.top + (1 - v.y) * canvas.height / 2) + 'px';
    fruit.style.setProperty('--ghost', CARGO_META[kind].color);
    ghosts.append(fruit);
  }
  const label = document.createElement('b');
  label.textContent = 'Wave ' + preview.number + ' · release to play';
  ghosts.append(label);
  forecastVisible = true;
  if (!profile.seenFeatures.includes('wave-forecast')) {
    profile.seenFeatures.push('wave-forecast'); saveProfile();
    $('forecast-hold').textContent = 'Next wave';
  }
}

function bindForecast() {
  const button = $('forecast-hold');
  button.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || forecastPointer || anim || preUseBusy || pointer || modalOpen || transitioning) return;
    forecastPointer = { id:event.pointerId, x:event.clientX, y:event.clientY };
    button.classList.add('holding');
    button.setPointerCapture(event.pointerId);
    forecastTimer = setTimeout(showForecast, Math.round(ANIM_SPEC.waveForecastHoldSec * 1000));
  };
  button.onpointermove = event => {
    if (forecastPointer?.id !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - forecastPointer.x, event.clientY - forecastPointer.y);
    if (distance > $('screen-play').clientWidth * .02) closeForecast();
  };
  button.onpointerup = button.onpointercancel = button.onlostpointercapture = closeForecast;
  button.onkeydown = event => {
    if (![' ', 'Enter'].includes(event.key) || event.repeat || forecastPointer) return;
    event.preventDefault(); forecastPointer = { id:'keyboard' }; forecastTimer = setTimeout(showForecast, 300);
  };
  button.onkeyup = button.onblur = closeForecast;
  window.addEventListener('blur', closeForecast);
}

function bindInput() {
  bindForecast();
  const canvas = $('game-canvas');
  // iOS Safari requires AudioContext.resume() inside a user gesture (touchend/pointerup)
  const unlockAudioOnce = () => sound.unlock();
  window.addEventListener('touchend', unlockAudioOnce, { passive: true });
  window.addEventListener('pointerup', unlockAudioOnce, { passive: true });
  // Prevent browser pull-to-refresh / edge swipe-back while dragging on the 3D board
  canvas.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || pointer || pickPan || preUseBusy || pendingIntro || forecastVisible || modalOpen || transitioning || activeScreen !== 'play' || state?.done !== 'ready') return;
    sound.unlock();
    if (pickBoost) {
      // Allow dragging to pan scrolling boards during booster target picking WITHOUT moving the snake!
      pickPan = {
        id: e.pointerId,
        sx: e.clientX, sy: e.clientY,
        lx: e.clientX, ly: e.clientY,
        panned: false,
        isTouch: e.pointerType === 'touch'
      };
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      return;
    }
    const [wx, wz] = screenToBoard(e.clientX, e.clientY);
    dragSessionStopped = false;
    pointer = {
      id: e.pointerId,
      sx: e.clientX, sy: e.clientY,
      ax: e.clientX, ay: e.clientY,
      wx, wz,
      steerDir: null,
      engaged: false,
      t0: performance.now(),
      isTouch: e.pointerType === 'touch'
    };
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  });

  const resolveTouchSwipeStep = (dx, dy, wx, wz) => {
    const adx = Math.abs(dx), ady = Math.abs(dy);
    const primaryDir = adx > ady ? (dx > 0 ? 'E' : 'W') : (dy > 0 ? 'S' : 'N');
    // Only treat as diagonal secondary intent when genuinely diagonal (~>=29° off-axis),
    // so a natural slightly-slanted horizontal Left/Right thumb swipe NEVER flips into Up/Down!
    const secondaryDir = Math.min(adx, ady) >= Math.max(adx, ady) * 0.55
      ? (adx > ady ? (dy > 0 ? 'S' : 'N') : (dx > 0 ? 'E' : 'W'))
      : null;
    const allLegal = M.allowed(level, state);
    const safeExits = allLegal.filter(d => !wouldSelfHitDir(level, state, d));
    const escapeExits = safeExits.filter(d => !corridorLeadsToTail(level, state, d, 8));

    if (safeExits.includes(primaryDir)) {
      if (!escapeExits.includes(primaryDir) && secondaryDir && escapeExits.includes(secondaryDir)) {
        return { dir: secondaryDir, lookAheadCell: null };
      }
      return { dir: primaryDir, lookAheadCell: null };
    }
    if (secondaryDir && safeExits.includes(secondaryDir)) {
      return { dir: secondaryDir, lookAheadCell: null };
    }
    // Only fall back to finger-position BFS when dragging right on top of the snake head (within 2.8 tiles),
    // NEVER when swiping remotely from another part of the screen!
    const [hx, hz] = point(state.pos);
    if (Math.hypot(wx - hx, wz - hz) <= 2.8) {
      const bfs = findDragStep(level, state, wx, wz);
      if (bfs && safeExits.includes(bfs.dir)) return bfs;
    }

    // Anti-accidental-tail-hit guard: if player mis-swiped straight into their own tail while safe paths exist,
    // bounce safely instead of killing them! (Only trigger hit -> NO WAY OUT! when truly boxed in with 0 safe exits.)
    if (allLegal.includes(primaryDir) && wouldSelfHitDir(level, state, primaryDir)) {
      if (safeExits.length > 0) {
        world.feedback('blocked', {}, state);
        sound.cue('blocked');
        showToast('Watch your tail! Swipe an open path.', true, 1400);
        return null;
      }
      return { dir: primaryDir, lookAheadCell: null };
    }
    return { dir: primaryDir, lookAheadCell: null, allowBlockedFeedback: true };
  };

  const handleDragMove = e => {
    if (pickPan && pickPan.id === e.pointerId) {
      const moved = Math.hypot(e.clientX - pickPan.sx, e.clientY - pickPan.sy);
      if (pickPan.panned || moved >= (pickPan.isTouch ? 10 : 12)) {
        const didPan = world?.panBoosterCamera(e.clientX - pickPan.lx, e.clientY - pickPan.ly);
        if (didPan) {
          pickPan.panned = true;
          positionCoach();
        }
      }
      pickPan.lx = e.clientX;
      pickPan.ly = e.clientY;
      return;
    }
    if (!pointer || pointer.id !== e.pointerId) return;
    const [wx, wz] = screenToBoard(e.clientX, e.clientY);
    pointer.wx = wx;
    pointer.wz = wz;
    const dx = e.clientX - pointer.ax, dy = e.clientY - pointer.ay;
    const adx = Math.abs(dx), ady = Math.abs(dy);
    const dist = Math.hypot(dx, dy);
    const thresh = pointer.engaged ? (pointer.isTouch ? 24 : 20) : (pointer.isTouch ? 18 : 15);
    const clearAxis = !pointer.engaged || Math.max(adx, ady) >= Math.min(adx, ady) * 1.25;

    if (dist >= thresh && clearAxis) {
      const dir = adx > ady ? (dx > 0 ? 'E' : 'W') : (dy > 0 ? 'S' : 'N');
      pointer.steerDir = dir;
      pointer.ax = e.clientX;
      pointer.ay = e.clientY;

      if (!pointer.engaged) {
        pointer.engaged = true;
        tapRoute = [];
        pendingTap = null;
        dragSessionStopped = false;
        // Start gliding IMMEDIATELY at full Snacky Dash speed with tail-safe & diagonal forgiveness!
        if (!anim && state?.done === 'ready') {
          pendingSteerDir = null;
          pendingSteerUntil = 0;
          const resolved = resolveTouchSwipeStep(dx, dy, wx, wz);
          if (resolved) {
            pointer.steerDir = resolved.dir;
            launchSteerStep(resolved, 0, !!resolved.allowBlockedFeedback);
          }
        } else if (anim && !anim.lockInput) {
          // Buffer quick mid-run redirect flick so turning at an upcoming junction feels instant & accurate!
          pendingSteerDir = dir;
          pendingSteerUntil = performance.now() + 420;
          queuedInput = dir;
          queuedAt = world.clock;
          refreshUpcomingPreview(null, dir, anim.f?.state || state);
        }
      } else if (!anim && state?.done === 'ready' && !dragSessionStopped) {
        // Resuming seamlessly from a junction pause when player steers a new branch
        tryContinueSteer(0);
      } else if (anim && !anim.lockInput) {
        pendingSteerDir = dir;
        pendingSteerUntil = performance.now() + 360;
        refreshUpcomingPreview(null, dir, anim.f?.state || state);
      }
    } else if (pointer.engaged && !anim && state?.done === 'ready' && !dragSessionStopped) {
      tryContinueSteer(0);
    }

    if (pointer.engaged && (Math.hypot(e.clientX - pointer.sx, e.clientY - pointer.sy) >= 28 || performance.now() - pointer.t0 >= 120)) {
      world.setDragTarget(wx, wz, true);
    }
  };

  canvas.addEventListener('pointermove', handleDragMove);
  canvas.addEventListener('pointerup', e => {
    if (pickPan && pickPan.id === e.pointerId) {
      const pp = pickPan;
      pickPan = null;
      try { canvas.releasePointerCapture(e.pointerId); } catch {}
      const tapDist = Math.hypot(e.clientX - pp.sx, e.clientY - pp.sy);
      if (!pp.panned && tapDist < (pp.isTouch ? 14 : 18) && pickBoost && ['cannon', 'tunnel', 'extra'].includes(pickBoost)) {
        pickWorldTarget(e.clientX, e.clientY, pp.isTouch);
      }
      return;
    }
    if (!pointer || pointer.id !== e.pointerId) return;
    // Never fire a phantom re-steer turn from thumb lift-off drift when already dragging!
    if (!pointer.engaged) handleDragMove(e);
    const wasTap = !pointer.engaged && Math.hypot(e.clientX - pointer.sx, e.clientY - pointer.sy) < (pointer.isTouch ? 18 : 15);
    const [wx, wz] = screenToBoard(e.clientX, e.clientY);
    cancelPointer();
    if (wasTap && !tapBoardLock(e.clientX, e.clientY)) triggerTapMove(wx, wz);
  });
  const discard = e => {
    if (pickPan?.id === e.pointerId) {
      pickPan = null;
      try { canvas.releasePointerCapture(e.pointerId); } catch {}
    }
    if (pointer?.id === e.pointerId) cancelPointer();
  };
  canvas.addEventListener('pointercancel', discard);
  canvas.addEventListener('lostpointercapture', discard);
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  const onViewportResize = () => { closeForecast(); world?.fit(); positionCoach(); positionBoardLocks(); };
  window.addEventListener('resize', onViewportResize);
  window.addEventListener('orientationchange', () => setTimeout(onViewportResize, 160));
  window.visualViewport?.addEventListener('resize', onViewportResize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && activeScreen === 'play' && !modalOpen && state?.done === 'ready') {
      if (pickBoost) cancelPick();
      showPauseModal();
    }
  });
}

/* ==================== MODALS (SNACKY DASH STUDIO SYSTEM) ==================== */
const INTRO_ART = { 4:'tunnel', 5:'bridge', 7:'cannon', 8:'crate', 9:'gate', 14:'portal', 21:'barricade', 26:'star', 31:'gate', 41:'curtain', 51:'rising', 61:'lift', 71:'crate', 81:'turnout', 152:'shortcut' };

const ldfLevels = [5, 9, 31, 14, 21, 51, 81, 61, 26, 41, 71];
const ldfMechanics = ['bridge','arrow','arrow','tunnel','destructible-wall','rising-block','turnout','switch-bridge','secret-spawn','curtain','crate-state-change'];
let pendingIntro = null;

function selectIntro(addr, runtime) {
  const flags = runtime.source.flags;
  const type = flags?.ldfIngredientType;
  const native = flags?.ldfTutorial && Number.isInteger(type) && runtime.source.compat?.required?.includes(ldfMechanics[type]);
  const slot = native ? ldfLevels[type] : addr.levelNum;
  if (!slot || slot === 1 || (!native && ldfLevels.includes(slot))) return null;
  const key = native ? 'ldf-' + type : 'intro-' + slot;
  if (profile.seenFeatures.includes(key) || profile.seenIntros.includes(slot)) return null;
  const intro = MECHANIC_INTROS.find(item => item.level === slot);
  return intro ? {intro,key} : null;
}

function showIntroModal(intro) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  openModal(`<button id="m-ok" class="discovery-stage ${[4,7].includes(intro.level) ? 'booster-discovery' : ''} ${reduced ? '' : 'tap-locked'}" type="button">
    <strong class="discovery-heading">${[4,7].includes(intro.level) ? 'NEW BOOSTER!' : 'NEW ITEM!'}</strong>
    <span class="discovery-card"><img src="./assets/ui/${INTRO_ART[intro.level]}.webp" alt=""><b>${intro.title}</b></span>
    <span class="discovery-copy">${intro.body}</span><small>Tap to continue!</small></button>`, { fadeIn: true, fadeOut: true });
  const btn = $('m-ok');
  const gen = modalGeneration;
  let unlocked = reduced;
  if (!reduced) {
    // Exact 2.00s LDF / Booster intro Tap-to-Continue gate (`0x1eb127c`, `0x1f3692c`)
    introGateTimer = setTimeout(() => {
      if (gen !== modalGeneration || !btn?.isConnected) return;
      unlocked = true;
      btn.classList.remove('tap-locked');
    }, Math.round(ANIM_SPEC.ldfTapGateSec * 1000));
  }
  btn.onclick = () => {
    if (!unlocked) return;
    sound.cue('click');
    closeModal();
    const id = {4:'tunnel',7:'cannon'}[intro.level];
    if (id) {
      coachTool = id;
      if (id === 'cannon' && !eligibleDocks().length) showToast('Collect matching fruit to try Boomerang.');
    }
  };
}

function showUnlockModal(unlock, onContinue) {
  sound.cue('star');
  openModal(buildUnlockPopupHtml({
    title: unlock.title,
    art: unlock.art,
    body: 'Play next level to try it!',
    isBooster: [4, 7].includes(unlock.level)
  }));
  $('m-unlock-go').onclick = () => {
    sound.cue('click');
    if (onContinue) onContinue();
    else closeModal();
  };
}

function showWinModal() {
  if (resultShown) return;
  resultShown = true;
  const crateCount = Object.values(level.targets).reduce((a, t) => a + t.order.length, 0);
  const reward = currentAddr?.levelNum ? recordLevelWin(profile, currentAddr.levelNum, crateCount, currentAddr.meta?.difficulty) : { totalAward: 0, streakBonus: 0 };
  if (currentAddr?.levelNum >= 22 && profile.coreWins < 5) {
    profile.coreWins++;
    if (profile.coreWins === 5) profile.coreCelebration = true;
  }
  saveProfile();

  const curNum = currentAddr?.levelNum || 0;
  let nextUnlock = null;
  if (curNum > 0) {
    const idx = MECHANIC_INTROS.findIndex(m => m.level > curNum && INTRO_ART[m.level]);
    if (idx >= 0) {
      const target = MECHANIC_INTROS[idx];
      const prevLv = idx > 0 ? MECHANIC_INTROS[idx - 1].level : 0;
      const span = Math.max(1, target.level - prevLv);
      const reachedNow = curNum + 1 === target.level && !profile.seenUnlocks.includes(target.level);
      nextUnlock = {
        level: target.level,
        title: target.title,
        body: target.body,
        art: INTRO_ART[target.level],
        prevPct: Math.max(0, ((curNum - 1 - prevLv) / span) * 100),
        pct: reachedNow ? 100 : ((curNum - prevLv) / span) * 100,
        ready: reachedNow
      };
    }
  }

  const nextAddr = currentAddr?.levelNum
    ? store.resolveCampaignLevel(currentAddr.levelNum + 1)
    : store.resolveCampaignLevel(profile.currentLevel);

  openModal(buildWinPopupHtml({
    reward,
    winStreak: profile.winStreak,
    crateCount,
    comboCoins: levelComboCoins,
    nextUnlock
  }), { fadeIn: true, fadeOut: false });
  winAnimCtrl = animateWinPopup(reward.totalAward, sound, { comboCoins: levelComboCoins, nextUnlock });

  let doubled = false;
  const owner = session;
  function bindDouble() {
    const button = $('m-x2');
    if (!button) return;
    button.disabled = doubled;
    if (doubled) button.textContent = '✓ DOUBLED!';
    button.onclick = async () => {
      if (doubled || button.disabled) return;
      winAnimCtrl?.snapAndStop?.();
      const generation = modalGeneration;
      const forward = $('m-next') || $('m-unlock-go');
      button.disabled = forward.disabled = true;
      const ok = await waitForRewardedAd();
      if (owner !== session || generation !== modalGeneration) return;
      forward.disabled = false;
      if (!ok) { button.disabled = false; return; }
      doubled = true;
      weeklyDouble(profile,reward.totalAward);
      profile.coins += reward.totalAward;
      reward.totalAward *= 2;
      saveProfile();
      sound.cue('coin');
      button.textContent = '✓ DOUBLED!';
      winAnimCtrl = animateWinPopup(reward.totalAward, sound);
    };
  }
  function returnWithAward() {
    runTransition(() => {
      closeModal(true);
      showScreen('home');
      if (reward.totalAward > 0) animateHomeAward();
    });
  }
  bindDouble();
  $('m-next').onclick = async event => {
    if (event.currentTarget.disabled) return;
    winAnimCtrl?.snapAndStop?.();
    event.currentTarget.disabled = true;
    if ($('m-x2')) $('m-x2').disabled = true;
    sound.cue('click');
    if (!profile.noAdsBought) await platform.showInterstitial();
    if (owner !== session || transitioning) return;
    if (!nextUnlock?.ready) { returnWithAward(); return; }
    profile.seenUnlocks.push(nextUnlock.level);
    saveProfile();
    // The Bridge sequence continues into play. The Gate sequence returns to Home.
    const returnsHome = nextUnlock.level === 9;
    showUnlockModal(nextUnlock, returnsHome ? returnWithAward : () => startLevel(nextAddr));
    if (returnsHome && reward.totalAward > 0) {
      $('m-unlock-go').insertAdjacentHTML('beforebegin', '<button id="m-x2" class="sd-btn sd-btn-orange unlock-double" type="button">▶ X2</button>');
      bindDouble();
    }
  };
}

function animateHomeAward() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const screen = $('screen-home');
  const bounds = screen.getBoundingClientRect();
  const wallet = $('home-coins').getBoundingClientRect();
  const x = bounds.width / 2;
  const y = bounds.height * 0.58;
  const dx = wallet.left - bounds.left + wallet.width / 2 - x;
  const dy = wallet.top - bounds.top + wallet.height / 2 - y;
  for (let i = 0; i < 5; i++) {
    const coin = document.createElement('img');
    coin.className = 'wallet-flight';
    coin.alt = '';
    coin.src = './assets/ui/wallet-coin.webp';
    screen.append(coin);
    const spread = (i - 2) * 13;
    const animation = coin.animate([
      { transform: 'translate(-50%, -50%) scale(.7)', opacity: 0 },
      { transform: `translate(${spread}px, -30px) scale(1.08)`, opacity: 1, offset: 0.24 },
      { transform: `translate(${dx}px, ${dy}px) scale(.45)`, opacity: 0 }
    ], { duration: 660, delay: 200 + i * 55, easing: 'ease-in' });
    animation.onfinish = () => coin.remove();
  }
}

function showFailModal(failedAt = Date.now()) {
  if (resultShown) return;
  resultShown = true;
  const RESCUE_COST = 100;
  const isLoop = state.done === 'loop';
  const canSnip = !isLoop && lastFailHitTail && state.tail.length >= 3;
  const canUndo = !!lastSwipe;
  const cutIdx = canSnip ? computeSnipCutIndex(state.tail.length, lastFailSegment) : 0;
  const isFirstLoseTut = canSnip && !profile.seenFeatures.includes('lose-redesign');
  const failedSession = session;
  const protectedAtFailure = failedAt < profile.unlimitedLivesUntil;
  let lossCommitted = false;

  // Defer life & streak deduction until player actually gives up into Game Over (reviving keeps life & streak!)
  function commitLoss() {
    if (lossCommitted) return;
    lossCommitted = true;
    if (currentAddr?.levelNum >= 22) { profile.coreWins = 0; profile.coreCelebration = false; }
    const week = currentAddr?.levelNum && activeWeek(profile);
    if (week) week.counts[10] = 0;
    profile.winStreak = 0;
    if (!protectedAtFailure) spendLife(profile);
    saveProfile();
  }

  function applyRevive() {
    resultShown = false;
    cleanupLoseInBoard();
    if (world?.collisionBand) { world.world.remove(world.collisionBand); world.collisionBand = null; }
    closeModal(true);
    if (canSnip) {
      const res = snipTail(level, state, cutIdx);
      deliverCombo = 0;
      if (res.frames.length) {
        runActionFrames(res, 'snip-tail');
      } else {
        state = res.state;
        world?.sync(state);
        world?.showLoveEmote(1.9);
        renderHud();
        renderBoosters();
      }
      return;
    }
    if (!lastSwipe) return;
    state = structuredClone(lastSwipe);
    lastSwipe = null;
    world.resetBoard(state);
    world?.showLoveEmote(1.9);
    renderHud();
    renderBoosters();
    showToast('Rewound! Life & streak kept.', false, 2200);
  }

  function showGameOver() {
    commitLoss();
    cleanupLoseInBoard();
    openModal(buildDialogHtml({
      title: 'GAME OVER',
      bodyHtml: `<img class="popup-hero" src="./assets/ui/popup/heart-broken.webp" alt="">
        <p class="sd-subtitle">Level failed!</p>
        <div class="sd-life-badge"><img src="./assets/ui/wallet-life.webp" alt="" style="width:18px;height:18px"> ${profile.unlimitedLivesUntil > Date.now() ? '∞ Unlimited lives' : profile.lives + ' lives left'}</div>`,
      actionsHtml: '<button id="m-retry" class="sd-btn sd-btn-green" type="button">TRY AGAIN!</button>'
    }), { fadeIn: true, fadeOut: true });
    $('m-retry').onclick = () => startLevel(currentAddr);
    $('m-close').onclick = () => runTransition(() => { closeModal(true); showScreen('home'); });
  }

  function showRescue() {
    // Keep +6 zoom & bright white-flashing snippable tail preview active so "Hold To See The Board" shows the whole board cleanly!
    if (canSnip) world?.setLosePreview(true, cutIdx);
    world?.setLoseInBoardZoom(true);
    $('booster-bar')?.classList.add('dimmed');
    openModal(buildLosePopupHtml({
      isLoop,
      canSnip,
      canUndo,
      tail: state.tail,
      coins: profile.coins,
      lives: profile.unlimitedLivesUntil > Date.now() ? '∞' : profile.lives,
      rescueCost: RESCUE_COST,
      cutFrom: cutIdx
    }), { peekBoard: true, fadeIn: true, fadeOut: true });
    $('m-home-x').onclick = showGameOver;
    if (!canSnip && !canUndo) { $('m-give-up').onclick = showGameOver; return; }
    $('m-revive-coins').onclick = () => {
      if (profile.coins < RESCUE_COST) {
        sound.cue('blocked');
        showLowBalance(RESCUE_COST, showRescue);
        return;
      }
      weeklyCoins(profile, -RESCUE_COST);
      profile.coins -= RESCUE_COST;
      saveProfile();
      sound.cue('coin');
      applyRevive();
    };
    $('m-revive').onclick = reviveAd;
  }

  async function reviveAd(event) {
    const button = event.currentTarget;
    if (button.disabled || (!canSnip && !lastSwipe)) return;
    const generation = modalGeneration;
    button.disabled = true;
    const coinBtn = $('m-revive-coins');
    if (coinBtn) coinBtn.disabled = true;
    const ok = await waitForRewardedAd();
    if (generation !== modalGeneration || failedSession !== session || transitioning) return;
    if (!ok) {
      button.disabled = false;
      if (coinBtn) coinBtn.disabled = false;
      return;
    }
    applyRevive();
  }

  function showInboard() {
    // Exact Snacky Dash video 1:10–1:20 & 3:02 Lose InBoard:
    // White-flashing snippable tail + orbiting dizzy stars -> +6 zoom out -> dimmed boosters -> SNIP TAIL! button
    if (canSnip) world?.setLosePreview(true, cutIdx);
    world?.setLoseInBoardZoom(true);
    $('booster-bar')?.classList.add('dimmed');
    const tutBanner = isFirstLoseTut
      ? `<div class="inboard-tut-banner">WHEN YOU <b>HIT YOURSELF</b> YOU WILL LOSE!</div>`
      : '';
    const canRescue = canSnip || canUndo;
    const costLabel = isFirstLoseTut ? 'FREE' : String(RESCUE_COST);
    const mainBtn = canRescue
      ? `<button id="m-snip-main" class="sd-btn sd-btn-green" type="button">
          <span class="inboard-snip-title">${canSnip ? 'SNIP TAIL!' : 'UNDO MOVE'}</span>
          <span class="inboard-snip-cost"><img src="./assets/ui/wallet-coin.webp" alt="">${costLabel}</span>
        </button>`
      : '';
    const giveUpBtn = isFirstLoseTut ? '' : `<button id="m-give-up" class="sd-btn sd-btn-orange" type="button">GIVE UP</button>`;
    openModal(`<section class="inboard-choices">
      <div class="inboard-wallet"><img src="./assets/ui/wallet-coin.webp" alt="Coins">${profile.coins}</div>
      ${tutBanner}
      ${giveUpBtn}
      ${mainBtn}
    </section>`, { fadeIn: false, fadeOut: true });
    if ($('m-give-up')) $('m-give-up').onclick = canRescue ? showRescue : showGameOver;
    if ($('m-snip-main')) {
      $('m-snip-main').onclick = () => {
        if (isFirstLoseTut) {
          profile.seenFeatures.push('lose-redesign');
          saveProfile();
          sound.cue('coin');
          applyRevive();
          return;
        }
        if (profile.coins >= RESCUE_COST) {
          weeklyCoins(profile, -RESCUE_COST);
          profile.coins -= RESCUE_COST;
          saveProfile();
          sound.cue('coin');
          applyRevive();
        } else {
          showRescue();
        }
      };
    }
  }

  showInboard();
}

function showHelpSupportModal(inGame) {
  const fullscreenLabel = canRequestFullscreen()
    ? (isFullscreenActive() ? '⛶ FULLSCREEN: ON' : '⛶ FULLSCREEN: OFF')
    : (isIOSDevice() && !isStandalonePwa() ? '⛶ FULLSCREEN (iOS GUIDE)' : '');
  openModal(buildHelpSupportModalHtml({
    inGame,
    isNight: nightMode,
    playerName: profile.playerName,
    currentLevel: profile.currentLevel,
    fullscreenLabel
  }));
  const backToSettings = () => showSettingsScreen(inGame);
  const dismiss = () => { sound.cue('click'); backToSettings(); };
  $('m-close').onclick = $('h-back').onclick = dismiss;
  bindModalDismiss(dismiss);
  if ($('h-restart')) {
    $('h-restart').onclick = () => showChoice('Restart level?', 'extra-path', 'Your moves on this board will be lost.', 'RESTART', () => startLevel(currentAddr), () => showHelpSupportModal(inGame));
  }
  if ($('h-fullscreen')) {
    $('h-fullscreen').onclick = async () => {
      sound.cue('click');
      if (canRequestFullscreen()) {
        await toggleFullscreen();
        showHelpSupportModal(inGame);
      } else {
        showNotice(
          'iOS Fullscreen',
          'Tap the Safari Share button (⬆) at the bottom bar, then choose "Add to Home Screen" to launch 100% fullscreen like a native app.',
          () => showHelpSupportModal(inGame)
        );
      }
    };
  }
  $('h-atlas').onclick = () => { sound.cue('click'); showLevelBrowser(backToSettings); };
  $('h-night').onclick = () => {
    sound.cue('click');
    nightMode = !nightMode;
    if (world && inGame && level && state) {
      world.forceNight = nightMode;
      world.l = null;
      world.setup(level, level.slot || level.sourceId, state);
    }
    showHelpSupportModal(inGame);
  };
  $('h-reset').onclick = () => {
    showChoice('Reset progress?', 'heart-broken', 'Erase saved levels, coins and boosters on this device?', 'RESET PROGRESS', () => {
      homePreviewOverrides = null;
      profile = createDefaultProfile();
      saveProfile();
      sound.setMusicOn(profile.musicOn);
      sound.setOn(profile.soundOn);
      sound.haptics = profile.hapticsOn;
      if (inGame) {
        closeModal(true);
        showScreen('home');
      } else {
        renderHome();
        closeModal();
      }
    }, () => showHelpSupportModal(inGame));
  };
}

function showTermsPrivacyModal(inGame) {
  openModal(buildTermsPrivacyModalHtml());
  const dismiss = () => { sound.cue('click'); showSettingsScreen(inGame); };
  $('m-close').onclick = $('t-back').onclick = dismiss;
  bindModalDismiss(dismiss);
}

function showSettingsScreen(inGame) {
  openModal(buildSettingsModalHtml({
    inGame,
    musicOn: profile.musicOn !== false,
    hapticsOn: sound.haptics,
    soundOn: sound.on,
    language: profile.language || 'ENGLISH'
  }));
  const dismiss = () => { sound.cue('click'); closeModal(); };
  $('m-close').onclick = dismiss;
  bindModalDismiss(dismiss);
  const bindToggle = (id, getVal, setVal) => {
    const btn = $(id);
    if (!btn) return;
    btn.onclick = () => {
      const next = !getVal();
      setVal(next);
      saveProfile();
      sound.cue('click');
      btn.setAttribute('aria-pressed', next ? 'true' : 'false');
      btn.querySelector('.sd-toggle-orb')?.classList.toggle('off', !next);
    };
  };
  bindToggle('s-mus', () => profile.musicOn !== false, v => { profile.musicOn = v; sound.setMusicOn(v); });
  bindToggle('s-hap', () => sound.haptics, v => { sound.haptics = v; profile.hapticsOn = v; if (v) sound.vibrate(14); });
  bindToggle('s-snd', () => sound.on, v => { sound.setOn(v); profile.soundOn = v; });

  const stepLang = delta => {
    sound.cue('click');
    const cur = SUPPORTED_LANGUAGES.indexOf(profile.language || 'ENGLISH');
    const nextIdx = ((cur < 0 ? 0 : cur) + delta + SUPPORTED_LANGUAGES.length) % SUPPORTED_LANGUAGES.length;
    profile.language = SUPPORTED_LANGUAGES[nextIdx];
    saveProfile();
    const lbl = $('s-lang-val');
    if (lbl) lbl.textContent = profile.language;
  };
  $('s-lang-prev').onclick = () => stepLang(-1);
  $('s-lang-next').onclick = () => stepLang(1);

  $('s-cloud').onclick = () => { sound.cue('click'); showService('cloud', () => showSettingsScreen(inGame)); };
  $('s-help').onclick = () => { sound.cue('click'); showHelpSupportModal(inGame); };
  $('s-terms').onclick = () => { sound.cue('click'); showTermsPrivacyModal(inGame); };

  if (inGame && $('m-home')) {
    $('m-home').onclick = () => {
      sound.cue('click');
      openModal(buildDialogHtml({
        title: 'Leave this level?',
        bodyHtml: '<img class="popup-hero" src="./assets/ui/wallet-life.webp" alt=""><p class="sd-subtitle">Your moves on this board will be lost.</p>',
        actionsHtml: '<div class="sd-actions-row"><button id="quit-home" class="sd-btn sd-btn-orange">Leave</button><button id="quit-stay" class="sd-btn sd-btn-green">Keep playing</button></div>'
      }));
      const backToPause = () => showSettingsScreen(true);
      $('m-close').onclick = backToPause;
      bindModalDismiss(backToPause);
      $('quit-stay').onclick = () => closeModal();
      $('quit-home').onclick = () => runTransition(() => { closeModal(true); showScreen('home'); });
    };
  }
}

function showPauseModal() {
  if (state?.done !== 'ready') return;
  if (pickBoost) cancelPick();
  showSettingsScreen(true);
}

function showChoice(title, art, text, label, accept, back = () => closeModal()) {
  openModal(buildDialogHtml({
    title,
    bodyHtml: `<img class="popup-hero" src="./assets/ui/popup/${art}.webp" alt=""><p class="sd-subtitle">${text}</p>`,
    actionsHtml: `<button id="choice-accept" class="sd-btn sd-btn-green" type="button">${label}</button>`
  }));
  $('m-close').onclick = back;
  $('choice-accept').onclick = event => accept(event.currentTarget);
}

function showGift(label, icon, claim, back) {
  openModal(`<button id="claim-gift" class="claim-stage" type="button">
    <strong>CONGRATULATIONS!</strong><span class="claim-prize"><img src="./assets/ui/${icon}.webp" alt=""><b>${label}</b></span>
    <span>TAP TO CLAIM</span></button>`);
  $('claim-gift').onclick = event => {
    event.currentTarget.disabled = true;
    if (claim()) {
      saveProfile();
      sound.cue('coin');
      if (activeScreen === 'home') renderHome();
      else renderBoosters();
    }
    back();
  };
}

function showLowBalance(price, back, shopOnClose = back) {
  const needed = Math.max(0, price - profile.coins);
  openModal(buildDialogHtml({
    title: "Don't stop now!",
    bodyHtml: `<div class="coin-options">${['small','medium','large'].map((size, i) =>
      `<div><img src="./assets/ui/popup/coins-${size}.webp" alt=""><b>${coinPackSamples[i]}</b></div>`).join('')}</div>
      <p class="sd-subtitle">You need ${needed} more coins. Visit the Shop to get more coins!</p>`,
    actionsHtml: '<button id="coins-shop" class="sd-btn sd-btn-green" type="button">VISIT SHOP</button>'
  }));
  $('m-close').onclick = back;
  bindModalDismiss(back, { backdrop: false });
  $('coins-shop').onclick = () => {
    if (activeScreen === 'play') showShopModal(true, shopOnClose, 'coins');
    else openHomeShop('coins');
  };
}

function bindPassPreview() {
  bindFeaturePreviews($('modal-card'));
  const select = $('pass-template');
  if (select) select.onchange = () => {
    $('pass-rows').innerHTML = renderPassMilestones(select.value);
    $('pass-rows').scrollTop = 0;
  };
}

function bindEventRewards(group, back) {
  if (group !== 'pass') return;
  const card = $('modal-card').querySelector('.live-event');
  if (!card) return;
  const notice = document.createElement('p');
  notice.className = 'event-reward-status';
  notice.setAttribute('role','status');
  const footer = card.querySelector('footer');
  if (footer) footer.before(notice);
  else card.append(notice);
  card.addEventListener('click', async event => {
    const button = event.target.closest('[data-pass-tier]');
    if (!button || button.disabled) return;
    const request = {kind:'pass',season:LOCAL_PASS,id:Number(button.dataset.passTier)};
    button.disabled = true;
    function commit() {
      const saved = platform.loadData('profile');
      const next = saved ? sanitizeProfile(saved) : structuredClone(profile);
      const granted = collectEventReward(next,request);
      if (granted && !platform.saveData('profile',next)) {
        button.disabled = false;
        notice.textContent = 'Could not save your reward. Tap to retry.';
        return;
      }
      profile = next;
      homePreviewOverrides = null;
      if (activeScreen !== 'home') return;
      renderHome(false);
      const currentCard = $('modal-card').querySelector('.service-' + group + '.live-event');
      if (!modalOpen || !currentCard || $('modal-backdrop').classList.contains('closing')) return;
      const scroll = currentCard.scrollTop;
      const rowsScroll = $('pass-rows')?.scrollTop || 0;
      showService(group,back);
      const newCard = $('modal-card').querySelector('.live-event');
      if (!newCard) return;
      if ($('pass-rows')) $('pass-rows').scrollTop = rowsScroll;
      newCard.scrollTop = scroll;
      if (granted) {
        sound.cue('coin');
        const st = newCard.querySelector('[role="status"]');
        if (st) st.textContent = 'Tier ' + request.id + ' collected.';
      }
    }
    try {
      if (navigator.locks) await navigator.locks.request('train-dash-event-reward',commit);
      else commit();
    } catch {
      button.disabled = false;
      notice.textContent = 'Could not save your reward. Tap to retry.';
    }
  });
}

function animateWeeklyRewardBurst(anchorEl, rewards) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const host = $('modal-backdrop');
  if (!host || !anchorEl || !rewards?.length) return;
  const hb = host.getBoundingClientRect();
  const ab = anchorEl.getBoundingClientRect();
  const hatTarget = host.querySelector('.wk-hat-total')?.getBoundingClientRect();
  const sx = (ab.left - hb.left) + ab.width * 0.72;
  const sy = (ab.top - hb.top) + ab.height * 0.45;
  const tx = hatTarget ? (hatTarget.left - hb.left) + hatTarget.width * 0.5 : hb.width * 0.16;
  const ty = hatTarget ? (hatTarget.top - hb.top) + hatTarget.height * 0.5 : hb.height * 0.25;
  rewards.forEach(([name, qty], idx) => {
    const meta = weeklyRewardMeta(name, qty);
    const fly = document.createElement('div');
    fly.className = 'wk-fly-reward';
    const badge = name === 'Energy' ? `+${qty}` : meta.label;
    fly.innerHTML = `<img src="${meta.src}" alt=""><b>${badge}</b>`;
    fly.style.left = `${sx + idx * 34}px`;
    fly.style.top = `${sy}px`;
    host.append(fly);
    const destX = name === 'Energy' ? tx - (sx + idx * 34) : (idx % 2 ? 26 : -26);
    const destY = name === 'Energy' ? ty - sy : -96;
    const animFly = fly.animate([
      { transform: 'translate(-50%, -50%) scale(0.65)', opacity: 0.95 },
      { transform: `translate(calc(-50% + ${destX * 0.3}px), calc(-50% + ${destY * 0.3 - 26}px)) scale(1.22)`, opacity: 1, offset: 0.35 },
      { transform: `translate(calc(-50% + ${destX}px), calc(-50% + ${destY}px)) scale(0.72)`, opacity: 0 }
    ], { duration: 640, delay: idx * 70, easing: 'cubic-bezier(0.22, 0.8, 0.36, 1)' });
    animFly.onfinish = () => fly.remove();
  });
}

function openWeeklyRulesOverlay(onClose = null) {
  const shell = $('modal-card')?.querySelector('.sd-weekly-shell');
  if (!shell) return;
  shell.querySelector('.sd-weekly-rules')?.remove();
  shell.insertAdjacentHTML('beforeend', weeklyRulesOverlayHtml());
  const ov = shell.querySelector('.sd-weekly-rules');
  if (!ov) return;
  const closeRules = () => {
    ov.remove();
    if (onClose) onClose();
  };
  ov.onclick = () => { sound.cue('click'); closeRules(); };
  ov.onkeydown = e => {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      sound.cue('click');
      closeRules();
    }
  };
  ov.focus({ preventScroll: true });
}

function bindLiveWeekly(back, weeklyOpts = null) {
  const panel = $('modal-card').querySelector('.weekly-live');
  if (!panel) return;
  const displayedWeek = Number(panel.dataset.week);
  const isPreview = !!weeklyOpts?.previewRun;
  let activeDay = Number(panel.dataset.activeDay || 0);
  let tooltipChest = Number(panel.dataset.tooltip || 0) || null;
  let busy = false;

  const getNow = () => weeklyOpts?.now ?? Date.now();
  const getWeek = now => isPreview ? weeklyOpts.previewRun : activeWeek(profile, now);

  const rerenderBoard = (statusMsg = '') => {
    const curPanel = $('modal-card').querySelector('.weekly-live');
    if (!curPanel) return;
    const now = getNow();
    const week = getWeek(now);
    if (!week || (!isPreview && week.start !== displayedWeek)) {
      showService('weekly', back);
      return;
    }
    const nextOpts = {
      ...(weeklyOpts || {}),
      day: activeDay,
      now,
      tooltipChest
    };
    curPanel.outerHTML = liveWeeklyBoard(week, activeDay, now, nextOpts);
    if (statusMsg) {
      const st = $('modal-card').querySelector('.wk-sr-status');
      if (st) st.textContent = statusMsg;
    }
    bindLiveWeekly(back, nextOpts);
  };

  const commitReward = async (request, anchorEl, rewards, statusText) => {
    if (busy) return;
    busy = true;
    const now = getNow();
    const runCommit = () => {
      if (isPreview) {
        const week = weeklyOpts.previewRun;
        let ok = false;
        if (request.kind === 'mission') {
          const m = weeklyDays[request.day]?.[request.index];
          ok = !!(m && claimMission(week, request.day, m, now));
        } else if (request.kind === 'chest') {
          const c = weeklyChests.find(x => x.energy === request.id);
          if (c && week.energy >= c.energy && !week.chestClaims.includes(c.energy)) {
            week.chestClaims.push(c.energy);
            ok = true;
          }
        }
        if (ok) {
          sound.cue('coin');
          animateWeeklyRewardBurst(anchorEl, rewards);
          tooltipChest = null;
          rerenderBoard(statusText);
        }
        busy = false;
        return;
      }
      const saved = platform.loadData('profile');
      const next = saved ? sanitizeProfile(saved) : structuredClone(profile);
      const granted = collectEventReward(next, request, now);
      if (granted && !platform.saveData('profile', next)) {
        const st = $('modal-card').querySelector('.wk-sr-status');
        if (st) st.textContent = 'Could not save your reward. Tap to retry.';
        busy = false;
        return;
      }
      profile = next;
      homePreviewOverrides = null;
      if (activeScreen === 'home') renderHome(false);
      if (granted) {
        sound.cue('coin');
        animateWeeklyRewardBurst(anchorEl, rewards);
        tooltipChest = null;
        rerenderBoard(statusText);
      } else {
        rerenderBoard();
      }
      busy = false;
    };
    try {
      if (!isPreview && navigator.locks) await navigator.locks.request('train-dash-event-reward', runCommit);
      else runCommit();
    } catch {
      busy = false;
    }
  };

  const closeBtn = $('m-close');
  if (closeBtn) closeBtn.onclick = () => { sound.cue('click'); back(); };

  const infoBtn = $('weekly-info-btn');
  if (infoBtn) infoBtn.onclick = () => { sound.cue('click'); openWeeklyRulesOverlay(); };

  bindModalDismiss(() => {
    const ov = $('modal-card')?.querySelector('.sd-weekly-rules');
    if (ov) { ov.remove(); return; }
    if (tooltipChest) { tooltipChest = null; rerenderBoard(); return; }
    back();
  }, { backdrop: true });

  panel.onclick = event => {
    if (event.target.closest('#m-close') || event.target.closest('#weekly-info-btn')) return;
    const tab = event.target.closest('.wk-tab[data-day]');
    if (tab) {
      sound.cue('click');
      activeDay = Number(tab.dataset.day);
      tooltipChest = null;
      rerenderBoard();
      return;
    }
    const missionBtn = event.target.closest('[data-mission]');
    if (missionBtn) {
      const idx = Number(missionBtn.dataset.mission);
      const mission = weeklyDays[activeDay]?.[idx];
      if (!mission) return;
      void commitReward(
        { kind: 'mission', week: displayedWeek, day: activeDay, index: idx },
        missionBtn,
        mission.rewards,
        `${mission.label} claimed.`
      );
      return;
    }
    const chestBtn = event.target.closest('.wk-chest[data-chest]');
    if (chestBtn) {
      const chestId = Number(chestBtn.dataset.chest);
      const now = getNow();
      const week = getWeek(now);
      const chest = weeklyChests.find(c => c.energy === chestId);
      if (!week || !chest) return;
      const canClaim = week.energy >= chest.energy && !week.chestClaims.includes(chest.energy);
      if (canClaim) {
        void commitReward(
          { kind: 'chest', week: displayedWeek, id: chestId },
          chestBtn,
          chest.rewards,
          `${chestId} tokens chest collected.`
        );
      } else {
        sound.cue('click');
        tooltipChest = tooltipChest === chestId ? null : chestId;
        rerenderBoard();
      }
      return;
    }
    if (tooltipChest && !event.target.closest('.wk-tooltip')) {
      tooltipChest = null;
      rerenderBoard();
    }
  };

  clearTimeout(weeklyRefreshTimer);
  if (!isPreview) {
    const tomorrow = new Date();
    tomorrow.setUTCHours(24, 0, 0, 0);
    weeklyRefreshTimer = setTimeout(() => showService('weekly', back), Math.max(1, tomorrow.getTime() - Date.now()));
  }
}

function showService(group, back = () => closeModal(), details = false, weeklyOpts = null) {
  const [, , status, intro, root] = serviceGroups[group];
  let progressStatus = status;
  if (group === 'weekly' && !weeklyOpts?.previewRun && activeWeek(profile)) {
    saveProfile();
    progressStatus = 'Complete missions to collect Weekly energy.';
  }
  if (group === 'pass' && profile.currentLevel >= PASS_LEVEL) {
    progressStatus = 'Clear new levels for tokens. Collect your free tier rewards here.';
  }
  const panelProfile = weeklyOpts?.previewRun
    ? { ...profile, currentLevel: Math.max(profile.currentLevel, WEEKLY_LEVEL), events: { ...profile.events, weekly: weeklyOpts.previewRun } }
    : profile;
  openModal(renderServicePanel(details ? intro : root, {
    detail: !details && !!intro,
    profile: panelProfile,
    status: details ? '' : progressStatus,
    navigation: details ? 'Continue' : 'OK',
    weeklyOpts
  }));
  bindPassPreview();
  if (group === 'weekly' && !details) {
    if ($('modal-card').querySelector('.weekly-live')) bindLiveWeekly(back, weeklyOpts);
    else {
      const card = $('modal-card');
      const onClose = () => { sound.cue('click'); back(); };
      card.addEventListener('weekly-close', onClose, { once: true });
      bindModalDismiss(() => {
        const ov = card.querySelector('.sd-weekly-rules');
        if (ov) { ov.remove(); return; }
        back();
      }, { backdrop: true });
      const prevCleanup = modalCleanup;
      modalCleanup = () => {
        card.removeEventListener('weekly-close', onClose);
        if (prevCleanup) prevCleanup();
      };
    }
  }
  if (group === 'weekly' && details) {
    const ov = $('modal-card').querySelector('.sd-weekly-rules');
    if (ov) ov.onclick = () => showService('weekly', back, false, weeklyOpts);
  }
  if (!details && group === 'pass') bindEventRewards(group, back);
  if ($('m-close') && group !== 'weekly') $('m-close').onclick = details ? () => showService(group, back) : back;
  if ($('service-back')) $('service-back').onclick = details ? () => showService(group, back) : back;
  if ($('service-help')) $('service-help').onclick = () => showService(group, back, true);
}

function showPrefabReview(id) {
  const entries = {...serviceViews, ...Object.fromEntries(Object.entries(additionalViews).map(([k,v]) => [k,v[0]]))};
  const keys = Object.keys(entries);
  const current = Object.hasOwn(entries, id) ? id : keys[0];
  const names = keys.map(k => `<option value="${k}" ${k === current ? 'selected' : ''}>${entries[k]}</option>`).join('');
  let original = false;
  function render() {
    const hasReference = Object.hasOwn(serviceViews, current);
    openModal(`<section class="prefab-stage"><nav><label>UI review <select id="review-select">${names}</select></label>
      ${hasReference ? `<button id="review-art" type="button">${original ? 'Game UI' : 'Prefab'}</button>` : ''}
      <button id="review-close" aria-label="Exit review" type="button">✕</button></nav>
      ${original ? serviceArtworkView(current) : renderServicePanel(current)}</section>`);
    bindPassPreview();
    if (!original) attachAccountExample($('modal-card'), current);
    $('review-select').onchange = event => showPrefabReview(event.target.value);
    $('review-close').onclick = () => closeModal();
    if ($('review-art')) $('review-art').onclick = () => { original = !original; render(); };
    const card = $('modal-card');
    if ($('m-close')) $('m-close').onclick = () => closeModal();
    const onWeeklyClose = () => closeModal();
    card.addEventListener('weekly-close', onWeeklyClose);
    const prevCleanup = modalCleanup;
    modalCleanup = () => {
      card.removeEventListener('weekly-close', onWeeklyClose);
      if (prevCleanup) prevCleanup();
    };
    if ($('service-back')) $('service-back').onclick = () => showPrefabReview(keys[(keys.indexOf(current) + 1) % keys.length]);
    const rulesStandalone = $('modal-card').querySelector('.prefab-stage > .sd-weekly-rules');
    if (rulesStandalone) rulesStandalone.onclick = () => showPrefabReview('weekly');
  }
  render();
}

function showProfile(opts = null) {
  const initialAvatar = Number.isInteger(opts?.avatarId) && opts.avatarId >= 0 && opts.avatarId <= 8
    ? opts.avatarId
    : profile.avatarId;
  const initialName = typeof opts?.name === 'string'
    ? opts.name
    : (opts?.edit ? '' : profile.playerName);
  let selectedAvatar = initialAvatar;

  openModal(buildProfileModalHtml({
    avatarId: selectedAvatar,
    playerName: initialName
  }));

  const grid = $('profile-avatar-grid');
  const fade = $('profile-grid-fade');
  const input = $('profile-name');
  const errEl = $('profile-name-error');
  const doneBtn = $('profile-done');
  const normalizeName = v => String(v ?? '').trim().slice(0, 24).trim();

  const syncFade = () => {
    if (!grid || !fade) return;
    const maxScroll = Math.max(0, grid.scrollHeight - grid.clientHeight);
    if (maxScroll <= 4) {
      fade.style.opacity = '0';
    } else {
      const rem = maxScroll - grid.scrollTop;
      fade.style.opacity = String(Math.max(0, Math.min(1, rem / 24)));
    }
  };
  grid?.addEventListener('scroll', syncFade, { passive: true });
  syncFade();

  grid?.querySelectorAll('.profile-avatar-cell').forEach(btn => {
    btn.onclick = () => {
      const id = Number(btn.dataset.avatar);
      if (!Number.isInteger(id)) return;
      selectedAvatar = id;
      sound.cue('click');
      grid.querySelectorAll('.profile-avatar-cell').forEach(cell => {
        const active = Number(cell.dataset.avatar) === selectedAvatar;
        cell.classList.toggle('is-selected', active);
        cell.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (selectedAvatar >= 6 && grid.scrollHeight > grid.clientHeight) {
        grid.scrollTop = grid.scrollHeight;
        syncFade();
      }
    };
  });

  const validateName = () => {
    const normalized = normalizeName(input.value);
    const valid = normalized.length >= 2;
    if (errEl) errEl.hidden = valid;
    if (doneBtn) doneBtn.disabled = !valid;
    return valid;
  };
  input.addEventListener('input', validateName);
  validateName();

  const keepConfirmVisible = () => {
    if (!doneBtn?.isConnected) return;
    doneBtn.scrollIntoView({ block: 'nearest' });
  };
  input.addEventListener('focus', () => setTimeout(keepConfirmVisible, 80));
  window.visualViewport?.addEventListener('resize', keepConfirmVisible);

  const confirm = () => {
    if (!validateName()) {
      sound.cue('blocked');
      return;
    }
    profile.playerName = normalizeName(input.value);
    profile.avatarId = selectedAvatar;
    saveProfile();
    sound.cue('click');
    const avImg = $('home-avatar-img') || $('btn-profile')?.querySelector('img');
    if (avImg) avImg.src = avatarSprite(profile.avatarId);
    if (activeScreen === 'home') renderHome(false);
    closeModal();
  };
  const dismiss = () => { sound.cue('click'); closeModal(); };
  input.onkeydown = event => { if (event.key === 'Enter' && !event.isComposing) confirm(); };
  doneBtn.onclick = confirm;
  $('m-close').onclick = dismiss;
  bindModalDismiss(dismiss, { backdrop: true });
  const prevCleanup = modalCleanup;
  modalCleanup = () => {
    prevCleanup?.();
    window.visualViewport?.removeEventListener('resize', keepConfirmVisible);
  };
}

function showLivesModal() {
  tickLifeRegen(profile);
  saveProfile();
  let regenText = '';
  if (profile.lives < MAX_LIVES && profile.regenAt > Date.now()) {
    const sec = Math.max(1, Math.ceil((profile.regenAt - Date.now()) / 1000));
    regenText = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  }
  openModal(buildLivesModalHtml({
    lives: profile.lives,
    maxLives: MAX_LIVES,
    unlimitedTime: profile.unlimitedLivesUntil > Date.now() ? remainingLifeTime(profile.unlimitedLivesUntil) : '',
    regenText,
    coins: profile.coins
  }));
  $('m-close').onclick = () => { sound.cue('click'); closeModal(); };
  if ($('m-ok')) $('m-ok').onclick = () => { sound.cue('click'); closeModal(); };
  if ($('m-refill-coins')) {
    $('m-refill-coins').onclick = () => {
      if (profile.coins < 100) { showLowBalance(100, showLivesModal); return; }
      weeklyCoins(profile,-100);
      profile.coins -= 100;
      profile.lives = MAX_LIVES;
      profile.regenAt = 0;
      saveProfile();
      sound.cue('coin');
      renderHome();
      showLivesModal();
    };
  }
  if ($('m-refill-free')) {
    $('m-refill-free').onclick = async event => {
      const button = event.currentTarget;
      const owner = modalGeneration;
      button.disabled = true;
      sound.cue('click');
      const ok = await waitForRewardedAd();
      if (owner !== modalGeneration) return;
      button.disabled = false;
      if (!ok) return;
      profile.lives = MAX_LIVES;
      profile.regenAt = 0;
      saveProfile();
      sound.cue('coin');
      renderHome();
      showLivesModal();
    };
  }
}

function showDailyModal() {
  const ready = canClaimDailyGift(profile);
  const cells = DAILY_GIFTS.map((g, i) => {
    const cls = i < profile.giftDay ? 'done' : i === profile.giftDay && ready ? 'today' : '';
    return `<div class="daily-cell ${cls}"><b>Day ${g.day}</b><span>${g.label}</span></div>`;
  }).join('');
  openModal(buildDialogHtml({
    title: 'DAILY REWARDS',
    closeId: 'm-close',
    bodyHtml: `
      <div class="daily-grid">${cells}</div>
      ${ready ? '' : `<p class="sd-subtitle" style="margin:8px 0 0">Come back tomorrow for your next reward!</p>`}
    `,
    actionsHtml: ready
      ? `<button id="m-claim" class="sd-btn sd-btn-green" type="button">🎁 CLAIM TODAY'S GIFT!</button>`
      : `<button id="m-ok" class="sd-btn sd-btn-blue" type="button">OK</button>`
  }));
  if (ready) {
    $('m-claim').onclick = () => {
      const gift = DAILY_GIFTS[profile.giftDay];
      const icon = gift.coins ? 'wallet-coin' : Object.keys(gift.stock)[0];
      showGift(gift.label, icon, () => claimDailyGift(profile), showDailyModal);
    };
  }
  if ($('m-ok')) $('m-ok').onclick = () => { sound.cue('click'); closeModal(); };
  $('m-close').onclick = () => { sound.cue('click'); closeModal(); };
}

let shopToastTimer = null;
function showShopToast(msg, ms = 2400) {
  const el = $('shop-toast');
  if (!el) { showHomeToast(msg, ms); return; }
  clearTimeout(shopToastTimer);
  el.textContent = msg;
  el.hidden = false;
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
  shopToastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function showDemoPurchaseConfirm(packId, { onConfirm = null, onCancel = null } = {}) {
  const pack = STORE_PACKS.find(p => p.id === packId);
  if (!pack) return;
  openModal(buildDemoPurchaseModalHtml(pack));
  const cancel = () => {
    sound.cue('click');
    if (typeof onCancel === 'function') onCancel();
    else closeModal();
  };
  $('m-close').onclick = cancel;
  $('m-demo-cancel').onclick = cancel;
  bindModalDismiss(cancel, { backdrop: true });
  $('m-demo-confirm').onclick = () => {
    const granted = applyStorePack(profile, packId);
    if (!granted) { cancel(); return; }
    if (state?.boosters?.stock) {
      for (const k of ['tunnel', 'cannon', 'undo', 'magnet']) state.boosters.stock[k] = profile.stock[k];
    }
    saveProfile();
    sound.cue('win');
    sound.cue('coin');
    if (activeScreen === 'play') renderBoosters();
    else if (activeScreen === 'home') renderHome(false);
    else if (activeScreen === 'shop') renderHomeShop(null);
    if (typeof onConfirm === 'function') onConfirm(granted);
    else closeModal();
    const feedback = `${granted.name} unlocked!`;
    if (activeScreen === 'shop') showShopToast(feedback);
    else if (activeScreen === 'home') showHomeToast(feedback);
    else showToast(feedback, false, 2600);
  };
}

function bindStorefrontActions(container, { inGame = false, onClose = null } = {}) {
  if (!container) return;
  container.querySelectorAll('[data-pack]').forEach(btn => {
    btn.onclick = () => {
      if (btn.disabled) return;
      const packId = btn.dataset.pack;
      const prevScroll = container.querySelector('#shop-scroll-body')?.scrollTop ?? 0;
      sound.unlock();
      sound.cue('click');
      showDemoPurchaseConfirm(packId, {
        onConfirm: () => {
          if (inGame) showShopModal(true, onClose, prevScroll);
          else { closeModal(); renderHomeShop(null); }
        },
        onCancel: () => {
          if (inGame) showShopModal(true, onClose, prevScroll);
          else closeModal();
        }
      });
    };
  });
  const restoreBtn = container.querySelector('#m-shop-restore');
  if (restoreBtn) {
    restoreBtn.onclick = () => {
      sound.unlock();
      sound.cue('click');
      const msg = (profile.noAdsBought || profile.starterBought)
        ? 'PURCHASES RESTORED!'
        : 'NO PREVIOUS PURCHASES FOUND';
      if (inGame) showToast(msg, false, 2400);
      else showShopToast(msg);
    };
  }
}

function scrollShopBody(body, scrollPos) {
  if (!body || scrollPos == null) return;
  if (typeof scrollPos === 'number' && Number.isFinite(scrollPos)) {
    body.scrollTop = Math.max(0, scrollPos);
    return;
  }
  const key = String(scrollPos).toLowerCase();
  const topOf = el => el ? (el.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop) : 0;
  if (key === 'top') {
    body.scrollTop = 0;
  } else if (key === 'bundles') {
    const noAdsCard = body.querySelector('[data-shop-card="no_ads_pack"]');
    const bundlesRib = body.querySelector('#shop-sec-bundles');
    const foot = noAdsCard?.querySelector('.shop-card-foot');
    if (foot) body.scrollTop = Math.max(0, topOf(foot) - 10);
    else if (bundlesRib) body.scrollTop = Math.max(0, topOf(bundlesRib) - 86);
  } else if (key === 'xl') {
    const largeCard = body.querySelector('[data-shop-card="bundle_large"]');
    if (largeCard) body.scrollTop = Math.max(0, topOf(largeCard) - 8);
  } else if (key === 'coins' || key === 'bottom') {
    body.scrollTop = body.scrollHeight;
  }
}

function renderHomeShop(scrollPos = null) {
  const host = $('shop-screen-host');
  if (!host) return;
  const prevScroll = host.querySelector('#shop-scroll-body')?.scrollTop ?? 0;
  host.innerHTML = buildShopModalHtml({
    coins: profile.coins,
    stock: profile.stock,
    freeReady: Date.now() >= (profile.shopGiftReadyAt || 0),
    boosterOrder: BOOSTER_ORDER,
    catalog: BOOSTER_CATALOG,
    inGame: false,
    starterBought: !!profile.starterBought,
    noAdsBought: !!profile.noAdsBought
  });
  bindStorefrontActions(host, { inGame: false });
  const body = host.querySelector('#shop-scroll-body');
  if (scrollPos != null) scrollShopBody(body, scrollPos);
  else if (body) body.scrollTop = prevScroll;
}

function openHomeShop(scrollPos = 'top') {
  closeModal(true);
  if ($('shop-toast')) $('shop-toast').hidden = true;
  showScreen('shop', true);
  renderHomeShop(scrollPos);
}

function showOfferModal(inGame = false, opts = {}) {
  const fixedTimer = typeof opts?.timerText === 'string' ? opts.timerText : null;
  const timerText = fixedTimer || homePreviewOverrides?.offerTimer || formatOfferCountdown(ensureStarterTimer(Date.now()), Date.now());
  openModal(buildOfferModalHtml({
    timerText,
    bought: !!profile.starterBought,
    priceLabel: '4,99 US$'
  }));
  const timerEl = $('offer-popup-timer');
  if (timerEl && fixedTimer) timerEl.dataset.fixed = '1';

  const buyBtn = $('m-buy-bundle');
  if (buyBtn) {
    buyBtn.onclick = () => {
      sound.unlock();
      sound.cue('click');
      showDemoPurchaseConfirm('starter_pack', {
        onConfirm: () => closeModal(),
        onCancel: () => showOfferModal(inGame, opts)
      });
    };
  }
  const dismiss = () => { sound.cue('click'); closeModal(); };
  $('m-close').onclick = dismiss;
  bindModalDismiss(dismiss, { backdrop: true });
}

function showNoAdsModal() {
  openModal(buildNoAdsModalHtml({
    bought: !!profile.noAdsBought,
    priceLabel: '9,99 US$'
  }));
  const buyBtn = $('m-buy-noads');
  if (buyBtn) {
    buyBtn.onclick = () => {
      sound.unlock();
      sound.cue('click');
      showDemoPurchaseConfirm('no_ads_pack', {
        onConfirm: () => closeModal(),
        onCancel: () => showNoAdsModal()
      });
    };
  }
  // Clicking [X], Escape, or backdrop closes directly back to Home — NEVER chaining into Starter Pack!
  const dismiss = () => { sound.cue('click'); closeModal(); };
  $('m-close').onclick = dismiss;
  bindModalDismiss(dismiss, { backdrop: true });
}

function showShopModal(inGame = false, onClose = null, scrollPos = null) {
  if (!inGame) {
    openHomeShop(scrollPos || 'top');
    return;
  }
  const freeReady = Date.now() >= (profile.shopGiftReadyAt || 0);
  openModal(buildShopModalHtml({
    coins: profile.coins,
    stock: profile.stock,
    freeReady,
    boosterOrder: BOOSTER_ORDER,
    catalog: BOOSTER_CATALOG,
    inGame: true,
    starterBought: !!profile.starterBought,
    noAdsBought: !!profile.noAdsBought
  }));
  const body = $('modal-card').querySelector('#shop-scroll-body');
  if (scrollPos != null) scrollShopBody(body, scrollPos);
  bindStorefrontActions($('modal-card'), { inGame: true, onClose });
  $('modal-card').querySelectorAll('[data-buy]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.buy;
      const prevScroll = $('modal-card').querySelector('#shop-scroll-body')?.scrollTop ?? 0;
      if (profile.coins < BOOSTER_CATALOG[id].price) {
        showLowBalance(BOOSTER_CATALOG[id].price, () => showShopModal(true, onClose, prevScroll), onClose);
        return;
      }
      if (buyBoosterItem(profile, id)) {
        if (state?.boosters?.stock) state.boosters.stock[id] = profile.stock[id];
        saveProfile();
        sound.cue('coin');
        renderBoosters();
        showShopModal(true, onClose, prevScroll);
      }
    };
  });
  const freeBtn = $('m-free');
  if (freeBtn) {
    freeBtn.onclick = () => {
      const prevScroll = $('modal-card').querySelector('#shop-scroll-body')?.scrollTop ?? 0;
      showGift('75 Coins + 1 Undo', 'popup/chest', () => {
        if (!claimFreeShopGift(profile)) return false;
        if (state?.boosters?.stock) state.boosters.stock.undo = profile.stock.undo;
        return true;
      }, () => showShopModal(true, onClose, prevScroll));
    };
  }
  const dismiss = () => { sound.cue('click'); if (onClose) onClose(); else closeModal(); };
  $('m-close').onclick = dismiss;
  bindModalDismiss(dismiss, { backdrop: false });
}

function showLevelBrowser(onClose = null) {
  const cohorts = store.manifest.cohorts;
  const opts = [
    `<option value="${store.manifest.defaultRegular}">Main Campaign (350 Levels)</option>`,
    `<option value="${store.manifest.defaultLoop}">Endless Loop (100 Levels)</option>`,
    `<option value="all">All 517 Unique Tracks</option>`,
    ...cohorts.filter(c => c.name !== store.manifest.defaultRegular && c.name !== store.manifest.defaultLoop)
      .map(c => `<option value="${c.name}">${c.name} (${c.ids.length})</option>`)
  ].join('');

  openModal(buildDialogHtml({
    title: '517 TRACKS ATLAS',
    closeId: 'm-close',
    bodyHtml: `
      <div class="browser-controls">
        <select id="br-cohort">${opts}</select>
        <input id="br-search" type="search" placeholder="Level, ID, bridge…">
      </div>
      <div id="br-list" class="level-list"></div>
    `
  }));

  const renderList = () => {
    const co = $('br-cohort').value;
    const q = $('br-search').value;
    const rows = store.browse(co, q).slice(0, 120);
    const list = $('br-list');
    list.innerHTML = rows.map(r => {
      const m = r.meta;
      const title = r.slot ? `Level ${r.slot}` : `Asset #${r.id}`;
      const feat = m.features.filter(f => !['generated-spawn', 'fixed-spawn', 'multi-dock'].includes(f)).slice(0, 3).join(', ') || 'Classic';
      return `<div class="level-row" data-id="${r.id}" data-co="${r.cohort || ''}" data-slot="${r.slot || ''}">
        <div><b>${title}</b> · #${r.id}<small>${m.w}×${m.h} · ${m.waves} waves · ${m.totalRequired} cargo</small></div>
        <span class="tag-pill">${feat}</span>
      </div>`;
    }).join('') || '<p class="sd-subtitle">No matching tracks found.</p>';

    list.querySelectorAll('.level-row').forEach(row => {
      row.onclick = () => {
        sound.cue('click');
        const id = +row.dataset.id;
        const coName = row.dataset.co || null;
        const slot = row.dataset.slot ? +row.dataset.slot : null;
        const addr = coName && slot
          ? store.resolveByCohort(coName, slot)
          : store.resolveById(id);
        startLevel(addr);
      };
    });
  };

  $('br-cohort').onchange = renderList;
  $('br-search').oninput = renderList;
  $('m-close').onclick = () => { sound.cue('click'); if (typeof onClose === 'function') onClose(); else closeModal(); };
  renderList();
}

function showHomeSettings() {
  showSettingsScreen(false);
}

/* ==================== BOOT ==================== */
async function boot() {
  // Hydrate all cartoon SVG vector icons
  document.querySelectorAll('.svg-slot[data-svg]').forEach(el => {
    const svg = SVG_ICONS[el.dataset.svg];
    const images = {heart:'wallet-life', coin:'wallet-coin', shop:'nav-shop', home:'nav-home', gift:'daily', settings:el.id === 'btn-pause' ? 'settings-play' : 'settings-home'};
    const sprite = images[el.dataset.svg];
    if (sprite) el.innerHTML = `<img src="./assets/ui/${sprite}.webp" alt="">`;
    else if (svg) el.innerHTML = svg;
  });
  await platform.init();
  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 350))]);
  }
  profile = sanitizeProfile(platform.loadData('profile'));
  window.addEventListener('storage', () => {
    const saved = platform.loadData('profile');
    if (!(saved?.events?.rewardRevision > profile.events.rewardRevision)) return;
    profile = sanitizeProfile(saved);
    if (activeScreen === 'home') {
      renderHome(false);
      const live = modalOpen && $('modal-card').querySelector('.live-event');
      if (live) {
        const wk = live.querySelector('.weekly-live');
        if (wk) {
          if (!wk.dataset.preview) showService('weekly', () => closeModal(), false, { day: Number(wk.dataset.activeDay || 0) });
        } else {
          showService('pass');
        }
      }
    }
  });
  sound.setMusicOn(profile.musicOn);
  sound.setOn(profile.soundOn);
  sound.haptics = profile.hapticsOn;

  await store.init((p, msg) => {
    $('splash-fill').style.width = `${Math.round(p * 100)}%`;
    $('splash-status').textContent = msg;
  });

  // Wire buttons
  $('btn-profile').onclick = () => { sound.unlock(); sound.cue('click'); showProfile(); };
  $('btn-weekly').onclick = () => {
    sound.unlock(); sound.cue('click');
    if (profile.currentLevel < WEEKLY_LEVEL) {
      sound.cue('blocked');
      showHomeToast(`UNLOCK WEEKLY ADVENTURE FROM Level ${WEEKLY_LEVEL}!`);
      return;
    }
    showService('weekly');
  };
  $('btn-lava').onclick = () => {
    sound.unlock(); sound.cue('click');
    if (profile.currentLevel < HEIST_UNLOCK_LEVEL) {
      sound.cue('blocked');
      showHomeToast(`UNLOCK JUNGLE HEIST FROM Level ${HEIST_UNLOCK_LEVEL}!`);
      return;
    }
    showService('lava');
  };
  if ($('btn-pass')) $('btn-pass').onclick = () => showService('pass');
  $('btn-noads').onclick = () => { sound.unlock(); sound.cue('click'); showNoAdsModal(); };
  $('home-streak').onclick = showCoreStreak;
  $('btn-play').onclick = () => {
    sound.unlock(); sound.cue('click');
    homePreviewOverrides = null;
    startLevel(store.resolveCampaignLevel(profile.currentLevel));
  };
  $('btn-coins-pill').onclick = () => { sound.unlock(); sound.cue('click'); openHomeShop('coins'); };
  $('btn-lives-pill').onclick = () => { sound.unlock(); sound.cue('click'); showLivesModal(); };
  $('btn-nav-home').onclick = () => { sound.unlock(); sound.cue('click'); };
  if ($('btn-daily')) $('btn-daily').onclick = () => { sound.unlock(); sound.cue('click'); showDailyModal(); };
  if ($('btn-offer')) $('btn-offer').onclick = () => { sound.unlock(); sound.cue('click'); showOfferModal(false); };
  $('btn-shop').onclick = () => { sound.unlock(); sound.cue('click'); openHomeShop('top'); };
  $('btn-levels').onclick = () => { sound.unlock(); sound.cue('blocked'); showHomeToast('COMING SOON!'); };
  $('home-settings').onclick = () => { sound.unlock(); sound.cue('click'); showHomeSettings(); };
  if ($('btn-shop-tab-home')) $('btn-shop-tab-home').onclick = () => {
    sound.unlock(); sound.cue('click');
    closeModal(true);
    showScreen('home', !!homePreviewOverrides);
  };
  if ($('btn-shop-tab-shop')) $('btn-shop-tab-shop').onclick = () => {
    sound.unlock(); sound.cue('click');
    const body = $('shop-scroll-body');
    if (body) body.scrollTo({ top: 0, behavior: 'smooth' });
  };
  if ($('btn-shop-tab-lock')) $('btn-shop-tab-lock').onclick = () => {
    sound.unlock(); sound.cue('blocked');
    showShopToast('COMING SOON!');
  };

  $('coach-hole').onclick = () => {
    if (!coachTool || anim || modalOpen) return;
    if (coachTarget) executeBooster(coachTool, coachTarget);
    else onBoosterTap(coachTool);
  };
  $('coach-skip').onclick = () => { if (pickBoost) cancelPick(); else clearCoach(); };
  $('btn-pause').onclick = () => { sound.cue('click'); showPauseModal(); };
  $('target-use').onclick = () => { if (pickBoost && !anim && !modalOpen) executeBooster(pickBoost, null); };
  $('target-pill-cancel').onclick = () => { sound.cue('click'); cancelPick(); };
  // Signature Snacky Dash "Hold To See The Board" peek gesture (`Prefab #33530`: scale cue + 0.35s hold token!)
  const peekBtn = $('btn-peek-board');
  const startPeekHold = () => {
    const tok = ++peekHoldToken;
    clearTimeout(peekHoldTimer);
    peekBtn.classList.add('holding');
    peekHoldTimer = setTimeout(() => {
      if (tok !== peekHoldToken || !modalOpen) return;
      $('modal-backdrop').classList.add('peeking');
      $('screen-play')?.classList.add('peek-hiding-dock');
    }, Math.round(ANIM_SPEC.losePeekHoldSec * 1000));
  };
  window.addEventListener('blur', resetPeekHold);
  peekBtn.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    startPeekHold();
  });
  peekBtn.addEventListener('pointerup', resetPeekHold);
  peekBtn.addEventListener('pointercancel', resetPeekHold);
  peekBtn.addEventListener('pointerleave', resetPeekHold);
  peekBtn.onkeydown = event => { if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) { event.preventDefault(); startPeekHold(); } };
  peekBtn.onkeyup = resetPeekHold;
  peekBtn.onblur = resetPeekHold;

  bindInput();
  initMobileFullscreen({
    onResize: () => {
      if (world && activeScreen === 'play') world.fit();
    }
  });
  requestAnimationFrame(tick);

  // Support direct URL launch e.g. ?level=14 or ?id=29688
  const params = new URLSearchParams(location.search);
  const directLv = params.get('level');
  const directId = params.get('id');

  const splash = $('splash');
  splash.classList.add('fade-out');
  setTimeout(() => { splash.hidden = true; }, 300);

  if (directId) {
    startLevel(store.resolveById(+directId) || store.resolveCampaignLevel(1));
  } else if (directLv) {
    startLevel(store.resolveCampaignLevel(+directLv));
  } else {
    showScreen('home', params.has('ui'));
    if (params.has('ui')) showPrefabReview(params.get('ui'));
    else if (params.get('tracks') === '1') showLevelBrowser();
  }

  // Expose lightweight debug & visual QA preview hooks
  window.__TRAIN_DASH__ = {
    get state() { return state; },
    get level() { return level; },
    get profile() { return profile; },
    command,
    startLevel: n => startLevel(store.resolveCampaignLevel(n)),
    startAsset: id => startLevel(store.resolveById(id)),
    openBrowser: showLevelBrowser,
    previewSplash: () => {
      closeModal(true);
      $('scene-curtain').classList.remove('show');
      $('scene-curtain').hidden = true;
      const sp = $('splash');
      sp.classList.remove('fade-out');
      sp.classList.add('splash-clean');
      sp.hidden = false;
    },
    previewLoading: () => {
      closeModal(true);
      $('splash').hidden = true;
      const c = $('scene-curtain');
      c.hidden = false;
      c.classList.add('show');
    },
    previewHome: (opts = {}) => {
      const mode = typeof opts === 'string' ? opts : (opts.mode || 'default');
      closeModal(true);
      $('splash').hidden = true;
      $('scene-curtain').classList.remove('show');
      $('scene-curtain').hidden = true;
      $('home-toast').hidden = true;
      const now = Date.now();
      profile.currentLevel = opts.level ?? 15;
      profile.coins = opts.coins ?? 120;
      profile.avatarId = opts.avatarId ?? 5;
      profile.starterBought = false;
      profile.noAdsBought = false;
      const weeklyUnlocked = profile.currentLevel >= WEEKLY_LEVEL;
      if (mode === 'claim') {
        profile.unlimitedLivesUntil = 0;
        profile.lives = 4;
        profile.regenAt = now + (25 * 60 + 11) * 1000;
        homePreviewOverrides = {
          weeklyClaimCount: opts.claimCount ?? (weeklyUnlocked ? 3 : null),
          weeklyTimer: weeklyUnlocked ? '4D 08H' : null,
          offerTimer: '08:44:42'
        };
      } else {
        profile.lives = MAX_LIVES;
        profile.unlimitedLivesUntil = now + (44 * 60 + 41) * 1000;
        homePreviewOverrides = {
          weeklyClaimCount: weeklyUnlocked ? 0 : null,
          weeklyTimer: weeklyUnlocked ? '4D 08H' : null,
          offerTimer: '08:43:50'
        };
      }
      showScreen('home', true);
      renderHome(false);
    },
    previewHeistToast: () => {
      window.__TRAIN_DASH__.previewHome({ mode: 'default' });
      showHomeToast(`UNLOCK JUNGLE HEIST FROM Level ${HEIST_UNLOCK_LEVEL}!`, 12000);
    },
    previewGameplay: async (lv = 15) => {
      homePreviewOverrides = null;
      $('splash').hidden = true;
      $('scene-curtain').classList.remove('show');
      $('scene-curtain').hidden = true;
      profile.currentLevel = lv;
      profile.stock.tunnel = 3;
      profile.stock.cannon = 3;
      profile.stock.undo = 3;
      profile.stock.magnet = 3;
      await startLevel(store.resolveCampaignLevel(lv), false);
      renderHud();
      renderBoosters();
    },
    previewShovel: async (lv = 15) => {
      if (activeScreen !== 'play' || currentAddr?.levelNum !== lv) {
        await window.__TRAIN_DASH__.previewGameplay(lv);
      }
      cancelPick();
      const spots = Object.keys(level.adj).filter(k => B.canTunnel(level, state, k));
      if (spots.length) {
        pickBoost = 'tunnel';
        world.showPickHighlights(spots, '#ffffff', false, 'shovel');
        showTargetPill('SHOVEL', 'DIG A TUNNEL TO ESCAPE!<br><span class="target-accent">CLICK A CIRCLE</span> TO SELECT YOUR EXIT POINT', true);
        renderBoosters();
      }
    },
    previewWin: () => { resultShown = false; showWinModal(); },
    previewWinCombo: (coins = 6) => { levelComboCoins = coins; resultShown = false; showWinModal(); },
    previewLose: () => { resultShown = false; lastFailHitTail = true; lastSwipe = state ? structuredClone(state) : null; showFailModal(); },
    previewIntro: (lv = 5) => {
      const m = MECHANIC_INTROS.find(x => x.level === lv) || MECHANIC_INTROS[2];
      showIntroModal(m);
    },
    previewUnlock: (lv = 5) => {
      const m = MECHANIC_INTROS.find(x => x.level === lv) || MECHANIC_INTROS[2];
      showUnlockModal({ level: m.level, title: m.title, body: m.body, art: INTRO_ART[m.level] || 'bridge' });
    },
    previewOffer: (opts = {}) => {
      if (!opts.keepHome) {
        window.__TRAIN_DASH__.previewHome({ mode: 'default', coins: opts.coins ?? 120, avatarId: opts.avatarId ?? 5 });
        const now = Date.now();
        profile.unlimitedLivesUntil = now + (44 * 60 + 11) * 1000;
        renderHome(false);
      }
      profile.starterBought = false;
      showOfferModal(false, { timerText: opts.timerText || '08:43:21' });
    },
    previewNoAds: (opts = {}) => {
      if (!opts.keepHome) {
        window.__TRAIN_DASH__.previewHome({ mode: 'default', coins: opts.coins ?? 120, avatarId: opts.avatarId ?? 5 });
        const now = Date.now();
        profile.unlimitedLivesUntil = now + (44 * 60 + 9) * 1000;
        renderHome(false);
      }
      profile.noAdsBought = false;
      showNoAdsModal();
    },
    previewShop: (scrollPos = 'top', opts = {}) => {
      closeModal(true);
      $('splash').hidden = true;
      $('scene-curtain').classList.remove('show');
      $('scene-curtain').hidden = true;
      profile.coins = opts.coins ?? 120;
      profile.starterBought = false;
      profile.noAdsBought = false;
      openHomeShop(scrollPos);
    },
    previewProfile: (opts = {}) => {
      if (!opts.keepHome) {
        window.__TRAIN_DASH__.previewHome({ mode: 'default', avatarId: opts.avatarId ?? 5 });
      }
      showProfile(opts);
    },
    previewSettingsHome: () => {
      window.__TRAIN_DASH__.previewHome({ mode: 'default' });
      showHomeSettings();
    },
    previewSettingsInGame: async (lv = 15) => {
      if (activeScreen !== 'play' || !state || state.done !== 'ready') {
        await window.__TRAIN_DASH__.previewGameplay(lv);
      }
      showPauseModal();
    },
    previewWeekly: (opts = {}) => {
      if (!opts.keepHome) {
        window.__TRAIN_DASH__.previewHome({
          mode: opts.mode || 'claim',
          level: opts.level ?? 15,
          coins: opts.coins ?? 120,
          avatarId: opts.avatarId ?? 5
        });
      }
      const DAY_MS = 86400000;
      const activeDayNum = Math.max(1, Math.min(7, Number(opts.activeDay ?? 3)));
      const todayIdx = activeDayNum - 1;
      const viewDayIdx = Math.max(0, Math.min(6, Number(opts.day ?? activeDayNum) - 1));
      const baseStart = Date.UTC(2026, 10, 30, 0); // Monday 00:00 UTC
      const previewNow = baseStart + todayIdx * DAY_MS + 12 * 3600 * 1000;
      const startUtcDay = Math.floor(baseStart / DAY_MS);
      const logins = Array.from({ length: activeDayNum }, (_, i) => startUtcDay + i);
      const claimedKeys = opts.claimed === true
        ? ['13/1']
        : Array.isArray(opts.claimed) ? [...opts.claimed] : [];
      let energy = typeof opts.energy === 'number' ? opts.energy : 0;
      if (opts.energy == null && claimedKeys.length) {
        for (const m of weeklyDays.flat()) {
          if (claimedKeys.includes(`${m.type}/${m.target}`)) {
            energy += m.rewards.find(([k]) => k === 'Energy')?.[1] || 0;
          }
        }
      }
      const previewRun = {
        start: baseStart,
        counts: { 13: logins.length, ...(opts.counts || {}) },
        claimed: claimedKeys,
        chestClaims: Array.isArray(opts.chestClaims) ? [...opts.chestClaims] : [],
        logins,
        energy,
        bestStreak: opts.counts?.[10] || 0
      };
      showService('weekly', () => closeModal(), false, {
        previewRun,
        day: viewDayIdx,
        today: todayIdx,
        now: previewNow,
        timerText: opts.timerText || '4D 08H',
        tooltipChest: opts.tooltipChest ?? null
      });
    },
    previewWeeklyRules: (opts = {}) => {
      window.__TRAIN_DASH__.previewWeekly({ day: 3, claimed: ['13/1', '13/2', '13/3'], energy: 70, ...opts });
      openWeeklyRulesOverlay();
    }
  };
}

boot().catch(err => {
  console.error('Boot failed:', err);
  $('splash-status').textContent = 'Could not load the game.';
  const retry = document.createElement('button');
  retry.className = 'sd-btn sd-btn-green';
  retry.textContent = 'Retry';
  retry.onclick = () => location.reload();
  $('splash-status').after(retry);
});
