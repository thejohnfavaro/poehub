import {parseScene} from "./areas.mjs";
export function parseLine(line, name) {
  const scene=parseScene(line);if(scene)return scene;
  const m = line.match(/\[(?:INFO|DEBUG) Client \d+\]\s*:\s*(.*)$/i);
  if (!m) return null;
  const s = m[1].trim();
  const level = s.match(/^(.+?)(?: \([^)]+\))? is now level (\d{1,3})(?: \([^)]+\))?[.!]?$/i);
  if (level && level[1] === name && +level[2]>=1 && +level[2]<=100) return {type:"level",level:+level[2]};
  const death = s.match(/^(.+?) has been slain[.!]?$/i);
  if (death && death[1] === name) return {type:"death"};
  const zone = s.match(/^You have entered\s+(.+?)[.!]?$/i);
  if (zone) return {type:"zone",zone:zone[1]};
  return null;
}
function obj(x){return typeof x==="string"?{id:x}:x||{}}
function interval(v){
  if(v===undefined || v===null) return [null,null];
  if(Number.isInteger(v)&&v>=0&&v<=100) return [v,v];
  if(Array.isArray(v)&&v.length===2&&v.every(n=>Number.isInteger(n)&&n>=0&&n<=100)&&v[0]<=v[1]) return v;
  throw new Error("Invalid guide level interval");
}
function plain(s){return String(s||"").replace(/<[a-z]+(?:\([^>]*\))?>\{/gi,"").replace(/[{}]/g,"").trim().slice(0,1200)}
function label(id){return String(id).split("/").pop().replace(/^(SkillGem|SupportGem)/,"").replace(/([a-z])([A-Z])/g,"$1 $2")}
export function normalizeBuild(b){
 if(!b||typeof b.name!=="string"||!b.name.trim()) throw new Error("Expected named GGG .build JSON");
 const targets=[];
 function add(category,id,x,title,parent="",rangeOverride=null){
   const [from,to]=rangeOverride||interval(x.level_interval);
   targets.push({key:JSON.stringify([category,id,parent,from,to,x.weapon_set??0,x.slot_x??0,x.slot_y??0]),category,title,displayName:typeof x.display_name==="string"?x.display_name:typeof x.name==="string"?x.name:undefined,uniqueName:typeof x.unique_name==="string"?x.unique_name:undefined,detail:plain(x.additional_text),from,to});
 }
 for(const p of b.passives||[]){const x=obj(p);if(x.id)add("Passive",x.id,x,label(x.id)+(x.weapon_set?" (set "+x.weapon_set+")":""))}
 for(const p of b.skills||[]){const x=obj(p);if(!x.id)continue;
   add("Skill",x.id,x,label(x.id));
   for(const p of x.support_skills||[]){const y=obj(p);if(!y.id)continue;
     const [a,z]=interval(x.level_interval),[c,d]=interval(y.level_interval);
     const lo=a===null?c:c===null?a:Math.max(a,c),hi=z===null?d:d===null?z:Math.min(z,d);
     if(lo!==null&&hi!==null&&lo>hi)continue;
     add("Support",y.id,y,label(y.id)+" → "+label(x.id),x.id,[lo,hi]);
   }
 }
 for(const x of b.inventory_slots||[]){if(x&&x.inventory_id)add("Gear",x.inventory_id,x,x.inventory_id+(x.unique_name?" · "+x.unique_name:""))}
 return {name:b.name,author:b.author||"",link:b.link||"",targets:[...new Map(targets.map(t=>[t.key,t])).values()]};
}
export function classifyTargets(build,level){
 const out={current:[],upcoming:[],untimed:[]};
 for(const t of build?.targets||[]){
   if(t.from===null){out.untimed.push(t);continue;}
   if(level===null || level===undefined)continue;
   if(t.from>level)out.upcoming.push(t);
   else if(t.to===null||t.to>=level)out.current.push(t);
 }
 out.upcoming.sort((a,b)=>a.from-b.from);
 return out;
}

/* Character identity is restricted to explicitly registered names. Never infer
   ownership from public chat, death announcements, or an area name. */
export function detectIdentity(line, names) {
 const m=line.match(/\[(?:INFO|DEBUG) Client \d+\]\s*:\s*(.*)$/i);
 if(!m)return null;
 const s=m[1].trim();
 if(/^(?:Connecting to login server\b|Abnormal disconnect\b|Disconnected from server\b|Logout\b)/i.test(s))return {type:"boundary"};
 const level=s.match(/^([A-Za-z0-9_]+)(?: \(([^)]+)\))? is now level (\d{1,3})(?: \(([^)]+)\))?[.!]?$/i);
 if(level&&names.includes(level[1])&&+level[3]>=1&&+level[3]<=100)return {type:"identified",name:level[1],level:+level[3]};
 return null;
}
export function identityTransition(current,event,auto=true){
 if(!event)return current;
 if(event.type==="manual")return {name:event.name,source:"manual"};
 if(event.type==="boundary")return {name:null,source:"awaiting"};
 if(event.type==="identified"&&auto)return {name:event.name,source:"level-event"};
 return current;
}
