/* Original standalone H5 implementation of gameplay-facing booster transactions.
 * No remote economy, ad, IAP, server unlock or native-duration parity claims. */
import {planWave} from './spawns.mjs';
const IDS=['shuffle','cannon','tunnel','shrink','undo','magnet','addTime'];
const LABELS={shuffle:'Shuffle',cannon:'Cannon',tunnel:'Tunnel',shrink:'Shrink',undo:'Undo',magnet:'Magnet',addTime:'+30s'};
const DEFAULT={magnetMoves:5,magnetRadius:5,shrinkMoves:3,shrinkScale:.55,addSeconds:30};
const XY=(p)=>String(p).split(',').map(Number);
const distance=(a,b)=>{const [x,y]=XY(a),[u,v]=XY(b);return Math.hypot(x-u,y-v);};
const stockId=(id)=>Number.isInteger(id)?IDS[id]:id;
const openOrder=(dock)=>dock&&dock.n>0&&!dock.done&&!dock.closed&&!dock.covered&&dock.status!=='closed';
function initialBoosters(l){
 return {stock:Object.fromEntries(IDS.map(id=>[id,Math.max(0,Math.floor(l.boosterStock?.[id]??(id==='addTime'&&!l.timed?0:1)))])),magnet:0,shrink:0,uses:0};
}
function hitRadius(s,base,l){return s.boosters?.shrink>0?base*(l?.boosterConfig?.shrinkScale??DEFAULT.shrinkScale):base;}
function canTunnel(l,s,k){
 if(!k||k===s.pos||!l.adj?.[k])return false;
 if(l.tunnelTargets&&!l.tunnelTargets.includes(k))return false;
 if(!l.tunnelTargets&&Object.keys(l.adj[k]).length<3)return false;
 if(s.eligibleTunnelCells&&!s.eligibleTunnelCells.includes(k))return false;
 if(s.tail.some(t=>distance(k,t.pos)<.5))return false;
 return true;
}
function onStep(l,s,emit,options={}){
 if(!s.boosters?.magnet||options.inTunnel||options.delivering)return 0;
 const radius=l.boosterConfig?.magnetRadius??DEFAULT.magnetRadius;
 const cells=Object.keys(s.left).filter(k=>distance(k,s.pos)<=radius&&(!options.reachable||options.reachable(k)))
  .sort((a,b)=>distance(a,s.pos)-distance(b,s.pos)||a.localeCompare(b));
 for(const k of cells){
  const kind=s.left[k],empty=s.tail.find(t=>!t.kind);
  if(empty)empty.kind=kind;else s.tail.push({kind,pos:s.pos,...(s.layer!=null?{layer:s.layer}:{})});
  delete s.left[k];options.reposition?.(s);
  emit?.('magnet-pull',{kind,from:k,to:s.pos});
 }
 return cells.length;
}
function onArrive(l,s,emit,options={}){
 if(!s.boosters||options.teleportTransient)return;
 for(const attr of ['magnet','shrink']){
  if(s.boosters[attr]>0){const remaining=--s.boosters[attr];emit?.(remaining?'booster-tick':'booster-expire',{id:attr,remaining});}
 }
}
function conditions(l,s,id,o){
 if(!IDS.includes(id))return 'unknown-booster';
 if(s.done!=='ready')return 'board-not-ready';
 if(o.busy||s.resolving||s.busy)return 'busy';
 if((s.boosters?.stock?.[id]??0)<=0)return 'no-stock';
 switch(id){
 case 'undo':
  if(!o.previous||o.previous.done!=='ready')return 'no-previous-swipe';
  if(s.boosters.magnet||s.boosters.shrink||o.megaStarActive||o.undoBlocked)return 'undo-temporary-locked';
  break;
 case 'tunnel':
  if(!o.target)return 'choose-intersection';
  if(!canTunnel(l,s,o.target))return 'tunnel-blocked';
  if(!o.hooks?.tunnel)return 'missing-tunnel-runtime';
  break;
 case 'cannon':
  if(!o.target)return 'choose-dock';
  if(!openOrder(s.crates[o.target]))return 'dock-not-open';
  if(!s.tail.some(t=>t.kind===s.crates[o.target].kind))return 'no-matching-tail-fruit';
  if(!o.hooks?.cannon)return 'missing-cannon-runtime';
  break;
 case 'shuffle':
  if(Object.keys(s.left).length<=1)return 'not-enough-fruit';
  break;
 case 'addTime':
  if(!l.timed||!Number.isFinite(s.remainingSeconds)||s.remainingSeconds<=0)return 'clock-not-running';
  break;
 }
 return null;
}
function applyBooster(l,original,id,options={}){
 id=stockId(id);const first=conditions(l,original,id,options);
 const blocked=code=>({state:original,frames:[],events:[],result:'blocked',code});
 if(first)return blocked(first);
 let s=structuredClone(original);const frames=[],events=[];
 const emit=(event,p={})=>{
  events.push(event);if(options.capture!==false)frames.push({event,...p,state:structuredClone(s)});
 };
 const cfg={...DEFAULT,...l.boosterConfig};
 const stock=s.boosters.stock;stock[id]--;s.boosters.uses++;
 const spend=structuredClone(s.boosters);
 switch(id){
 case 'undo':
   s=structuredClone(options.previous);s.boosters=spend;
   // Undo restores board, not currency or the clock that elapsed during play.
   if(original.remainingSeconds!==undefined)s.remainingSeconds=original.remainingSeconds;
   emit('undo',{id,to:s.pos});
   break;
 case 'tunnel':{
   const valid=options.hooks.tunnel(s,options.target,emit);
   if(valid===false)return blocked('placement-rejected');
   break;
 }
 case 'cannon':{
   const valid=options.hooks.cannon(s,options.target,emit);
   if(valid===false)return blocked('delivery-rejected');
   break;
 }
 case 'shrink':
   s.boosters.shrink+=cfg.shrinkMoves;emit('shrink',{id,remaining:s.boosters.shrink,scale:cfg.shrinkScale});break;
 case 'magnet':
   s.boosters.magnet+=cfg.magnetMoves;emit('magnet',{id,remaining:s.boosters.magnet,radius:cfg.magnetRadius});break;
 case 'addTime':
   s.remainingSeconds+=cfg.addSeconds;emit('add-time',{id,added:cfg.addSeconds,remaining:s.remainingSeconds});break;
 case 'shuffle':{
   const counts={};const active=Object.keys(s.left),held=new Set(Object.keys(s.pending||{}));
   for(const k of Object.values(s.left))counts[k]=(counts[k]||0)+1;
   const none=l.spawn?.eligible?.length?l.spawn.eligible:active;
   const candidate=new Set([...none,...active]);
   const tuning={...l,spawn:{...l.spawn,eligible:[...candidate].filter(k=>!held.has(k)),relaxed:[],seed:(l.spawn?.seed??'')+'/shuffle'},
    waves:[{cells:null,byKind:counts,count:active.length}]};
   try{
     const fixed=planWave(tuning,0,{...s,spawnAttemptSeed:s.boosters.uses,reservedFruitCells:[...held]});
     if(Object.keys(fixed).every(p=>fixed[p]===s.left[p]))return blocked('no-placement-changed');
     s.left=fixed;emit('shuffle',{id,changed:active.length});
   }catch(e){if(e?.name==='WavePlanError')return blocked(e.code);throw e;}
   break;
 }
 }
 options.hooks?.settle?.(s,emit);
 emit('booster-used',{id,target:options.target||null});
 return {state:s,frames,events,result:s.done};
}

function hintIds(l,s,o={}){
 const wanted=new Map();
 for(const d of Object.values(s.crates||{}))if(openOrder(d))wanted.set(d.kind,Math.max(wanted.get(d.kind)||0,Math.max(1,Math.min(o.threshold??3,d.n))));
 const inTail=k=>s.tail.reduce((x,t)=>x+(t.kind===k),0);
 const close=k=>Object.entries(s.left).reduce((x,[p,j])=>x+(j===k&&distance(p,s.pos)<=(l.boosterConfig?.magnetRadius??DEFAULT.magnetRadius)),0);
 const stocked=id=>s.boosters?.stock?.[id]>0;
 const picked=[];
 if(stocked('cannon')&&[...wanted].some(([k,n])=>inTail(k)>=n))picked.push('cannon');
 if(stocked('tunnel')&&o.exits?.length&&o.exits.every(e=>e.wouldHit)&&Object.keys(l.adj).some(k=>canTunnel(l,s,k)))picked.push('tunnel');
 if(stocked('undo')&&o.previousExits>0&&o.currentExits<o.previousExits)picked.push('undo');
 if(stocked('magnet')&&[...wanted].some(([k,n])=>close(k)>=n))picked.push('magnet');
 if(stocked('addTime')&&l.timed&&o.clockRunning&&s.remainingSeconds>0&&s.remainingSeconds<=(o.blinkSeconds??30))picked.push('addTime');
 return picked;
}
export {IDS,LABELS,initialBoosters,applyBooster,onStep,onArrive,hitRadius,canTunnel,hintIds};
export default {IDS,LABELS,initialBoosters,applyBooster,onStep,onArrive,hitRadius,canTunnel,hintIds};
