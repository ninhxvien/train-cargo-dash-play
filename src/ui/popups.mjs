import { SVG_ICONS } from './icons.mjs';

/**
 * Unified Snacky Dash 3D Casual Studio Popups:
 * - Victory Sunburst Overlay (win.webp style)
 * - Ice-Blue Dialog + Sky-Blue Tilted Ribbon + Red X (lose-rescue, quit, life, shop, daily, atlas)
 * - Cream & Gold Player Profile Popup with 3x3 Snake Avatar Grid (C1, C2, E14, E15)
 * - Full-Screen Cobalt Blue Settings (Home & In-Game, C3, C4, E16)
 */
const UNDO_ARROW_SVG = `<svg viewBox="0 0 28 28" style="width:20px;height:20px"><path d="M11 7.5L4 13.8L11 20V16C17.2 16 21.5 17.8 24 22C23.2 14.4 18.6 11 11 11V7.5Z" fill="#ffffff" stroke="#0c4488" stroke-width="2.2" stroke-linejoin="round"/></svg>`;

export const PROFILE_AVATAR_COUNT = 9;
export function getAvatarSrc(id = 5) {
  const idx = Number.isInteger(id) && id >= 0 && id < PROFILE_AVATAR_COUNT ? id : 5;
  return `./assets/ui/avatars/${String(idx + 1).padStart(2, '0')}.webp`;
}

function escapeAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const PROFILE_PLANK_SVG = `<svg class="profile-plank-bg" viewBox="0 0 540 122" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    <linearGradient id="ppWood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f7c83b"/>
      <stop offset="48%" stop-color="#f8b729"/>
      <stop offset="100%" stop-color="#f7a81e"/>
    </linearGradient>
  </defs>
  <path d="M12 10 L526 6 L533 34 L526 42 L534 62 L529 102 L505 104 L496 109 L486 104 L18 112 L9 84 L16 74 L7 48 L12 10 Z" fill="#d9751d" transform="translate(0,7)"/>
  <path d="M12 10 L526 6 L533 34 L526 42 L534 62 L529 102 L505 104 L496 109 L486 104 L18 112 L9 84 L16 74 L7 48 L12 10 Z" fill="url(#ppWood)"/>
  <path d="M16 14 L522 10 L524 19 L17 22 Z" fill="rgba(255,244,176,0.34)"/>
</svg>`;

const SETTINGS_X_SVG = `<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M10.5 10.5 L33.5 33.5 M33.5 10.5 L10.5 33.5" stroke="#be5400" stroke-width="13" stroke-linecap="round"/></svg>`;

const SETTINGS_TOGGLE_SVGS = {
  music: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M6.5 17.5 H14.8 L25.8 8.8 C27.2 7.7 29.2 8.7 29.2 10.5 V37.5 C29.2 39.3 27.2 40.3 25.8 39.2 L14.8 30.5 H6.5 C4.8 30.5 3.5 29.1 3.5 27.3 V20.7 C3.5 18.9 4.8 17.5 6.5 17.5 Z" fill="#055e06"/>
    <path d="M33.8 17.6 C37.2 20.6 37.2 27.4 33.8 30.4" fill="none" stroke="#055e06" stroke-width="4" stroke-linecap="round"/>
    <path d="M39 12.8 C44.5 18.2 44.5 29.8 39 35.2" fill="none" stroke="#055e06" stroke-width="4" stroke-linecap="round"/>
  </svg>`,
  haptics: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <rect x="13.5" y="5.5" width="21" height="37" rx="4" fill="#055e06"/>
    <rect x="20" y="35.5" width="8" height="2.6" rx="1.3" fill="#3be40c"/>
    <path d="M9 11 L6.2 14.8 L9 18.6 L6.2 22.4 L9 26.2 L6.2 30 L9 33.8 L6.2 37.5" fill="none" stroke="#055e06" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M39 11 L41.8 14.8 L39 18.6 L41.8 22.4 L39 26.2 L41.8 30 L39 33.8 L41.8 37.5" fill="none" stroke="#055e06" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  sound: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M25.2 8.5 V31.5 C23.6 30.1 21.2 29.4 18.5 30 C14.3 30.9 11.5 34.2 12.2 37.6 C13 40.9 17 42.9 21.2 42 C25.4 41.1 28.4 37.9 28.5 34.5 V16 C31.8 16.4 35.2 18.1 37.2 21.2 C38 15.2 34.1 9.6 27.6 8.2 C26.5 8 25.2 8.2 25.2 8.5 Z" fill="#055e06"/>
  </svg>`
};

const SETTINGS_ARROW_SVG = {
  left: `<svg viewBox="0 0 40 40" aria-hidden="true">
    <defs><linearGradient id="sgAL" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#69fb26"/><stop offset="60%" stop-color="#31d806"/><stop offset="100%" stop-color="#1da400"/></linearGradient></defs>
    <path d="M31.5 6.8 C31.5 4.2 28.5 2.8 26.3 4.3 L7.2 17.1 C5.3 18.4 5.3 21.6 7.2 22.9 L26.3 35.7 C28.5 37.2 31.5 35.8 31.5 33.2 Z" fill="url(#sgAL)" stroke="#147605" stroke-width="2.1" stroke-linejoin="round"/>
    <path d="M28 9.2 L12.5 19.4" stroke="rgba(255,255,255,0.58)" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`,
  right: `<svg viewBox="0 0 40 40" aria-hidden="true">
    <defs><linearGradient id="sgAR" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#69fb26"/><stop offset="60%" stop-color="#31d806"/><stop offset="100%" stop-color="#1da400"/></linearGradient></defs>
    <path d="M8.5 6.8 C8.5 4.2 11.5 2.8 13.7 4.3 L32.8 17.1 C34.7 18.4 34.7 21.6 32.8 22.9 L13.7 35.7 C11.5 37.2 8.5 35.8 8.5 33.2 Z" fill="url(#sgAR)" stroke="#147605" stroke-width="2.1" stroke-linejoin="round"/>
    <path d="M12 9.2 L27.5 19.4" stroke="rgba(255,255,255,0.58)" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`
};

const SETTINGS_PILL_SVGS = {
  save: `<svg viewBox="0 0 64 56" aria-hidden="true">
    <path d="M7 29.5 C7 25.8 9.8 23 13.5 23 H21.5 L32 33.5 L42.5 23 H50.5 C54.2 23 57 25.8 57 29.5 V45.5 C57 49.4 53.8 52.5 49.8 52.5 H14.2 C10.2 52.5 7 49.4 7 45.5 Z" fill="#c75904"/>
    <path d="M25.5 4.5 H38.5 V22.5 H47.5 L32 38 L16.5 22.5 H25.5 Z" fill="#e6840b" stroke="#9e4302" stroke-width="3.2" stroke-linejoin="round"/>
  </svg>`,
  help: `<svg viewBox="0 0 64 58" aria-hidden="true">
    <path d="M11.5 31 V25.5 C11.5 13.8 20.6 5 32 5 C43.4 5 52.5 13.8 52.5 25.5 V31" fill="none" stroke="#065c08" stroke-width="6.5" stroke-linecap="round"/>
    <rect x="5.5" y="22.5" width="12" height="20.5" rx="4.4" fill="#065c08"/>
    <rect x="46.5" y="22.5" width="12" height="20.5" rx="4.4" fill="#065c08"/>
    <path d="M51.5 39.5 C51.5 47 45.5 50.5 38.5 50.5 H35" fill="none" stroke="#065c08" stroke-width="5.2" stroke-linecap="round"/>
    <rect x="25.5" y="45.8" width="14" height="8.8" rx="4.4" fill="#065c08"/>
  </svg>`,
  home: `<svg viewBox="0 0 60 56" aria-hidden="true">
    <path d="M30 3.5 L3.8 26 C1.6 27.9 2.9 31.5 5.8 31.5 H10.2 V47.8 C10.2 51 12.8 53.5 16 53.5 H24 V40.5 C24 37.2 26.7 34.5 30 34.5 C33.3 34.5 36 37.2 36 40.5 V53.5 H44 C47.2 53.5 49.8 51 49.8 47.8 V31.5 H54.2 C57.1 31.5 58.4 27.9 56.2 26 Z" fill="#06448c"/>
  </svg>`
};

/** Reusable Snacky Dash Ice-Blue Dialog + Sky-Blue Tilted Ribbon + Red X Close Button */
export function buildDialogHtml({ title, bodyHtml, actionsHtml = '', closeId = 'm-close', showClose = true }) {
  return `
    <div class="sd-dialog">
      <div class="sd-ribbon">${title}</div>
      ${showClose ? `<button id="${closeId}" class="sd-close-x" type="button" aria-label="Close">✕</button>` : ''}
      <div class="sd-panel">${bodyHtml}</div>
      ${actionsHtml ? `<div class="sd-actions">${actionsHtml}</div>` : ''}
    </div>
  `;
}

/** Victory Sunburst Celebration Screen (Snacky Dash win.webp + Prefab #31231 + Video A 00:47) */
export function buildWinPopupHtml({ reward, winStreak, crateCount, comboCoins = 0, nextUnlock = null }) {
  const flakes = Array.from({length: 28}, (_, i) =>
    `<i style="--x:${(i * 43) % 100}%;--delay:${(i % 7) * 58}ms;--hue:${(i * 51) % 360}"></i>`).join('');
  const comboDisplay = comboCoins > 0 ? `+${comboCoins}` : `${crateCount}`;
  const comboTitle = comboCoins > 0 ? 'COMBO' : 'CRATES';
  const targetPct = nextUnlock ? Math.max(8, Math.min(100, Math.round(nextUnlock.pct))) : 0;
  const startPct = nextUnlock ? Math.max(8, Math.min(targetPct, Math.round(nextUnlock.prevPct ?? targetPct))) : 0;
  const unlockHtml = nextUnlock ? `
    <div class="result-unlock">
      <div class="result-unlock-tag">NEW ITEM</div>
      <div class="result-unlock-track">
        <div id="win-unlock-fill" class="result-unlock-fill" data-target-pct="${targetPct}" style="width:${startPct}%"></div>
      </div>
      <img id="win-unlock-ico" class="result-unlock-ico" src="./assets/ui/${nextUnlock.art}.webp" alt="${nextUnlock.title}">
    </div>` : `<p class="result-streak">Win streak <b>×${winStreak}</b></p>`;
  const x2Html = reward.totalAward > 0
    ? `<button id="m-x2" class="sd-btn sd-btn-orange result-x2" type="button"><span class="x2-badge">▶</span> X2 <img class="x2-coin" src="./assets/ui/combo-coins.webp" alt=""></button>`
    : '';
  const initialPurse = comboCoins > 0 ? Math.max(0, reward.totalAward - comboCoins) : 0;
  return `<section class="result-stage">
    <div class="result-confetti" aria-hidden="true">${flakes}</div>
    <h2><img src="./assets/ui/victory-title.webp" alt="VICTORY!"></h2>
    <div id="win-combo-box" class="result-combo ${comboCoins > 0 ? 'combo-pending' : ''}"><span class="result-combo-lbl">${comboTitle}</span><img src="./assets/ui/combo-coins.webp" alt=""><strong>${comboDisplay}</strong></div>
    <div id="win-purse-box" class="result-purse"><img src="./assets/ui/award-coins.webp" alt=""><strong id="win-coin-val">+${initialPurse}</strong></div>
    ${unlockHtml}
    <div class="result-actions">${x2Html}<button id="m-next" class="sd-btn sd-btn-green">Continue</button></div>
  </section>`;
}

/**
 * Exact Snacky Dash Prefab #31231 Win timeline:
 *  - Base coin count-up immediately on show
 *  - If comboCoins > 0: 0.75s wait -> 0.35s scale-in -> 0.45s hold -> 0.50s coin flight (~2.05s landing)
 *    -> 0.45s coin merge + 0.40s FX pulse + haptic/coin SFX
 *  - Feature progress bar runs independently: 1.50s delay -> 0.75s smooth fill -> 0.60s icon punch
 *  - Returns `{ snapAndStop() }` for Early Continue (`0x1bedc58`) so callbacks never double-award.
 */
export function animateWinPopup(targetAward, sound, { comboCoins = 0, nextUnlock = null } = {}) {
  const el = document.getElementById('win-coin-val');
  const comboEl = document.getElementById('win-combo-box');
  const purseEl = document.getElementById('win-purse-box');
  const fillEl = document.getElementById('win-unlock-fill');
  const icoEl = document.getElementById('win-unlock-ico');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let stopped = false;
  const timers = [];
  const rafs = [];
  const flyingNodes = [];

  const later = (ms, fn) => {
    const id = setTimeout(() => { if (!stopped) fn(); }, ms);
    timers.push(id);
    return id;
  };

  function countTo(fromVal, toVal, durMs) {
    if (!el || !el.isConnected) return;
    if (reduced || durMs <= 0) { el.textContent = `+${toVal}`; return; }
    const start = performance.now();
    let lastTick = 0;
    function step(now) {
      if (stopped || !el.isConnected) return;
      const t = Math.min(1, (now - start) / durMs);
      const ease = 1 - Math.pow(1 - t, 3);
      el.textContent = `+${Math.round(fromVal + (toVal - fromVal) * ease)}`;
      if (sound && now - lastTick > 95 && t < 0.95) {
        lastTick = now;
        sound.cue('coin');
      }
      if (t < 1) rafs.push(requestAnimationFrame(step));
    }
    rafs.push(requestAnimationFrame(step));
  }

  function snapAndStop() {
    if (stopped) return;
    stopped = true;
    for (const id of timers) clearTimeout(id);
    for (const id of rafs) cancelAnimationFrame(id);
    for (const n of flyingNodes) n.remove();
    if (el && el.isConnected) el.textContent = `+${targetAward}`;
    if (comboEl && comboEl.isConnected) comboEl.classList.remove('combo-pending', 'combo-scale-in');
    if (fillEl && fillEl.isConnected && fillEl.dataset.targetPct) {
      fillEl.style.width = `${fillEl.dataset.targetPct}%`;
    }
  }

  if (reduced) {
    snapAndStop();
    return { snapAndStop };
  }

  const baseAward = comboCoins > 0 ? Math.max(0, targetAward - comboCoins) : targetAward;
  countTo(0, baseAward, 560);

  // Combo merge sequence (0.75s -> 0.35s scale -> 0.45s hold -> 0.50s flight -> 0.45s merge + 0.40s pulse)
  if (comboCoins > 0 && comboEl && purseEl) {
    later(750, () => {
      if (!comboEl.isConnected) return;
      comboEl.classList.remove('combo-pending');
      comboEl.classList.add('combo-scale-in');
      sound?.cue('combo', 2);
    });
    later(750 + 350 + 450, () => {
      if (!comboEl.isConnected || !purseEl.isConnected) return;
      const stage = comboEl.closest('.result-stage');
      if (!stage) return;
      const sb = stage.getBoundingClientRect();
      const cb = comboEl.getBoundingClientRect();
      const pb = purseEl.getBoundingClientRect();
      const sx = cb.left - sb.left + cb.width * 0.5;
      const sy = cb.top - sb.top + cb.height * 0.5;
      const ex = pb.left - sb.left + pb.width * 0.5;
      const ey = pb.top - sb.top + pb.height * 0.45;
      const burstCount = Math.min(6, Math.max(3, Math.ceil(comboCoins / 2)));
      for (let i = 0; i < burstCount; i++) {
        const coin = document.createElement('img');
        coin.className = 'win-combo-fly';
        coin.alt = '';
        coin.src = './assets/ui/wallet-coin.webp';
        coin.style.left = `${sx}px`;
        coin.style.top = `${sy}px`;
        stage.append(coin);
        flyingNodes.push(coin);
        const arcX = (i - (burstCount - 1) * 0.5) * 18;
        const a = coin.animate([
          { transform: 'translate(-50%, -50%) scale(0.65)', opacity: 0.95 },
          { transform: `translate(${(ex - sx) * 0.45 + arcX}px, ${(ey - sy) * 0.45 - 26}px) scale(1.18)`, opacity: 1, offset: 0.48 },
          { transform: `translate(${ex - sx}px, ${ey - sy}px) scale(0.55)`, opacity: 0.15 }
        ], { duration: 500, delay: i * 36, easing: 'cubic-bezier(0.22, 0.8, 0.36, 1)' });
        a.onfinish = () => coin.remove();
      }
    });
    // Landing (~2.05s): merge coin count (0.45s) + FX pulse (0.40s) + haptic
    later(2050, () => {
      if (!purseEl.isConnected) return;
      purseEl.classList.remove('win-purse-pulse');
      void purseEl.offsetWidth;
      purseEl.classList.add('win-purse-pulse');
      sound?.cue('coin');
      sound?.vibrate(18);
      countTo(baseAward, targetAward, 450);
    });
  }

  // Independent Feature Progress bar (1.50s delay -> 0.75s fill -> 0.60s icon punch)
  if (nextUnlock && fillEl && fillEl.dataset.targetPct) {
    later(1500, () => {
      if (!fillEl.isConnected) return;
      fillEl.style.width = `${fillEl.dataset.targetPct}%`;
    });
    later(1500 + 620, () => {
      if (!icoEl || !icoEl.isConnected) return;
      icoEl.classList.remove('win-ico-punch');
      void icoEl.offsetWidth;
      icoEl.classList.add('win-ico-punch');
    });
  }

  return { snapAndStop };
}

/** Lose / Rescue Dialog (Snacky Dash No Way OUT! — SHORTEN THE TAIL TO KEEP PLAYING! + Hold To See The Board!) */
export function buildLosePopupHtml({ isLoop, canSnip = true, canUndo = true, tail = [], coins = 0, lives = 0, rescueCost = 100, cutFrom = 3 }) {
  // Read outward from the nearest segment up & around the bend, matching l6_06.jpg / 02_Lose_Rescue.webp!
  const cells = [[1,3],[1,2],[1,1],[2,1],[3,1],[4,1],[5,1],[6,1],[7,1],[8,1]];
  const shown = tail.length ? tail.slice(0, cells.length) : [{ kind: '' }, { kind: '' }, { kind: '' }, { kind: '' }];
  const cutIdx = Math.min(Math.max(2, cutFrom), Math.max(2, shown.length - 4));
  const segments = shown.map((segment, i) => {
    const kind = 'abcdefg'.indexOf(segment.kind);
    const [column, row] = cells[i];
    const isCut = shown.length > 2 && i >= cutIdx;
    return `<i class="${isCut ? 'is-cut' : ''}" style="grid-area:${row}/${column}">${kind < 0 ? '' : `<span style="background-position:${kind * 100 / 6}% center"></span>`}</i>`;
  }).join('');
  const wallet = `<div class="rescue-wallet"><span><img src="./assets/ui/wallet-coin.webp" alt="Coins">${coins}</span><span><img src="./assets/ui/wallet-life.webp" alt="Lives">${lives}</span></div>`;
  const useSnip = canSnip && !isLoop;
  const canRescue = useSnip || canUndo;
  const primaryLabel = useSnip ? 'SNIP TAIL!' : 'PLAY ON';
  const freeLabel = useSnip ? 'FREE · SNIP TAIL' : 'FREE · UNDO MOVE';
  const actionsHtml = canRescue
    ? `<div class="rescue-cta-stack">
        <button id="m-revive-coins" class="sd-btn sd-btn-green rescue-coin-btn" type="button">
          ${useSnip ? '✂️' : UNDO_ARROW_SVG}<span>${primaryLabel}</span><span class="rescue-price"><img src="./assets/ui/wallet-coin.webp" alt="">${rescueCost}</span>
        </button>
        <button id="m-revive" class="sd-btn sd-btn-blue rescue-ad-btn" type="button">
          <span class="rescue-ad-badge">▶</span><span>${freeLabel}</span>
        </button>
      </div>`
    : `<button id="m-give-up" class="sd-btn sd-btn-orange" type="button">GIVE UP</button>`;
  const subtitleHtml = useSnip
    ? `<p class="rescue-shorten-line"><b>SHORTEN THE TAIL</b> TO KEEP PLAYING!</p>`
    : `<p class="sd-subtitle">${isLoop ? 'This path circles back on itself.' : 'Your tail is blocking the path.'}</p>`;
  return wallet + buildDialogHtml({
    title: isLoop ? 'ROUND AGAIN!' : 'NO WAY OUT!',
    closeId: 'm-home-x',
    bodyHtml: `<div class="rescue-diagram" aria-hidden="true">${segments}<img class="rescue-head" src="./assets/ui/dizzy.webp" alt=""></div>
      ${subtitleHtml}
      <p class="rescue-hint">Keep your life &amp; win streak!</p>`,
    actionsHtml
  });
}

/** Cream & Gold Player Profile Popup (C1, C2, E14, E15) */
export function buildProfileModalHtml({ avatarId = 5, playerName = 'PLAYER2660' }) {
  const activeId = Number.isInteger(avatarId) && avatarId >= 0 && avatarId < PROFILE_AVATAR_COUNT ? avatarId : 5;
  const cells = Array.from({ length: PROFILE_AVATAR_COUNT }, (_, i) => `
    <button type="button" class="profile-avatar-cell${i === activeId ? ' is-selected' : ''}" data-avatar="${i}" aria-label="Avatar ${i + 1}" aria-pressed="${i === activeId ? 'true' : 'false'}">
      <span class="profile-avatar-inner">
        <img src="${getAvatarSrc(i)}" alt="Snake avatar ${i + 1}">
      </span>
    </button>
  `).join('');
  const invalid = String(playerName ?? '').trim().slice(0, 24).trim().length < 2;
  return `
    <div class="sd-profile-card">
      <div class="sd-profile-plank">
        ${PROFILE_PLANK_SVG}
        <i class="profile-rivet profile-rivet-l" aria-hidden="true"></i>
        <span>PLAYER PROFILE</span>
        <i class="profile-rivet profile-rivet-r" aria-hidden="true"></i>
      </div>
      <button id="m-close" class="sd-profile-x" type="button" aria-label="Close">X</button>
      <div class="sd-profile-body">
        <div class="profile-grid-frame">
          <div id="profile-avatar-grid" class="profile-avatar-grid" role="group" aria-label="Select avatar">
            ${cells}
          </div>
          <div id="profile-grid-fade" class="profile-grid-fade" aria-hidden="true"></div>
        </div>
        <div class="profile-name-block">
          <label class="profile-name-lbl" for="profile-name">NAME</label>
          <input id="profile-name" class="profile-name-input" type="text" value="${escapeAttr(playerName)}" placeholder="ENTER NAME" maxlength="24" autocomplete="nickname" enterkeyhint="done">
          <p id="profile-name-error" class="profile-name-error" role="alert" ${invalid ? '' : 'hidden'}>NAME MUST BE AT LEAST 2 CHARACTERS</p>
        </div>
        <button id="profile-done" class="profile-confirm-btn" type="button" ${invalid ? 'disabled' : ''}>CONFIRM</button>
      </div>
    </div>
  `;
}

/** Full-Screen Cobalt Blue Settings (Home & In-Game, C3, C4, E16) */
export function buildSettingsModalHtml({ inGame = false, musicOn = true, hapticsOn = true, soundOn = true, language = 'ENGLISH' }) {
  return `
    <div class="sd-settings">
      <header class="sd-settings-head">
        <h3 class="sd-settings-title">SETTINGS</h3>
        <button id="m-close" class="sd-settings-x" type="button" aria-label="Close">${SETTINGS_X_SVG}</button>
      </header>
      <div class="sd-settings-body">
        <div class="sd-toggle-box">
          <button id="s-mus" class="sd-toggle-item" type="button" aria-pressed="${musicOn ? 'true' : 'false'}">
            <span class="sd-toggle-lbl">MUSIC</span>
            <span class="sd-toggle-orb${musicOn ? '' : ' off'}">${SETTINGS_TOGGLE_SVGS.music}</span>
          </button>
          <button id="s-hap" class="sd-toggle-item" type="button" aria-pressed="${hapticsOn ? 'true' : 'false'}">
            <span class="sd-toggle-lbl">HAPTICS</span>
            <span class="sd-toggle-orb${hapticsOn ? '' : ' off'}">${SETTINGS_TOGGLE_SVGS.haptics}</span>
          </button>
          <button id="s-snd" class="sd-toggle-item" type="button" aria-pressed="${soundOn ? 'true' : 'false'}">
            <span class="sd-toggle-lbl">SOUND</span>
            <span class="sd-toggle-orb${soundOn ? '' : ' off'}">${SETTINGS_TOGGLE_SVGS.sound}</span>
          </button>
        </div>

        <div class="sd-lang-bar" role="group" aria-label="Language">
          <button id="s-lang-prev" class="sd-lang-arrow" type="button" aria-label="Previous language">${SETTINGS_ARROW_SVG.left}</button>
          <span id="s-lang-val" class="sd-lang-val">${escapeAttr(language)}</span>
          <button id="s-lang-next" class="sd-lang-arrow" type="button" aria-label="Next language">${SETTINGS_ARROW_SVG.right}</button>
        </div>

        <div class="sd-settings-pills">
          <button id="s-cloud" class="sd-set-pill sd-set-pill-orange" type="button">
            <span class="sd-set-pill-ico">${SETTINGS_PILL_SVGS.save}</span>
            <span class="sd-set-pill-lbl">SAVE PROGRESS</span>
          </button>
          <button id="s-help" class="sd-set-pill sd-set-pill-green" type="button">
            <span class="sd-set-pill-ico">${SETTINGS_PILL_SVGS.help}</span>
            <span class="sd-set-pill-lbl">HELP &amp; SUPPORT</span>
          </button>
          ${inGame ? `
          <button id="m-home" class="sd-set-pill sd-set-pill-blue" type="button">
            <span class="sd-set-pill-ico">${SETTINGS_PILL_SVGS.home}</span>
            <span class="sd-set-pill-lbl">BACK TO HOME</span>
          </button>` : ''}
        </div>

        <footer class="sd-settings-foot">
          <button id="s-terms" class="sd-settings-terms" type="button">TERMS &amp; PRIVACY</button>
        </footer>
      </div>
    </div>
  `;
}

/** Help & Support Modal (safe access to Restart, Fullscreen, 517-Tracks Atlas, Board Theme & Reset Progress) */
export function buildHelpSupportModalHtml({ inGame = false, isNight = false, playerName = 'PLAYER2660', currentLevel = 1, fullscreenLabel = '' }) {
  return buildDialogHtml({
    title: 'HELP & SUPPORT',
    closeId: 'm-close',
    bodyHtml: `
      <p class="sd-subtitle">Player <b>${escapeAttr(playerName)}</b> · Level <b>${currentLevel}</b></p>
      <p class="sd-subtitle" style="font-size:12px;opacity:0.86">Your campaign, coins, boosters and avatar are saved locally on this device.</p>
      <div class="sd-help-tools">
        ${inGame ? `<button id="h-restart" class="sd-btn sd-btn-orange" type="button">↺ RESTART LEVEL</button>` : ''}
        ${fullscreenLabel ? `<button id="h-fullscreen" class="sd-btn sd-btn-blue" type="button">${fullscreenLabel}</button>` : ''}
        <button id="h-atlas" class="sd-btn sd-btn-blue" type="button">517 TRACKS ATLAS</button>
        <button id="h-night" class="sd-btn sd-btn-cream" type="button">${isNight ? '🌙 BOARD THEME: TWILIGHT' : '☀ BOARD THEME: DAYLIGHT'}</button>
        <button id="h-reset" class="sd-btn sd-btn-orange" type="button">↺ RESET PROGRESS</button>
      </div>
    `,
    actionsHtml: `<button id="h-back" class="sd-btn sd-btn-green" type="button">BACK</button>`
  });
}

/** Terms & Privacy Modal */
export function buildTermsPrivacyModalHtml() {
  return buildDialogHtml({
    title: 'TERMS & PRIVACY',
    closeId: 'm-close',
    bodyHtml: `
      <p class="sd-subtitle"><b>Snacky Dash H5</b> stores your player name, selected avatar, level progress and settings locally in your browser.</p>
      <p class="sd-subtitle" style="font-size:12px;opacity:0.86">No personal data is uploaded or shared externally. You can clear saved progress anytime from Help &amp; Support.</p>
    `,
    actionsHtml: `<button id="t-back" class="sd-btn sd-btn-green" type="button">OK</button>`
  });
}

/** Post-Victory UNLOCKED! Mechanic/Booster Celebration Overlay (Video B 128s/400s + ingredient.webp) */
export function buildUnlockPopupHtml({ title, art, body, isBooster = false }) {
  const flakes = Array.from({ length: 24 }, (_, i) =>
    `<i style="--x:${(i * 41) % 100}%;--delay:${(i % 6) * 65}ms;--hue:${(i * 47) % 360}"></i>`).join('');
  return `<section class="unlock-stage ${isBooster ? 'unlock-booster' : ''}">
    <div class="result-confetti" aria-hidden="true">${flakes}</div>
    <h2 class="unlock-heading">UNLOCKED!</h2>
    <div class="unlock-showcase">
      <div class="unlock-rays" aria-hidden="true"></div>
      <img class="unlock-art" src="./assets/ui/${art}.webp" alt="${title}">
    </div>
    <div class="unlock-ribbon">${title}!</div>
    <p class="unlock-copy">${body}</p>
    <button id="m-unlock-go" class="sd-btn sd-btn-green unlock-cta" type="button">CONTINUE</button>
  </section>`;
}

/** Multi-pointed scalloped starburst badge SVG for Starter Pack (75% MORE) & No Ads Pack (300% VALUE) */
function buildStarburstSvg(gradId, topColor, botColor, strokeColor) {
  return `<svg class="promo-burst-svg" viewBox="0 0 120 120" aria-hidden="true">
    <defs>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${topColor}"/>
        <stop offset="100%" stop-color="${botColor}"/>
      </linearGradient>
    </defs>
    <polygon points="60,4 72,17 89,11 94,28 112,30 107,47 118,60 107,73 112,90 94,92 89,109 72,103 60,116 48,103 31,109 26,92 8,90 13,73 2,60 13,47 8,30 26,28 31,11 48,17"
      fill="url(#${gradId})" stroke="${strokeColor}" stroke-width="3.2" stroke-linejoin="round"/>
  </svg>`;
}

/** Playful skewed purple outer frame SVG matching C5 Starter Pack & C6 No Ads Pack */
const PROMO_FRAME_SPARKLES = `
  <i class="promo-mote m1" aria-hidden="true"></i>
  <i class="promo-mote m2" aria-hidden="true"></i>
  <i class="promo-mote m3" aria-hidden="true"></i>
  <i class="promo-mote m4" aria-hidden="true"></i>
  <i class="promo-mote m5" aria-hidden="true"></i>
  <i class="promo-mote m6" aria-hidden="true"></i>
`;

const PROMO_TIMER_CLOCK_SVG = `<svg viewBox="0 0 36 36" aria-hidden="true">
  <rect x="2" y="2" width="32" height="32" rx="7" fill="#ffffff" stroke="#e4d6fb" stroke-width="2"/>
  <circle cx="18" cy="18" r="11" fill="#e9dffb"/>
  <path d="M18 18 L18 9 A9 9 0 0 1 26.2 21.6 Z" fill="#6b38d9"/>
  <circle cx="18" cy="18" r="2.2" fill="#4e1ea8"/>
</svg>`;

function buildPopupBoostersGrid() {
  return `<div class="promo-boost-grid">
    <div class="promo-boost-cell"><img src="./assets/ui/tunnel.webp" alt="Shovel"><b>X1</b></div>
    <div class="promo-boost-cell"><img class="shop-ico-undo" src="./assets/ui/undo.webp" alt="Undo"><b>X1</b></div>
    <div class="promo-boost-cell"><img src="./assets/ui/magnet.webp" alt="Magnet"><b>X1</b></div>
    <div class="promo-boost-cell"><img src="./assets/ui/cannon.webp" alt="Boomerang"><b>X1</b></div>
  </div>`;
}

/** Starter Pack Popup (C5 — 24_popup_starter_pack.png 1:1 parity) */
export function buildOfferModalHtml({ timerText = '08:43:21', bought = false, priceLabel = '4,99 US$' } = {}) {
  return `<div class="sd-offer-card sd-promo-card sd-promo-starter">
    ${PROMO_FRAME_SPARKLES}
    <div class="sd-profile-plank sd-promo-plank">
      ${PROFILE_PLANK_SVG}
      <i class="profile-rivet profile-rivet-l" aria-hidden="true"></i>
      <span>STARTER PACK</span>
      <i class="profile-rivet profile-rivet-r" aria-hidden="true"></i>
    </div>
    <button id="m-close" class="sd-profile-x sd-promo-x" type="button" aria-label="Close">X</button>
    <div class="sd-promo-inner">
      <div class="sd-promo-timer" aria-label="Offer countdown">
        <span class="sd-promo-timer-ico">${PROMO_TIMER_CLOCK_SVG}</span>
        <span id="offer-popup-timer" class="sd-promo-timer-val">${escapeAttr(timerText)}</span>
      </div>
      <div class="sd-promo-hero sd-promo-hero-starter">
        <img src="./assets/ui/popup/starter.webp" alt="Starter Pack">
      </div>
      <div class="sd-promo-loot-box">
        <div class="promo-burst promo-burst-more" aria-hidden="true">
          ${buildStarburstSvg('sbMore', '#ff4757', '#d81b2c', '#ff9ba3')}
          <span class="promo-burst-txt"><em>75%</em><small>MORE</small></span>
        </div>
        <div class="sd-promo-tray cols-3">
          <div class="promo-col promo-col-coins">
            <img class="promo-coin-art" src="./assets/ui/shop/coins-3500-popup.webp" alt="3500 Coins">
            <b class="promo-qty promo-qty-lg">3500</b>
          </div>
          <div class="promo-col promo-col-inset">
            ${buildPopupBoostersGrid()}
          </div>
          <div class="promo-col promo-col-inset promo-col-life">
            <img class="promo-life-art" src="./assets/ui/shop/heart-inf.webp" alt="1 Hour Unlimited Lives">
            <b class="promo-qty promo-qty-sm">1H</b>
          </div>
        </div>
        <div class="sd-promo-footer">
          <button id="m-buy-bundle" class="sd-promo-cta" type="button" data-pack="starter_pack" ${bought ? 'disabled' : ''}>
            ${bought ? '✓ CLAIMED!' : escapeAttr(priceLabel)}
          </button>
        </div>
      </div>
    </div>
  </div>`;
}

/** No Ads Pack Popup (C6 — 25_popup_no_ads_pack.png 1:1 parity) */
export function buildNoAdsModalHtml({ bought = false, priceLabel = '9,99 US$' } = {}) {
  return `<div class="sd-offer-card sd-promo-card sd-promo-noads">
    ${PROMO_FRAME_SPARKLES}
    <div class="sd-profile-plank sd-promo-plank">
      ${PROFILE_PLANK_SVG}
      <i class="profile-rivet profile-rivet-l" aria-hidden="true"></i>
      <span>NO ADS PACK</span>
      <i class="profile-rivet profile-rivet-r" aria-hidden="true"></i>
    </div>
    <button id="m-close" class="sd-profile-x sd-promo-x" type="button" aria-label="Close">X</button>
    <div class="sd-promo-inner">
      <div class="sd-promo-hero sd-promo-hero-noads">
        <img src="./assets/ui/popup/no-ads.webp" alt="No Ads Pack">
      </div>
      <div class="sd-promo-loot-box">
        <div class="sd-promo-tray cols-4">
          <div class="promo-col promo-col-coins">
            <img class="promo-coin-art" src="./assets/ui/shop/coins-3500-popup.webp" alt="3500 Coins">
            <b class="promo-qty promo-qty-lg">3500</b>
          </div>
          <div class="promo-col promo-col-inset promo-col-noads">
            <img class="promo-noads-art" src="./assets/ui/popup/noads-icon.webp" alt="No Ads">
          </div>
          <div class="promo-col promo-col-inset">
            ${buildPopupBoostersGrid()}
          </div>
          <div class="promo-col promo-col-inset promo-col-life">
            <img class="promo-life-art" src="./assets/ui/shop/heart-inf.webp" alt="1 Hour Unlimited Lives">
            <b class="promo-qty promo-qty-sm">1H</b>
          </div>
        </div>
        <div class="sd-promo-footer">
          <div class="promo-burst promo-burst-value" aria-hidden="true">
            ${buildStarburstSvg('sbVal', '#ff3b6b', '#d90f3b', '#ff9ab4')}
            <span class="promo-burst-txt"><em>300%</em><small>VALUE</small></span>
          </div>
          <button id="m-buy-noads" class="sd-promo-cta" type="button" data-pack="no_ads_pack" ${bought ? 'disabled' : ''}>
            ${bought ? '✓ OWNED!' : escapeAttr(priceLabel)}
          </button>
        </div>
      </div>
    </div>
  </div>`;
}

function buildShopBoosterQuad() {
  return `<div class="shop-boost-quad">
    <img src="./assets/ui/tunnel.webp" alt="Shovel">
    <img src="./assets/ui/cannon.webp" alt="Boomerang">
    <img class="shop-ico-undo" src="./assets/ui/undo.webp" alt="Undo">
    <img src="./assets/ui/magnet.webp" alt="Magnet">
  </div>`;
}

/** Full Storefront Shop (D1-D3 & XL Pack — Home Screen + In-Game Modal) */
export function buildShopModalHtml({
  coins = 120,
  stock = {},
  freeReady = false,
  boosterOrder = [],
  catalog = {},
  inGame = false,
  starterBought = false,
  noAdsBought = false
} = {}) {
  const inGameBoostersHtml = inGame && boosterOrder.length ? `
    <div class="shop-ribbon ribbon-blue"><span>Boosters</span></div>
    <div class="shop-ingame-boosters">
      ${boosterOrder.map(id => {
        const b = catalog[id];
        if (!b) return '';
        const owned = stock[id] || 0;
        return `<div class="shop-ig-card">
          <div class="shop-ig-top">
            <img class="${id === 'undo' ? 'shop-ico-undo' : ''}" src="./assets/ui/${id}.webp" alt="${escapeAttr(b.label)}">
            <span class="shop-ig-owned">×${owned}</span>
          </div>
          <b class="shop-ig-name">${escapeAttr(b.label)}</b>
          <button class="shop-price-btn shop-ig-buy" type="button" data-buy="${id}">
            <img src="./assets/ui/wallet-coin.webp" alt=""><span>${b.price}</span>
          </button>
        </div>`;
      }).join('')}
    </div>
    ${freeReady ? `<button id="m-free" class="shop-price-btn shop-free-gift-btn" type="button">🎁 FREE GIFT (+75 Coins &amp; 1× Undo)</button>` : ''}
  ` : '';

  const bundles = [
    { id: 'bundle_small', name: 'Small Pack', coins: '3000', boosters: null, life: '30m', price: '5,99 US$', art: 'pack-small' },
    { id: 'bundle_medium', name: 'Medium Pack', coins: '8000', boosters: 'x1', life: '2h', price: '12,99 US$', art: 'pack-medium' },
    { id: 'bundle_large', name: 'Large Pack', coins: '20000', boosters: 'x4', life: '4h', price: '24,99 US$', art: 'pack-large' },
    { id: 'bundle_xl', name: 'XL Pack', coins: '40000', boosters: 'x8', life: '8h', price: '49,99 US$', art: 'pack-xl' },
    { id: 'bundle_xxl', name: 'XXL Pack', coins: '100000', boosters: 'x12', life: '12h', price: '99,99 US$', art: 'pack-xxl' }
  ];

  const bundlesHtml = bundles.map(b => `
    <article class="shop-card shop-card-bundle${b.boosters ? '' : ' shop-card-small'}" data-shop-card="${b.id}">
      <div class="shop-card-top shop-bundle-top${b.boosters ? ' cols-3' : ' cols-2'}">
        <div class="shop-reward-hero">
          <img class="shop-pack-art" src="./assets/ui/shop/${b.art}.webp" alt="${b.name}">
          <b class="shop-coin-amt">${b.coins}</b>
        </div>
        ${b.boosters ? `
          <div class="shop-reward-box">
            <div class="shop-reward-main">${buildShopBoosterQuad()}</div>
            <div class="shop-reward-strip"><b>${b.boosters}</b></div>
          </div>` : ''}
        <div class="shop-reward-box${b.boosters ? '' : ' shop-reward-box-wide'}">
          <div class="shop-reward-main"><img class="shop-heart-art" src="./assets/ui/shop/heart-inf.webp" alt="Unlimited lives"></div>
          <div class="shop-reward-strip"><b>${b.life}</b></div>
        </div>
      </div>
      <div class="shop-card-foot shop-foot-purple">
        <span class="shop-pack-name">${b.name}</span>
        <button class="shop-price-btn" type="button" data-pack="${b.id}">${b.price}</button>
      </div>
    </article>
  `).join('');

  const coinTiers = [
    { id: 'coins_1000', amount: '1000', price: '1,99 US$', art: 'coins-1000' },
    { id: 'coins_5000', amount: '5000', price: '7,99 US$', art: 'coins-5000' },
    { id: 'coins_10000', amount: '10000', price: '14,99 US$', art: 'coins-10000' },
    { id: 'coins_25000', amount: '25000', price: '29,99 US$', art: 'coins-25000' },
    { id: 'coins_50000', amount: '50000', price: '54,99 US$', art: 'coins-50000' },
    { id: 'coins_100000', amount: '100000', price: '99,99 US$', art: 'coins-100000' }
  ];

  const coinsGridHtml = coinTiers.map(c => `
    <article class="shop-coin-card" data-shop-card="${c.id}">
      <div class="shop-coin-top">
        <div class="shop-coin-inset">
          <img class="shop-coin-pile" src="./assets/ui/shop/${c.art}.webp" alt="${c.amount} Coins">
          <b class="shop-coin-num">${c.amount}</b>
        </div>
      </div>
      <div class="shop-coin-foot">
        <button class="shop-price-btn shop-price-sm" type="button" data-pack="${c.id}">${c.price}</button>
      </div>
    </article>
  `).join('');

  return `<div class="sd-shop-shell${inGame ? ' is-ingame' : ''}">
    <header class="sd-shop-head">
      <div class="shop-wallet-pill" aria-label="Coins balance">
        <img class="shop-wallet-coin" src="./assets/ui/shop/shop-coin.webp" alt="">
        <b id="shop-coins-val">${coins}</b>
      </div>
      <h3 class="sd-shop-title">Shop</h3>
      ${inGame ? `<button id="m-close" class="sd-profile-x sd-shop-close" type="button" aria-label="Close">X</button>` : `<span class="shop-head-spacer" aria-hidden="true"></span>`}
    </header>
    <div id="shop-scroll-body" class="sd-shop-body">
      <div class="shop-zone shop-zone-dark">
        ${inGameBoostersHtml}
        <div id="shop-sec-special" class="shop-ribbon ribbon-red"><span>Special Offers</span></div>

        <article class="shop-noads-bar" data-shop-card="no_ads">
          <div class="shop-noads-left">
            <img class="shop-noads-ico" src="./assets/ui/popup/noads-icon.webp" alt="No Ads">
            <span class="shop-pack-name">No Ads</span>
          </div>
          <button class="shop-price-btn" type="button" data-pack="no_ads" ${noAdsBought ? 'disabled' : ''}>${noAdsBought ? '✓ OWNED' : '7,99 US$'}</button>
        </article>

        <article class="shop-card shop-card-special" data-shop-card="starter_pack">
          <div class="shop-card-top shop-special-top cols-3">
            <div class="shop-reward-hero">
              <img class="shop-pack-art shop-starter-art" src="./assets/ui/shop/pack-starter.webp" alt="3500 Coins">
              <b class="shop-coin-amt">3500</b>
            </div>
            <div class="shop-reward-box shop-box-warm">
              <div class="shop-reward-main">${buildShopBoosterQuad()}</div>
              <div class="shop-reward-strip shop-strip-warm"><b>x1</b></div>
            </div>
            <div class="shop-reward-box shop-box-warm">
              <div class="shop-reward-main"><img class="shop-heart-art" src="./assets/ui/shop/heart-inf.webp" alt="1 hour unlimited lives"></div>
              <div class="shop-reward-strip shop-strip-warm"><b>1h</b></div>
            </div>
          </div>
          <div class="shop-card-foot shop-foot-red">
            <span class="shop-pack-name">Starter Pack</span>
            <button class="shop-price-btn" type="button" data-pack="starter_pack" ${starterBought ? 'disabled' : ''}>${starterBought ? '✓ OWNED' : '4,99 US$'}</button>
          </div>
        </article>

        <article class="shop-card shop-card-special" data-shop-card="no_ads_pack">
          <div class="shop-card-top shop-special-top cols-4">
            <div class="shop-reward-hero">
              <img class="shop-pack-art shop-starter-art" src="./assets/ui/shop/pack-starter.webp" alt="3500 Coins">
              <b class="shop-coin-amt">3500</b>
            </div>
            <div class="shop-reward-box shop-box-warm">
              <div class="shop-reward-main"><img class="shop-noads-mini" src="./assets/ui/popup/noads-icon.webp" alt="No Ads"></div>
              <div class="shop-reward-strip shop-strip-warm"><b>x1</b></div>
            </div>
            <div class="shop-reward-box shop-box-warm">
              <div class="shop-reward-main">${buildShopBoosterQuad()}</div>
              <div class="shop-reward-strip shop-strip-warm"><b>x1</b></div>
            </div>
            <div class="shop-reward-box shop-box-warm">
              <div class="shop-reward-main"><img class="shop-heart-art" src="./assets/ui/shop/heart-inf.webp" alt="1 hour unlimited lives"></div>
              <div class="shop-reward-strip shop-strip-warm"><b>1h</b></div>
            </div>
          </div>
          <div class="shop-card-foot shop-foot-red">
            <span class="shop-pack-name">No Ads Pack</span>
            <button class="shop-price-btn" type="button" data-pack="no_ads_pack" ${noAdsBought ? 'disabled' : ''}>${noAdsBought ? '✓ OWNED' : '9,99 US$'}</button>
          </div>
        </article>

        <div id="shop-sec-bundles" class="shop-ribbon ribbon-purple"><span>Bundles</span></div>
        ${bundlesHtml}
      </div>

      <div class="shop-zone shop-zone-brown">
        <div id="shop-sec-coins" class="shop-ribbon ribbon-orange"><span>Coins</span></div>
        <div class="shop-coins-grid">
          ${coinsGridHtml}
        </div>
        <button id="m-shop-restore" class="shop-restore-btn" type="button">RESTORE PURCHASES</button>
      </div>
    </div>
  </div>`;
}

/** H5 Demo Sandbox Purchase Confirmation Dialog */
export function buildDemoPurchaseModalHtml(pack) {
  const perks = [];
  if (pack.coins > 0) perks.push(`🪙 +${pack.coins.toLocaleString('en-US')} Coins`);
  if (pack.noAds) perks.push('🚫 No Ads Enabled');
  if (pack.boostersEach > 0) perks.push(`⚡ +${pack.boostersEach}× All 4 Boosters`);
  if (pack.unlimitedMinutes > 0) {
    const dur = pack.lifeLabel || `${pack.unlimitedMinutes}m`;
    perks.push(`❤️ ∞ ${dur} Unlimited Lives`);
  }
  return buildDialogHtml({
    title: 'DEMO STORE',
    closeId: 'm-close',
    bodyHtml: `
      <p class="sd-subtitle"><b>${escapeAttr(pack.name)}</b> · ${escapeAttr(pack.priceLabel)}</p>
      <div class="demo-pack-perks">${perks.map(p => `<span>${p}</span>`).join('')}</div>
      <p class="sd-subtitle" style="font-size:12px;opacity:0.84;margin-top:8px">H5 Sandbox Preview — grants rewards immediately with no real charge.</p>
    `,
    actionsHtml: `
      <div class="sd-actions-row">
        <button id="m-demo-cancel" class="sd-btn sd-btn-orange" type="button">CANCEL</button>
        <button id="m-demo-confirm" class="sd-btn sd-btn-green" type="button">CLAIM DEMO</button>
      </div>`
  });
}

/** Lives Refill Dialog (Snacky Dash life.webp style!) */
export function buildLivesModalHtml({ lives, maxLives, regenText, coins, unlimitedTime = '' }) {
  const full = lives >= maxLives;
  return buildDialogHtml({
    title: 'LIVES',
    closeId: 'm-close',
    bodyHtml: `
      <span class="life-hero"><img src="./assets/ui/popup/heart-full.webp" alt="Lives"><b>${unlimitedTime ? '∞' : lives}</b></span>
      <p class="sd-subtitle">${unlimitedTime ? `Unlimited lives · <b id="unlimited-clock">${unlimitedTime}</b>` : full ? 'Your lives are completely full!'  : `Next free life in <b>${regenText || '15:00'}</b>`}</p>
    `,
    actionsHtml: full || unlimitedTime
      ? `<button id="m-ok" class="sd-btn sd-btn-green" type="button">READY TO PLAY!</button>`
      : `<div class="sd-actions-row">
          <button id="m-refill-coins" class="sd-btn sd-btn-orange" type="button">🪙 100 REFILL</button>
          <button id="m-refill-free" class="sd-btn sd-btn-green" type="button">FREE REFILL</button>
        </div>`
  });
}
