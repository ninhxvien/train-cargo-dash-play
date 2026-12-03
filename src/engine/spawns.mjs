/* Offline H5 spawn planner. Only fixed author cells are 1:1. For unnumbered waves,
 * this planner reproduces eligible map anchors and authored quotas, not Android RNG.
 * Coordinates are already projected to x,z strings by the data adapter. */
class WavePlanError extends Error {
 constructor(code,l,i,extra={}) {
   super(code+' (asset '+(l?.sourceId??'?')+', wave '+(i+1)+')');
   this.name='WavePlanError'; this.code=code; this.detail={asset:l?.sourceId,wave:i+1,...extra};
 }
}
function fail(code,l,i,extra){throw new WavePlanError(code,l,i,extra)}
function hash32(str){
 let h=2166136261;
 for(const c of String(str)) h=Math.imul(h^c.charCodeAt(0),16777619);
 return h>>>0;
}
function shuffled(all,seed){
 const a=all.slice();let s=seed>>>0||0x9e3779b9;
 for(let i=a.length-1;i>0;i--){
  s^=s<<13;s^=s>>>17;s^=s<<5;
  const j=(s>>>0)%(i+1);[a[i],a[j]]=[a[j],a[i]];
 }
 return a;
}
function quotaOf(w,l,i){
 const rows=Array.isArray(w?.byKind)?w.byKind:Object.entries(w?.byKind||{});
 const counts=new Map();let total=0;
 for(const row of rows){
  const [k,n]=row||[];
  if(typeof k!=='string'||!k||!Number.isSafeInteger(n)||n<0)fail('invalid-quota',l,i,{row});
  if(n){counts.set(k,(counts.get(k)||0)+n);total+=n;}
 }
 if(w.count!==undefined&&w.count!==total)fail('count-quota-mismatch',l,i,{count:w.count,total});
 return {counts,total};
}
function occupancy(l,s){
 const unavailable=new Set([s?.pos||l.start,...(s?.reservedFruitCells||[])]);
 for(const tail of s?.tail||[]){
  const p=tail?.pos||tail;
  if(typeof p!=='string')continue;
  const [x,z,h=0]=p.split(',').map(Number);
  const nearX=Math.round(x),nearZ=Math.round(z),nearH=Math.round(h);
  if(Math.hypot(x-nearX,z-nearZ)<.43&&Math.abs(h-nearH)<.45)unavailable.add(nearX+','+nearZ+(nearH?','+nearH:''));
 }
 return unavailable;
}
function inspectWave(l,i,s){
 const w=l?.waves?.[i];
 if(!w)fail('missing-wave',l,i);
 const {counts,total}=quotaOf(w,l,i);
 if(w.cells!==null&&w.cells!==undefined){
  const tally=new Map();
  const cells=Object.entries(w.cells);
  for(const [p,k] of cells){
   if(!Object.hasOwn(l.adj,p))fail('fixed-fruit-off-road',l,i,{cell:p,kind:k});
   if(!counts.has(k))fail('fixed-fruit-unknown-kind',l,i,{cell:p,kind:k});
   tally.set(k,(tally.get(k)||0)+1);
  }
  if(cells.length!==total||[...counts].some(([k,n])=>tally.get(k)!==n))fail('fixed-quota-mismatch',l,i,{expected:[...counts],actual:[...tally]});
  return {mode:'fixed',total,placements:{...w.cells}};
 }
 const cfg=l.spawn||{};
 if(total===0)return {mode:'offline-seeded',total,placements:{}};
 const blocked=new Set(cfg.blocked||[]), openOnly=s?.eligibleFruitCells?new Set(s.eligibleFruitCells):null;
 const reach=l.spawnReachable?new Set(l.spawnReachable):null;
 const allowed=p=>typeof p==='string'&&Object.hasOwn(l.adj,p)&&!blocked.has(p)&&(!reach||reach.has(p));
 const unique=xs=>[...new Set(xs||[])].filter(allowed).sort();
 const ordinary=unique(cfg.eligible);
 const ordinarySet=new Set(ordinary);
 // A priority marker is not a loophole around the eligible or exclusion lists.
 const priority=unique(cfg.priority).filter(x=>ordinarySet.has(x));
 const prioritySet=new Set(priority);
 const relaxed=unique(cfg.relaxed).filter(x=>!ordinarySet.has(x));
 const seed=hash32([l.sourceId,cfg.seed??'offline',i,s?.spawnAttemptSeed??0].join(':'));
 const pools=[shuffled(priority,seed^0x1f1f1f1f),shuffled(ordinary.filter(p=>!prioritySet.has(p)),seed^0xcafef00d),shuffled(relaxed,seed^0x47ee9658)];
 const occupied=occupancy(l,s), exposed=s?.preferredFruitCells?new Set(s.preferredFruitCells):null;
 const accessible=p=>!openOnly||openOnly.has(p), visible=p=>!exposed||exposed.has(p);
 const available=pools.flat().filter(accessible);
 const chosen=available.filter(p=>visible(p)&&!occupied.has(p))
   .concat(available.filter(p=>visible(p)&&occupied.has(p)),available.filter(p=>!visible(p)&&!occupied.has(p)),available.filter(p=>!visible(p)&&occupied.has(p)));
 if(chosen.length<total)fail('insufficient-spawn-capacity',l,i,{eligible:ordinary.length,relaxed:relaxed.length,closed:ordinary.length+relaxed.length-chosen.length,expected:total});
 // Do not pick arbitrary new kinds when runtime differs from Android. Shuffle only
 // relative positions of exact configured quota entries under the offline seed.
 const bag=[];for(const [k,n] of counts)for(let j=0;j<n;j++)bag.push(k);
 const kinds=shuffled(bag,seed^0x3b156c38);
 const placements=Object.fromEntries(chosen.slice(0,total).map((p,j)=>[p,kinds[j]]));
 return {mode:'offline-seeded',seed,total,candidates:chosen.length,priority:chosen.slice(0,total).filter(p=>prioritySet.has(p)).length,
  relaxation:chosen.slice(0,total).filter(p=>!ordinarySet.has(p)).length,occupied:chosen.slice(0,total).filter(p=>occupied.has(p)).length,placements};
}
function planWave(l,i,s){return inspectWave(l,i,s).placements}
function validatePlan(l){return (l.waves||[]).map((_w,i)=>inspectWave(l,i));}
export {planWave,inspectWave,validatePlan,WavePlanError};
export default {planWave,inspectWave,validatePlan,WavePlanError};
