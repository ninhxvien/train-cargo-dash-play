/*
 * V4 research model of the authored Secret Collectible / MegaStar loop.
 * Gameplay-facing functions only, no Unity assets, SDK, purchase, or native RNG.
 * Evidence: SecretCollectibleSpawnHandler.ShouldBeSecret 0x1e82ca4;
 * MegaStarsController.OnPillEaten 0x1e98c8c, OnHeadEnterTile 0x1e9906c,
 * OnBlockedWhileInvincible 0x1e994cc, OnArrivedAtDestination 0x1e98c58;
 * SwitchingTubeLinkRuntime.TryDestroyLinkedTube 0x1e4b99c.
 */
const DEFAULT_CATCH=6,DEFAULT_ACTIVE=4;
const dirs=['N','E','S','W'];
const flat=p=>String(p).split(',').slice(0,2).join(',');
const finitePositive=n=>Number.isFinite(n)&&n>0;
const in01=n=>Number.isFinite(n)?Math.min(1,Math.max(0,n)):0;
const token=(stage,p)=>stage+':'+p;
function h01(seed){
 let x=2166136261;
 for(const c of String(seed)){x^=c.charCodeAt(0); x=Math.imul(x,16777619);}
 x=(x^(x>>>16))>>>0; x=Math.imul(x,0x7feb352d); x=(x^(x>>>15))>>>0;
 return x/4294967296;
}
function prepMapValue(v){return Array.isArray(v)?v:[v?.x,v?.y];}
/** Canonical input coordinates are Tiled/game x and y-up; project emits model key. */
function prepare(raw,project){
 if(typeof project!=='function')throw new TypeError('MegaStar requires the project(x,y) used by the model');
 const overlay=raw.overlays||{}, waveMarkers={};
 const forcedIndices=[...new Set((raw.special?.megaStarForcedAtCollectibleIndices||[]).filter(x=>Number.isInteger(x)&&x>=0))].sort((a,b)=>a-b);
 const baked=(overlay.secretMarkers||[]).map(m=>{
   if(![m.x,m.y,m.wave].every(Number.isInteger)||m.wave<1)throw Error('Invalid SecretCollectible marker');
   return {wave:m.wave-1,key:flat(project(m.x,m.y))};
 });
 for(const a of baked)(waveMarkers[a.wave]??={})[a.key]=true;
 const linkedByGate={}, tubes={};
 for(const t of overlay.tubeGates||[]){
  const [x,y]=prepMapValue(t.tube), at=flat(project(x,y));
  if(![x,y].every(Number.isInteger)||tubes[at]||!Array.isArray(t.gates)||t.gates.length<1||!t.replacement||
     typeof t.basePorts!=='string'||t.basePorts.split('').some(d=>!dirs.includes(d)))
   throw Error('Invalid linked tube record @'+at);
  const gates=t.gates.map(g=>{const [a,b]=prepMapValue(g);if(![a,b].every(Number.isInteger))throw Error('Invalid linked gate @'+at);
    const key=flat(project(a,b)); if(linkedByGate[key])throw Error('Overlapping linked gates @'+key);
    linkedByGate[key]=at; return key;
  });
  tubes[at]={at,replacement:t.replacement,ports:t.basePorts,gates};
 }
 const board=raw.spawn?.board||{};
 const lo=in01(board.secretSpawnChanceMin),hi=in01(board.secretSpawnChanceMax);
 const study=raw.research?.megastar||{};
 const explicitPolicy=study.enableDynamicSecret!==false;
 return {
  waveMarkers,forcedIndices,linkedByGate,tubes,seed:String(raw.source?.textSHA256||raw.id||raw.name||'local'),
  secretRoll:!!board.enabled&&explicitPolicy&&Math.max(lo,hi)>0,
  minSecretChance:Math.min(lo,hi),maxSecretChance:Math.max(lo,hi),
  catchSeconds:finitePositive(study.catchSeconds)?study.catchSeconds:DEFAULT_CATCH,
  activeSeconds:finitePositive(study.activeSeconds)?study.activeSeconds:DEFAULT_ACTIVE,
  // Use explicitly supplied local study appearance chances only; native remote may differ.
  localStarChance:in01(study.starAppearChance),
  enabled:study.enabled!==false
 };
}
/** JSON-safe and cloneable. Keep with undo/restart snapshot. */
function initial(l){return {
  collectedSecrets:0,seenSecret:{},waiting:[],road:{},
  active:false,remaining:0,destroyedDuringSwipe:false,
  destroyedGates:{},destroyedTubes:{},used:0,
};}
function hasOwn(o,k){return Object.prototype.hasOwnProperty.call(o,k);}
function isInvincible(s){return s.stars?.active===true;}
function canBypassArrow(s, at){return isInvincible(s)||hasOwn(s.stars?.destroyedGates||{},flat(at));}
function canBreakLinked(l,s,at){
 const k=flat(at);return isInvincible(s)&&!!l.star?.linkedByGate?.[k]&&!hasOwn(s.stars.destroyedGates,k);
}
function routeOverride(l,s,at){
 const key=flat(at);
 return hasOwn(s.stars?.destroyedTubes||{},key) ? l.star?.tubes?.[key]||null : null;
}
function isSecret(l,s,ev){
 const config=l.star,stage=Number.isInteger(ev.wave)?ev.wave:s.wave;
 if(!config?.enabled||!Number.isInteger(stage)||stage<0||typeof ev.at!=='string')return false;
 if(config.waveMarkers[stage]?.[flat(ev.at)])return true;
 if(!config.secretRoll) return false;
 const waveProbability=config.minSecretChance+(config.maxSecretChance-config.minSecretChance)*h01(config.seed+'/secret-rate/'+stage);
 return h01(config.seed+'/secret-cell/'+stage+'/'+ev.at)<waveProbability;
}
/** Native creates a waiting star request; it does not instantly make the head immune. */
function request(l,s,v={},emit){
 const m=l.star,t=s.stars;
 if(!m?.enabled||!t||s.done!=='ready')return false;
 const source=v.source||'local-study';
 if(!['secret-authored','secret-local-probability','local-study'].includes(source))return false;
 t.waiting.push({source,from:v.at||s.pos,catchRemaining:m.catchSeconds,activeDuration:m.activeSeconds,id:++t.used});
 emit?.('megastar-request',{id:t.used,source,at:v.at||s.pos});
 return true;
}
function onPickup(l,s,ev={},emit){
 const t=s.stars,m=l.star;
 if(!m?.enabled||!t||!ev.kind||!isSecret(l,s,ev))return false;
 const stage=Number.isInteger(ev.wave)?ev.wave:s.wave, p=m.secretRoll?ev.at:flat(ev.at), k=token(stage,p);
 if(hasOwn(t.seenSecret,k))return false;
 t.seenSecret[k]=true;
 const index=t.collectedSecrets++;
 emit?.('secret-pickup',{at:ev.at,wave:stage+1,index,kind:ev.kind});
 if(m.forcedIndices.includes(index)){
   return request(l,s,{source:'secret-authored',at:ev.at},emit);
 }
 if(m.localStarChance>0&&h01(m.seed+'/local-star/'+index)<m.localStarChance)
   return request(l,s,{source:'secret-local-probability',at:ev.at},emit);
 return false;
}
function canPlace(l,s,p,options){
 if(!l.adj?.[p]||p===s.pos||l.tunnels?.[p]||l.targets?.[p]||
   hasOwn(s.stars.road,p)||hasOwn(s.left||{},p)||hasOwn(s.pending||{},p))return false;
 if(typeof options.canPlace==='function'&&!options.canPlace(p,s))return false;
 return !(s.tail||[]).some(q=>q.pos===p);
}
/** H5 deterministic safe stop list. Native grass flight/grid candidate order is not matched. */
function findRoadCell(l,s,options){
 const todo=[s.pos],known=new Set(todo), stops=new Set(l.stop||[]);
 let fifo=0, provisional=null;
 while(fifo<todo.length){
   const here=todo[fifo++];
   if(canPlace(l,s,here,options)){
    provisional??=here;
    if(stops.has(here))return here;
   }
   // Structural adjacency alone is insufficient if mutable LDF blocks a route.
   for(const [dir,p] of Object.entries(l.adj?.[here]||{})){
    if(known.has(p)||(typeof options.canTraverse==='function'&&!options.canTraverse(here,p,dir,s)))continue;
    known.add(p);todo.push(p);
   }
 }
 return provisional;
}
function placeWaiting(l,s,options={},emit){
 const t=s.stars;
 if(!t?.waiting.length||s.done!=='ready')return false;
 const p=findRoadCell(l,s,options);
 if(!p)return false; // retain one legitimate request until a cell becomes usable
 const v=t.waiting.shift();t.road[p]=v;
 emit?.('megastar-land',{at:p,from:v.from,source:v.source,id:v.id,seconds:v.catchRemaining});
 return true;
}
function collect(s,at,emit){
 const t=s.stars,o=t?.road?.[at];
 if(!o)return false;
 delete t.road[at];
 t.active=true;t.remaining=o.activeDuration;t.destroyedDuringSwipe=false;
 emit?.('megastar-collected',{at,source:o.source,id:o.id,seconds:t.remaining});
 return true;
}
function expireActive(s,reason,emit){
 const t=s.stars;
 if(!t?.active)return false;
 t.active=false;t.remaining=0;t.destroyedDuringSwipe=false;
 emit?.('megastar-expired',{reason});
 return true;
}
/** Multiple gates may identify a single linked tube; emit its removal once. */
function onBreakLink(l,s,gateCell,emit){
 const m=l.star,t=s.stars,gate=flat(gateCell),tube=m?.linkedByGate?.[gate];
 if(!m||!t||!tube||!isInvincible(s))return false;
 t.destroyedGates[gate]=true;
 if(hasOwn(t.destroyedTubes,tube))return false;
 const cfg=m.tubes[tube];t.destroyedTubes[tube]=true;
 emit?.('linked-tube-open',{at:tube,gate,ports:cfg.ports,replacement:cfg.replacement});
 return true;
}
/** Engine callback only commits capabilities tagged as native LDF. */
function tryBreak(l,s,at,mode,tryDestroy,emit){
 if(!isInvincible(s)||typeof at!=='string')return false;
 const k=flat(at);
 const outcome=typeof tryDestroy==='function'?tryDestroy(at,mode,s):null;
 const activeBreak=outcome===true||outcome?.destroyed===true;
 const linkedBreak=canBreakLinked(l,s,k);
 if(!activeBreak&&!linkedBreak)return false;
 if(linkedBreak)onBreakLink(l,s,k,emit);
 if(mode==='blocked')expireActive(s,'destroyed-blocker',emit);
 else s.stars.destroyedDuringSwipe=true;
 emit?.('megastar-break',{at,mode,linked:linkedBreak});
 return true;
}
/** Call after authoritative arrival on each cell, not on target preview. */
function onStep(l,s,{at=s.pos,tryDestroy}={},emit){
 if(!s.stars)return {collected:false,destroyed:false};
 const collected=collect(s,at,emit);
 return {collected,destroyed:tryBreak(l,s,at,'traversed',tryDestroy,emit)};
}
function onBlocked(l,s,{at,tryDestroy}={},emit){
 return {destroyed:tryBreak(l,s,at,'blocked',tryDestroy,emit),retry:false};
}
function onArrival(l,s,options={},emit){
 if(typeof options==='function'){emit=options;options={};}
 if(!s.stars)return false;
 if(s.stars.destroyedDuringSwipe)expireActive(s,'destroyed-during-swipe',emit);
 return placeWaiting(l,s,options,emit);
}
function advance(l,s,seconds,emit){
 const t=s.stars;
 if(!t||s.done!=='ready'||!finitePositive(seconds))return false;
 let changed=false;
 for(const [p,v] of Object.entries(t.road)){
   v.catchRemaining=Math.max(0,v.catchRemaining-seconds);
   if(v.catchRemaining<=0){delete t.road[p];emit?.('megastar-missed',{at:p,id:v.id});changed=true;}
 }
 if(!t.active)return changed;
 t.remaining=Math.max(0,t.remaining-seconds);
 // With a traversed destruction, preserve active status through the same swipe.
 if(t.remaining===0&&!t.destroyedDuringSwipe)return expireActive(s,'time',emit)||changed;
 return changed;
}
function stateKey(s){
 const t=s.stars;
 if(!t||!t.collectedSecrets&&!t.waiting.length&&!Object.keys(t.road).length&&!t.active&&
    !Object.keys(t.destroyedTubes).length&&!Object.keys(t.destroyedGates).length)return '';
 return JSON.stringify(t);
}
export {prepare,initial,isSecret,request,onPickup,placeWaiting,onStep,onBlocked,onArrival,advance,
  isInvincible,canBypassArrow,canBreakLinked,onBreakLink,routeOverride,stateKey};
export default {prepare,initial,isSecret,request,onPickup,placeWaiting,onStep,onBlocked,onArrival,advance,
  isInvincible,canBypassArrow,canBreakLinked,onBreakLink,routeOverride,stateKey};
