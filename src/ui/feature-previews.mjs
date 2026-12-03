import { weeklyDay, weeklyEnd, weeklyStatus, missionCount } from '../meta/event-progress.mjs';
import { weeklyDays, weeklyChests } from '../meta/weekly-template.mjs';
import { SVG_ICONS } from './icons.mjs';

const text = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const MISSION_ICONS = {
  0: './assets/ui/weekly/ico-piggy.webp',
  1: './assets/ui/weekly/ico-purse.webp',
  2: './assets/ui/weekly/ico-boosters.webp',
  4: './assets/ui/weekly/ico-magnet.webp',
  5: './assets/ui/cannon.webp',
  6: './assets/ui/tunnel.webp',
  7: './assets/ui/weekly/ico-target.webp',
  8: './assets/ui/weekly/ico-skull.webp',
  9: './assets/ui/weekly/ico-devil.webp',
  10: './assets/ui/weekly/ico-flame.webp',
  11: './assets/ui/weekly/ico-ads.webp',
  12: './assets/ui/weekly/ico-cart.webp',
  13: './assets/ui/weekly/ico-calendar.webp',
  14: './assets/ui/weekly/ico-undo.webp'
};

const CHEST_ASSETS = [
  { id: 150,  src: './assets/ui/weekly/chest-1.webp', label: '150',  grand: false },
  { id: 500,  src: './assets/ui/weekly/chest-2.webp', label: '500',  grand: false },
  { id: 1000, src: './assets/ui/weekly/chest-3.webp', label: '1000', grand: false },
  { id: 2000, src: './assets/ui/weekly/chest-4.webp', label: '2000', grand: true  }
];

const TAB_LOCK_SVG = `<svg class="wk-tab-lock" viewBox="0 0 24 26" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><rect x="3.5" y="10.5" width="17" height="13.5" rx="3.5" fill="currentColor"/><circle cx="12" cy="16.2" r="2.1" fill="#4f3213"/><path d="M10.9 17.4h2.2l.5 3.6h-3.2z" fill="#4f3213"/></svg>`;

const RULES_ARROW_R = `<svg class="wk-rules-arrow wk-rules-arrow-r" viewBox="0 0 88 84" aria-hidden="true">
  <defs><linearGradient id="wkArrR" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffc32c"/><stop offset="55%" stop-color="#ff9416"/><stop offset="100%" stop-color="#ec6908"/></linearGradient></defs>
  <path d="M12 18 C40 12 62 24 63 50 L77 45 L58 76 L34 52 L48 53 C46 34 32 28 12 29 Z" fill="url(#wkArrR)"/>
  <path d="M18 21 C40 17 55 26 57 44" fill="none" stroke="rgba(255,248,200,0.45)" stroke-width="3" stroke-linecap="round"/>
</svg>`;

const RULES_ARROW_L = `<svg class="wk-rules-arrow wk-rules-arrow-l" viewBox="0 0 88 84" aria-hidden="true">
  <defs><linearGradient id="wkArrL" x1="1" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffc32c"/><stop offset="55%" stop-color="#ff9416"/><stop offset="100%" stop-color="#ec6908"/></linearGradient></defs>
  <path d="M76 18 C48 12 26 24 25 50 L11 45 L30 76 L54 52 L40 53 C42 34 56 28 76 29 Z" fill="url(#wkArrL)"/>
  <path d="M70 21 C48 17 33 26 31 44" fill="none" stroke="rgba(255,248,200,0.45)" stroke-width="3" stroke-linecap="round"/>
</svg>`;

export function formatWeeklyDuration(seconds) {
  if (seconds >= 3600 && seconds % 3600 === 0) return `${seconds / 3600}H`;
  return `${Math.round(seconds / 60)}M`;
}

export function formatWeeklyTimer(until, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((until - now) / 1000));
  const days = Math.floor(seconds / 86400);
  const hrs = Math.floor((seconds % 86400) / 3600);
  return `${days}D ${String(hrs).padStart(2, '0')}H`;
}

export function weeklyRewardMeta(name, quantity) {
  switch (name) {
    case 'Energy':        return { src: './assets/ui/weekly/hat.webp',       label: String(quantity), cls: 'is-hat' };
    case 'InfiniteLives':
    case 'InfinityLife':  return { src: './assets/ui/shop/heart-inf.webp',   label: formatWeeklyDuration(quantity), cls: 'is-heart' };
    case 'Coin':          return { src: './assets/ui/shop/coins-1000.webp',  label: String(quantity), cls: 'is-coins' };
    case 'FruitCannon':   return { src: './assets/ui/cannon.webp',           label: `X${quantity}`, cls: 'is-boost' };
    case 'Tunnel':        return { src: './assets/ui/tunnel.webp',           label: `X${quantity}`, cls: 'is-boost' };
    case 'Magnet':        return { src: './assets/ui/weekly/ico-magnet.webp',label: `X${quantity}`, cls: 'is-boost' };
    case 'Undo':          return { src: './assets/ui/weekly/ico-undo.webp',  label: `X${quantity}`, cls: 'is-boost' };
    case 'Shrink':        return { src: './assets/ui/shrink.webp',           label: `X${quantity}`, cls: 'is-boost' };
    case 'Shuffle':       return { src: './assets/ui/shuffle.webp',          label: `X${quantity}`, cls: 'is-boost' };
    default:              return { src: './assets/ui/weekly/hat.webp',       label: String(quantity), cls: '' };
  }
}

function renderRewardTokens(rewards) {
  return rewards.map(([name, qty]) => {
    const m = weeklyRewardMeta(name, qty);
    return `<span class="wk-rew-item ${m.cls}"><img src="${m.src}" alt=""><b>${text(m.label)}</b></span>`;
  }).join('');
}

function computeTrackFillPct(energy) {
  // 5 stops along track: Hat (0%) -> Chest 1 (24%, 150) -> Chest 2 (48%, 500) -> Chest 3 (72%, 1000) -> Chest 4 (96%, 2000)
  const stops = [
    [0, 0],
    [150, 24],
    [500, 48],
    [1000, 72],
    [2000, 96]
  ];
  const e = Math.max(0, Number(energy) || 0);
  if (e <= 0) return 0;
  for (let i = 1; i < stops.length; i++) {
    const [e0, p0] = stops[i - 1];
    const [e1, p1] = stops[i];
    if (e <= e1) return p0 + ((e - e0) / (e1 - e0)) * (p1 - p0);
  }
  return 100;
}

let logoUid = 0;
function renderWeeklyLogoHtml() {
  const uid = ++logoUid;
  return `<div class="wk-logo" aria-label="Weekly Adventure">
    <svg class="wk-logo-svg" viewBox="0 0 380 132" role="img" aria-label="Weekly Adventure">
      <defs>
        <linearGradient id="wkGold${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fff46e"/>
          <stop offset="48%" stop-color="#ffc61c"/>
          <stop offset="100%" stop-color="#ff930c"/>
        </linearGradient>
        <linearGradient id="wkIce${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="52%" stop-color="#cdeeff"/>
          <stop offset="100%" stop-color="#86caff"/>
        </linearGradient>
      </defs>
      <!-- 3D Purple Extrusion Shadow -->
      <g transform="translate(0, 8)">
        <text x="190" y="66" text-anchor="middle" class="wk-svg-top" fill="#3a0d69" stroke="#3a0d69" stroke-width="19" stroke-linejoin="round">WEEKLY</text>
        <text x="190" y="114" text-anchor="middle" class="wk-svg-bot" fill="#3a0d69" stroke="#3a0d69" stroke-width="16" stroke-linejoin="round">ADVENTURE</text>
      </g>
      <!-- Purple Outer Outline -->
      <text x="190" y="66" text-anchor="middle" class="wk-svg-top" fill="#521a8c" stroke="#521a8c" stroke-width="18" stroke-linejoin="round">WEEKLY</text>
      <text x="190" y="114" text-anchor="middle" class="wk-svg-bot" fill="#521a8c" stroke="#521a8c" stroke-width="15" stroke-linejoin="round">ADVENTURE</text>
      <!-- Front Gradient Fill -->
      <text x="190" y="66" text-anchor="middle" class="wk-svg-top" fill="url(#wkGold${uid})">WEEKLY</text>
      <text x="190" y="114" text-anchor="middle" class="wk-svg-bot" fill="url(#wkIce${uid})">ADVENTURE</text>
    </svg>
  </div>`;
}

function renderTooltipHtml(chestEnergy) {
  const chestIdx = weeklyChests.findIndex(c => c.energy === chestEnergy);
  if (chestIdx < 0) return '';
  const chest = weeklyChests[chestIdx];
  const items = chest.rewards.map(([name, qty]) => {
    const m = weeklyRewardMeta(name, qty);
    return `<span class="wk-tip-item ${m.cls}"><img src="${m.src}" alt=""><b>${text(m.label)}</b></span>`;
  }).join('');
  return `<div class="wk-tooltip wk-tip-pos-${chestIdx}" role="tooltip" data-tooltip-chest="${chestEnergy}">
    <div class="wk-tooltip-items">${items}</div>
    <i class="wk-tooltip-tail" aria-hidden="true"></i>
  </div>`;
}

function renderMissionCard(run, day, mission, index, now, live) {
  const status = live ? weeklyStatus(run, day, mission, now) : (day > 2 ? 'Future day' : (day <= 2 && index === 0 ? 'Claim' : 'In progress'));
  const count = live ? missionCount(run, mission) : (mission.type === 13 ? Math.min(3, mission.target) : 0);
  const pct = Math.min(100, Math.round((count / Math.max(1, mission.target)) * 100));
  const ico = MISSION_ICONS[mission.type] || './assets/ui/weekly/ico-target.webp';
  const rewardsHtml = renderRewardTokens(mission.rewards);

  if (status === 'Claim') {
    return `<li class="wk-row wk-row-claim">
      <button type="button" class="wk-claim-btn" data-mission="${index}" aria-label="Claim ${text(mission.label)}">
        <span class="wk-row-ico"><img src="${ico}" alt=""></span>
        <span class="wk-claim-mid">
          <strong class="wk-claim-title">CLAIM</strong>
          <small class="wk-claim-sub">${text(mission.label)}</small>
        </span>
        <span class="wk-row-rew wk-claim-rew">${rewardsHtml}</span>
      </button>
    </li>`;
  }

  if (status === 'Claimed') {
    return `<li class="wk-row wk-row-claimed">
      <div class="wk-row-main">
        <span class="wk-row-ico wk-row-check"><img src="./assets/ui/weekly/ico-check.webp" alt="Claimed"></span>
        <div class="wk-row-mid">
          <strong class="wk-row-title wk-title-done">${text(mission.label)}</strong>
        </div>
      </div>
      <div class="wk-row-rew">${rewardsHtml}</div>
    </li>`;
  }

  const isLocked = status === 'Future day' || status === 'Closed';
  const showPurpleFill = pct > 0;
  return `<li class="wk-row${isLocked ? ' wk-row-locked' : ''}">
    <div class="wk-row-main">
      <span class="wk-row-ico"><img src="${ico}" alt=""></span>
      <div class="wk-row-mid">
        <strong class="wk-row-title">${text(mission.label)}</strong>
        <div class="wk-prog-bar">
          <i class="wk-prog-fill${showPurpleFill ? ' is-filled' : ''}" style="width:${pct}%"></i>
          <span class="wk-prog-txt">${count}/${mission.target}</span>
        </div>
      </div>
    </div>
    <div class="wk-row-rew">${rewardsHtml}</div>
    ${isLocked ? '<img class="wk-row-padlock" src="./assets/ui/weekly/lock-card.webp" alt="Locked">' : ''}
  </li>`;
}

function dayHasClaimable(run, day, now, live) {
  if (!live) return day <= 2;
  return weeklyDays[day].some(m => weeklyStatus(run, day, m, now) === 'Claim');
}

function buildWeeklyBoardHtml({ run, day, today, now, live, timerText, tooltipChest, isPreview = false }) {
  const safeDay = Math.max(0, Math.min(weeklyDays.length - 1, Number(day) || 0));
  const energy = run?.energy || 0;
  const chestClaims = run?.chestClaims || [];
  const fillPct = computeTrackFillPct(energy);
  const timer = timerText || (run ? formatWeeklyTimer(weeklyEnd(run.start), now) : '4D 08H');
  const isPreviewFlag = isPreview || !live;

  // Sort missions: Claimable first, active/locked in template order, Claimed at bottom
  const indexed = weeklyDays[safeDay].map((m, index) => {
    const st = live ? weeklyStatus(run, safeDay, m, now) : (safeDay > 2 ? 'Future day' : (safeDay <= 2 && index === 0 ? 'Claim' : 'In progress'));
    const rank = st === 'Claim' ? 0 : st === 'Claimed' ? 2 : 1;
    return { m, index, rank };
  });
  indexed.sort((a, b) => a.rank - b.rank || a.index - b.index);
  const rowsHtml = indexed.map(({ m, index }) => renderMissionCard(run, safeDay, m, index, now, live)).join('');

  const chestsHtml = CHEST_ASSETS.map((c, idx) => {
    const claimed = chestClaims.includes(c.id);
    const ready = live && energy >= c.id && !claimed;
    const isTip = tooltipChest === c.id;
    return `<button type="button" class="wk-chest wk-chest-${idx + 1}${c.grand ? ' is-grand' : ''}${ready ? ' is-ready' : ''}${claimed ? ' is-claimed' : ''}${isTip ? ' is-tip-open' : ''}" data-chest="${c.id}" aria-label="${c.grand ? 'Grand Prize ' : ''}${c.id} tokens chest${claimed ? ', collected' : ready ? ', tap to claim' : ', tap to preview'}">
      <img src="${c.src}" alt="">
      ${c.grand ? '<span class="wk-grand-lbl">GRAND<br>PRIZE</span>' : ''}
      ${claimed ? '<span class="wk-chest-done" aria-hidden="true">✓</span>' : ''}
      ${isTip ? `<span class="wk-chest-pill"><img src="./assets/ui/weekly/hat.webp" alt=""><b>${c.label}</b></span>` : ''}
    </button>`;
  }).join('');

  const tabsHtml = weeklyDays.map((_, i) => {
    const active = i === safeDay;
    const locked = i > today;
    const hasClaim = !locked && !active && dayHasClaimable(run, i, now, live);
    return `<button type="button" class="wk-tab${active ? ' is-active' : ''}${locked ? ' is-locked' : ''}" data-day="${i}" aria-pressed="${active ? 'true' : 'false'}" aria-label="Day ${i + 1}${locked ? ', locked' : ''}">
      ${hasClaim ? '<span class="wk-tab-dot" aria-hidden="true">!</span>' : ''}
      <span class="wk-tab-top">${locked ? TAB_LOCK_SVG : 'DAY'}</span>
      <b class="wk-tab-num">${i + 1}</b>
    </button>`;
  }).join('');

  return `<div class="wk-board-root${live ? ' weekly-live' : ' weekly-preview'}" data-week="${run?.start || 0}" data-active-day="${safeDay}" data-tooltip="${tooltipChest || ''}"${isPreviewFlag ? ' data-preview="1"' : ''}>
    <div class="wk-header-scroll">
      <button id="weekly-info-btn" class="wk-btn-info" type="button" aria-label="Weekly Adventure rules">i</button>
      ${renderWeeklyLogoHtml()}
      <button id="m-close" class="wk-btn-close" type="button" aria-label="Close">X</button>
    </div>
    <div class="wk-parchment">
      <div class="wk-timer-ribbon">
        <span class="wk-timer-clock">${SVG_ICONS.clockBadge}</span>
        <b id="weekly-timer-val">${text(timer)}</b>
      </div>
      <div class="wk-track-stage">
        ${tooltipChest ? renderTooltipHtml(tooltipChest) : ''}
        <div class="wk-track-rail">
          <i class="wk-track-fill" style="width:${fillPct}%"></i>
        </div>
        <div class="wk-track-nodes">
          <div class="wk-hat-total" aria-label="${energy} tokens earned">
            <img src="./assets/ui/weekly/hat.webp" alt="">
            <b id="weekly-energy-val">${energy}</b>
          </div>
          ${chestsHtml}
        </div>
      </div>
      <ol class="wk-mission-list" id="weekly-day-rows">${rowsHtml}</ol>
    </div>
    <div class="wk-bottom-rod" aria-hidden="true"><i></i><span></span><i></i></div>
    <nav class="wk-day-tabs" aria-label="Weekly Adventure days">${tabsHtml}</nav>
    <p class="event-reward-status wk-sr-status" role="status" aria-live="polite"></p>
  </div>`;
}

export function weeklyBoard(opts = {}) {
  const now = opts.now ?? Date.now();
  return buildWeeklyBoardHtml({
    run: null,
    day: opts.day ?? 2,
    today: opts.today ?? 2,
    now,
    live: false,
    timerText: opts.timerText || '4D 08H',
    tooltipChest: opts.tooltipChest ?? null
  });
}

export function liveWeeklyBoard(run, day = weeklyDay(run), now = Date.now(), opts = {}) {
  const today = opts.today ?? weeklyDay(run, now);
  return buildWeeklyBoardHtml({
    run,
    day,
    today,
    now,
    live: true,
    isPreview: !!opts.previewRun,
    timerText: opts.timerText || null,
    tooltipChest: opts.tooltipChest ?? null
  });
}

export function weeklyRulesOverlayHtml() {
  return `<div class="sd-weekly-rules" id="weekly-rules-overlay" role="dialog" aria-modal="true" aria-label="Weekly Adventure Rules" tabindex="0">
    <div class="wk-rules-top">
      <div class="wk-header-scroll wk-rules-scroll">
        ${renderWeeklyLogoHtml()}
      </div>
      <div class="wk-rules-ribbon">RULES</div>
    </div>
    <div class="wk-rules-steps">
      <div class="wk-rules-step wk-step-1">
        <div class="wk-step-art">
          <img class="wk-rules-snake" src="./assets/ui/weekly/rules-snake.webp" alt="">
        </div>
        <p class="wk-step-copy">COMPLETE MISSIONS TO EARN<br><span>TOKENS!</span></p>
        ${RULES_ARROW_R}
      </div>
      <div class="wk-rules-step wk-step-2">
        <div class="wk-step-track-art">
          <img class="wk-rules-hat" src="./assets/ui/weekly/hat.webp" alt="">
          <div class="wk-rules-bar"><i></i></div>
          <div class="wk-rules-chest-glow">
            <img class="wk-rules-chest" src="./assets/ui/weekly/chest-4.webp" alt="">
          </div>
        </div>
        <p class="wk-step-copy">PROGRESS TO WIN <span>ADVENTURE<br>CHESTS!</span></p>
        ${RULES_ARROW_L}
      </div>
      <div class="wk-rules-step wk-step-3">
        <div class="wk-step-grand-art">
          <img class="wk-rules-grand" src="./assets/ui/weekly/rules-grand.webp" alt="">
        </div>
        <p class="wk-step-copy">COLLECT AMAZING <span>GRAND<br>PRIZE!</span></p>
      </div>
    </div>
    <div class="wk-rules-continue">TAP TO CONTINUE!</div>
  </div>`;
}

export function catalogPanel() {
  return `<div class="catalog-preview"><label>Android catalogue <select id="catalog-type">
    <option value="products">15 products</option><option value="offers">17 offers</option><option value="campaigns">16 campaigns</option>
    </select></label><div id="catalog-rows" aria-live="polite"></div></div>`;
}

let catalogRequest;
async function bindCatalog(select, rows) {
  rows.textContent = 'Loading catalogue…';
  try {
    catalogRequest ??= fetch('./data/android-catalog.json').then(response => {
      if (!response.ok) throw Error('catalogue unavailable');
      return response.json();
    }).catch(error => { catalogRequest = null; throw error; });
    const catalog = await catalogRequest;
    if (!select.isConnected) return;
    const render = () => {
      rows.innerHTML = catalog[select.value].map(row => {
        let lines;
        if (select.value === 'products') lines = [row.group,row.reward,row.sku];
        else if (select.value === 'offers') lines = [row.campaign,row.trigger,row.tags,row.window,row.limits,row.reward,row.sku];
        else lines = [`${row.resolved} of ${row.references} offer references resolved`,row.offers];
        return `<details><summary>${text(row.name)}</summary>${lines.filter(v=>v && v!=='—').map(v=>`<p>${text(v)}</p>`).join('')}</details>`;
      }).join('');
      rows.scrollTop = 0;
    };
    select.onchange = render;
    render();
  } catch {
    if (!rows.isConnected) return;
    rows.innerHTML = '<button type="button">Retry loading catalogue</button>';
    rows.firstElementChild.onclick = () => bindCatalog(select, rows);
  }
}

export function cloudDetails(profile) {
  if (!profile) return '';
  const boosters = Object.values(profile.stock).reduce((sum, count) => sum + count, 0);
  return `<dl class="device-progress"><dt>On this device</dt><dd>Level ${profile.currentLevel}</dd><dd>${profile.coins} coins</dd><dd>${boosters} boosters</dd></dl>`;
}

export function bindFeaturePreviews(root) {
  const preview = root.querySelector('.weekly-preview');
  if (preview) {
    let curDay = Number(preview.dataset.activeDay || 2);
    let curTip = Number(preview.dataset.tooltip || 0) || null;
    const rerender = () => {
      const host = preview.parentElement;
      if (!host) return;
      preview.outerHTML = weeklyBoard({ day: curDay, today: 2, tooltipChest: curTip });
      bindFeaturePreviews(root);
      root.dispatchEvent(new CustomEvent('weekly-day-change', { detail: { day: curDay } }));
    };
    preview.onclick = ev => {
      if (ev.target.closest('#m-close')) {
        root.dispatchEvent(new CustomEvent('weekly-close', { bubbles: true }));
        return;
      }
      const tab = ev.target.closest('.wk-tab[data-day]');
      if (tab) {
        curDay = Number(tab.dataset.day);
        curTip = null;
        rerender();
        return;
      }
      const chest = ev.target.closest('.wk-chest[data-chest]');
      if (chest) {
        const id = Number(chest.dataset.chest);
        curTip = curTip === id ? null : id;
        rerender();
        return;
      }
      const infoBtn = ev.target.closest('#weekly-info-btn');
      if (infoBtn) {
        const host = preview.closest('.sd-weekly-shell') || root;
        if (!host.querySelector('.sd-weekly-rules')) {
          host.insertAdjacentHTML('beforeend', weeklyRulesOverlayHtml());
          const ov = host.querySelector('.sd-weekly-rules');
          if (ov) {
            ov.onclick = () => ov.remove();
            ov.onkeydown = e => {
              if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                ov.remove();
              }
            };
            ov.focus({ preventScroll: true });
          }
        }
        return;
      }
      if (curTip && !ev.target.closest('.wk-tooltip')) {
        curTip = null;
        rerender();
      }
    };
  }
  const catalog = root.querySelector('#catalog-type');
  if (catalog) void bindCatalog(catalog, root.querySelector('#catalog-rows'));
}
