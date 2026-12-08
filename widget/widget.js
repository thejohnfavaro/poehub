"use strict";
const $=id=>document.getElementById(id);
let snapshot=null,mode="both",lastSignal=0,watchAt=0,connected=false,notice="",reviewed={};
try{mode=localStorage.getItem("poehub.mode")||"both";reviewed=JSON.parse(localStorage.getItem("poehub.reviewed")||"{}")}catch{}
function layout(){if(!["stats","build","both"].includes(mode))mode="both";$("stats").hidden=mode==="build";$("build").hidden=mode==="stats";for(const b of document.querySelectorAll("[data-mode]"))b.setAttribute("aria-pressed",String(b.dataset.mode===mode))}
for(const b of document.querySelectorAll("[data-mode]"))b.onclick=()=>{mode=b.dataset.mode;try{localStorage.setItem("poehub.mode",mode)}catch{}layout()};
function render(){
 const s=snapshot;if(!s)return;
 $("name").textContent=s.character;$("level").textContent=s.level==null?"Level unknown":"Level "+s.level;
 $("deaths").textContent=s.session?.deaths??"—";$("zones").textContent=s.session?.zones??"—";$("levels").textContent=s.session?.levels??"—";$("zone").textContent=s.session?.zone||(s.identityKnown===false?"Identity pending — tracking paused":"Not observed this session");
 $("total").textContent=s.totals?"Captured lifetime: "+s.totals.deaths+" deaths · "+s.totals.zones+" zone visits":"Confirm character in Windows setup · "+(s.unattributed||0)+" unattributed zone visits";
 $("guide").textContent=s.guide?.name||"BUILD GUIDANCE";
 $("notice").textContent=notice||s.buildError||(s.identityKnown===false?"Awaiting character identity":null)||(!s.guide?"No build assigned — statistics remain active.":"Guide targets · not verified equipment or allocations");
 const root=$("targets");root.replaceChildren();
 if(!s.guide)return;
 for(const [key,title] of [["current","Current level targets"],["upcoming","Upcoming milestones"],["untimed","Guide targets without level timing"]]){
  const list=s.guide[key]||[];if(!list.length)continue;
  const h=document.createElement("h2");h.textContent=title;root.append(h);
  for(const t of list){const id=JSON.stringify([s.character,s.guide.name,t.key,t.detail]);const row=document.createElement("div");row.className="target"+(reviewed[id]?" reviewed":"");const text=document.createElement("div"),name=document.createElement("strong"),desc=document.createElement("p");name.textContent=t.category+" · "+t.title;desc.textContent=(t.from===null?"No level specified":"Level "+t.from+(t.to!==t.from?"–"+t.to:""))+(t.detail?" · "+t.detail:"");text.append(name,desc);const button=document.createElement("button");button.textContent=reviewed[id]?"Undo":"Reviewed";button.onclick=()=>{if(reviewed[id])delete reviewed[id];else reviewed[id]=true;try{localStorage.setItem("poehub.reviewed",JSON.stringify(reviewed))}catch{}render()};row.append(text,button);root.append(row)}
 }
}
function updateClock(){if(!snapshot)return;if(!snapshot.session){$("time").textContent="—";return}const end=Math.min(Date.now(),Date.parse(snapshot.publishedUtc)+5000);const n=Math.max(0,Math.floor((end-Date.parse(snapshot.session.startedUtc))/1000));$("time").textContent=[Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,"0")).join(":")}
function receive(raw){try{if(typeof raw!=="string"||raw.length>4*1024*1024)throw Error("Invalid snapshot");const s=JSON.parse(raw);if(s.schema!==1||!s.character||(s.identityKnown!==false&&(!s.session||!s.totals)))throw Error("Invalid schema");
 const old=snapshot;lastSignal=Date.now();
 if(old&&old.character!==s.character)notice=s.identityNotice||"";
 if(old&&old.character===s.character&&s.lastEvent?.type==="level"&&old.lastEvent?.at!==s.lastEvent.at&&s.guide){notice="Level "+s.level+" reached — review current build targets";}
 snapshot=s;render();updateClock();$("status").textContent=s.logStatus+" · "+(s.attribution==="level-event"?"auto-detected from level-up":s.attribution==="awaiting"?"identity pending — open Setup":"manually confirmed");
 }catch(e){$("status").textContent="Snapshot error: "+e.message}}
function start(){const p=window.plugins?.Filesystemprovider;if(!p?.fileChanged||!p?.watchPath)return;
 try{if(!connected){p.fileChanged.connect((path,content)=>{if(String(path).toLowerCase().replace(/\\/g,"/").endsWith("/poehub/snapshot.json"))receive(content)});connected=true}
 p.watchPath("{Runtime}/AppData/Local/PoEHub/snapshot.json");watchAt=Date.now();
 }catch(e){$("status").textContent="File watcher: "+e.message}}
window.icueEvents={onICUEInitialized:()=>{if(!connected)start()},onDataUpdated:()=>{if(!connected)start()}};window.pluginFilesystemproviderEvents={onInitialized:()=>{if(!connected)start()}};
layout();start();setInterval(()=>{updateClock();if(Date.now()-lastSignal>15000&&Date.now()-watchAt>30000){$("status").textContent="Awaiting collector heartbeat · check file permission";try{window.plugins?.Filesystemprovider?.unwatchPath?.("{Runtime}/AppData/Local/PoEHub/snapshot.json")}catch{}start()}},5000);
