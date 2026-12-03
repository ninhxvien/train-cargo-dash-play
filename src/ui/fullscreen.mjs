/**
 * Cross-Platform Mobile Fullscreen & PWA Support (Android Chrome + iOS Safari)
 * - Android Chrome / Edge / Samsung / Firefox: auto-enters Fullscreen API (`navigationUI: 'hide'`)
 *   on first user gesture + locks portrait orientation + re-fits WebGL canvas on resize.
 * - iOS Safari (non-standalone): Safari WebKit blocks Element.requestFullscreen on iPhone, so we show
 *   a sleek, one-time dismissible "Add to Home Screen" tip pill for true 100% frameless PWA fullscreen.
 * - Exposes toggleFullscreen() & isFullscreenActive() for Help/Settings manual toggle on any device.
 */

const IOS_TIP_DISMISSED_KEY = 'td_ios_a2hs_dismissed_v1';

export function isStandalonePwa() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.navigator?.standalone === true ||
    window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
    window.matchMedia?.('(display-mode: standalone)')?.matches
  );
}

export function isTouchDevice() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(pointer: coarse)')?.matches ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')
  );
}

export function isIOSDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function canRequestFullscreen() {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement;
  return Boolean(
    document.fullscreenEnabled ||
    document.webkitFullscreenEnabled ||
    typeof el.requestFullscreen === 'function' ||
    typeof el.webkitRequestFullscreen === 'function'
  ) && !isIOSDevice();
}

export function isFullscreenActive() {
  if (typeof document === 'undefined') return false;
  return Boolean(
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    isStandalonePwa()
  );
}

export async function enterFullscreen() {
  if (!canRequestFullscreen() || isFullscreenActive()) return false;
  const el = document.documentElement;
  try {
    if (typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen({ navigationUI: 'hide' });
    } else if (typeof el.webkitRequestFullscreen === 'function') {
      await el.webkitRequestFullscreen();
    }
    try {
      await screen.orientation?.lock?.('portrait');
    } catch {}
    syncFullscreenState();
    return true;
  } catch {
    return false;
  }
}

export async function exitFullscreen() {
  if (typeof document === 'undefined') return false;
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
      await document.webkitExitFullscreen();
    }
    syncFullscreenState();
    return true;
  } catch {
    return false;
  }
}

let userOptedOut = false;

export async function toggleFullscreen() {
  if (isFullscreenActive() && !isStandalonePwa()) {
    userOptedOut = true;
    await exitFullscreen();
    return false;
  }
  userOptedOut = false;
  return enterFullscreen();
}

let resizeCb = null;

function syncFullscreenState() {
  if (typeof document === 'undefined') return;
  const active = isFullscreenActive();
  document.body.classList.toggle('is-fullscreen', active);
  document.body.classList.toggle('is-standalone', isStandalonePwa());
  // Re-fit Three.js canvas cleanly after browser bar collapse/expand
  setTimeout(() => {
    window.dispatchEvent(new Event('resize'));
    resizeCb?.();
  }, 80);
}

function mountIosFullscreenTip() {
  if (!isIOSDevice() || isStandalonePwa()) return;
  try {
    if (localStorage.getItem(IOS_TIP_DISMISSED_KEY) === '1') return;
  } catch {}
  const home = document.getElementById('screen-home');
  if (!home || document.getElementById('ios-a2hs-tip')) return;
  const tip = document.createElement('div');
  tip.id = 'ios-a2hs-tip';
  tip.className = 'ios-a2hs-tip';
  tip.setAttribute('role', 'status');
  tip.innerHTML = `
    <span class="ios-a2hs-txt">Full screen iOS: <b>Share</b> ⬆ → <b>Add to Home Screen</b></span>
    <button type="button" class="ios-a2hs-close" aria-label="Dismiss tip">✕</button>
  `;
  tip.querySelector('.ios-a2hs-close').onclick = () => {
    tip.remove();
    try { localStorage.setItem(IOS_TIP_DISMISSED_KEY, '1'); } catch {}
  };
  home.appendChild(tip);
}

export function initMobileFullscreen({ onResize } = {}) {
  resizeCb = onResize || null;
  if (typeof window === 'undefined') return;

  syncFullscreenState();
  document.addEventListener('fullscreenchange', syncFullscreenState);
  document.addEventListener('webkitfullscreenchange', syncFullscreenState);

  if (window.visualViewport) {
    let vpTimer = 0;
    window.visualViewport.addEventListener('resize', () => {
      clearTimeout(vpTimer);
      vpTimer = setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
        resizeCb?.();
      }, 60);
    });
  }

  // Android / touch browsers supporting Fullscreen API: auto-enter seamlessly on first user gesture
  if (isTouchDevice() && canRequestFullscreen() && !isStandalonePwa()) {
    const tryAutoEnter = () => {
      if (userOptedOut || isFullscreenActive()) return;
      enterFullscreen();
    };
    window.addEventListener('pointerup', tryAutoEnter, { capture: true, passive: true });
    window.addEventListener('touchend', tryAutoEnter, { capture: true, passive: true });
  }

  // iOS Safari (regular tab): show a clean, dismissible 1-line Add-to-Home-Screen tip on Home
  mountIosFullscreenTip();
}
