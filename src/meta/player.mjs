import {restoreEvents, eventWin, weeklyCoins, weeklyPurchase} from './event-progress.mjs';
/**
 * Player Meta & Campaign Progress (inspired by SortPuzzleCode-dev/h5/player.mjs).
 * Manages Coins, 5 Lives (+regen), Booster Stock, Shop, 7-Day Daily Gift, Win Streak, Tutorials.
 */
export const MAX_LIVES = 5;
export const LIFE_REGEN_MS = 20 * 60 * 1000;
export const SHOP_GIFT_CD_MS = 30 * 60 * 1000;
export const SUPPORTED_LANGUAGES = ['ENGLISH', 'ESPAÑOL', 'FRANÇAIS', 'DEUTSCH', 'ITALIANO', 'PORTUGUÊS', 'TIẾNG VIỆT'];

export const BOOSTER_CATALOG = {
  undo:    { id: 'undo',    label: 'Undo',    icon: '↩️', price: 250, starter: 3, desc: 'Rewind your last swipe' },
  cannon:  { id: 'cannon',  label: 'Boomerang',  icon: '🎯', price: 400, starter: 3, desc: 'Send matching fruit straight into a crate' },
  tunnel:  { id: 'tunnel',  label: 'Shovel',  icon: '🚇', price: 450, starter: 2, desc: 'Dig a tunnel to an open junction' },
  magnet:  { id: 'magnet',  label: 'Magnet',  icon: '🧲', price: 350, starter: 2, desc: 'Pull nearby fruit onto your tail for 5 moves' },
  shrink:  { id: 'shrink',  label: 'Shrink',  icon: '🔽', price: 300, starter: 2, desc: 'Shorten your tail for tight turns' },
  shuffle: { id: 'shuffle', label: 'Shuffle', icon: '🔀', price: 250, starter: 2, desc: 'Shuffle fruit on the paths' }
};

export const DAILY_GIFTS = [
  { day: 1, label: '150 Coins', coins: 150 },
  { day: 2, label: '2× Undo', stock: { undo: 2 } },
  { day: 3, label: '2× Boomerang', stock: { cannon: 2 } },
  { day: 4, label: '250 Coins', coins: 250 },
  { day: 5, label: '2× Magnet', stock: { magnet: 2 } },
  { day: 6, label: '2× Shovel', stock: { tunnel: 2 } },
  { day: 7, label: '500 Coins + 4 Boosters', coins: 500, stock: { undo: 1, cannon: 1, magnet: 1, shrink: 1 } }
];

export const STARTER_BUNDLE = {
  id: 'starter_pack',
  title: 'STARTER PACK',
  badge: '300% VALUE',
  price: 900,
  stock: { tunnel: 2, cannon: 2, undo: 2, magnet: 2 },
  refillLives: true
};

export const STORE_PACKS = [
  // Special Offers (D1)
  { id: 'no_ads', section: 'special', name: 'No Ads', priceLabel: '7,99 US$', noAds: true },
  { id: 'starter_pack', section: 'special', name: 'Starter Pack', priceLabel: '4,99 US$', coins: 3500, boostersEach: 1, unlimitedMinutes: 60, lifeLabel: '1h', marksStarter: true, art: 'pack-starter' },
  { id: 'no_ads_pack', section: 'special', name: 'No Ads Pack', priceLabel: '9,99 US$', coins: 3500, noAds: true, boostersEach: 1, unlimitedMinutes: 60, lifeLabel: '1h', art: 'pack-starter' },
  // Bundles — all 5 packs (D1-D3, #085)
  { id: 'bundle_small', section: 'bundles', name: 'Small Pack', priceLabel: '5,99 US$', coins: 3000, boostersEach: 0, unlimitedMinutes: 30, lifeLabel: '30m', art: 'pack-small' },
  { id: 'bundle_medium', section: 'bundles', name: 'Medium Pack', priceLabel: '12,99 US$', coins: 8000, boostersEach: 1, unlimitedMinutes: 120, lifeLabel: '2h', art: 'pack-medium' },
  { id: 'bundle_large', section: 'bundles', name: 'Large Pack', priceLabel: '24,99 US$', coins: 20000, boostersEach: 4, unlimitedMinutes: 240, lifeLabel: '4h', art: 'pack-large' },
  { id: 'bundle_xl', section: 'bundles', name: 'XL Pack', priceLabel: '49,99 US$', coins: 40000, boostersEach: 8, unlimitedMinutes: 480, lifeLabel: '8h', art: 'pack-xl' },
  { id: 'bundle_xxl', section: 'bundles', name: 'XXL Pack', priceLabel: '99,99 US$', coins: 100000, boostersEach: 12, unlimitedMinutes: 720, lifeLabel: '12h', art: 'pack-xxl' },
  // Coins — 3x2 grid (D3)
  { id: 'coins_1000', section: 'coins', name: '1000 Coins', priceLabel: '1,99 US$', coins: 1000, art: 'coins-1000' },
  { id: 'coins_5000', section: 'coins', name: '5000 Coins', priceLabel: '7,99 US$', coins: 5000, art: 'coins-5000' },
  { id: 'coins_10000', section: 'coins', name: '10000 Coins', priceLabel: '14,99 US$', coins: 10000, art: 'coins-10000' },
  { id: 'coins_25000', section: 'coins', name: '25000 Coins', priceLabel: '29,99 US$', coins: 25000, art: 'coins-25000' },
  { id: 'coins_50000', section: 'coins', name: '50000 Coins', priceLabel: '54,99 US$', coins: 50000, art: 'coins-50000' },
  { id: 'coins_100000', section: 'coins', name: '100000 Coins', priceLabel: '99,99 US$', coins: 100000, art: 'coins-100000' }
];

export const MECHANIC_INTROS = [
  { level: 1,  title: 'All Aboard!', body: 'Swipe in any direction to steer your snake. Collect fruit and deliver them to matching crates!' },
  { level: 4, title: 'Shovel', body: 'Dig a tunnel to an open point on the path.' },
  { level: 5,  title: 'Bridge', body: 'Bridges split tracks into two levels. Cross over or pass safely underneath without colliding!' },
  { level: 7,  title: 'Boomerang', body: 'Stations are across the gap! Collect the required cargo, then tap Boomerang and select the station to launch delivery.' },
  { level: 8,  title: 'Extra Station', body: 'Unlock the auxiliary station dock to shift an upcoming crate into a bonus lane.' },
  { level: 9,  title: 'Gate', body: 'Follow the arrow. This gate only allows travel in one direction.' },
  { level: 14, title: 'Mountain Tunnels', body: 'Enter matching color-coded tunnel portals to warp straight through to the paired exit!' },
  { level: 21, title: 'Rock Barricades', body: 'Complete fruit crates to crack and shatter the barricades blocking new tracks.' },
  { level: 26, title: 'MegaStar!', body: 'Grab the Golden Star on the rails for temporary invincibility and to smash through signal gates!' },
  { level: 31, title: 'Paired Gates', body: 'Cross both linked arrows to reverse their direction.' },
  { level: 41, title: 'Cargo Tarpaulins', body: 'Collect the required matching materials to roll back blue tarpaulins hiding tracks & crates.' },
  { level: 51, title: 'Crossing Barriers', body: 'Yellow-striped gates allow one pass before rising. Complete crates to lower them again!' },
  { level: 61, title: 'Switches & Lift Bridges', body: 'Roll over red/green switch pads to toggle hydraulic lift bridges once the tracks are clear.' },
  { level: 71, title: 'Rotating Stations', body: 'Some freight docks close after a delivery and open another station instead. Plan your route!' },
  { level: 81, title: 'Track Turnouts', body: 'Switch levers redirect track junctions between route A and route B.' },
  { level: 152, title: 'Extra Rail Track', body: 'Unlock the golden construction padlock to open an extra shortcut track!' }
];

export function localDay(now = new Date()) {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export function createDefaultProfile() {
  const stock = {};
  for (const b of Object.values(BOOSTER_CATALOG)) stock[b.id] = b.starter;
  stock.addTime = 2;
  return {
    version: 1,
    events: restoreEvents(),
    currentLevel: 1,
    playerName: 'PLAYER2660',
    avatarId: 5,
    completedLevels: [],
    coins: 500,
    lives: MAX_LIVES,
    regenAt: 0,
    unlimitedLivesUntil: 0,
    starterEndsAt: 0,
    winStreak: 0,
    bestStreak: 0,
    stock,
    giftDay: 0,
    lastGiftDay: '',
    shopGiftReadyAt: 0,
    seenIntros: [],
    seenFeatures: [],
    coreWins: 0,
    coreCelebration: false,
    seenUnlocks: [],
    starterBought: false,
    noAdsBought: false,
    musicOn: true,
    soundOn: true,
    hapticsOn: true,
    language: 'ENGLISH'
  };
}

export function sanitizeProfile(raw) {
  const base = createDefaultProfile();
  if (!raw || typeof raw !== 'object') return base;
  const p = { ...base };
  p.events = restoreEvents(raw.events);
  if (typeof raw.playerName === 'string') {
    const trimmed = raw.playerName.trim().slice(0, 24).trim();
    if (trimmed.length >= 2) p.playerName = trimmed;
  }
  if (Number.isInteger(raw.avatarId) && raw.avatarId >= 0 && raw.avatarId <= 8) p.avatarId = raw.avatarId;
  if (Number.isInteger(raw.currentLevel) && raw.currentLevel >= 1) p.currentLevel = raw.currentLevel;
  if (Array.isArray(raw.completedLevels)) p.completedLevels = [...new Set(raw.completedLevels.filter(n => Number.isInteger(n) && n >= 1))];
  if (Number.isFinite(raw.coins) && raw.coins >= 0) p.coins = Math.floor(raw.coins);
  if (Number.isInteger(raw.lives)) p.lives = Math.max(0, Math.min(MAX_LIVES, raw.lives));
  if (Number.isSafeInteger(raw.unlimitedLivesUntil) && raw.unlimitedLivesUntil > 0) p.unlimitedLivesUntil = raw.unlimitedLivesUntil;
  if (Number.isFinite(raw.regenAt)) p.regenAt = raw.regenAt;
  if (Number.isFinite(raw.starterEndsAt) && raw.starterEndsAt > 0) p.starterEndsAt = raw.starterEndsAt;
  if (Number.isInteger(raw.winStreak) && raw.winStreak >= 0) p.winStreak = raw.winStreak;
  if (Number.isInteger(raw.bestStreak) && raw.bestStreak >= 0) p.bestStreak = raw.bestStreak;
  if (raw.stock && typeof raw.stock === 'object') {
    for (const k of Object.keys(p.stock)) {
      if (Number.isInteger(raw.stock[k]) && raw.stock[k] >= 0) p.stock[k] = raw.stock[k];
    }
  }
  if (Number.isInteger(raw.giftDay) && raw.giftDay >= 0 && raw.giftDay < DAILY_GIFTS.length) p.giftDay = raw.giftDay;
  if (typeof raw.lastGiftDay === 'string') p.lastGiftDay = raw.lastGiftDay;
  if (Number.isFinite(raw.shopGiftReadyAt)) p.shopGiftReadyAt = raw.shopGiftReadyAt;
  if (Array.isArray(raw.seenIntros)) p.seenIntros = raw.seenIntros.filter(n => Number.isInteger(n));
  if (Array.isArray(raw.seenFeatures)) p.seenFeatures = [...new Set(raw.seenFeatures.filter(k => typeof k === 'string'))];
  p.coreCelebration = raw.coreCelebration === true;
  if (Number.isSafeInteger(raw.coreWins)) p.coreWins = Math.max(0, Math.min(5, raw.coreWins));
  if (Array.isArray(raw.seenUnlocks)) p.seenUnlocks = raw.seenUnlocks.filter(n => Number.isInteger(n));
  if (typeof raw.starterBought === 'boolean') p.starterBought = raw.starterBought;
  if (typeof raw.noAdsBought === 'boolean') p.noAdsBought = raw.noAdsBought;
  if (typeof raw.musicOn === 'boolean') p.musicOn = raw.musicOn;
  if (typeof raw.soundOn === 'boolean') p.soundOn = raw.soundOn;
  if (typeof raw.hapticsOn === 'boolean') p.hapticsOn = raw.hapticsOn;
  if (typeof raw.language === 'string' && SUPPORTED_LANGUAGES.includes(raw.language.toUpperCase())) {
    p.language = raw.language.toUpperCase();
  }
  return p;
}

export function tickLifeRegen(profile, now = Date.now()) {
  if (profile.lives >= MAX_LIVES) { profile.regenAt = 0; return false; }
  if (!profile.regenAt) { profile.regenAt = now + LIFE_REGEN_MS; return true; }
  let changed = false;
  while (profile.lives < MAX_LIVES && now >= profile.regenAt) {
    profile.lives++;
    profile.regenAt = profile.lives < MAX_LIVES ? profile.regenAt + LIFE_REGEN_MS : 0;
    changed = true;
  }
  return changed;
}

export function spendLife(profile, now = Date.now()) {
  tickLifeRegen(profile, now);
  if (now < profile.unlimitedLivesUntil) return true;
  if (profile.lives <= 0) return false;
  profile.lives--;
  if (!profile.regenAt) profile.regenAt = now + LIFE_REGEN_MS;
  return true;
}

export function recordLevelWin(profile, levelNum, crateCount = 3, difficulty = 'Easy') {
  const firstTime = !profile.completedLevels.includes(levelNum);
  if (firstTime) profile.completedLevels.push(levelNum);
  profile.winStreak++;
  profile.bestStreak = Math.max(profile.bestStreak, profile.winStreak);
  const baseCoins = Math.max(30, crateCount * 15);
  const streakBonus = Math.min(100, (profile.winStreak - 1) * 10);
  const totalAward = firstTime ? baseCoins + streakBonus : Math.round(baseCoins * 0.5);
  eventWin(profile, levelNum, difficulty, firstTime, totalAward);
  profile.coins += totalAward;
  if (levelNum >= profile.currentLevel) profile.currentLevel = levelNum + 1;
  return { totalAward, baseCoins, streakBonus, firstTime };
}

export function canClaimDailyGift(profile, today = localDay()) {
  return profile.lastGiftDay !== today;
}

export function claimDailyGift(profile, today = localDay()) {
  if (!canClaimDailyGift(profile, today)) return null;
  const gift = DAILY_GIFTS[profile.giftDay % DAILY_GIFTS.length];
  if (gift.coins) { profile.coins += gift.coins; weeklyCoins(profile, gift.coins); }
  if (gift.stock) {
    for (const [k, n] of Object.entries(gift.stock)) profile.stock[k] = (profile.stock[k] || 0) + n;
  }
  profile.lastGiftDay = today;
  profile.giftDay = (profile.giftDay + 1) % DAILY_GIFTS.length;
  return gift;
}

export function buyBoosterItem(profile, id) {
  const item = BOOSTER_CATALOG[id];
  if (!item || profile.coins < item.price) return false;
  profile.coins -= item.price;
  weeklyCoins(profile,-item.price);
  profile.stock[id] = (profile.stock[id] || 0) + 1;
  return true;
}

export function claimFreeShopGift(profile, now = Date.now()) {
  if (now < (profile.shopGiftReadyAt || 0)) return false;
  profile.coins += 75;
  weeklyCoins(profile,75,now);
  profile.stock.undo = (profile.stock.undo || 0) + 1;
  profile.shopGiftReadyAt = now + SHOP_GIFT_CD_MS;
  return true;
}

export function buyStarterBundle(profile) {
  if (profile.starterBought || profile.coins < STARTER_BUNDLE.price) return false;
  profile.coins -= STARTER_BUNDLE.price;
  weeklyCoins(profile,-STARTER_BUNDLE.price);
  for (const [k, n] of Object.entries(STARTER_BUNDLE.stock)) {
    profile.stock[k] = (profile.stock[k] || 0) + n;
  }
  if (STARTER_BUNDLE.refillLives) {
    profile.lives = MAX_LIVES;
    profile.regenAt = 0;
  }
  profile.starterBought = true;
  return true;
}

export function applyStorePack(profile, packId, now = Date.now()) {
  const pack = STORE_PACKS.find(p => p.id === packId);
  if (!pack || !profile) return null;
  if (pack.coins > 0) {
    profile.coins = (profile.coins || 0) + pack.coins;
    weeklyCoins(profile, pack.coins, now);
  }
  if (pack.boostersEach > 0) {
    for (const k of ['tunnel', 'cannon', 'undo', 'magnet']) {
      profile.stock[k] = (profile.stock[k] || 0) + pack.boostersEach;
    }
  }
  if (pack.unlimitedMinutes > 0) {
    const base = Math.max(now, profile.unlimitedLivesUntil || 0);
    profile.unlimitedLivesUntil = base + pack.unlimitedMinutes * 60 * 1000;
    profile.lives = MAX_LIVES;
    profile.regenAt = 0;
  }
  if (pack.noAds) profile.noAdsBought = true;
  if (pack.marksStarter) profile.starterBought = true;
  weeklyPurchase(profile, now);
  return pack;
}
