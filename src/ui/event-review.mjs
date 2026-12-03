// Account examples live only in the UI review. Each review has its own state;
// none of these actions touches the profile, provider, purchases or ad SDK.
import boosters from '../engine/boosters.mjs';
import { weeklyDays, weeklyChests } from '../meta/weekly-template.mjs';
import { passTracks } from './native-offers.mjs';

import {weeklyEnd, weeklyStatus, loginOnDay, claimMission} from '../meta/event-progress.mjs';

const DAY = 86400000;
const sampleStart = Date.UTC(2026, 10, 30, 12);
function createReviewState() {
  return {
    pass: { template:'June', tokens:0, premium:false, run:1, credited:0, free:new Set(), paid:new Set(), phase:'Active' },
    weekly: { start:sampleStart, now:sampleStart, counts:{ 7:5, 0:250 }, claimed:[], logins:[], energy:0, chests:new Set() },
    lava: { step:0, phase:'Ready', revives:0, earned:0, synced:true, cooldown:false, pending:false, survivors:[10,6,2], prize:90, reviveLimit:1 },
    timer: { done:'ready', remainingSeconds:15, boosters:{stock:{addTime:1}, uses:0} },
    cloud: { scenario:'Mixed progress', choice:null, inGame:false }
  };
}
function button(action, title, disabled = false) {
  return `<button type="button" data-review-action="${action}" ${disabled ? 'disabled' : ''}>${title}</button>`;
}
function claimPass(pass, lane, index) {
  const row = passTracks[pass.template][index];
  if (!row || pass.phase === 'Closed' || pass.tokens < row.tokens || (lane === 'paid' && !pass.premium)) return;
  pass[lane].add(index);
}
function passUI(pass) {
  const eligible = pass.phase === 'Active';
  return `<p>${pass.phase} · ${pass.tokens} tokens · ${pass.premium ? 'Premium' : 'Free track'}</p>
    ${button('win','Win this attempt (+1)',!eligible || pass.credited===pass.run)}
    ${button('new','New eligible attempt',!eligible)}${button('premium','Preview Premium',!eligible || pass.premium)}
    ${button('end','End season',!eligible)}${button('finish','Finish end popup',pass.phase!=='Grace')}
    <ol class="sample-claims">${passTracks[pass.template].map((r,i) => `<li>Tier ${r.tier} · ${r.tokens} tokens
      ${['free','paid'].map(lane => button(lane+'-'+i,pass[lane].has(i) ? 'Claimed' : lane==='paid' ? 'Claim premium' : 'Claim free',
        pass[lane].has(i) || pass.tokens<r.tokens || (lane==='paid'&&!pass.premium) || pass.phase==='Closed')).join('')}</li>`).join('')}</ol>`;
}
function weeklyUI(run, day) {
  return `<p>${new Date(run.now).toISOString().slice(0,16).replace('T',' ')} UTC · ${run.energy} energy</p>
    ${button('next-day','Advance one day',run.now>=weeklyEnd(run.start))}${button('login','Daily login',run.logins.includes(Math.floor(run.now/DAY))||run.now>=weeklyEnd(run.start))}
    <ol class="sample-claims">${weeklyDays[day].map((m,i) => {
    const status = weeklyStatus(run,day,m,run.now);
    return `<li>${m.label} · ${Math.min(run.counts[m.type]||0,m.target)}/${m.target} ${button('count-'+i,'+1',status==='Closed' || status==='Future day' || m.type===13 || status==='Claimed')}
      ${button('claim-'+i,status,status!=='Claim')}</li>`;
  }).join('')}</ol>${button('lose','Reset win streak',run.now>=weeklyEnd(run.start))}
  <div>${weeklyChests.map(c=>button('chest-'+c.energy,run.chests.has(c.energy)?'Claimed':c.energy+' chest',run.chests.has(c.energy)||run.energy<c.energy||run.now>=weeklyEnd(run.start))).join('')}</div>`;
}
function lavaUI(run) {
  // Explicit sandbox inputs, independent of the seven pads in the prefab.
  const {survivors,prize} = run;
  const blocked = !run.synced || run.cooldown || run.pending;
  return `<p>Example · ${survivors.length-1} stages · ${survivors[0]} starters · prize ${prize} coins</p>
    <p>${run.phase} · Step ${run.step}/${survivors.length-1} · Survivors ${survivors[run.step]} · Earned ${run.earned}</p>
    ${run.phase==='Ready' ? button('sync',run.synced?'Synced':'Offline') + button('cooldown',run.cooldown?'Cooldown on':'Cooldown off') + button('pending',run.pending?'Unclaimed prize':'No pending prize') : ''}
    ${button('join','Join synced run',run.phase!=='Ready' || blocked)}${button('win','Win stage',run.phase!=='Playing')}
    ${button('lose','Lose stage',run.phase!=='Playing')}${button('revive','Revive this run',run.phase!=='Lost'||run.revives>=run.reviveLimit)}
    ${button('claim','Claim recorded prize',run.phase!=='Won')}`;
}
const cloudCases = ['Mixed progress','Equivalent saves','Unknown newer schema','Offline'];
function cloudUI(c) {
  const mixed = c.scenario===cloudCases[0];
  const message = c.choice ? 'Selected ' + c.choice + ' in this example.' :
    mixed ? c.inGame ? 'Conflict pending until Home.' : 'Choose a whole save at Home.' :
    c.scenario===cloudCases[1] ? 'Equivalent progress. No choice required.' : 'Keep the current save. Synchronization is blocked.';
  return `<label>Example <select id="cloud-example">${cloudCases.map(k=>`<option ${k===c.scenario?'selected':''}>${k}</option>`).join('')}</select></label>
    ${mixed ? '<p>Device · L45 · 100 coins · 2 boosters<br>Cloud · L42 · 500 coins · 5 boosters</p>' : ''}<p>${message}</p>
    ${mixed ? button('location',c.inGame?'Return home':'Enter level',!!c.choice)+button('device','Keep device',c.inGame||!!c.choice)+button('cloud','Keep cloud',c.inGame||!!c.choice) : ''}`;
}
function act(group, s, action, day) {
  if (group==='pass') {
    if (action==='new') s.run++;
    if (action==='win' && s.phase==='Active' && s.credited!==s.run) { s.credited=s.run; s.tokens++; }
    if (action==='premium' && s.phase==='Active') s.premium=true;
    if (action==='end' && s.phase==='Active') s.phase='Grace';
    if (action==='finish' && s.phase==='Grace') {
      passTracks[s.template].forEach((_,i)=>{claimPass(s,'free',i);claimPass(s,'paid',i);});
      s.phase='Closed';
    }
    const [lane,index]=action.split('-');
    if (lane==='free'||lane==='paid') claimPass(s,lane,Number(index));
  } else if (group==='weekly') {
    if (action==='next-day') s.now+=DAY;
    if (action==='login') loginOnDay(s,s.now);
    if (action==='lose') s.counts[10]=0;
    const [op,index]=action.split('-');
    const m=weeklyDays[day][Number(index)];
    if (op==='count' && m && m.type!==13) s.counts[m.type]=(s.counts[m.type]||0)+1;
    if (op==='claim' && m) claimMission(s,day,m,s.now);
    if (op==='chest' && s.energy>=Number(index) && s.now<weeklyEnd(s.start)) s.chests.add(Number(index));
  } else if (group==='lava') {
    if (s.phase==='Ready') {
      if (action==='sync') s.synced=!s.synced;
      if (action==='cooldown') s.cooldown=!s.cooldown;
      if (action==='pending') s.pending=!s.pending;
      if (action==='join' && s.synced && !s.cooldown && !s.pending) s.phase='Playing';
    }
    if (action==='win' && s.phase==='Playing' && ++s.step===s.survivors.length-1) {s.phase='Won';s.earned=s.prize;}
    if (action==='lose' && s.phase==='Playing') s.phase='Lost';
    if (action==='revive' && s.phase==='Lost' && s.revives<s.reviveLimit) {s.revives++;s.phase='Playing';}
    if (action==='claim' && s.phase==='Won') s.phase='Claimed';
  } else if (group==='timer') {
    if (action==='add-time') Object.assign(s,boosters.applyBooster({timed:true},s,'addTime').state);
    if (action==='expire') s.remainingSeconds=0;
  } else {
    if (action==='location') s.inGame=!s.inGame;
    if (!s.inGame && !s.choice && ['device','cloud'].includes(action)) s.choice=action;
  }
}

export function attachAccountExample(card, id) {
  const group = ['pass','weekly','lava'].includes(id) ? id : id==='cloud-merge' ? 'cloud' : id==='booster-time' ? 'timer' : null;
  if (!group) return;
  const box = document.createElement('details');
  box.className='account-example';
  box.innerHTML='<summary>Test account example</summary><div></div>';
  const footer = card.querySelector('.service-card footer');
  if (footer) footer.before(box);
  else {
    const stage = card.querySelector('.prefab-stage') || card;
    stage.append(box);
  }
  const body=box.lastElementChild;
  let state=createReviewState()[group];
  const day=()=>{
    const activeTab = card.querySelector('.wk-tab.is-active');
    if (activeTab) return Number(activeTab.dataset.day || 0);
    return Number(card.querySelector('#weekly-day')?.value || 0);
  };
  function render() {
    const views={pass:passUI,weekly:weeklyUI,lava:lavaUI,cloud:cloudUI,timer: s =>
      `<p>Timed board · ${s.remainingSeconds}s · ${s.boosters.stock.addTime} Add Time left</p>` +
      button('add-time','Use +30s',s.remainingSeconds<=0 || !s.boosters.stock.addTime) +
      button('expire','Expire clock',s.remainingSeconds<=0)};
    body.innerHTML=views[group](state,day())+button('reset','Reset example');
    const select=body.querySelector('#cloud-example');
    if (select) select.onchange=()=>{state.scenario=select.value;state.choice=null;state.inGame=false;render();};
  }
  body.onclick=event=>{
    const action=event.target.closest('[data-review-action]');
    if (!action || action.disabled) return;
    if (action.dataset.reviewAction==='reset') {
      const template=state.template;state=createReviewState()[group];if (template) state.template=template;
    } else act(group,state,action.dataset.reviewAction,day());
    render();
  };
  card.querySelector('#weekly-day')?.addEventListener('change',render);
  card.addEventListener('weekly-day-change', render);
  card.querySelector('#pass-template')?.addEventListener('change',event=>{
    state=createReviewState().pass;state.template=event.target.value;render();
  });
  render();
}
