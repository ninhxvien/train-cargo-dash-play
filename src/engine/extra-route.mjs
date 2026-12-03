/* Explicit local-study unlock for authored extra-path roads; no ad or purchase.
 * The path itself always comes from this LevelDataSO/Tiled pair. We never
 * infer a road through decorative tiles or route between arbitrary endpoints. */
const flat=p=>String(p).split(',').slice(0,2).join(',');
function setupExtraRoute(raw,project){
 const e=raw.overlays?.extraPath;
 if(!e)return null;
 const cells=e.cells.map(p=>project(...p)), set=new Set(cells);
 const lock=project(...e.lock);
 if(!set.has(lock)||set.size!==cells.length||!Number.isInteger(e.bakeVersion))throw Error('Invalid baked extra path');
 return {cells,set,lock,borders:(e.borders||[]).map(r=>({at:project(...r.cell),cells:r.cells.map(p=>project(...p))})),bakeVersion:e.bakeVersion};
}
function canEnter(l,s,cell){
 return !l.extraRoute||s.extraRouteOpen===true||!l.extraRoute.set.has(flat(cell));
}
function unlock(l,original,selected,options={}){
 const route=l.extraRoute;
 const no=code=>({state:original,events:[],frames:[],code,result:'blocked'});
 if(!route||original.extraRouteOpen||original.done!=='ready'||options.busy)return no('route-unavailable');
 if(selected!==route.lock)return no('wrong-lock');
 if(route.cells.some(k=>!l.adj[k]&&!l.adj[k+',1']))return no('extra-path-topology-unresolved');
 const state=structuredClone(original),events=[],frames=[];
 state.extraRouteOpen=true;
 const emit=(event,data={})=>{events.push(event);if(options.capture!==false)frames.push({event,...data,state:structuredClone(state)});};
 emit('extra-route-open',{at:route.lock,cells:route.cells});
 options.settle?.(state,emit);
 return {state,events,frames,result:state.done};
}
export {setupExtraRoute,canEnter,unlock};
export default {setupExtraRoute,canEnter,unlock};
