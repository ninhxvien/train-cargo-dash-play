/* Tiled barrier state for the offline V4 runtime; Sprite/Collider timing is
 * recreated at command boundaries. Native traces: WallHealthController
 * 0x1e4e394/0x1e4e49c, RoadExplosionController 0x1b91548,
 * RisingBlockController 0x1de91dc/0x1de928c/0x1deab40,
 * CurtainGroupRuntime 0x1d79024 (matching fruit eaten, not fruit delivered). */
const flat=p=>String(p).split(',').slice(0,2).join(',');
const layer=p=>Number(String(p).split(',')[2]||0);
const xy=p=>flat(p).split(',').map(Number);
const neighbors=p=>{const [x,y]=xy(p);return [[x-1,y],[x+1,y],[x,y-1],[x,y+1]].map(a=>a.join(','))};
const overlap=(pos,p)=>{const [x,z]=xy(pos),[a,b]=xy(p);return Math.abs(layer(pos)-layer(p))<.45&&Math.hypot(x-a,z-b)<.51;};
function setupBarriers(raw,options={}){
 const h=raw.h, key=(x,y)=>x+','+(h-1-y), o=raw.overlays||{};
 const a=new Map((o.wallTiles||[]).map(t=>[key(t.x,t.y),t]));
 const walls={}, used=new Set();
 for(const g of o.wallGroups||[]){
  const root=key(...g.seed), pile=[root], seen=new Set(pile);
  if(!a.has(root))throw Error('Wall group seed missing: '+g.group);
  for(let q=0;q<pile.length;q++)for(const p of neighbors(pile[q]))if(!seen.has(p)&&a.has(p)){seen.add(p);pile.push(p);}
  if(pile.length!==g.area||pile.some(p=>used.has(p)))throw Error('Wall group area mismatch: '+g.group);
  pile.forEach(p=>used.add(p));
  const ends=pile.filter(p=>a.get(p).category==='DestructibleWall');
  const health=g.health, target=Math.min(2,ends.length);
  if(!ends.length||!Number.isInteger(health)||health<1)throw Error('Wall ends/health missing '+g.group);
  walls[g.group]={cells:pile,ends,health,requiredEnds:target};
 }
 const unmatchedWall=[...a.keys()].filter(p=>!used.has(p));
 const rising={}, risingByCell={};
 for(const t of o.rising||[]){
  const p=key(t.x,t.y), id=p+'@'+t.layer;
  if(rising[id])throw Error('Duplicate rising marker '+id);
  rising[id]={p,low:true,quota:t.deliveriesToLower,layer:t.layer,basePorts:t.basePorts};
  (risingByCell[p]??=[]).push(id);
  if(!Number.isInteger(rising[id].quota)||rising[id].quota<1)throw Error('Rising quota missing '+id);
 }
 const curtains={};
 for(const t of o.curtainGroups||[]){
  if(!Array.isArray(t.cells)||t.cells.length!==t.area||!Number.isInteger(t.needCount)||t.needCount<1||!options.kinds?.[t.needKind])throw Error('Curtain data unsupported '+t.group);
  curtains[t.group]={cells:t.cells.map(([x,y])=>key(x,y)),kind:options.kinds[t.needKind],count:t.needCount};
 }
 const index=(v)=>{let byCell={};for(const [id,x] of Object.entries(v))for(const p of x.cells)(byCell[p]??=[]).push(id);return byCell;};
 return {walls,rising,risingByCell,curtains,wallByCell:index(walls),curtainByCell:index(curtains),unmatchedWall};
}
function initBarriers(l){
 const b=l.barriers||{};
 return {walls:Object.fromEntries(Object.entries(b.walls||{}).map(([id,v])=>[id,{health:v.health,open:false}])),
  rising:Object.fromEntries(Object.entries(b.rising||{}).map(([p])=>[p,{open:true,tokens:1,count:0,waiting:false}])),
  curtains:Object.fromEntries(Object.entries(b.curtains||{}).map(([id,v])=>[id,{remaining:v.count,open:false}]))};
}
function isOpen(l,s,cell,dir,options={}){
 const k=flat(cell), model=l.barriers,state=s.barriers;
 if(!model||!state||layer(cell)>.5)return true;
 if(model.unmatchedWall.includes(k))return false;
 if(model.wallByCell[k]?.some(i=>!state.walls[i].open))return false;
 if(model.curtainByCell[k]?.some(i=>!state.curtains[i].open))return false;
 if(model.risingByCell[k]?.some(id=>!state.rising[id].open))return false;
 return true;
}
function onMove(l,s,from,to,emit){
 const b=s.barriers;
 if(!b)return;
 const before=flat(from),after=flat(to);
 if(layer(from)<.5&&(before!==after||layer(to)>.5))for(const id of l.barriers.risingByCell[before]||[]){const r=b.rising[id];if(r.tokens>0){r.tokens=0;r.count=0;r.waiting=true;}}
 const pose=[s.pos,...s.tail.map(x=>x.pos)];
 for(const [id,v] of Object.entries(b.rising)){
  const {p,quota}=l.barriers.rising[id];
  if(v.open&&v.waiting&&!pose.some(c=>overlap(c,p))){v.open=false;v.waiting=false;emit?.('rising-close',{at:p,id,remaining:quota});}
 }
}
function onDelivery(l,s,info,emit){
 const b=s.barriers,m=l.barriers;
 if(!b||!info?.completed)return;
 for(const [id,v] of Object.entries(b.walls)){
  if(v.open)continue;
  if(--v.health<=0){
   v.open=true;v.health=0;
   emit?.('wall-open',{group:id,cells:m.walls[id].cells,ends:m.walls[id].ends,requiredEnds:m.walls[id].requiredEnds});
  }else emit?.('wall-damage',{group:id,remaining:v.health,ends:m.walls[id].ends});
 }
 for(const [id,v] of Object.entries(b.rising)){
  if(v.tokens>0)continue;
  const {p,quota}=m.rising[id];
  if(++v.count>=quota){
   v.tokens=1;v.count=0;v.waiting=false;
   if(!v.open){v.open=true;emit?.('rising-open',{at:p,id});}
  }
 }
}
function onFruit(l,s,kind,emit){
 const b=s.barriers,m=l.barriers;
 if(!b)return;
 for(const [id,v] of Object.entries(b.curtains)){
  if(v.open||m.curtains[id].kind!==kind)continue;
  if(--v.remaining<=0){v.remaining=0;v.open=true;emit?.('curtain-open',{group:id,cells:m.curtains[id].cells,kind});}
  else emit?.('curtain-progress',{group:id,remaining:v.remaining,kind});
 }
}
function barrierKey(s){
 return s?.barriers?JSON.stringify(s.barriers):'';
}
export {setupBarriers,initBarriers,isOpen,onMove,onDelivery,onFruit,barrierKey};
export default {setupBarriers,initBarriers,isOpen,onMove,onDelivery,onFruit,barrierKey};
