// Local event interpretation. Generation is not proof of map entry or completion.
export function parseProgress(line,names=[]){
 const m=line.match(/\[(?:INFO|DEBUG) Client \d+\]\s*:?\s*(.*)$/i);
 if(!m)return null;
 const s=m[1].trim();
 const reward=s.match(/^([A-Za-z0-9_]+) has received (.+?)[.!]?$/i);
 if(reward&&names.includes(reward[1])&&/(?:resistan|spirit|maximum (?:life|mana)|passive (?:skill )?point|weapon set|book of speciali[sz]ation|attribute)/i.test(reward[2]))
   return {type:"reward",name:reward[1],text:reward[2].slice(0,250)};
 const gen=s.match(/^Generating level (\d{1,3}) area "([^"]+)"(?:\s+with seed\s+(\d+))?/i);
 if(gen&&+gen[1]>=1&&+gen[1]<=100)return {type:"generation",level:+gen[1],id:gen[2],seed:gen[3]||null};
 return null;
}
export function makeTreeIndex(data){
 const source=data?.nodes;
 if(!source||typeof source!=="object")throw Error("Missing skill-tree nodes");
 const index=Object.create(null);
 for(const [key,n] of Object.entries(source)){
  if(!n||typeof n.name!=="string"||!n.name.trim())continue;
  const v={name:n.name,stats:Array.isArray(n.stats)?n.stats.filter(x=>typeof x==="string").slice(0,12):[]};
  for(const id of [key,n.id,n.skill])if(typeof id==="string"||Number.isInteger(id))index[String(id)]=v;
 }
 if(!Object.keys(index).length)throw Error("No usable skill-tree nodes");
 return index;
}
export function enrichBuild(build,index){
 if(!build)return null;
 return {...build,targets:build.targets.map(t=>{
  if(t.category!=="Passive")return t;
  let id;try{id=JSON.parse(t.key)[1]}catch{}
  const n=index&&Object.hasOwn(index,id)?index[id]:null;
  return n?{...t,displayName:n.name,gameStats:n.stats.join("\n")}:t;
 })};
}
export function recordActivity(c,event,at){
 c.activity??=[];c.rewards??=[];c.areaCounts??={};c.generations??=0;
 const entry={...event,at};
 if(event.type==="reward"&&!c.rewards.some(r=>r.text===event.text)){c.rewards.push({text:event.text,at});c.rewards=c.rewards.slice(-150)}
 if(event.type==="zone"){
  const k=event.zone;if(!Object.hasOwn(c.areaCounts,k))Object.defineProperty(c.areaCounts,k,{value:0,writable:true,enumerable:true,configurable:true});
  c.areaCounts[k]++;
 }
 if(event.type==="generation"){c.generations++;c.latestGeneration={id:event.id,level:event.level,at};}
 c.activity.push(entry);if(c.activity.length>200)c.activity.splice(0,c.activity.length-200);
}
export function summarize(c){
 if(!c)return null;
 return {recent:(c.activity||[]).slice(-15).reverse(),rewards:(c.rewards||[]).slice(-30).reverse(),topAreas:Object.entries(c.areaCounts||{}).sort((a,b)=>b[1]-a[1]).slice(0,8),generations:c.generations||0,latestGeneration:c.latestGeneration||null};
}
export function historicalScan(lines,names,detectIdentity,parseLine){
 const profiles=Object.fromEntries(names.map(n=>[n,{levels:[],deaths:0,rewards:[]}]));
 let earliest=null,latest=null,matched=0;
 for(const line of lines){
  const stamp=line.match(/^(\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d)/)?.[1]||null;
  if(stamp){earliest??=stamp;latest=stamp}
  const id=detectIdentity(line,names);
  if(id?.type==="identified"){profiles[id.name].levels.push({level:id.level,at:stamp});matched++;continue}
  const p=parseProgress(line,names);
  if(p?.type==="reward"){if(!profiles[p.name].rewards.includes(p.text))profiles[p.name].rewards.push(p.text);matched++;continue}
  const name=line.match(/\]\s*:\s*([A-Za-z0-9_]+) has been slain[.!]?\s*$/i)?.[1];
  if(name&&Object.hasOwn(profiles,name)&&parseLine(line,name)?.type==="death"){profiles[name].deaths++;matched++}
 }
 for(const p of Object.values(profiles))p.levels=p.levels.slice(-100);
 return {earliest,latest,matched,profiles};
}
