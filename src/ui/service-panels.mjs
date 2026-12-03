import { LOCAL_PASS, PASS_LEVEL, WEEKLY_LEVEL } from '../meta/event-progress.mjs';
import { weeklyBoard, liveWeeklyBoard, weeklyRulesOverlayHtml, catalogPanel, cloudDetails } from './feature-previews.mjs';
import { passTracks, noAdsLoot } from './native-offers.mjs';

// Service-owned outcomes have a direct art-review route, but are never dispatched
// by a local purchase or by opening a screen without a provider.
export const serviceGroups = {
  weekly: ['Weekly Missions', 'weekly-icon', '7-day mission template · unlock setting: level 15.', 'weekly-intro', 'weekly'],
  pass: ['Snacky Pass', 'pass-icon', 'Season templates · unlock setting: level 25.', 'pass-intro', 'pass'],
  lava: ['Jungle Heist', 'heist-icon', 'Expedition unavailable · default unlock: level 21.', 'lava-intro', 'lava'],
  cloud: ['Save Progress', 'offline', 'Cloud sign-in is unavailable. Your progress is saved on this device.', null, 'cloud-progress'],
  noads: ['No Ads Pack', 'no-ads', 'Store purchases are currently unavailable.', null, 'noads']
};

export const serviceViews = {
  weekly: 'Weekly Missions', 'weekly-intro': 'Weekly Missions · How to play',
  pass: 'Snacky Pass', 'pass-intro': 'Snacky Pass · How to play', 'pass-start': 'Season started',
  'pass-offer': 'Season offer', 'pass-end': 'Season ended', 'pass-chest': 'Season chest',
  lava: 'Jungle Heist', 'lava-intro': 'Jungle Heist · How to play', 'lava-join': 'Join expedition',
  'lava-win': 'Expedition complete', 'lava-lose': 'Expedition ended', 'lava-reward': 'Jungle treasure',
  noads: 'No Ads', online: 'Connection required', 'simple-loading': 'Loading',
  cloud: 'Save conflict', 'cloud-progress': 'Save progress', 'cloud-fail': 'Sign-in failed',
  'cloud-merge': 'Choose progress', 'cloud-ok': 'Progress saved', 'purchase-fail': 'Purchase failed',
  'purchase-ok': 'Purchase completed', 'booster-time':'Add Time', 'tutorial-old':'Classic tutorial',
  'game-vo':'Alternate HUD', wave:'Wave complete',
  'core-streak':'D.A.S.H.’s Boost', 'star-boost':'Star Boost tutorial', 'star-boost-active':'Star Boost active', break:'Take a break!'
};

// Additional roots from resources.assets (Android 1.17.0). Text and actions are
// local presentation; rewards, prices and eligibility must come from the service.
export const additionalViews = {
  'store-catalog': ['Android catalogue', 'coins-small', 'Store prices come from the H5 store.'],
  'buy-all': ['Buy All', 'buy-all', 'Bundle contents are unavailable.'],
  'heist-purchase': ['Jungle Heist', 'heist', 'Expedition offer'],
  'pass-purchase': ['Snacky Pass', 'pass-icon', 'Premium pass'],
  'chest-reward': ['Chest Rewards', 'chest', 'Tap to continue'],
  'star-info': ['Star Boost', 'star-plate', 'Collect fruit to charge Star Boost after five wins.'],
  'pass-help': ['Season Pass', 'pass-icon', 'Play levels', 'Make progress', 'Unlock rewards', 'Collect your rewards'],
  promo: ['Special Offer', 'starter-a', 'Promotion'],
  'ldf-tutorial': ['New Item!', 'chest', 'Tap to continue'],
  'wave-forecast': ['Next Wave', 'weekly-icon', 'A new wave brings fresh fruit.'],
  'lose-tutorial': ['Watch your tail!', 'heart-broken', 'Leave room to turn.'],
  'pass-store': ['Season Pass Offer', 'pass-icon', 'Premium rewards'],
  'pass-bundle': ['Pass Bundle', 'starter-b', 'Season rewards']
};

export function serviceArtworkView(id) {
  const spec = additionalViews[id];
  if (spec) {
    const [name, art, ...items] = spec;
    return '<article class="prefab-derived"><h2>' + name + '</h2><img src="./assets/ui/popup/' + art +
      '.webp" alt=""><div>' + items.map(text => '<b>' + text + '</b>').join('') + '</div></article>';
  }
  if (!Object.hasOwn(serviceViews, id)) return '';
  return '<img class="prefab-art" src="./assets/ui/popup/views/' + id + '.webp" alt="' + serviceViews[id] + '">';
}

// Action labels belong to the view. With no store, account or event provider,
// transactional actions remain disabled, even in the art-review entry point.
const panels = {
  weekly: ['weekly','Weekly Missions','weekly-icon','Weekly missions · 7 days'],
  'weekly-intro': ['weekly','Weekly Missions','weekly-icon','Complete weekly missions and fill the chest.'],
  pass: ['pass','Snacky Pass','pass-icon','Season preview · 20 reward tiers'],
  'pass-intro': ['pass','Snacky Pass','pass-icon','Play levels to progress along the season reward track.'],
  'pass-start': ['pass','New season','pass-icon','Season rewards open when an event begins.'],
  'pass-offer': ['pass','Snacky Pass Offer','pass-icon','Premium season rewards.',['View price']],
  'pass-end': ['pass','Season ended','pass-icon','The season reward track has closed.'],
  'pass-chest': ['pass','Season chest','chest','Season chest rewards.',['Tap to claim']],
  lava: ['lava','Jungle Heist','heist','Reach the treasure at the end of the expedition.',['Join expedition']],
  'lava-intro': ['lava','Jungle Heist','heist','Join the expedition, complete levels and reach the treasure.'],
  'lava-join': ['lava','Join Jungle Heist','heist','Join when online and synced, with no active run, cooldown or unclaimed treasure.',['Join']],
  'lava-win': ['lava','Expedition complete','heist-treasure','The expedition has reached the island.'],
  'lava-lose': ['lava','Expedition ended','heist-lose','Revive availability depends on the current run and its limit.'],
  'lava-reward': ['lava','Jungle treasure','heist-treasure','Claim the prize recorded for your winning run.',['Tap to claim']],
  noads: ['noads','No Ads Pack','no-ads','Store purchases are currently unavailable.',['Purchase']],
  cloud: ['cloud','Save conflict','offline','Choose which progress to keep.',['Keep this device','Restore cloud save']],
  'cloud-progress': ['cloud','Save progress','save-icon','Cloud sign-in is unavailable. Your progress is saved on this device.',['Sign in']],
  'cloud-fail': ['cloud','Sign-in failed','offline','Your progress is still saved on this device.',['Retry']],
  'cloud-merge': ['cloud','Choose progress','offline','Review the two saves before restoring progress.',['Keep current','Keep other']],
  'cloud-ok': ['cloud','Progress saved','chest','Your progress has been saved.'],
  'purchase-fail': ['store','Purchase failed','offline','The purchase could not be completed.'],
  'purchase-ok': ['store','Purchase completed','chest','Your purchase is complete.'],
  online: ['cloud','Connection required','offline','Reconnect to continue.',['Retry']],
  'simple-loading': ['cloud','Loading',null,''],
  'core-streak': ['weekly','D.A.S.H.’s Boost','streak','Unlock at level 22. Win five levels in a row.'],
  'star-boost': ['weekly','Star Boost','star-plate','After five wins, collect fruit to charge Star Boost.'],
  'star-boost-active': ['weekly','Star Boost active','star-plate','The native boost stays available until the first failure.'],
  break: ['weekly','Take a break!','break','Before a mid-level ad. Disabled in this build.'],
  'booster-time': ['weekly','Add Time',null,'Add 30 seconds to a running timed board.',['Use']],
  'tutorial-old': ['weekly','How to play','hand','Swipe to collect fruit and deliver it to a matching crate.'],
  'game-vo': ['weekly','Level HUD',null,''],
  wave: ['weekly','Wave complete',null,'The next wave of fruit is arriving.']
};

const extraActions = {
  'buy-all':['Buy all'], 'heist-purchase':['Purchase'], 'pass-purchase':['Purchase'],
  'chest-reward':['Tap to claim'], promo:['View offer'], 'pass-store':['View price'], 'pass-bundle':['Purchase']
};

const itemArt = {
  Coin: ['wallet-coin', 'Coins'], NoAds: ['popup/noads-icon', 'No Ads'],
  FruitCannon: ['cannon', 'Boomerang'], InfinityLife: ['wallet-life', 'Unlimited lives'],
  Live: ['wallet-life', 'Lives'], Tunnel: ['tunnel', 'Shovel'], Shuffle: ['shuffle','Shuffle'],
  Shrink: ['shrink','Shrink'], Magnet: ['magnet','Magnet'], Undo: ['undo','Undo'],
  SeasonPass: ['popup/pass-icon','Season Pass']
};

function lootIcons(items) {
  return items.map(([key, qty]) => {
    const [asset,label] = itemArt[key];
    const amount = key === 'InfinityLife' ? (qty / 60) + 'm' : key === 'NoAds' ? 'No Ads' : '×' + qty;
    return `<span class="pass-item" title="${label}"><img src="./assets/ui/${asset}.webp" alt="${label}"><b>${amount}</b></span>`;
  }).join('');
}

export function renderPassMilestones(template = LOCAL_PASS, tokens = null, claimed = []) {
  const rows = passTracks[template] || passTracks.June;
  return rows.map(row => `<div class="pass-row${tokens !== null && row.tokens <= tokens ? ' pass-reached' : ''}"><b class="pass-tier">${row.tier}${tokens !== null && row.tokens <= tokens ? '<small aria-label="Reached">✓</small>' : ''}</b><span class="pass-cost">${row.tokens}</span>
    <div>${lootIcons(row.free)}${tokens !== null && row.tokens <= tokens
      ? `<button type="button" class="event-collect" data-pass-tier="${row.tier}" aria-label="Collect free tier ${row.tier}" ${claimed.includes(row.tier) ? 'disabled' : ''}>${claimed.includes(row.tier) ? 'Collected ✓' : 'Collect'}</button>` : ''}</div><div>${lootIcons(row.premium)}</div></div>`).join('');
}

function rewardTrack(profile) {
  const live = profile && profile.currentLevel >= PASS_LEVEL;
  const tokens = live ? profile.events.passTokens : null;
  const next = live && passTracks[LOCAL_PASS].find(row => row.tokens > tokens);
  const progress = live ? `<div class="season-progress"><strong>${tokens} ${tokens === 1 ? "token" : "tokens"}</strong>
    <span>${next ? 'Next tier at ' + next.tokens : 'All 20 tiers reached'}</span></div>` : '';
  const options = Object.keys(passTracks).map(k => `<option>${k}</option>`).join('');
  return `<div class="season-banner"><img src="./assets/ui/popup/pass-cover.webp" alt=""></div>
    ${live ? progress : '<label class="season-select">Rewards preview <select id="pass-template">'+options+'</select></label>'}
    <div class="pass-head"><span>Tier</span><span>Tokens</span><span>Free</span><span>${live ? 'Premium 🔒' : 'Premium'}</span></div>
    <div class="pass-rows" id="pass-rows" tabindex="0" aria-label="Season reward tiers">${renderPassMilestones(LOCAL_PASS,tokens,profile?.events.passClaims[LOCAL_PASS])}</div>`;
}

function noAdsPanel() {
  return `<div class="sd-offer-card service-card service-noads"><div class="sd-offer-plank"><i class="plank-nail"></i><span>NO ADS PACK</span><i class="plank-nail"></i></div>
    <button id="m-close" class="sd-offer-x" aria-label="Close" type="button">✕</button>
    <div class="sd-offer-hero"><img src="./assets/ui/popup/no-ads.webp" alt="No Ads Pack"></div>
    <div class="sd-offer-loot-shell"><div class="noads-loot">${lootIcons(noAdsLoot)}</div><footer>
    <button class="sd-btn sd-btn-orange" disabled type="button">Store unavailable</button>
    <button id="service-back" class="sd-btn sd-btn-green" type="button">Continue</button></footer></div></div>`;
}

export function renderServicePanel(id, { detail = false, status = '', navigation = 'OK', profile = null, weeklyOpts = null } = {}) {
  if (id === 'noads') return noAdsPanel();
  if (id === 'weekly-intro') return weeklyRulesOverlayHtml();
  if (id === 'weekly') {
    const live = !!(profile?.events.weekly && profile.currentLevel >= WEEKLY_LEVEL);
    const board = live
      ? liveWeeklyBoard(profile.events.weekly, weeklyOpts?.day, weeklyOpts?.now, weeklyOpts || {})
      : weeklyBoard(weeklyOpts || {});
    return `<div class="sd-weekly-shell service-weekly${live ? ' live-event' : ''}">${board}</div>`;
  }
  let spec = panels[id];
  if (!spec && Object.hasOwn(additionalViews, id)) {
    const [title, image, ...items] = additionalViews[id];
    spec = [id.includes('pass') ? 'pass' : id.includes('heist') ? 'lava' : 'store', title, image, items.join(' · '), extraActions[id]];
  }
  if (!spec) return '';
  const [theme,title,icon,description,actions] = spec;
  const isGuide = id === 'lava-intro';
  let visual = icon ? `<img class="service-hero" src="./assets/ui/popup/${icon}.webp" alt="">` : '';
  if (id === 'pass') visual = rewardTrack(profile);
  if (id === 'pass-intro') visual = '<div class="season-banner"><img src="./assets/ui/popup/pass-cover.webp" alt=""></div>';
  if (id === 'store-catalog') visual = catalogPanel();
  if (id === 'cloud-progress') visual += cloudDetails(profile);
  if (id === 'lava') visual = '<div class="heist-board"><img src="./assets/ui/popup/heist.webp" alt="Jungle expedition"><img src="./assets/ui/popup/heist-boat.webp" alt=""></div>';
  if (isGuide) visual = `<img class="event-instructions" src="./assets/ui/popup/views/${id}.webp" alt="${description}">`;
  if (id === 'simple-loading') visual = '<span class="service-spinner" role="status" aria-label="Loading"></span>';
  if (id === 'game-vo' || id === 'booster-time' || id === 'wave') visual = serviceArtworkView(id);
  if (id === 'pass-help') visual += '<ol class="pass-steps"><li>Play levels</li><li>Make progress</li><li>Unlock rewards</li><li>Collect rewards</li></ol>';

  const infoButton = detail ? '<button class="sd-btn sd-btn-blue" id="service-help" type="button">How to play</button>' : '';
  const unavailable = (actions || []).map(label => `<button class="sd-btn sd-btn-orange" type="button" disabled>${label}</button>`).join('');
  const live = profile && (id === 'pass' && profile.currentLevel >= PASS_LEVEL);
  return `<article class="service-card service-${theme}${live ? ' live-event' : ''}"><header><strong>${title}</strong><button id="m-close" class="sd-close-x" type="button" aria-label="Close">✕</button></header>
    ${visual}${status || description ? `<p>${status || description}</p>` : ''}<footer>${unavailable}${infoButton}<button class="sd-btn sd-btn-green" id="service-back" type="button">${navigation}</button></footer></article>`;
}
