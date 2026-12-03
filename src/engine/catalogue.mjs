import {adapt,unfoldOverlays,requirements} from './model.mjs';
const lex={road:'đường',corner:'cua',junction:'ngã rẽ',dock:'bến giao',bridge:'cầu',tunnel:'hầm',block:'tường / vật cản',switch:'ghi chuyển hướng',arrow:'mũi tên',curtain:'rèm',extra:'đường mở thêm'};
const normalize=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function readData(catalog,course){
 const all=course.levels||course.records||[],raws=new Map((Array.isArray(all)?all:Object.values(all)).map(l=>[+l.id,l])),kinds=course.kinds||[];
 const a=course.build||catalog.build||{},d=catalog.defaultRegular||catalog.defaultCohort||course.defaultRegular||a.cohort||'ab-v-16-vertical-unseeded-ftue-co';
 const sourceCo=catalog.cohorts||course.cohorts||[];const cohorts=Array.isArray(sourceCo)?sourceCo:Object.entries(sourceCo).map(([name,v])=>Array.isArray(v)?{name,ids:v}:{name,...v});
 const co=cohorts.map(c=>({name:c.name||c.id,role:c.role||c.kind||'regular',ids:(c.ids||c.assetIds||c.slots||[]).map(x=>typeof x==='object'?+(x.id??x.assetId):+x)}));
 const metadata=catalog.records||catalog.assets||catalog.levels||[];const meta=new Map((Array.isArray(metadata)?metadata:Object.values(metadata)).map(r=>[+r.id,r]));
 const def=co.find(c=>c.name===d)||co[0],list=[...raws.values()];let current=null;
 const cache=new Map();
 function status(id){const item=raws.get(+id);if(!item)return null;let ans=cache.get(+id);if(ans)return ans;
  try{const adapted=adapt(item,kinds);ans={status:adapted.spawn.mode==='fixed'?'fixed-playable':'offline-playable',launchable:true,reason:null,blocked:[],runtime:adapted};}
  catch(e){ans={status:'preview-only',launchable:false,reason:e.message,blocked:e.reasons||[e.message],runtime:null};}
  cache.set(+id,ans);return ans;
 }
 function bare(id){const it=raws.get(+id);if(!it)return null;const st=status(id),v=meta.get(+id)||{};return {id:+it.id,name:it.name,textId:it.textId,w:it.w,h:it.h,difficulty:it.difficulty??v.difficulty,
  crates:it.docks?.reduce((a,b)=>a+b.crates.length,0),totalRequired:it.totalRequired??v.totalRequired,waves:it.waves?.length,
  ...Object.fromEntries(Object.entries(st).filter(([k])=>k!=='runtime')),
  requires:it.compat?.required||it.compat?.features||[],features:it.compat?.required||it.compat?.features||[],
  layers:it.layers||it.sourceLayers||it.authoredLayers||undefined};}
 function authored(id){const l=raws.get(+id);if(!l)return null;return {id:+l.id,name:l.name,textId:l.textId,w:l.w,h:l.h,layers:l.layers||l.sourceLayers||l.authoredLayers||undefined};}
 function resolve({id,cohort,slot,level}={}){const s=slot??level,hadC=cohort!==undefined&&cohort!==null&&cohort!=='';const c=co.find(c=>c.name===cohort)||(hadC?null:def);
  if(hadC&&!c)return {error:'Không có bộ cohort này.'};
  if(id!==undefined&&id!==null&&id!==''){
   if(!raws.has(+id)||!/^[0-9]+$/.test(String(id)))return {error:'Không có ID asset này trong bản gốc đã nạp.'};
   if(hadC&&!c.ids.includes(+id))return {error:'Asset không nằm trong bộ cohort đã chọn.'};
   if(s!==undefined&&s!==null&&(!c||c.ids[+s-1]!==+id))return {error:'ID không khớp số màn và bộ cohort đã chọn.'};
   return {id:+id,cohort:hadC?c?.name??null:null,slot:hadC&&s!=null?+s:null,role:c?.role||null};
  }
  if(!c)return {error:'Không có bộ cohort này.'};
  const n=Number(s??1);if(!Number.isInteger(n)||n<1||n>c.ids.length)return {error:'Số màn ngoài phạm vi của bộ cohort này.'};
  return {id:c.ids[n-1],cohort:c.name,slot:n,role:c.role};
 }
 function next(cur){if(!cur?.slot||!cur?.cohort)return null;const c=co.find(x=>x.name===cur.cohort);if(!c||cur.slot>=c.ids.length)return null;return resolve({cohort:c.name,slot:cur.slot+1});}
 function browse(cohort='all',q=''){const needle=normalize(q.trim());const c=co.find(x=>x.name===cohort);const entries=c?c.ids.map((id,i)=>({id,cohort:c.name,slot:i+1,role:c.role})):list.map(l=>({id:+l.id,cohort:null,slot:null}));
  return entries.filter(e=>{const l=raws.get(e.id);if(!l)return false;return !needle||normalize([l.name,l.id,l.textId,l.difficulty,'màn '+(e.slot||''),e.slot||''].join(' ')).includes(needle);});}
 function audit(){
  const counts={'fixed-playable':0,'offline-playable':0,'preview-only':0},rows=list.map(l=>{const v=bare(l.id);counts[v.status]++;return {id:v.id,name:v.name,w:v.w,h:v.h,status:v.status,launchable:v.launchable,blocked:v.blocked};});
  return {build:a,defaultRegular:def?.name,defaultLoop:catalog.defaultLoop||course.defaultLoop,unique:raws.size,slotCount:co.reduce((n,c)=>n+c.ids.length,0),counts,cohorts:co.map(c=>({...c})),rows};
 }
 const compact=()=>({defaultRegular:def?.name,unique:raws.size,slotCount:co.reduce((n,c)=>n+c.ids.length,0),build:a,cohorts:co.map(c=>({...c}))});
 return {raws,kinds,status,lookup:bare,authored,resolve,next,browse,audit,compact,get current(){return current;},set current(v){current=v;}};
}
export {readData,lex};
export default {readData,lex};
