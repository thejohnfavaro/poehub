import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {StringDecoder} from "node:string_decoder";
import {parseLine,normalizeBuild,classifyTargets,detectIdentity,identityTransition} from "./core.mjs";
import {parseProgress,recordActivity,summarize,enrichBuild} from "./progress.mjs";
import {writeJson,createStateFlusher,isSharingError} from "./storage.mjs";
import {createAreaTracker,logTime} from "./areas.mjs";
const home=path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),".local","share"),"PoEHub");
fs.mkdirSync(home,{recursive:true});
const configPath=path.join(home,"config.json"),statePath=path.join(home,"state.json"),snapshotPath=path.join(home,"snapshot.json");
const candidates=[path.join(process.env["ProgramFiles(x86)"]||"C:/Program Files (x86)","Steam","steamapps","common","Path of Exile 2","logs","Client.txt"),path.join(process.env.ProgramFiles||"C:/Program Files","Grinding Gear Games","Path of Exile 2","logs","Client.txt")];
if(!fs.existsSync(configPath))fs.writeFileSync(configPath,JSON.stringify({logPath:candidates.find(p=>fs.existsSync(p))||candidates[0],activeCharacter:"",characters:{},autoDetect:true},null,2));
if(process.argv[2]==="setup"){console.log("Edit "+configPath);process.exit(0)}
function readConfig(){return JSON.parse(fs.readFileSync(configPath,"utf8").replace(/^\uFEFF/,""))}
let cfg=readConfig(),configStamp=JSON.stringify(cfg);
const logPath=cfg.logPath;
const validName=(n)=>typeof n==="string"&&Object.hasOwn(cfg.characters||{},n);
if(!validName(cfg.activeCharacter)){console.error("Select a character using Setup-PoEHub.cmd");process.exit(1)}
let state=fs.existsSync(statePath)?JSON.parse(fs.readFileSync(statePath,"utf8")):{characters:{}};
let active={name:cfg.activeCharacter,source:"manual"},build=null,buildError=null,treeIndex=null,history=null,notes=null,extraStamp="";
let cursor=null,fileIdentity=null,decoder=new StringDecoder("utf8"),pending="",lastEvent=null,logStatus="waiting",unattributed=0,identityNotice="";
const sessions=new Map();
const areaTracker=createAreaTracker();
const areaDiagnostics={scene:0,message:0,generation:0,duplicates:0,unattributed:0};
function emptySession(){return {startedUtc:new Date().toISOString(),deaths:0,zones:0,levels:0,zone:null}}
function character(name){
 if(!name)return null;
 if(!Object.hasOwn(state.characters,name)){
 const v=cfg.characters[name]?.level;
 Object.defineProperty(state.characters,name,{value:{level:Number.isInteger(v)&&v>=1&&v<=100?v:null,deaths:0,zones:0,lastZone:null},enumerable:true,writable:true,configurable:true});
 }
 return state.characters[name];
}
function session(){return active.name?sessions.get(active.name):null}
function readOptional(file){try{return JSON.parse(fs.readFileSync(path.join(home,file),"utf8").replace(/^\uFEFF/,""))}catch{return null}}
function refreshExtras(){const stamp=["passive-index.json","history.json","notes.json"].map(p=>{try{return fs.statSync(path.join(home,p)).mtimeMs}catch{return 0}}).join(":");if(stamp===extraStamp)return;extraStamp=stamp;treeIndex=readOptional("passive-index.json")?.nodes||null;history=readOptional("history.json");notes=readOptional("notes.json");loadBuild()}
function loadBuild(){
 build=null;buildError=null;const profile=cfg.characters?.[active.name];
 if(profile?.guidance===true&&profile.buildFile){try{build=enrichBuild(normalizeBuild(JSON.parse(fs.readFileSync(profile.buildFile,"utf8").replace(/^\uFEFF/,""))),treeIndex)}catch(e){buildError=e.message}}
}
function select(next,reason){
 if(active.name!==next.name){areaTracker.reset();if(next.name){sessions.set(next.name,emptySession());character(next.name)}lastEvent=null;identityNotice=reason;}
 active=next;loadBuild();
}
sessions.set(active.name,emptySession());character(active.name);loadBuild();
const stateFlusher=createStateFlusher(statePath);
let snapshotWarnAt=0,stateWarnAt=0;
function flushState(){try{stateFlusher.flush(state);stateWarnAt=0}catch(e){if(!stateWarnAt||Date.now()-stateWarnAt>30000){console.warn("Progress save delayed; will retry: "+e.message);stateWarnAt=Date.now()}}}
function tryPublish(){try{publish();if(snapshotWarnAt)console.log("Edge snapshot publishing recovered.");snapshotWarnAt=0}catch(e){if(!snapshotWarnAt||Date.now()-snapshotWarnAt>30000){console.warn(isSharingError(e)?"Edge snapshot temporarily locked; collecting continues, will retry. Close duplicate PoEHub collectors if this persists.":"Edge snapshot update failed: "+e.message);snapshotWarnAt=Date.now()}}}
function publish(){
 const c=character(active.name);
 writeJson(snapshotPath,{schema:1,publishedUtc:new Date().toISOString(),character:active.name||"Awaiting character",identityKnown:!!active.name,level:c?.level??null,progress:summarize(c),historical:active.name&&history?.profiles&&Object.hasOwn(history.profiles,active.name)?{...history.profiles[active.name],earliest:history.earliest,latest:history.latest}:null,notes:active.name&&notes&&Object.hasOwn(notes,active.name)?notes[active.name]:null,treeAvailable:!!treeIndex,areaDiagnostics,attribution:active.source,identityNotice,unattributed,logStatus,session:session()||null,totals:c,lastEvent,guide:build?{name:build.name,author:build.author,link:build.link,...classifyTargets(build,c?.level)}:null,buildError},{allowInPlace:true});
}
function refreshConfig(){
 const next=readConfig(),stamp=JSON.stringify(next);
 if(stamp===configStamp)return;
 if(next.logPath!==logPath){console.warn("Log path changed; restart collector to use the new path");return}
 cfg=next;configStamp=stamp;
 if(validName(cfg.activeCharacter))select(identityTransition(active,{type:"manual",name:cfg.activeCharacter}),"Confirmed in Windows setup");
 else select({name:null,source:"awaiting"},"Select a saved character in setup");
}
function applyLine(line){
 const names=Object.keys(cfg.characters||{});const extra=parseProgress(line,names);
 const event=extra?.type==="reward"?{type:"identified",name:extra.name}:detectIdentity(line,names);
 const next=identityTransition(active,event,cfg.autoDetect!==false);
 if(next.name!==active.name||next.source!==active.source)select(next,event?.type==="boundary"?"Login/disconnect detected — awaiting identity":"Detected from named level-up");
 const ev=parseLine(line,active.name||"");
 if(extra?.type==="generation")areaDiagnostics.generation++;
 if(ev?.type==="scene-reset"){areaTracker.reset();return}
 if(ev?.type==="zone"){areaDiagnostics[ev.source==="scene"?"scene":"message"]++;if(!areaTracker.accept(ev,logTime(line))){areaDiagnostics.duplicates++;return}}
 if(!active.name){if(ev?.type==="zone"){unattributed++;areaDiagnostics.unattributed++}return}
 if(extra&&(extra.type==="generation"||extra.name===active.name)){recordActivity(character(active.name),extra,new Date().toISOString());stateFlusher.mark();return}
 if(!ev)return;
 const c=character(active.name),s=session();
 if(ev.type==="level"){if(c.level===ev.level)return;c.level=ev.level;s.levels++}
 if(ev.type==="death"){c.deaths++;s.deaths++}
 if(ev.type==="zone"){c.zones++;s.zones++;c.lastZone=ev.zone;s.zone=ev.zone}
 lastEvent={...ev,at:new Date().toISOString()};recordActivity(c,ev,lastEvent.at);stateFlusher.mark();
}
function poll(){
 let fd;
 try{
  fd=fs.openSync(logPath,"r");const st=fs.fstatSync(fd),key=String(st.dev)+":"+String(st.ino);
  if(cursor===null||fileIdentity!==key||st.size<cursor){
   if(cursor!==null)select({name:null,source:"awaiting"},"Log replaced or truncated — awaiting identity");
   cursor=st.size;fileIdentity=key;decoder=new StringDecoder("utf8");pending="";logStatus="watching";return
  }
  const size=Math.min(st.size-cursor,262144);
  if(size>0){const buf=Buffer.alloc(size),n=fs.readSync(fd,buf,0,size,cursor);cursor+=n;
   const lines=(pending+decoder.write(buf.subarray(0,n))).split(/\r?\n/);pending=lines.pop();if(pending.length>65536)pending="";
   for(const line of lines)applyLine(line);
  }
  logStatus="watching";
 }catch(e){logStatus="log unavailable: "+(e.code||e.message);if(active.name&&cursor!==null)select({name:null,source:"awaiting"},"Log unavailable — awaiting identity")}
 finally{if(fd!==undefined)fs.closeSync(fd)}
}
function tick(){try{refreshConfig();refreshExtras();poll()}catch(e){console.error(e.message)}finally{flushState();tryPublish()}}
console.log("Tracking registered characters. Snapshot: "+snapshotPath);
tick();setInterval(tick,2000);
