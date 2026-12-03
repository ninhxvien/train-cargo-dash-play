/* Switch routing for original baked boards. A/B is read from the prefab
 * TurnoutController MonoBehaviours via TileDefinitionDatabaseVO, not the
 * artwork name. ARM64: SwitchController 0x1e44d0c (head enter),
 * Turnout 0x1e4c0f4/0x1e4c5a8, Bridge 0x1d4d018/0x1d4d504, Corner 0x1e04638.
 */
const ROUTES={
 path_Aiguillage_DOWN_Right_L:[43,41],
 path_Aiguillage_DOWN_R_Left:[43,41],
 path_Aiguillage_LEFT_U_Down:[49,41],
 path_Aiguillage_RIGHT_Up_Down:[43,50],
 path_Aiguillage_UP_R_Left:[50,49],
 path_Aiguillage_UP_Right_L:[50,49],
 path_Aiguillage_Up_L:[41,40],
 path_Aiguillage_Up_R:[43,42]
};
const TRAVEL={40:{E:'S',N:'N',S:'S'},41:{E:'S',N:'W'},
 42:{W:'S',N:'N',S:'S'},43:{W:'S',N:'E'},49:{E:'N',S:'W'},50:{W:'N',S:'E'}};
const flat=p=>String(p).split(',').slice(0,2).join(','), O={N:'S',E:'W',S:'N',W:'E'};
const zLevel=p=>Number(String(p).split(',')[2]||0);
const coord=p=>String(p).split(',').map(Number);
function setup(raw,project){
 const overlay=raw.overlays||{},trigger={},turnout={},bridges={};
 for(const t of overlay.switches||[]){
  if(t.form==='trigger')trigger[project(t.x,t.y)]={bridge:true,turnout:true,initial:false};
 }
 for(const t of overlay.turnouts||[]){
  const code=ROUTES[t.definition];if(!code)throw Error('Unknown turnout prefab: '+t.definition);
  const p=project(t.x,t.y);
  for(const type of code){
   const eligible=Object.entries(TRAVEL[type]).some(([incoming,out])=>t.ports.includes(O[incoming])&&t.ports.includes(out));
   if(!eligible)throw Error('Turnout prefab masks conflict: '+t.definition+' '+t.ports);
  }
  turnout[p]={routes:code,ports:t.ports,definition:t.definition};
 }
 for(const t of overlay.bridges||[]){if(t.switchable)bridges[project(t.x,t.y)]={axis:t.axis,underAxis:t.underPorts};}
 return {trigger,turnout,bridges};
}
function init(l,s){
 const m=l.switchyard||{};
 s.switchyard={switches:{},turnouts:{},bridges:{}};
 for(const [k,t] of Object.entries(m.trigger||{}))s.switchyard.switches[k]=t.initial;
 for(const k of Object.keys(m.turnout||{}))s.switchyard.turnouts[k]={position:0,pending:null,removed:false};
 // BridgeSwitchableLR initializes state 1 / BridgeDownStop. Regular bridge stays physically layered.
 for(const k of Object.keys(m.bridges||{}))s.switchyard.bridges[k]={open:false,pending:null};
}
function closedBridge(s,k){return s.switchyard?.bridges?.[flat(k)]?.open===false;}
function input(l,s,from,d){
 const source=flat(from);
 let target=l.adj[from]?.[d];
 if(closedBridge(s,from)&&zLevel(from)===0){
  target=target??l.adj[source+',1']?.[d];
 }
 if(!target)return null;
 if(zLevel(target)>0&&closedBridge(s,target))target=flat(target);
 if(!l.adj[target])return null;
 return target;
}
function isStop(l,s,k){
 return l.stop.includes(k)||closedBridge(s,k);
}
function route(l,s,at,dir){
 const p=flat(at),st=s.switchyard?.turnouts?.[p];
 if(!st||st.removed)return null;
 const spec=l.switchyard.turnout[p],table=TRAVEL[spec.routes[st.position]];
 if(!spec.ports.includes(O[dir]))return false;
 const next=table[dir];
 return next&&spec.ports.includes(next)?next:false;
}
function allows(l,s,from,to,d){
 if(!to)return false;
 if(route(l,s,to,d)===false)return false;
 const here=route(l,s,from,s.face);
 if(here!==null&&s.face&&d!==here)return false;
 return true;
}
function isBusy(s,cell,kind){
 const [x,z]=coord(cell);
 return [s.pos,...s.tail.map(a=>a.pos)].some(p=>{
  const [u,v,h=0]=coord(p);
  return (kind==='bridge'||h<.45)&&Math.hypot(x-u,z-v)<.56;
 });
}
function apply(l,s,emit){
 const sw=s.switchyard;if(!sw)return;
 for(const [cell,x] of Object.entries(sw.turnouts)){
  if(x.removed||x.pending==null||isBusy(s,cell,'turnout'))continue;
  const before=x.position;x.position=x.pending;x.pending=null;
  if(before!==x.position)emit?.('turnout-toggle',{at:cell,position:x.position,tileType:l.switchyard.turnout[cell].routes[x.position]});
 }
 for(const [cell,x] of Object.entries(sw.bridges)){
  if(x.pending==null||isBusy(s,cell,'bridge'))continue;
  const before=x.open;x.open=x.pending;x.pending=null;
  if(before!==x.open)emit?.('switch-bridge',{at:cell,open:x.open});
 }
}
function onStep(l,s,from,to,emit){
 const sw=s.switchyard,p=flat(to),t=l.switchyard?.trigger?.[p];
 if(!sw)return;
 if(from!==to&&t&&zLevel(to)===0){
  const next=!sw.switches[p];sw.switches[p]=next;emit?.('switch-toggle',{at:p,active:next});
  if(t.turnout)for(const x of Object.values(sw.turnouts)){if(!x.removed)x.pending=1-(x.pending??x.position);}
  if(t.bridge)for(const x of Object.values(sw.bridges))x.pending=!(x.pending??x.open);
 }
 // Safely settle even on a later cell, never change a route under a head/segment.
 apply(l,s,emit);
}
function removeTurnout(l,s,p,emit){
 const x=s.switchyard?.turnouts?.[p];if(!x||x.removed)return false;
 x.removed=true;x.pending=null;emit?.('turnout-removed',{at:p});return true;
}
function key(s){return s.switchyard?JSON.stringify(s.switchyard):'';}
export {setup,init,input,isStop,route,allows,onStep,apply,removeTurnout,key,ROUTES,TRAVEL};
export default {setup,init,input,isStop,route,allows,onStep,apply,removeTurnout,key,ROUTES,TRAVEL};
