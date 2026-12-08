"use strict";
const $=id=>document.getElementById(id),fmt=globalThis.PoEHubFormat;
let snapshot=null,mode="both",filter="current",lastSignal=0,watchAt=0,connected=false,notice="",reviewed={},renderKey="";
try{mode=localStorage.getItem("poehub.mode")||"both";filter=localStorage.getItem("poehub.filter")||"current";reviewed=JSON.parse(localStorage.getItem("poehub.reviewed")||"{}")||{}}catch{}
if(!["current","upcoming","untimed","reviewed"].includes(filter))filter="current";
function layout(){if(!["stats","build","both","progress"].includes(mode))mode="both";$("stats").hidden=mode==="build"||mode==="progress";$("build").hidden=mode==="stats"||mode==="progress";$("progress").hidden=mode!=="progress";for(const b of document.querySelectorAll("[data-mode]"))b.setAttribute("aria-pressed",String(b.dataset.mode===mode))}
for(const b of document.querySelectorAll("[data-mode]"))b.onclick=()=>{mode=b.dataset.mode;try{localStorage.setItem("poehub.mode",mode)}catch{}layout()};
for(const b of document.querySelectorAll("[data-filter]"))b.onclick=()=>{filter=b.dataset.filter;try{localStorage.setItem("poehub.filter",filter)}catch{}renderKey="";render()};
function targetKey(s,t){return JSON.stringify([s.character,s.guide.name,t.key,t.detail])}
function node(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
function makeTarget(s,t){
 const v=fmt.targetView(t),id=targetKey(s,t),row=node("div",null,"target"),body=node("div"),title=node("strong",v.title),time=node("p",fmt.timing(t,s.level),"timing");
 body.append(title,time);if(v.detail)body.append(node("p",v.detail));if(t.gameStats)body.append(node("p",t.gameStats));
 if(v.raw){const d=node("details",null,"raw");d.append(node("summary","Technical ID"),node("div",v.raw));body.append(d)}
 const button=node("button",reviewed[id]?"Undo":"Review");button.setAttribute("aria-label",(reviewed[id]?"Undo review of ":"Mark reviewed: ")+v.title);
 button.onclick=()=>{if(reviewed[id])delete reviewed[id];else reviewed[id]=true;try{localStorage.setItem("poehub.reviewed",JSON.stringify(reviewed))}catch{}renderKey="";render()};
 row.append(body,button);return row;
}
function renderBuild(s){
 $("guide").textContent=s.guide?.name||"Build guide";
 const next=s.guide?.upcoming?.[0]?.from;
 $("nextMilestone").textContent=Number.isInteger(next)?"Next milestone: Lv "+next:"";
 $("notice").textContent=s.identityKnown===false?"Confirm a character to see their guide":s.buildError?"Build import failed — check the file in Windows setup":notice||(!s.guide?"No build assigned to this character.":"");
 const root=$("targets"),oldScroll=root.scrollTop;
 const buckets={current:[],upcoming:[],untimed:[],reviewed:[]};
 if(s.guide)for(const k of ["current","upcoming","untimed"])for(const t of s.guide[k]||[]){buckets[reviewed[targetKey(s,t)]?"reviewed":k].push(t)}
 for(const k of Object.keys(buckets)){$("count-"+k).textContent=String(buckets[k].length);document.querySelector('[data-filter="'+k+'"]').setAttribute("aria-pressed",String(filter===k))}
 const k=JSON.stringify([s.character,s.level,s.guide?.name,filter,buckets[filter],Object.values(buckets).map(a=>a.length)]);
 if(k===renderKey)return;renderKey=k;root.replaceChildren();
 if(!s.guide){root.append(node("p","Assign a build in Windows setup when you want recommendations.","empty"));return}
 if(!buckets[filter].length){const messages={current:s.level==null?"Character level not yet known.":"No unreviewed targets for this level.",upcoming:"No upcoming level milestones.",untimed:"No additional untimed recommendations.",reviewed:"No reviewed targets yet."};root.append(node("p",messages[filter],"empty"));return}
 const groups=[["Gear","Equipment"],["Skill","Skill gems"],["Support","Support gems"],["Passive","Passive tree"]];
 for(const [cat,label] of groups){
  const list=buckets[filter].filter(t=>t.category===cat);if(!list.length)continue;
  root.append(node("h3",label+" · "+list.length,"group"));
  const unknown=cat==="Passive"?list.filter(t=>fmt.targetView(t).opaque):[];
  const normal=list.filter(t=>!unknown.includes(t));for(const t of normal)root.append(makeTarget(s,t));
  if(unknown.length){const d=node("details",null,"passive-summary");d.append(node("summary",unknown.length+" passive nodes · names not in export"),node("p","Use the original guide tree to identify these nodes.","empty"));for(const t of unknown)d.append(makeTarget(s,t));root.append(d)}
 }
 root.scrollTop=oldScroll;
}
let progressKey="";
function renderProgress(s){
 const p=s.progress,h=s.historical,n=s.notes;
 const key=JSON.stringify([s.character,p,h,n,s.treeAvailable]);if(key===progressKey)return;progressKey=key;
 const root=$("progressBody");root.replaceChildren();const grid=node("div",null,"progress-grid");root.append(grid);
 function card(title,lines){const box=node("div",null,"progress-card");box.append(node("h3",title));for(const line of lines)box.append(node("p",line));grid.append(box)}
 const events=(p?.recent||[]).map(e=>{const label=e.type==="zone"?"Entered "+e.zone:e.type==="level"?"Reached level "+e.level:e.type==="death"?"Death recorded":e.type==="reward"?e.text:e.type==="generation"?"Generated area · Lv "+e.level+" · "+e.id:e.type;return new Date(e.at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})+" · "+label});
 card("Recent activity",events.length?events:["No events recorded yet"]);
 card("Area & endgame activity",[p?.latestGeneration?"Last generated area: Lv "+p.latestGeneration.level+" · "+p.latestGeneration.id:"Area level not recorded","Area generations: "+(p?.generations||0),"Generations are not confirmed map completions.",...(p?.topAreas||[]).map(([a,n])=>a+" · "+n+" entries")]);
 card("Permanent reward events",(p?.rewards||[]).length?p.rewards.map(r=>r.text):["No recognized reward events yet"]);
 card("Historical log scan",h?["Log window: "+(h.earliest||"Unknown")+" to "+(h.latest||"Unknown"),"Named deaths: "+h.deaths,"Level events: "+h.levels.length,...h.levels.slice(-5).reverse().map(e=>"Level "+e.level+" · "+(e.at||"Unknown date")),...h.rewards.map(x=>"Reward: "+x),"Separate from live totals."]:["Run Scan log history in Tools-PoEHub."]);
 card("Equipment notes",[n?.gear||"No manually recorded gear. Use Tools-PoEHub to paste item text.","Live equipment comparison is unavailable."]);
 card("Objectives",[n?.goals||"No manual objectives saved.",n?.url?"Guide: "+n.url:"No guide reference URL",s.treeAvailable?"Passive names: local tree data available":"Refresh passive names in Tools-PoEHub"]);
}
function render(){
 const s=snapshot;if(!s)return;
 $("name").textContent=s.character;$("level").textContent=s.level==null?"Level unknown":"Lv "+s.level;
 const st=fmt.statusView(s);$("identity").textContent=st.identity;
 $("deaths").textContent=s.session?.deaths??"—";$("zones").textContent=s.session?.zones??"—";$("levels").textContent=s.session?.levels??"—";
 $("zone").textContent=s.session?.zone||(s.identityKnown===false?"Tracking paused":s.totals?.lastZone?s.totals.lastZone+" (previous session)":"Waiting for an area transition");
 $("areaContext").textContent=s.identityKnown===false?"Confirm your character in Windows setup.":s.progress?.latestGeneration?"Last generated area · Lv "+s.progress.latestGeneration.level+" · "+s.progress.latestGeneration.id:"";
 $("total").textContent=s.totals?s.totals.deaths+" deaths · "+s.totals.zones+" area entries":(s.unattributed||0)+" unassigned area entries";
 renderBuild(s);renderProgress(s);
}
function updateClock(){if(!snapshot)return;if(!snapshot.session){$("time").textContent="—";return}const end=Math.min(Date.now(),Date.parse(snapshot.publishedUtc)+5000);const n=Math.max(0,Math.floor((end-Date.parse(snapshot.session.startedUtc))/1000));$("time").textContent=[Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,"0")).join(":")}
function receive(raw){try{if(typeof raw!=="string"||raw.length>4*1024*1024)throw Error("Invalid snapshot");const s=JSON.parse(raw);if(s.schema!==1||!s.character||(s.identityKnown!==false&&(!s.session||!s.totals)))throw Error("Invalid schema");
 const old=snapshot;lastSignal=Date.now();
 if(old&&old.character!==s.character){notice="";renderKey=""}
 if(old&&old.character===s.character&&s.lastEvent?.type==="level"&&old.lastEvent?.at!==s.lastEvent.at&&s.guide){notice="Level "+s.level+" reached · review new targets";}
 snapshot=s;render();updateClock();$("status").textContent=fmt.statusView(s).status;
 }catch(e){$("status").textContent="Snapshot error: "+e.message}}
function start(){const p=window.plugins?.Filesystemprovider;if(!p?.fileChanged||!p?.watchPath)return;
 try{if(!connected){p.fileChanged.connect((path,content)=>{if(String(path).toLowerCase().replace(/\\/g,"/").endsWith("/poehub/snapshot.json"))receive(content)});connected=true}
 p.watchPath("{Runtime}/AppData/Local/PoEHub/snapshot.json");watchAt=Date.now();
 }catch(e){$("status").textContent="File watcher: "+e.message}}
window.icueEvents={onICUEInitialized:()=>{if(!connected)start()},onDataUpdated:()=>{if(!connected)start()}};window.pluginFilesystemproviderEvents={onInitialized:()=>{if(!connected)start()}};
layout();start();setInterval(()=>{updateClock();if(Date.now()-lastSignal>15000&&Date.now()-watchAt>30000){$("status").textContent="Collector not updating · Check PoEHub is running and iCUE file access";try{window.plugins?.Filesystemprovider?.unwatchPath?.("{Runtime}/AppData/Local/PoEHub/snapshot.json")}catch{}start()}},5000);
