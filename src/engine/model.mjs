/* Browser simulation for a validated subset of APK authored geometry.
 * Source cells are (x,y); Unity y grows north. Only the rendering boundary uses z=h-1-y.
 * Gameplay code below is newly authored. It neither links nor ships any APK code.
 */
const D={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]}, O={N:'S',E:'W',S:'N',W:'E'};
import {planWave,validatePlan} from './spawns.mjs';
import {initialBoosters,hitRadius,onArrive,onStep} from './boosters.mjs';
import * as Barr from './barriers.mjs';
import * as Docks from './docks.mjs';
import * as Extra from './extra-route.mjs';
import * as Star from './megastar.mjs';
import * as Sw from './switches.mjs';
const CANNON_ONLY=new Set([29686,29688]);
const FRUITS={Strawberry:'a',Blueberry:'c',Banana:'b',Apple:'d',Pear:'e',Carrot:'f',Eggplant:'g'};
// Visible opening of asset 30165, Video A at 00:16. Other generated waves keep their offline seed.
const capturedOpening = Object.freeze({
 '2,2':'c','3,2':'c','10,10':'c','10,11':'c','10,12':'c','4,14':'c','4,15':'c','4,16':'c',
 '10,2':'f','11,2':'f','12,2':'f','13,3':'f','13,4':'f','13,5':'f','13,6':'f','13,7':'f','13,8':'f',
 '5,13':'d','6,13':'d','8,13':'d','9,13':'d','8,22':'d','9,22':'d','10,22':'d','11,22':'d','12,22':'d'
});
const SPACING=.68,HIT_R=.50;
const coord=k=>k.split(',').map(Number), flat=k=>k.split(',').slice(0,2).join(','), axis=d=>d==='E'||d==='W'?'EW':'NS';
const titles={1:'Ba khay dâu',2:'Ngã rẽ ba vị',3:'Vòng trái dài',4:'Hai khu vườn'};
const hints={1:'Vuốt để nhặt trái. Giao đủ 3 khay tại bến giữa.',2:'Bến chỉ nhận màu của khay trên cùng. Trái mới hiện khi quét sạch bàn.',3:'Ưu tiên khay đang mở và giữ lối thoát khi đuôi dài.',4:'Đọc thứ tự thùng ở bến trước khi đi giữa hai vòng.'};
const families={arrows:'arrow',bridges:'bridge',tunnels:'tunnel',turnouts:'switch',switches:'switch',
 wallTiles:'block',rising:'block',curtainCells:'curtain',extraPath:'extra',tubeGates:'switch',secretMarkers:'secret'};
function unfoldOverlays(raw,kinds=[]){
 const out=[];
 if(Array.isArray(raw.overlays)){for(const o of raw.overlays){if(Array.isArray(o.cells)){for(const [x,y,i] of o.cells){const def=typeof i==='number'?kinds[i]:i;if(def)out.push({x,y,layer:o.name,...def});}}
  else if(Number.isInteger(o.x)&&Number.isInteger(o.y))out.push(o);}}
 else for(const [name,rows] of Object.entries(raw.overlays||{})){if(!families[name]||!Array.isArray(rows))continue;
  for(const row of rows){if(Array.isArray(row)){const [x,y,i]=row,def=name==='curtainCells'?null:typeof i==='number'?kinds[i]:i;out.push({x,y,layer:name,...def,family:families[name]});}
   else if(Number.isInteger(row?.x)&&Number.isInteger(row?.y)){const def=typeof row.kind==='number'?kinds[row.kind]:null;out.push({family:families[name],...def,...row,layer:row.layer||name});}}}
 return out;
}
const unsupportedNames={arrow:'mũi tên đổi trạng thái',switch:'ghi chuyển hướng',tunnel:'đường hầm',block:'tường/vật cản có trạng thái',curtain:'rèm che',extra:'đường mở thêm',secret:'vật phẩm bí mật'};
function requirements(raw,kinds){
 const reasons=[],overlays=unfoldOverlays(raw,kinds),valid=new Set(['fixed-spawn','generated-spawn','multi-dock','bridge','tunnel','arrow','entry-quota-authoritative','deferred-spawn-capacity','destructible-wall','rising-block','curtain','extra-crate','closed-lane','crate-state-change','remote-cannon','extra-path','secret-spawn','star-markers','star-tutorial','switch-tunnel','switch','turnout','switch-bridge']),req=raw.compat?.required||[];
 const named={'switch-bridge':'cầu đổi trạng thái','switch-tunnel':'hầm đổi đường','extra-crate':'bến thêm','closed-lane':'bến đóng','crate-state-change':'quy tắc đổi bến','destructible-wall':'tường phá theo nhóm','rising-block':'vật cản nổi','extra-path':'đường mở thêm','star-markers':'ô sao','star-tutorial':'nhánh hướng dẫn sao','secret-spawn':'vật phẩm bí mật','turnout':'ghi đổi tuyến','switch':'công tắc','curtain':'rèm che'};
 for(const f of req)if(!valid.has(f))reasons.push(named[f]||f);
 for(const o of overlays){const f=o.family,t=o.type||o.role;if(f==='bridge'||/^Bridge/.test(t)){if(!['BridgeLR','BridgeUD','BridgeSwitchableLR','BridgeSwitchableUD'].includes(t)||String(o.layer).includes('below'))reasons.push('cầu đổi trạng thái / dưới lớp cơ sở');continue;}
  if(f==='tunnel'&&o.mate&&o.outward&&o.mateOutward)continue;if(['block','curtain','secret','switch'].includes(f))continue;
  if(f==='arrow'&&D[o.direction])continue;
  if(f&&unsupportedNames[f])reasons.push(unsupportedNames[f]);
  else if(t&&!['Empty','NonPillSpawnPlace','PillSpawnPoint','RoadRightLeft','RoadUpDown'].includes(t))reasons.push('lớp tương tác '+t);
 }

 if(raw.docks?.some(d=>d.crates.some(c=>Array.isArray(c.preload)&&c.preload.some(p=>p[1]>0)||c.preloadRemaining>0)))reasons.push('khay có trái đặt sẵn phải rút');
 const u=raw.compat?.unknown||raw.compat?.errors||[];if(Array.isArray(u))for(const x of u){const z=typeof x==='string'?x:x?.code||x?.reason;if(z&&(z!=='potential-disjoint-components'||!CANNON_ONLY.has(raw.id)))reasons.push(z);}
 return {reasons:[...new Set(reasons)],overlays};
}
function adapt(raw,kinds=[]){
 const key=(x,y)=>x+','+(raw.h-1-y),adj={},map=new Map(),stop=[],arrows={},arrowGroups={},groupByCell={},targets={},bridges={},tunnels={},known=Object.keys(D);
 const {reasons,overlays}=requirements(raw,kinds),needsCannon=CANNON_ONLY.has(raw.id),extraRoute=Extra.setupExtraRoute(raw,key);
 if(reasons.length){const err=new Error(reasons.join(' · '));err.code='mechanic';err.reasons=reasons;throw err;}
 for(const [x,y,ports,type] of raw.cells){const id=key(x,y);map.set(id,{type,ports:ports||''});adj[id]={};if(['Stop','CrossRoad','dock','junction'].includes(type)||type?.startsWith('Stop_CRATE'))stop.push(id)}
 for(const o of overlays){const t=o.type||o.role,c=key(o.x,o.y);if(['BridgeLR','BridgeUD','BridgeSwitchableLR','BridgeSwitchableUD'].includes(t)){const levelAxis=t.endsWith('LR')?'EW':'NS',under=levelAxis==='EW'?'NS':'EW',previous=map.get(c);
   if(!previous)throw Error('Thiếu ô nền dưới cầu '+c);
   const boundary=(previous.ports||'NESW').split('').filter(d=>under.includes(d)).join('');
   bridges[c]=levelAxis; if(boundary)map.set(c,{type:'under',ports:boundary});else{map.delete(c);delete adj[c];}
   const deck=c+',1'; map.set(deck,{type:'bridge',ports:levelAxis});adj[deck]={};const i=stop.indexOf(c);if(i>=0)stop.splice(i,1);
  }
  if(o.family==='arrow'&&D[o.direction]){
   const k=String(o.layer).includes('above')?c+',1':c;
   if(arrows[k])throw Error('Hai mũi tên cùng cell/layer: '+k);
   arrows[k]=o.direction;if(!o.fixed&&!o.unique)(arrowGroups[o.group]??=[]).push(k);
  }
  if(o.family==='tunnel'||t==='Tunnel'){if(!o.mate||!D[o.outward]||!D[o.mateOutward])throw Error('Thiếu cặp hầm hợp lệ');tunnels[c]={to:key(...o.mate),out:o.mateOutward,entry:o.incoming||O[o.outward],mouth:o.outward,pair:o.pairIndex};}
 
 }
 for(const [id,pair] of Object.entries(arrowGroups)){
  // Native FinalizeRegistration (0x1d487b0) keeps signed gates but declines pair binding unless the group has two entries.
  if(pair.length!==2){delete arrowGroups[id];continue;}
  for(const k of pair)groupByCell[k]=id;
 }
 if(Object.keys(arrows).some(k=>!map.has(k)))throw Error('Mũi tên không nằm ở lớp có đường mô phỏng');
 const logical=(c,d)=>bridges[c]&&bridges[c]===axis(d)?c+',1':c;
 for(const [id,{ports}] of map){const [x,z]=coord(id);for(const dir of ports){if(!D[dir])throw Error('Cổng ô không hợp lệ '+dir);
  const [dx,dz]=D[dir],to=logical((x+dx)+','+(z+dz),dir);if(map.get(to)?.ports.includes(O[dir]))adj[id][dir]=to;
 }}
 for(const dock of raw.docks){const goal=key(...dock.drive),m=dock.marker;if(!m||!map.has(goal))throw Error('Bến không có ô đường '+raw.name+' '+goal);
   const crates=dock.crates.map(c=>({kind:FRUITS[c.kind],n:c.count,kindLabel:c.kind}));
   if((!crates.length&&!dock.extra)||crates.some(c=>!c.kind||!Number.isInteger(c.n)||c.n<1))throw Error('Loại hoặc dung lượng khay chưa hỗ trợ');
   targets[goal]={lane:dock.lane,marker:coord(key(...m)),order:crates,extra:!!dock.extra,closed:!!dock.closed};
   if(!stop.includes(goal))stop.push(goal);
 }
 const start=key(raw.start.x,raw.start.y),face=D[raw.start.facing]?raw.start.facing:null;
 const initialTail=(raw.start.tail||raw.tail||raw.tailStart||[]).map(p=>key(...p));if(!map.has(start))throw Error('Thiếu ô bắt đầu hợp lệ');
 const visit=new Set([start]),stack=[start];for(let j=0;j<stack.length;j++){const k=stack[j];for(const p of Object.values(adj[k]||{}))if(!visit.has(p)){visit.add(p);stack.push(p);}if(tunnels[k]&&!visit.has(tunnels[k].to)){visit.add(tunnels[k].to);stack.push(tunnels[k].to);}}
 if(extraRoute?.cells.some(c=>!adj[c]&&!adj[c+',1']))throw Error('Lớp đường mở thêm thiếu topology');
 if(!Object.keys(adj[start]||{}).length)throw Error('Không có cổng đi tại đầu');
 if(!needsCannon&&Object.keys(targets).some(x=>targets[x].order.length&&!visit.has(x)))throw Error('Không tìm thấy đường đến bến theo cổng đã kiểm');
 const tot=Object.values(targets).flatMap(t=>t.order).reduce((a,v)=>a+v.n,0),
       crates=Object.fromEntries(Object.entries(targets).map(([cell,t])=>[cell,[t.order[0]?.kind??null,t.order[0]?.n??0]]));
 if(!tot)throw Error('Thiếu nhu cầu giao trên bản đồ');
 const counts={};for(const t of Object.values(targets))for(const c of t.order)counts[c.kind]=(counts[c.kind]||0)+c.n;
 const spawned={};
 const waves=raw.waves.map((q,i)=>{
  const cells=Array.isArray(q.cells)?Object.fromEntries(q.cells.map(([x,y,k])=>{const id=key(x,y),v=visit.has(id)?id:visit.has(id+',1')?id+',1':id;if(!visit.has(v))throw Error('Wave '+(i+1)+' có ô trái không nối với đầu');return [v,FRUITS[k]]})):null;
  const byKind=(Array.isArray(q.byKind)?q.byKind:Object.entries(q.byKind||{})).map(([k,n])=>[FRUITS[k],Number(n)]);
  const n=byKind.reduce((a,b)=>a+b[1],0);for(const [k,n] of byKind){if(!k||!Number.isInteger(n)||n<0)throw Error('Loại hoặc số trái không hợp lệ');spawned[k]=(spawned[k]||0)+n;}
  if(cells&&Object.keys(cells).length!==n)throw Error('Số ô fixed khác bản đợt');
  const opening=raw.id===30165&&i===0?capturedOpening:null;
  return {cells:cells??opening,byKind,count:n,declared:q.count??n};
 });
 if(!waves.length||tot!==waves.reduce((a,w)=>a+w.count,0)||Object.entries(counts).some(([k,n])=>spawned[k]!==n))throw Error('Dữ liệu số/trái theo loại không cân với khay');
 function list(pts){return (pts||[]).map(p=>Array.isArray(p)?key(p[0],p[1]):typeof p==='number'?key(p%raw.w,raw.h-1-Math.floor(p/raw.w)):p);}
 const dest=raw.spawn||{},forbidden=new Set([...list(dest.blocked),...Object.keys(tunnels)]),eligible=list(dest.eligible).filter(k=>visit.has(k)&&!forbidden.has(k));
 const spawn={mode:waves.every(x=>x.cells)?'fixed':'generated',seed:dest.seed??null,eligible:[...new Set(eligible)],priority:list(dest.priority).filter(k=>!forbidden.has(k)),blocked:[...forbidden],relaxed:list(dest.relaxed||dest.afterClear).filter(k=>visit.has(k)&&!forbidden.has(k))};
 const layerKinds=new Set(waves.flatMap(w=>w.byKind.map(([k])=>k)));
 const candidateCells=[...new Set(waves.flatMap(w=>Object.keys(w.cells||{})).concat(spawn.eligible,spawn.relaxed))];
 const shapeAdj={};for(const [k,dirs] of Object.entries(adj))for(const [d,v] of Object.entries(dirs)){const [a,b]=[flat(k),flat(v)];(shapeAdj[a]??={})[d]=b;}
 const l={slot:raw.slot,sourceId:raw.id,sourceName:raw.name,sourceTextId:raw.textId,width:raw.w,height:raw.h,isVertical:!!raw.flags?.vertical,isBigLevel:!!raw.flags?.big,adj,shapeAdj,stop,targets,tot,crates,start,face,initialTail,arrows,arrowGroups,groupByCell,bridges,tunnels,waves,needsCannon,extraRoute,star:Star.prepare(raw,key),switchyard:Sw.setup(raw,key),docks:Docks.setupDocks(raw,key),barriers:Barr.setupBarriers(raw,{kinds:FRUITS}),
        wave:waves.map(w=>w.cells||{}),spawn,fruitKinds:[...layerKinds],candidateCells,counts,maxTrail:Math.ceil(tot*SPACING)+3,
        title:titles[raw.slot]||raw.name,hint:hints[raw.slot]||'Nhặt trái và giao theo thứ tự khay.',source:raw,timeLimitSec:raw.timeLimitSec??raw.timerSeconds??raw.config?.timerSeconds??null,timed:raw.timed===true};
 if(typeof validatePlan==='function'){const ret=validatePlan(l);if(ret&&ret.ok===false)throw Error(ret.reason||ret.code||'Chưa lập được đợt trái xác định');}
 return l;
}
function occupied(s,cell,r=.43){
 const [x,z,h=0]=coord(cell);
 if(cell===s.pos)return true;
 return s.tail.some(t=>{const [X,Z,H=0]=coord(t.pos);return Math.abs(h-H)<.45&&Math.hypot(X-x,Z-z)<r;});
}
function init(l){
 const crates=Object.fromEntries(Object.entries(l.targets).map(([p,d])=>[p,{kind:d.order[0]?.kind??null,n:d.order[0]?.n??0,index:0,cap:d.order[0]?.n??0,done:!d.order.length}]));
 const s={pos:l.start,face:l.face,tail:l.initialTail.map(p=>({pos:p,kind:null})),trail:[l.start,...l.initialTail],left:{},pending:{},wave:0,crates,delivered:{},history:[],done:'ready',crossings:0,teleports:0,boosters:initialBoosters(l),barriers:Barr.initBarriers(l),arrowDirections:{...l.arrows},arrowProgress:{},extraRouteOpen:false,stars:Star.initial(l)};
 Sw.init(l,s);Docks.initDocks(l,s);if(l.timed)s.remainingSeconds=l.timeLimitSec;
 loadWave(l,s,0);
 return s;
}
function arrow(l,s,k){return Star.canBypassArrow(s,k)?null:(s.arrowDirections?.[k]??l.arrows[k]);}
function afterArrow(l,s,from,to,dir,emit){
 for(const [id,g] of Object.entries(s.arrowProgress||{}))if(g.second===from&&from!==to){
  const pair=l.arrowGroups[id];
  for(const p of pair)s.arrowDirections[p]=O[s.arrowDirections[p]];
  delete s.arrowProgress[id];emit('arrow-flip',{group:id,cells:pair});
 }
 const put=l.groupByCell[to];if(put===undefined)return;
 const g=s.arrowProgress[put];
 if(!g)s.arrowProgress[put]={first:to,second:null};
 else if(g.first!==to&&!g.second)g.second=to;
}
function legalTo(l,s,from,d){
 const to=Sw.input(l,s,from,d),own=arrow(l,s,from),gate=to&&arrow(l,s,to);
 return to&&Sw.allows(l,s,from,to,d)&&(!own||own===d)&&(!gate||gate===d)&&enter(l,s,to,d)?to:null;
}
function allowed(l,s){
 return Object.keys(D).filter(d=>!(s.tail.length>0&&s.face&&O[s.face]===d)&&legalTo(l,s,s.pos,d));
}
function trailPoint(trail,dist){
 const i=Math.floor(dist+1e-7),f=dist-i,a=trail[Math.min(i,trail.length-1)],b=trail[Math.min(i+1,trail.length-1)];
 if(!b||a===b||f<1e-6)return a;
 const [x,z,h=0]=coord(a),[X,Z,H=0]=coord(b),round=v=>Math.round(v*1000)/1000,q=round(h+f*(H-h));
 if(Math.hypot(x-X,z-Z)>1.075)return f<.5?a:b;
 return round(x+f*(X-x))+','+round(z+f*(Z-z))+(q?','+q:'');
}
function place(s){
 if(s.trail.length>s.tail.length*SPACING+4)s.trail.length=Math.ceil(s.tail.length*SPACING+3);
 for(let i=0;i<s.tail.length;i++)s.tail[i].pos=trailPoint(s.trail,(i+1)*SPACING)||s.pos;
}
function key(s){
 const left=Object.entries(s.left).sort().map(x=>x.join(':')).join('/');
 const pending=Object.entries(s.pending).sort().map(x=>x.join(':')).join('/');
 const crates=Object.keys(s.crates).sort().map(k=>s.crates[k].index+':'+s.crates[k].n).join('/');
 return [s.pos,s.face,s.wave,s.done,left,pending,crates,s.tail.map(t=>t.kind||'-').join(''),s.trail.join('/'),JSON.stringify(s.boosters||{}),Barr.barrierKey(s),Docks.docksKey(s),JSON.stringify(s.arrowDirections||{}),JSON.stringify(s.arrowProgress||{}),Number(s.extraRouteOpen===true),Star.stateKey(s),Sw.key(s)].join('|');
}
function enter(l,s,p,d){return Barr.isOpen(l,s,p,d)&&Extra.canEnter(l,s,p);}
function unlockRoute(l,s,k){
 return Extra.unlock(l,s,k,{settle:(s,e)=>{activatePending(l,s,e);settle(l,s,e);}});
}
function loadWave(l,s,i){
 let planned;
 const open=(l.spawn.eligible||[]).filter(p=>enter(l,s,p)),bank=(l.spawn.relaxed||[]).filter(p=>enter(l,s,p));
 const authoredSecrets=Object.keys(l.star?.waveMarkers?.[i]||{});
 const lForWave=authoredSecrets.length?{...l,spawn:{...l.spawn,priority:[...(l.spawn.priority||[]),...authoredSecrets]}}:l;
 try{planned=planWave(lForWave,i,{...s,eligibleFruitCells:[...open,...bank]});}
 catch(e){
  if(e.code!=='insufficient-spawn-capacity')throw e;
  // Preserve the whole authored quota. If today's open pool is smaller, reserve the remainder behind the map's actual blockers.
  planned=planWave(lForWave,i,{...s,preferredFruitCells:[...open,...bank]});
 }
 s.left={};s.pending={};for(const [k,c] of Object.entries(planned))(occupied(s,k)||!enter(l,s,k)?s.pending:s.left)[k]=c;
}
function activatePending(l,s,emit){
 const cells=[];for(const [k,c] of Object.entries(s.pending)){if(!occupied(s,k)&&enter(l,s,k)){delete s.pending[k];s.left[k]=c;cells.push([k,c]);}}
 if(cells.length)emit('spawn-free',{cells});
}
function settle(l,s,emit){if(s.done!=='ready')return;
 if(!Object.keys(s.left).length&&!Object.keys(s.pending).length&&s.wave+1<l.waves.length){const before=s.wave;
  s.wave++;loadWave(l,s,s.wave);
  emit('wave',{fromWave:before,toWave:s.wave,spawnCount:Object.keys(s.left).length,blockedCount:Object.keys(s.pending).length});
 }
 if(Object.values(s.crates).every(c=>c.done)&&s.wave===l.waves.length-1&&!Object.keys(s.left).length&&!Object.keys(s.pending).length){s.done='win';emit('win');}
}
function deliver(l,s,location,emit){
 const dock=s.crates[location];if(!dock)return false;
 if(dock.closed){Docks.rejectDock(s,location);emit('dock-blocked',{to:location});return true;}
 if(dock.done)return false;
 let picked=false,sent=0;
 while(s.tail.some(t=>t.kind===dock.kind)&&!dock.done){const i=s.tail.findLastIndex(t=>t.kind===dock.kind),t=s.tail[i];if(i<0)break;
  s.tail.splice(i,1);place(s);dock.n--;s.delivered[dock.kind]=(s.delivered[dock.kind]||0)+1;
  emit('deliver',{kind:dock.kind,from:t.pos,to:location,crateIndex:dock.index,remaining:dock.n});picked=true;sent++;
  if(Object.keys(s.pending).length)activatePending(l,s,emit);
  if(dock.n===0){s.history.push({cell:location,index:dock.index,kind:dock.kind,count:dock.cap});emit('crate-full',{kind:dock.kind,to:location,crateIndex:dock.index});
   Barr.onDelivery(l,s,{completed:true,dock:location,index:dock.index},emit);if(Object.keys(s.pending).length)activatePending(l,s,emit);
   const next=Docks.liveOrder(l,s,location)[++dock.index];dock.done=!next;dock.kind=next?.kind||dock.kind;dock.n=next?.n||0;dock.cap=next?.n||0;
   emit('crate-next',{kind:dock.kind,to:location,crateIndex:dock.index});if(dock.done||!s.tail.some(t=>t.kind===dock.kind))break;}
 }
 if(!picked)emit('wrong',{kind:dock.kind,to:location});
 Docks.endVisit(l,s,location,{sent},emit);return true;
}
function deliverCannon(l,s,location,emit){
 const dock=s.crates[location];if(!dock||dock.done||dock.closed||dock.covered)return false;
 const orders=Docks.liveOrder(l,s,location);
 const snapTail=s.tail.map((t,idx)=>({idx,kind:t.kind,pos:t.pos,used:false}));
 const plan=[];
 let simIdx=dock.index,simKind=dock.kind,simN=dock.n,simDone=dock.done;
 while(!simDone){
  const seg=snapTail.find(t=>!t.used&&t.kind===simKind);
  if(!seg)break;
  seg.used=true;
  plan.push({batchId:plan.length,tailIdx:seg.idx,kind:seg.kind,from:seg.pos,crateIndex:simIdx});
  simN--;
  if(simN===0){
   const next=orders[++simIdx];
   if(!next)simDone=true;else{simKind=next.kind;simN=next.n;}
  }
 }
 if(!plan.length)return false;
 const usedSet=new Set(plan.map(p=>p.tailIdx));
 s.tail=s.tail.filter((_,i)=>!usedSet.has(i));
 place(s);
 emit('cannon-charge',{to:location,batch:plan.map(p=>({batchId:p.batchId,kind:p.kind,from:p.from,crateIndex:p.crateIndex}))});
 let sent=0;
 for(const p of plan){
  if(dock.done||dock.kind!==p.kind)break;
  dock.n--;s.delivered[dock.kind]=(s.delivered[dock.kind]||0)+1;sent++;
  emit('deliver',{kind:dock.kind,from:p.from,to:location,crateIndex:dock.index,remaining:dock.n,cannon:true,batchId:p.batchId});
  if(Object.keys(s.pending).length)activatePending(l,s,emit);
  if(dock.n===0){
   s.history.push({cell:location,index:dock.index,kind:dock.kind,count:dock.cap});
   emit('crate-full',{kind:dock.kind,to:location,crateIndex:dock.index,cannon:true});
   Barr.onDelivery(l,s,{completed:true,dock:location,index:dock.index},emit);
   if(Object.keys(s.pending).length)activatePending(l,s,emit);
   const next=Docks.liveOrder(l,s,location)[++dock.index];
   dock.done=!next;dock.kind=next?.kind||dock.kind;dock.n=next?.n||0;dock.cap=next?.n||0;
   emit('crate-next',{kind:dock.kind,to:location,crateIndex:dock.index,cannon:true});
  }
 }
 Docks.endVisit(l,s,location,{sent},emit);
 return true;
}
function handleFruit(l,s,kind,emit){
 Barr.onFruit(l,s,kind,(ev,data)=>{emit(ev,data);if(ev==='curtain-open')Docks.onCurtainChanged(l,s,emit);});
}
function canUseBoosterTunnel(l,s,target,emit){
 if(!l.adj[target]||occupied(s,target)||!Barr.isOpen(l,s,target))return false;
 const depart=s.pos;
 // Local experimental tunnel transports the head through the user's empty knot; no fabricated road cells.
 s.pos=target;s.face=null;s.trail.unshift(target);
 const fruit=s.left[target];
 let fill=false;
 if(fruit){const empty=s.tail.find(t=>!t.kind);if(empty){empty.kind=fruit;fill=true;}else s.tail.push({kind:fruit,pos:s.pos});delete s.left[target];}
 place(s);s.teleports++;
 emit('tunnel',{from:depart,to:target,temporary:true});
 if(fruit){emit('eat',{kind:fruit,filled:fill,bridge:null});handleFruit(l,s,fruit,emit);Star.onPickup(l,s,{kind:fruit,at:target,wave:s.wave},emit);}
 activatePending(l,s,emit);
 return true;
}
function unlockExtra(l,original,cell,capture=true){
 const s=structuredClone(original),frames=[],events=[];
 const emit=(event,p={})=>{events.push(event);if(capture)frames.push({event,...p,state:structuredClone(s)});};
 const r=Docks.unlockExtra(l,s,cell,emit);
 if(!r.ok)return {state:original,frames:[],events:[],result:'blocked',code:r.reason};
 // If the snake head is already parked on this dock cell when unlocking the box, harvest matching fruit immediately!
 if(flat(s.pos)===flat(cell)&&s.crates[cell]&&!s.crates[cell].done&&!s.crates[cell].closed&&s.tail.some(t=>t.kind===s.crates[cell].kind)){
  deliver(l,s,cell,emit);
  settle(l,s,emit);
 }
 return {state:s,frames,events,result:s.done};
}
function deliverAtPos(l,original,location,capture=true){
 if(original.done!=='ready'||flat(original.pos)!==flat(location))return {state:original,frames:[],events:[],result:'blocked'};
 const dock=original.crates?.[location];
 if(!dock||dock.done||dock.closed||dock.covered||!original.tail.some(t=>t.kind===dock.kind))return {state:original,frames:[],events:[],result:'blocked'};
 const s=structuredClone(original),frames=[],events=[];
 const emit=(event,p={})=>{events.push(event);if(capture)frames.push({event,...p,state:structuredClone(s)});};
 deliver(l,s,location,emit);
 settle(l,s,emit);
 return {state:s,frames,events,result:s.done};
}
function go(l,original,dir,capture=true){
 if(original.done!=='ready'||!allowed(l,original).includes(dir))return {frames:[],result:'blocked'};
 const s=structuredClone(original),events=[],frames=[],seen=new Set();
 const emit=(type,p={})=>{events.push(type);if(capture)frames.push({event:type,...p,state:structuredClone(s)});};
 for(let k=0;k<l.width*l.height*3;k++){
  const seenKey=key(s)+'|'+dir;if(seen.has(seenKey)){s.done='loop';emit('loop',{hit:s.pos});break}seen.add(seenKey);
  const next=legalTo(l,s,s.pos,dir);if(!next)break;
  const [X,Z,H=0]=coord(next);let used=-1;
  if(s.tail.length>=6&&!Star.isInvincible(s))used=s.tail.findIndex((t,i)=>{if(i<5)return false;const [x,z,h=0]=coord(t.pos);return Math.abs(H-h)<.45&&Math.hypot(x-X,z-Z)<hitRadius(s,HIT_R,l);});
  if(used>=0){s.done='hit';emit('hit',{hit:next,segment:used});break;}
  const previous=s.pos,fruit=s.left[next],onBridge=!!l.bridges[flat(next)];if(onBridge)s.crossings++;s.trail.unshift(next);s.pos=next;s.face=dir;
  let fill=false;if(fruit){const empty=s.tail.find(t=>!t.kind);
    if(empty){empty.kind=fruit;fill=true;}else s.tail.push({kind:fruit,pos:s.pos});
    delete s.left[next];

  }
  place(s);emit(fruit?'eat':onBridge?'bridge':'move',{...(fruit?{kind:fruit,filled:fill}:{}),bridge:onBridge?{layer:H,dir}:null});
  afterArrow(l,s,previous,next,dir,emit);if(fruit){handleFruit(l,s,fruit,emit);Star.onPickup(l,s,{kind:fruit,at:next,wave:s.wave},emit);}
  const destroy=(at,how,st)=>{
   if(!l.arrows[at]||st.stars.destroyedGates[flat(at)])return false;
   if(!l.star.linkedByGate[flat(at)]){
    st.stars.destroyedGates[flat(at)]=true;
    // Native LinkPairDestruction (0x1d48cb8): normal 2-arrow pairs destroy symmetrically if neither is tube-linked!
    const gid=l.groupByCell?.[at];
    const pair=gid!==undefined?l.arrowGroups?.[gid]:null;
    if(pair&&pair.length===2&&!pair.some(c=>l.star.linkedByGate?.[flat(c)])){
     for(const c of pair)st.stars.destroyedGates[flat(c)]=true;
    }
   }
   return true;
  };
  Star.onStep(l,s,{at:next,tryDestroy:destroy},(type,data)=>{emit(type,data);if(type==='linked-tube-open')Sw.removeTurnout(l,s,data.at,emit);});Star.advance(l,s,.093,emit);
  Barr.onMove(l,s,previous,next,emit);Sw.onStep(l,s,previous,next,emit);
  if(Object.keys(s.pending).length)activatePending(l,s,emit);
  const dock=s.crates[next];
  onStep(l,s,(type,data)=>{emit(type,data);if(type==='magnet-pull')handleFruit(l,s,data.kind,emit);},{inTunnel:!!l.tunnels[next],delivering:!!dock&& !dock.done,reposition:place,reachable:k=>Object.hasOwn(l.adj,k)&&enter(l,s,k)});
  if(dock&&deliver(l,s,next,emit))break;
  const tunnel=Star.routeOverride(l,s,next)?null:l.tunnels[next];
  if(tunnel&&tunnel.entry===dir){
    const destination=tunnel.to;if(!l.adj[destination])break;const [x,z]=coord(destination);
    const hit=s.tail.length>=6&&!Star.isInvincible(s)?s.tail.findIndex((t,i)=>{const [X,Z,H=0]=coord(t.pos);return i>=5&&H<.45&&Math.hypot(X-x,Z-z)<hitRadius(s,HIT_R,l);}):-1;
    if(hit>=0){s.done='hit';emit('hit',{hit:destination,segment:hit});break;}
    s.pos=destination;s.face=tunnel.out;s.trail.unshift(destination);
    const exitFruit=s.left[destination];
    let exitFill=false;
    if(exitFruit){const empty=s.tail.find(t=>!t.kind);if(empty){empty.kind=exitFruit;exitFill=true;}else s.tail.push({kind:exitFruit,pos:s.pos});delete s.left[destination];}
    place(s);s.teleports++;emit('tunnel',{from:next,to:destination,pair:tunnel.pair});
    if(exitFruit){emit('eat',{kind:exitFruit,filled:exitFill,bridge:null});handleFruit(l,s,exitFruit,emit);Star.onPickup(l,s,{kind:exitFruit,at:destination,wave:s.wave},emit);}
    if(Object.keys(s.pending).length)activatePending(l,s,emit);dir=tunnel.out;continue;
  }
 
  if(Sw.isStop(l,s,next)||Star.routeOverride(l,s,next)?.replacement==='Stop')break;
  const forced=Sw.route(l,s,next,dir);if(forced&&legalTo(l,s,next,forced)){dir=forced;continue;}
  const nextDirs=allowed(l,s).filter(d=>O[dir]!==d);if(nextDirs.length!==1)break;
  dir=nextDirs[0];
 }
 if(s.done==='ready'){onArrive(l,s,emit);Star.onArrival(l,s,{canPlace:p=>enter(l,s,p),canTraverse:(a,p,d)=>enter(l,s,p,d)},emit);settle(l,s,emit);checkTrap(l,s,emit);}
 return {frames,events,result:s.done,state:s};
}
function wouldSelfHit(l,s,next){
 if(s.tail.length<6||Star.isInvincible(s))return -1;
 const [X,Z,H=0]=coord(next);
 return s.tail.findIndex((t,i)=>{if(i<5)return false;const [x,z,h=0]=coord(t.pos);return Math.abs(H-h)<.45&&Math.hypot(x-X,z-Z)<hitRadius(s,HIT_R,l);});
}
function findTrap(l,s){
 if(!l||!s||s.done!=='ready')return null;
 const legal=allowed(l,s);
 let firstHit=null;
 for(const d of legal){
  const to=legalTo(l,s,s.pos,d);
  if(!to)continue;
  const seg=wouldSelfHit(l,s,to);
  if(seg<0)return null;
  if(!firstHit||d===s.face)firstHit={dir:d,hit:to,segment:seg};
 }
 return firstHit||{dir:s.face||null,hit:s.pos,segment:-1};
}
function checkTrap(l,s,emit){
 if(s.done!=='ready')return false;
 const trap=findTrap(l,s);
 if(!trap)return false;
 s.done='hit';
 emit('hit',{hit:trap.hit,segment:trap.segment});
 return true;
}
function stepCell(l,original,dir,capture=true){
 if(original.done!=='ready'||!allowed(l,original).includes(dir))return {frames:[],events:[],result:'blocked',state:original};
 const s=structuredClone(original),events=[],frames=[];
 const emit=(type,p={})=>{events.push(type);if(capture)frames.push({event:type,...p,state:structuredClone(s)});};
 const next=legalTo(l,s,s.pos,dir);if(!next)return {frames:[],events:[],result:'blocked',state:original};
 const used=wouldSelfHit(l,s,next);
 if(used>=0){s.done='hit';emit('hit',{hit:next,segment:used});return {frames,events,result:s.done,state:s};}
 const previous=s.pos,fruit=s.left[next],onBridge=!!l.bridges[flat(next)];if(onBridge)s.crossings++;
 s.trail.unshift(next);s.pos=next;s.face=dir;
 let fill=false;
 if(fruit){const empty=s.tail.find(t=>!t.kind);if(empty){empty.kind=fruit;fill=true;}else s.tail.push({kind:fruit,pos:s.pos});delete s.left[next];}
 const [,,H=0]=coord(next);
 place(s);emit(fruit?'eat':onBridge?'bridge':'move',{...(fruit?{kind:fruit,filled:fill}:{}),bridge:onBridge?{layer:H,dir}:null});
 afterArrow(l,s,previous,next,dir,emit);if(fruit){handleFruit(l,s,fruit,emit);Star.onPickup(l,s,{kind:fruit,at:next,wave:s.wave},emit);}
 const destroy=(at,how,st)=>{
  if(!l.arrows[at]||st.stars.destroyedGates[flat(at)])return false;
  if(!l.star.linkedByGate[flat(at)]){
   st.stars.destroyedGates[flat(at)]=true;
   const gid=l.groupByCell?.[at];
   const pair=gid!==undefined?l.arrowGroups?.[gid]:null;
   if(pair&&pair.length===2&&!pair.some(c=>l.star.linkedByGate?.[flat(c)])){
    for(const c of pair)st.stars.destroyedGates[flat(c)]=true;
   }
  }
  return true;
 };
 Star.onStep(l,s,{at:next,tryDestroy:destroy},(type,data)=>{emit(type,data);if(type==='linked-tube-open')Sw.removeTurnout(l,s,data.at,emit);});Star.advance(l,s,.093,emit);
 Barr.onMove(l,s,previous,next,emit);Sw.onStep(l,s,previous,next,emit);
 if(Object.keys(s.pending).length)activatePending(l,s,emit);
 const dock=s.crates[next];
 onStep(l,s,(type,data)=>{emit(type,data);if(type==='magnet-pull')handleFruit(l,s,data.kind,emit);},{inTunnel:!!l.tunnels[next],delivering:!!dock&&!dock.done,reposition:place,reachable:k=>Object.hasOwn(l.adj,k)&&enter(l,s,k)});
 if(dock&&deliver(l,s,next,emit)){
  if(s.done==='ready'){onArrive(l,s,emit);Star.onArrival(l,s,{canPlace:p=>enter(l,s,p),canTraverse:(a,p,d)=>enter(l,s,p,d)},emit);settle(l,s,emit);checkTrap(l,s,emit);}
  return {frames,events,result:s.done,state:s,stopped:true};
 }
 const tunnel=Star.routeOverride(l,s,next)?null:l.tunnels[next];
 if(tunnel&&tunnel.entry===dir){
  const destination=tunnel.to;
  if(l.adj[destination]){
   const hit=wouldSelfHit(l,s,destination);
   if(hit>=0){s.done='hit';emit('hit',{hit:destination,segment:hit});return {frames,events,result:s.done,state:s,stopped:true};}
   s.pos=destination;s.face=tunnel.out;s.trail.unshift(destination);
   const exitFruit=s.left[destination];
   let exitFill=false;
   if(exitFruit){const empty=s.tail.find(t=>!t.kind);if(empty){empty.kind=exitFruit;exitFill=true;}else s.tail.push({kind:exitFruit,pos:s.pos});delete s.left[destination];}
   place(s);s.teleports++;emit('tunnel',{from:next,to:destination,pair:tunnel.pair});
   if(exitFruit){emit('eat',{kind:exitFruit,filled:exitFill,bridge:null});handleFruit(l,s,exitFruit,emit);Star.onPickup(l,s,{kind:exitFruit,at:destination,wave:s.wave},emit);}
   if(Object.keys(s.pending).length)activatePending(l,s,emit);
  }
 }
 if(s.done==='ready')settle(l,s,emit);
 if(s.done==='ready')checkTrap(l,s,emit);
 return {frames,events,result:s.done,state:s,stopped:s.done!=='ready'};
}
function finishDrag(l,original,capture=true){
 if(original.done!=='ready')return {frames:[],events:[],result:original.done,state:original};
 const s=structuredClone(original),events=[],frames=[];
 const emit=(type,p={})=>{events.push(type);if(capture)frames.push({event:type,...p,state:structuredClone(s)});};
 onArrive(l,s,emit);
 Star.onArrival(l,s,{canPlace:p=>enter(l,s,p),canTraverse:(a,p,d)=>enter(l,s,p,d)},emit);
 settle(l,s,emit);
 checkTrap(l,s,emit);
 return {frames,events,result:s.done,state:s};
}
/** Bounded legal-graph BFS for Gecko/Slither-style direct finger-drag guiding. */
function findDragStep(l,s,targetWx,targetWz){
 if(!l||!s||s.done!=='ready')return null;
 let tx=targetWx,tz=targetWz;
 // Snap generously if dragging straight onto an open dock's 3D crate box!
 for(const [dk,t] of Object.entries(l.targets||{})){
  const dInfo=s.crates?.[dk];
  if(!dInfo||dInfo.done||dInfo.closed||dInfo.covered)continue;
  const [mx,mz]=t.marker;
  if(Math.hypot(tx-mx,tz-mz)<1.35){const [dx,dz]=coord(dk);tx=dx;tz=dz;break;}
 }
 const [hx,hz]=coord(s.pos);
 const curDist=Math.hypot(tx-hx,tz-hz);
 if(curDist<0.40)return null;
 const firstDirs=allowed(l,s);
 if(!firstDirs.length)return null;

 const queue=[],seen=new Map();
 seen.set(s.pos,0);
 for(const d of firstDirs){
  const to=legalTo(l,s,s.pos,d);
  if(!to||wouldSelfHit(l,s,to)>=0)continue;
  const node={cell:to,depth:1,inDir:d,firstDir:d,firstCell:to,secondCell:null};
  queue.push(node);
  seen.set(to,1);
 }
 if(!queue.length)return null;

 let best=null,bestScore=Infinity;
 for(let qi=0;qi<queue.length&&qi<140;qi++){
  const cur=queue[qi];
  const [cx,cz]=coord(cur.cell);
  const dist=Math.hypot(tx-cx,tz-cz);
  // Slight preference for continuing smoothly along current heading and shorter paths
  const turnBias=cur.firstDir===s.face?0:0.06;
  const score=dist+cur.depth*0.045+turnBias;
  if(dist<curDist-0.14&&score<bestScore){bestScore=score;best=cur;}
  if(cur.depth>=16)continue;
  const forced=Sw.route(l,s,cur.cell,cur.inDir);
  const dirs=forced?[forced]:Object.keys(D).filter(d=>O[cur.inDir]!==d);
  for(const d of dirs){
   const nxt=legalTo(l,s,cur.cell,d);
   if(!nxt||seen.has(nxt))continue;
   if(cur.depth===1&&wouldSelfHit(l,s,nxt)>=0)continue;
   seen.set(nxt,cur.depth+1);
   queue.push({cell:nxt,depth:cur.depth+1,inDir:d,firstDir:cur.firstDir,firstCell:cur.firstCell,secondCell:cur.secondCell||nxt});
  }
 }
 if(!best)return null;
 // Find a clean look-ahead cell for smooth pre-filleted 90° curves when dragging
 let lookAhead=best.secondCell;
 if(!lookAhead&&best.depth===1){
  const forced=Sw.route(l,s,best.cell,best.inDir);
  if(forced){const fTo=legalTo(l,s,best.cell,forced);if(fTo)lookAhead=fTo;}
  else{
   const cont=Object.keys(D).filter(d=>O[best.inDir]!==d&&legalTo(l,s,best.cell,d));
   if(cont.length===1)lookAhead=legalTo(l,s,best.cell,cont[0]);
  }
 }
 return {dir:best.firstDir,nextCell:best.firstCell,lookAheadCell:lookAhead,targetCell:best.cell};
}
function lookAheadFrom(l,s,cell,inDir){
 if(!cell)return null;
 const forced=Sw.route(l,s,cell,inDir);
 if(forced){const to=legalTo(l,s,cell,forced);if(to)return to;}
 const nexts=Object.keys(D).filter(d=>O[inDir]!==d&&legalTo(l,s,cell,d));
 return nexts.length===1?legalTo(l,s,cell,nexts[0]):null;
}
function wouldSelfHitDir(l,s,dir){
 if(!l||!s||!dir)return false;
 const to=legalTo(l,s,s.pos,dir);
 return !!(to&&wouldSelfHit(l,s,to)>=0);
}
/**
 * Fast 0-allocation-free lookahead: checks if taking `dir` immediately traps the snake
 * in a forced corridor that slams into its own tail before reaching any junction or open dock.
 */
function corridorLeadsToTail(l,s,dir,maxLook=14){
 if(!l||!s||s.done!=='ready'||!dir)return false;
 const first=legalTo(l,s,s.pos,dir);
 if(!first)return false;
 if(wouldSelfHit(l,s,first)>=0)return true;
 let sim=stepCell(l,s,dir,false);
 if(sim.result==='hit')return true;
 if(sim.stopped||sim.result!=='ready')return false;
 for(let step=1;step<maxLook;step++){
  const st=sim.state;
  const dock=st.crates?.[st.pos];
  if(dock&&!dock.done&&!dock.closed&&!dock.covered)return false;
  if(Sw.isStop(l,st,st.pos)||Star.routeOverride(l,st,st.pos)?.replacement==='Stop')return false;
  const forced=st.face?Sw.route(l,st,st.pos,st.face):null;
  let nxtDir=null;
  if(forced&&legalTo(l,st,st.pos,forced)){
   nxtDir=forced;
  }else{
   const fwd=allowed(l,st).filter(d=>!st.face||O[st.face]!==d);
   if(fwd.length!==1)return false;
   nxtDir=fwd[0];
  }
  const nxtCell=legalTo(l,st,st.pos,nxtDir);
  if(!nxtCell)return false;
  if(wouldSelfHit(l,st,nxtCell)>=0)return true;
  sim=stepCell(l,st,nxtDir,false);
  if(sim.result==='hit')return true;
  if(sim.stopped||sim.result!=='ready')return false;
 }
 return false;
}
function willHitTailAtDepth(l,s,cell,depth){
 if(!s.tail||s.tail.length<6||Star.isInvincible(s))return false;
 const [X,Z,H=0]=coord(cell);
 const r=hitRadius(s,HIT_R,l);
 // Conservative tail clearance: assume up to 2 fruits could be eaten en route so segments near the tip stay guarded
 const keepCount=Math.max(5,s.tail.length-Math.max(0,depth-2));
 for(let i=5;i<Math.min(s.tail.length,keepCount);i++){
  const [x,z,h=0]=coord(s.tail[i].pos);
  if(Math.abs(H-h)<.45&&Math.hypot(x-X,z-Z)<r)return true;
 }
 return false;
}
/**
 * Full-speed Snacky Dash movement with seamless junction steering while finger is held:
 * - While `steer` is active: glides at full speed through corridors and uses finger target / drag direction to turn smoothly through junctions WITHOUT braking, while avoiding accidental self-tail collisions!
 * - When `steer` is null (finger lifted): coasts automatically at full speed to the next natural stop / junction / dock, stopping safely 1 tile before hitting our own tail!
 */
function nextSteerStep(l,s,steer=null){
 if(!l||!s||s.done!=='ready')return null;
 // Forced turnout always routes immediately (still tail-safe on coast/drag!)
 if(s.face){
  const forced=Sw.route(l,s,s.pos,s.face);
  if(forced){
   const to=legalTo(l,s,s.pos,forced);
   if(to&&wouldSelfHit(l,s,to)<0)return {dir:forced,nextCell:to,lookAheadCell:lookAheadFrom(l,s,to,forced)};
   if(to)return null;
  }
 }
 // Coast-to-stop after finger lifts (stops safely 1 tile before slamming into own tail!)
 if(!steer){
  if(Sw.isStop(l,s,s.pos)||Star.routeOverride(l,s,s.pos)?.replacement==='Stop')return null;
  const nextDirs=allowed(l,s).filter(d=>!s.face||O[s.face]!==d);
  if(nextDirs.length!==1)return null;
  const dir=nextDirs[0],to=legalTo(l,s,s.pos,dir);
  if(!to||wouldSelfHit(l,s,to)>=0)return null;
  return {dir,nextCell:to,lookAheadCell:lookAheadFrom(l,s,to,dir)};
 }
 // Active finger-steer mode: glide through corridors & pick branches seamlessly at junctions!
 const rawDirs=allowed(l,s).filter(d=>!s.face||O[s.face]!==d);
 const safeDirs=rawDirs.filter(d=>{const to=legalTo(l,s,s.pos,d);return to&&wouldSelfHit(l,s,to)<0;});
 if(!safeDirs.length)return null;
 const [hx,hz]=coord(s.pos);
 if(safeDirs.length===1){
  const dir=safeDirs[0],to=legalTo(l,s,s.pos,dir);
  // If this lone corridor immediately dead-ends into our own tail AND finger is NOT pulling forward into it, stop safely!
  if(Number.isFinite(steer.wx)&&Number.isFinite(steer.wz)&&corridorLeadsToTail(l,s,dir,8)){
   const [nx,nz]=coord(to);
   const dNow=Math.hypot(steer.wx-hx,steer.wz-hz);
   const dNext=Math.hypot(steer.wx-nx,steer.wz-nz);
   if(dNow<0.85||dNext>=dNow-0.05)return null;
  }
  return {dir,nextCell:to,lookAheadCell:lookAheadFrom(l,s,to,dir)};
 }
 // At a junction/fork:
 // 1) ALWAYS honor the player's explicit drag/swipe direction (`steer.steerDir`) FIRST so dragging LEFT
 //    while the thumb sits anywhere above/below the snake NEVER gets hijacked into UP/DOWN!
 // 2) Only fall back to absolute finger-position BFS (`findDragStep`) when `steerDir` isn't a branch here
 //    AND the finger is actively tracing right near the snake head (within 3.2 tiles).
 const escapeDirs=safeDirs.filter(d=>!corridorLeadsToTail(l,s,d,10));
 const preferredDirs=escapeDirs.length?escapeDirs:safeDirs;
 if(steer.steerDir){
  if(preferredDirs.includes(steer.steerDir)){
   const dir=steer.steerDir,to=legalTo(l,s,s.pos,dir);
   return {dir,nextCell:to,lookAheadCell:lookAheadFrom(l,s,to,dir)};
  }
  // If the player explicitly dragged a safe branch that happens to be a short corridor (and no other steer was given),
  // pause cleanly instead of silently substituting an unintended perpendicular direction!
  if(safeDirs.includes(steer.steerDir))return null;
 }
 if(Number.isFinite(steer.wx)&&Number.isFinite(steer.wz)){
  const fingerDist=Math.hypot(steer.wx-hx,steer.wz-hz);
  if(fingerDist>=0.72&&fingerDist<=3.2){
   const bfs=findDragStep(l,s,steer.wx,steer.wz);
   if(bfs&&preferredDirs.includes(bfs.dir))return bfs;
  }
 }
 // Finger hasn't chosen a branch yet -> clean pause at junction until player steers
 return null;
}
/**
 * Pure helper: projects the automatic coasting path forward from (startCell, startInDir)
 * through corridors, 90° corners, forced turnouts, bridges & tunnels until the nearest
 * junction, open dock, or dead end. If biasDir is provided, bends ONCE through the next
 * junction along biasDir so live pre-steering previews the exact chosen branch!
 */
function projectCoast(l,s,startCell,startInDir,biasDir=null,maxSteps=32){
 const out=[];
 if(!l||!s||!startCell||!startInDir)return out;
 let cCell=startCell,cIn=startInDir,biasUsed=false;
 const seen=new Set([cCell+'|'+cIn]);
 for(let step=0;step<maxSteps;step++){
  const dockNow=s.crates?.[cCell];
  if(dockNow&&!dockNow.done&&!dockNow.closed&&!dockNow.covered)break;
  const isStopCell=Sw.isStop(l,s,cCell)||Star.routeOverride(l,s,cCell)?.replacement==='Stop';
  const tunNow=Star.routeOverride(l,s,cCell)?null:l.tunnels?.[cCell];
  if(tunNow&&tunNow.entry===cIn&&l.adj[tunNow.to]){
   cCell=tunNow.to;cIn=tunNow.out;
   const tsk=cCell+'|'+cIn;
   if(seen.has(tsk))break;
   seen.add(tsk);
   out.push(cCell);
   continue;
  }
  const forcedNow=Sw.route(l,s,cCell,cIn);
  let nextDir=null;
  if(forcedNow){
   if(!isStopCell)nextDir=legalTo(l,s,cCell,forcedNow)?forcedNow:null;
  }else{
   const fwd=[];
   for(const d of Object.keys(D)){
    if(O[cIn]===d)continue;
    if(legalTo(l,s,cCell,d))fwd.push(d);
   }
   if(isStopCell){
    if(biasDir&&!biasUsed&&fwd.includes(biasDir)){nextDir=biasDir;biasUsed=true;}
   }else if(fwd.length===1){
    nextDir=fwd[0];
   }else if(fwd.length>=2&&biasDir&&!biasUsed&&fwd.includes(biasDir)){
    nextDir=biasDir;
    biasUsed=true;
   }
  }
  if(!nextDir)break;
  const nxtCell=legalTo(l,s,cCell,nextDir);
  if(!nxtCell||willHitTailAtDepth(l,s,nxtCell,step+1))break;
  const csk=nxtCell+'|'+nextDir;
  if(seen.has(csk))break;
  seen.add(csk);
  out.push(nxtCell);
  cCell=nxtCell;cIn=nextDir;
 }
 return out;
}

/**
 * Computes the upcoming path preview when choosing a branch `dir` (via swipe, drag, or keyboard),
 * projecting through corners & corridors to the next junction/dock ahead (and optionally bending
 * through that junction if a live steer `nextBiasDir` is held).
 */
function previewDirPath(l,s,dir,nextBiasDir=null){
 if(!l||!s||s.done!=='ready'||!dir)return null;
 if(s.face&&O[s.face]===dir&&s.tail.length>0)return null;
 const first=legalTo(l,s,s.pos,dir);
 if(!first)return null;
 const coast=projectCoast(l,s,first,dir,nextBiasDir,32);
 const cells=[first,...coast];
 return {cells,stopCell:cells[cells.length-1]};
}

/**
 * Computes the remaining upcoming path from the current heading (used when pre-steering / flicking
 * toward an upcoming junction mid-glide so the preview dots bend live into the chosen branch!).
 */
function previewCurrentCoast(l,s,biasDir=null){
 if(!l||!s||s.done!=='ready'||!s.face)return null;
 const cells=projectCoast(l,s,s.pos,s.face,biasDir,32);
 if(!cells.length)return null;
 return {cells,stopCell:cells[cells.length-1]};
}

/**
 * Shortest legal forward-only path (no U-turn / reverse!) from head to the tapped world position.
 * Returns { dirs: [...], targetCell, cells: [...], tapIdx, stopCell } so the snake glides along
 * the shortest path to the tap, shows a live path preview, and coasts cleanly to the nearest
 * junction/stop/dock ahead!
 */
function findTapRoute(l,s,targetWx,targetWz){
 if(!l||!s||s.done!=='ready')return null;
 let tx=targetWx,tz=targetWz,forcedDock=null;
 // Snap cleanly if tapping directly on an open dock's 3D crate box!
 for(const [dk,t] of Object.entries(l.targets||{})){
  const dInfo=s.crates?.[dk];
  if(!dInfo||dInfo.done||dInfo.closed||dInfo.covered)continue;
  const [mx,mz]=t.marker;
  if(Math.hypot(tx-mx,tz-mz)<1.45){forcedDock=dk;const [dx,dz]=coord(dk);tx=dx;tz=dz;break;}
 }
 // Find closest track cell(s) to the tapped point (allows tapping slightly on grass edge near a lane)
 let targetCell=forcedDock,bestCellDist=forcedDock?0:2.35;
 if(!targetCell){
  for(const k of Object.keys(l.adj)){
   if(!enter(l,s,k))continue;
   const [cx,cz]=coord(k);
   const d=Math.hypot(cx-tx,cz-tz);
   if(d<bestCellDist){bestCellDist=d;targetCell=k;}
  }
 }
 if(!targetCell||flat(targetCell)===flat(s.pos))return null;

 // Determine legal initial forward directions (strictly NO reverse U-turn unless head-only dead end)
 const allAllowed=allowed(l,s);
 const noRev=s.face?allAllowed.filter(d=>O[s.face]!==d):allAllowed;
 const initDirs=noRev.length?noRev:(s.tail.length===0?allAllowed:[]);
 if(!initDirs.length)return null;

 // Directed-state BFS: state key = cell + '|' + inDir so 1-way gates, turnouts, bridges & tunnels stay 100% accurate
 const queue=[];
 const visited=new Set();
 for(const d of initDirs){
  const to=legalTo(l,s,s.pos,d);
  if(!to||wouldSelfHit(l,s,to)>=0)continue;
  const sk=to+'|'+d;
  if(visited.has(sk))continue;
  visited.add(sk);
  queue.push({cell:to,inDir:d,dirs:[d],cells:[to],depth:1});
 }

 const targetFlat=flat(targetCell);
 for(let qi=0;qi<queue.length&&qi<900;qi++){
  const cur=queue[qi];
  if(cur.cell===targetCell||flat(cur.cell)===targetFlat){
   // Simulate the exact route against live tail & fruit growth so Tap-to-Go NEVER paths into own tail!
   let simState=s,safe=true;
   for(const rd of cur.dirs){
    const nxtC=legalTo(l,simState,simState.pos,rd);
    if(!nxtC||wouldSelfHit(l,simState,nxtC)>=0){safe=false;break;}
    const stepRes=stepCell(l,simState,rd,false);
    if(stepRes.result==='hit'){safe=false;break;}
    simState=stepRes.state;
    if(stepRes.stopped)break;
   }
   if(!safe)continue;
   // Project the automatic coasting segment past the tapped cell using the simulated post-tap state!
   const coast=simState.done==='ready'?projectCoast(l,simState,cur.cell,cur.inDir,null,28):[];
   const fullCells=[...cur.cells,...coast];
   const tapIdx=cur.cells.length-1;
   return {
    dirs:cur.dirs,
    targetCell:cur.cell,
    cells:fullCells,
    tapIdx,
    stopCell:fullCells[fullCells.length-1]
   };
  }
  if(cur.depth>=56)continue;
  // Don't path-through an open active dock (snake stops to deliver there)
  const dock=s.crates?.[cur.cell];
  if(dock&&!dock.done&&!dock.closed&&!dock.covered)continue;

  // Handle tunnel teleport transparently along the shortest path
  const tunnel=Star.routeOverride(l,s,cur.cell)?null:l.tunnels?.[cur.cell];
  if(tunnel&&tunnel.entry===cur.inDir&&l.adj[tunnel.to]&&wouldSelfHit(l,s,tunnel.to)<0){
   const dest=tunnel.to,outDir=tunnel.out;
   const sk=dest+'|'+outDir;
   if(!visited.has(sk)){
    visited.add(sk);
    // Tunnel traversal happens automatically inside stepCell when stepping into cur.cell, so don't push an extra dir!
    queue.push({cell:dest,inDir:outDir,dirs:cur.dirs,cells:[...cur.cells,dest],depth:cur.depth+1});
   }
   continue;
  }

  const forced=Sw.route(l,s,cur.cell,cur.inDir);
  const dirs=forced?[forced]:Object.keys(D).filter(d=>O[cur.inDir]!==d);
  for(const d of dirs){
   const nxt=legalTo(l,s,cur.cell,d);
   if(!nxt)continue;
   if(willHitTailAtDepth(l,s,nxt,cur.depth+1))continue;
   const sk=nxt+'|'+d;
   if(visited.has(sk))continue;
   visited.add(sk);
   queue.push({cell:nxt,inDir:d,dirs:[...cur.dirs,d],cells:[...cur.cells,nxt],depth:cur.depth+1});
  }
 }
 return null;
}
function computeSnipCutIndex(tailLength,hitSegment=-1){
 if(!tailLength||tailLength<=1)return 0;
 const half=Math.max(1,Math.floor(tailLength*0.5));
 if(hitSegment>=0&&hitSegment<tailLength)return Math.max(1,Math.min(Math.max(1,hitSegment-1),half));
 return half;
}
function snipTail(l,original,hitSegment=-1,capture=true){
 const s=structuredClone(original),frames=[],events=[];
 const emit=(event,p={})=>{events.push(event);if(capture)frames.push({event,...p,state:structuredClone(s)});};
 const cutIdx=computeSnipCutIndex(s.tail.length,hitSegment);
 if(!s.dockOrders)s.dockOrders=Object.fromEntries(Object.keys(s.crates).map(k=>[k,structuredClone(Docks.liveOrder(l,s,k))]));
 const dockKeys=Object.keys(s.crates);
 let snipped=0;
 while(s.tail.length>cutIdx){
  const seg=s.tail.pop();snipped++;
  const kind=seg?.kind;
  place(s);
  if(!kind)continue;
  // 1) Prefer an active front crate matching `kind` (open/uncovered docks first)
  const frontKey=dockKeys.find(k=>{const d=s.crates[k];return d&&!d.done&&!d.closed&&!d.covered&&d.kind===kind&&d.n>0;})
   ||dockKeys.find(k=>{const d=s.crates[k];return d&&!d.done&&d.kind===kind&&d.n>0;});
  if(frontKey){
   const dock=s.crates[frontKey];
   dock.n--;s.delivered[kind]=(s.delivered[kind]||0)+1;
   emit('deliver',{kind,from:seg.pos,to:frontKey,crateIndex:dock.index,remaining:dock.n,snip:true});
   if(dock.n===0){
    s.history.push({cell:frontKey,index:dock.index,kind:dock.kind,count:dock.cap});
    emit('crate-full',{kind:dock.kind,to:frontKey,crateIndex:dock.index,snip:true});
    Barr.onDelivery(l,s,{completed:true,dock:frontKey,index:dock.index},emit);
    const next=Docks.liveOrder(l,s,frontKey)[++dock.index];
    dock.done=!next;dock.kind=next?.kind||dock.kind;dock.n=next?.n||0;dock.cap=next?.n||0;
    emit('crate-next',{kind:dock.kind,to:frontKey,crateIndex:dock.index,snip:true});
    Docks.endVisit(l,s,frontKey,{sent:0},emit);
   }
   continue;
  }
  // 2) Credit deeper matching crate in the dock stack so total fruit quota stays 100% conserved!
  let stackedHit=false;
  for(const k of dockKeys){
   const dock=s.crates[k],order=s.dockOrders[k];
   if(!dock||!order)continue;
   for(let j=dock.index+1;j<order.length;j++){
    if(order[j].kind===kind&&order[j].n>0){
     order[j].n--;s.delivered[kind]=(s.delivered[kind]||0)+1;
     emit('deliver',{kind,from:seg.pos,to:k,crateIndex:j,remaining:order[j].n,snip:true,stacked:true});
     if(order[j].n===0){
      const doneCr=order.splice(j,1)[0];
      s.history.push({cell:k,index:j,kind:doneCr.kind,count:doneCr.n});
      emit('crate-full',{kind:doneCr.kind,to:k,crateIndex:j,snip:true,stacked:true});
      Barr.onDelivery(l,s,{completed:true,dock:k,index:j},emit);
     }
     stackedHit=true;break;
    }
   }
   if(stackedHit)break;
  }
  if(!stackedHit)emit('snip-pop',{kind,from:seg.pos});
 }
 s.done='ready';
 place(s);
 if(Object.keys(s.pending).length)activatePending(l,s,emit);
 settle(l,s,emit);
 emit('snip-done',{cutIdx,snipped});
 return {state:s,frames,events,cutIdx,snipped,result:s.done};
}
export {adapt,unfoldOverlays,requirements,D,O,FRUITS,init,key,go,stepCell,finishDrag,findDragStep,nextSteerStep,findTapRoute,previewDirPath,previewCurrentCoast,wouldSelfHitDir,findTrap,corridorLeadsToTail,allowed,deliver,deliverCannon,deliverAtPos,settle,unlockExtra,canUseBoosterTunnel,computeSnipCutIndex,snipTail,SPACING,HIT_R,unlockRoute};
export default {adapt,unfoldOverlays,requirements,D,O,FRUITS,init,key,go,stepCell,finishDrag,findDragStep,nextSteerStep,findTapRoute,previewDirPath,previewCurrentCoast,wouldSelfHitDir,findTrap,corridorLeadsToTail,allowed,deliver,deliverCannon,deliverAtPos,settle,unlockExtra,canUseBoosterTunnel,computeSnipCutIndex,snipTail,SPACING,HIT_R,unlockRoute};

// Forecast the upcoming wave against the current board without reserving fruit
// or advancing the live simulation.
export function forecastNextWave(level, state) {
 const next = state.wave + 1;
 if (!level.waves[next]) return null;
 const preview = structuredClone(state);
 preview.wave = next;
 loadWave(level, preview, next);
 return { number: next + 1, cells: {...preview.left, ...preview.pending} };
}
