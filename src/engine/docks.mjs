/* Local V4 shutter / extra-bench transactions; no IAP/UI settings or online
 * inventory. Native shutter trace: 0x1e029fc, 0x1e0212c, 0x1e02ae0.
 * Extra transfer is an explicitly limited offline relocation (not native RNG).
 */
const work=(d)=>!!d&&!d.done&&d.n>0;
const size=(d)=>d?.n||0;
const clone=x=>structuredClone(x);
function setupDocks(raw,project){
 const out={shutter:raw.flags?.stateChangingCrates===true,docks:{}};
 for(const d of raw.docks||[]){
  const cell=project(...d.drive), marker=project(...d.marker);
  out.docks[cell]={lane:d.lane,marker,closed:d.closed===true,extra:d.extra===true};
 }
 return out;
}
function liveOrder(l,s,k){return s.dockOrders?.[k]??l.targets[k]?.order??[]}
function syncFlags(l,s){
 if(!l.docks?.docks)return;
 for(const k of Object.keys(s.crates)){
  const d=s.crates[k], cfg=l.docks.docks[k];
  if(!cfg)continue;
  const closed=s.shutters?.states?.[k];
  d.covered=!!d.coveredByCurtain;
  d.closed=d.covered||closed==='closed'||(cfg.extra&&!s.extraDockUnlocked?.[k]);
 }
}
function activeCells(l,s){return Object.keys(s.crates).filter(k=>work(s.crates[k])&&!s.crates[k].coveredByCurtain&&(!l.docks?.docks[k]?.extra||s.extraDockUnlocked?.[k]));}
function chooseOpen(l,s,keys){
 const tailCounts=new Map();for(const t of s.tail||[])tailCounts.set(t.kind,(tailCounts.get(t.kind)||0)+1);
 const score=k=>Math.min(size(s.crates[k]),tailCounts.get(s.crates[k].kind)||0);
 return keys.slice().sort((a,b)=>score(b)-score(a)||((l.docks?.docks[a]?.lane??0)-(l.docks?.docks[b]?.lane??0))||a.localeCompare(b))[0];
}
function ensureReachable(l,s,emit){
 if(!s.shutters)return;
 const keys=activeCells(l,s), states=s.shutters.states;
 const note=(cell,mode)=>{if(states[cell]!==mode){states[cell]=mode;syncFlags(l,s);emit?.('dock-state',{target:cell,mode});}};
 if(keys.length===1){note(keys[0],'lock-open');}
 else if(keys.length&&!keys.some(k=>states[k]!=='closed'))note(chooseOpen(l,s,keys),'open');
 syncFlags(l,s);
}
function initDocks(l,s){
 if(!l.docks?.docks)return;
 s.shutters={states:{},toggles:0,blockedAttempts:0};
 s.extraDockUnlocked={};
 s.dockOrders=Object.fromEntries(Object.keys(s.crates).map(k=>[k,clone(l.targets[k]?.order||[])]));
 for(const [k,cfg] of Object.entries(l.docks.docks)){
  if(!s.crates[k])continue;
  s.shutters.states[k]=cfg.closed?'closed':'open';
  s.crates[k].coveredByCurtain=(l.barriers?.curtainByCell?.[k]?.length||0)>0;
 }
 ensureReachable(l,s);
}
function onCurtainChanged(l,s,emit){
 if(!s.shutters)return;
 for(const [k,d] of Object.entries(s.crates)){
  const ids=l.barriers?.curtainByCell?.[k]||[];
  const was=d.coveredByCurtain;d.coveredByCurtain=ids.some(i=>!s.barriers?.curtains?.[i]?.open);
  if(was&&!d.coveredByCurtain)emit?.('dock-reveal',{target:k});
 }
 ensureReachable(l,s,emit);
}
function rejectDock(s,k){if(s.shutters&&s.crates[k]?.closed)s.shutters.blockedAttempts++;}
function endVisit(l,s,from,{sent=0}={},emit){
 const st=s.shutters;
 if(!st)return;
 ensureReachable(l,s,emit);
 if(!sent||!l.docks.shutter||st.states[from]!=='open')return;
 const keys=activeCells(l,s);
 if(keys.length<=1||!keys.includes(from))return;
 const candidates=keys.filter(k=>k!==from&&st.states[k]==='closed');
 // With no other candidate that can receive work, never close the just used dock.
 if(!candidates.length)return;
 const next=chooseOpen(l,s,candidates);
 st.states[next]='open';st.states[from]='closed';st.toggles++;
 syncFlags(l,s);
 emit?.('dock-state',{target:next,mode:'open'});
 emit?.('dock-state',{target:from,mode:'closed'});
 syncFlags(l,s);
}
function unlockExtra(l,s,extra,emit){
 const cfg=l.docks?.docks?.[extra], state=s.crates[extra];
 if(!cfg?.extra||!state||s.extraDockUnlocked?.[extra]||s.done!=='ready'||s.resolving)return {ok:false,reason:'extra-unavailable'};
 const counts=new Map();for(const t of s.tail)if(t.kind)counts.set(t.kind,(counts.get(t.kind)||0)+1);
 const sources=[];
 for(const [k,d] of Object.entries(s.crates)){
  if(k===extra||d.done||d.coveredByCurtain||l.docks.docks[k]?.extra)continue;
  const order=liveOrder(l,s,k);
  for(let i=d.index+1;i<order.length;i++){
   if(order[i].n>0)sources.push({cell:k,i,order,crate:order[i],priority:Math.min(order[i].n,counts.get(order[i].kind)||0)});
  }
 }
 sources.sort((a,b)=>b.priority-a.priority||b.i-a.i||a.cell.localeCompare(b.cell));
 const chosen=sources[0];
 if(!chosen)return {ok:false,reason:'no-unstarted-order'};
 // An unstarted whole tray moves without touching active orders, history or fruit counts.
 const [crate]=chosen.order.splice(chosen.i,1);
 s.dockOrders[extra]=[clone(crate)];s.extraDockUnlocked[extra]=true;
 Object.assign(state,{kind:crate.kind,n:crate.n,index:0,cap:crate.n,done:false});
 s.shutters.states[extra]='open';syncFlags(l,s);
 emit?.('dock-unlock',{target:extra,from:chosen.cell,kind:crate.kind,count:crate.n});
 return {ok:true,from:chosen.cell,count:crate.n};
}
function docksKey(s){
 return s.shutters?JSON.stringify([s.shutters.states,s.extraDockUnlocked,s.dockOrders]):'';
}
export {setupDocks,initDocks,onCurtainChanged,rejectDock,endVisit,unlockExtra,liveOrder,docksKey};
export default {setupDocks,initDocks,onCurtainChanged,rejectDock,endVisit,unlockExtra,liveOrder,docksKey};
