// Local campaign progress. The wallet and item stock belong to TrainDash.
import { passTracks } from '../ui/native-offers.mjs';
import { weeklyDays, weeklyChests } from './weekly-template.mjs';

export const WEEKLY_LEVEL = 15;
export const PASS_LEVEL = 25;
export const LOCAL_PASS = 'June';
const DAY = 86400000;
const utcDay = time => Math.floor(time / DAY);
const missionKey = mission => mission.type + '/' + mission.target;
const missions = weeklyDays.flat();
const missionTypes = [...new Set(missions.map(m => m.type))];
const positiveInt = n => Number.isSafeInteger(n) && n > 0 ? n : 0;

export function weeklyEnd(start) {
  const midnight = utcDay(start) * DAY;
  const untilMonday = 7 - ((new Date(midnight).getUTCDay() + 6) % 7);
  return Math.min(start + 7 * DAY, midnight + untilMonday * DAY);
}

export function weeklyDay(run, now = Date.now()) {
  return Math.min(6, Math.max(0, utcDay(now) - utcDay(run.start)));
}

function createWeek(start) {
  return {start, counts:{}, claimed:[], chestClaims:[], logins:[], energy:0, bestStreak:0};
}

export function restoreEvents(raw) {
  const tiers = passTracks[LOCAL_PASS].map(row => row.tier);
  const savedTiers = raw?.passClaims?.[LOCAL_PASS];
  const events = {
    rewardRevision:positiveInt(raw?.rewardRevision),
    passTokens:positiveInt(raw?.passTokens),
    passClaims:{[LOCAL_PASS]:tiers.filter(n => Array.isArray(savedTiers) && savedTiers.includes(n))},
    weekly:null
  };
  const saved = raw?.weekly;
  if (!positiveInt(saved?.start) || !Number.isFinite(weeklyEnd(saved.start))) return events;
  const run = createWeek(saved.start);
  for (const type of missionTypes) run.counts[type] = positiveInt(saved.counts?.[type]);
  run.bestStreak = Math.max(run.counts[10], positiveInt(saved.bestStreak));
  const startDay = utcDay(run.start);
  if (Array.isArray(saved.logins)) run.logins = [...new Set(saved.logins.filter(n =>
    Number.isInteger(n) && n >= startDay && n * DAY < weeklyEnd(run.start)))];
  run.counts[13] = run.logins.length;
  for (const m of missions) {
    const key = missionKey(m);
    if (Array.isArray(saved.claimed) && saved.claimed.includes(key) && !run.claimed.includes(key)) {
      run.claimed.push(key);
      run.energy += energyFor(m);
    }
  }
  run.chestClaims = weeklyChests.map(c => c.energy).filter(n =>
    Array.isArray(saved.chestClaims) && saved.chestClaims.includes(n));
  events.weekly = run;
  return events;
}

export function loginOnDay(run, now) {
  const day = utcDay(now);
  if (now < run.start || now >= weeklyEnd(run.start) || run.logins.includes(day)) return;
  run.logins.push(day);
  run.counts[13] = run.logins.length;
}

export function activeWeek(profile, now = Date.now(), level = profile.currentLevel) {
  if (level < WEEKLY_LEVEL) return null;
  let run = profile.events.weekly;
  if (!run || now >= weeklyEnd(run.start)) run = profile.events.weekly = createWeek(now);
  if (now < run.start) return null;
  loginOnDay(run, now);
  return run;
}

export function missionCount(run, mission) {
  const count = run.counts[mission.type] || 0;
  if (mission.type === 10 && run.bestStreak >= mission.target) return mission.target;
  return Math.min(count, mission.target);
}

export function weeklyStatus(run, day, mission, now) {
  if (now < run.start || now >= weeklyEnd(run.start)) return 'Closed';
  if (weeklyDay(run, now) < day) return 'Future day';
  if (run.claimed.includes(missionKey(mission))) return 'Claimed';
  return missionCount(run, mission) >= mission.target ? 'Claim' : 'In progress';
}

function energyFor(mission) {
  return mission.rewards.find(([name]) => name === 'Energy')?.[1] || 0;
}

export function claimMission(run, day, mission, now) {
  if (weeklyStatus(run,day,mission,now) !== 'Claim') return false;
  run.claimed.push(missionKey(mission));
  run.energy += energyFor(mission);
  return true;
}

function add(run, type, amount = 1) {
  run.counts[type] = (run.counts[type] || 0) + amount;
}

export function weeklyCoins(profile, delta, now = Date.now()) {
  const run = activeWeek(profile, now);
  if (run && delta) add(run, delta > 0 ? 0 : 1, Math.abs(delta));
}

export function weeklyDouble(profile, amount) {
  const run = activeWeek(profile);
  if (run && amount > 0) { add(run,0,amount); add(run,11); }
}

const toolTypes = {shrink:4, magnet:4, cannon:5, tunnel:6, undo:14};
export function weeklyBooster(profile, id) {
  const run = activeWeek(profile);
  if (!run) return;
  add(run,2);
  if (Object.hasOwn(toolTypes,id)) add(run,toolTypes[id]);
}

export function weeklyPurchase(profile, now = Date.now()) {
  const run = activeWeek(profile, now);
  if (run) add(run, 12);
}

export function eventWin(profile, level, difficulty, firstTime, coins, now = Date.now()) {
  const run = activeWeek(profile, now, Math.max(profile.currentLevel,level));
  if (run) {
    add(run,7);
    add(run,10);
    run.bestStreak = Math.max(run.bestStreak,run.counts[10]);
    if (difficulty === 'Hard') add(run,8);
    if (difficulty === 'SuperHard') add(run,9);
    add(run,0,coins);
  }
  if (firstTime && level >= PASS_LEVEL) profile.events.passTokens++;
}


const stockForReward = { FruitCannon:'cannon', Tunnel:'tunnel', Shuffle:'shuffle', Shrink:'shrink', Undo:'undo', Magnet:'magnet' };

function grantRewardItems(profile, items, now) {
  for (const [item, quantity] of items) {
    if (item === 'Energy') continue;
    if (item === 'Coin') {
      profile.coins += quantity;
      weeklyCoins(profile, quantity, now);
    } else if (item === 'InfinityLife' || item === 'InfiniteLives') {
      profile.unlimitedLivesUntil = Math.max(now, profile.unlimitedLivesUntil) + quantity * 1000;
    } else if (Object.hasOwn(stockForReward,item)) {
      const key = stockForReward[item];
      profile.stock[key] = (profile.stock[key] || 0) + quantity;
    } else throw new Error('Unsupported local event reward: ' + item);
  }
}

// The caller saves the updated wallet and receipt in the same profile write.
export function collectEventReward(profile, request, now = Date.now()) {
  if (request.kind === 'mission') {
    const run = profile.events.weekly;
    if (profile.currentLevel < WEEKLY_LEVEL || !run || request.week !== run.start ||
        now < run.start || now >= weeklyEnd(run.start)) return false;
    const mission = weeklyDays[request.day]?.[request.index];
    if (!mission || !claimMission(run, request.day, mission, now)) return false;
    grantRewardItems(profile, mission.rewards, now);
    profile.events.rewardRevision++;
    return true;
  }

  let items, receipts;
  if (request.kind === 'pass') {
    if (profile.currentLevel < PASS_LEVEL || request.season !== LOCAL_PASS) return false;
    const row = passTracks[LOCAL_PASS].find(r => r.tier === request.id);
    if (!row || profile.events.passTokens < row.tokens) return false;
    items = row.free;
    receipts = profile.events.passClaims[LOCAL_PASS];
  } else if (request.kind === 'chest') {
    const run = profile.events.weekly;
    if (profile.currentLevel < WEEKLY_LEVEL || !run || request.week !== run.start ||
        now < run.start || now >= weeklyEnd(run.start)) return false;
    const chest = weeklyChests.find(c => c.energy === request.id);
    if (!chest || run.energy < chest.energy) return false;
    items = chest.rewards;
    receipts = run.chestClaims;
  } else return false;

  if (receipts.includes(request.id)) return false;
  grantRewardItems(profile, items, now);
  receipts.push(request.id);
  profile.events.rewardRevision++;
  return true;
}
