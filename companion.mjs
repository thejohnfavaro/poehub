import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {StringDecoder} from "node:string_decoder";
import {parseLine,normalizeBuild,classifyTargets} from "./core.mjs";
const home=path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),".local","share"),"PoEHub");
fs.mkdirSync(home,{recursive:true});
const configPath=path.join(home,"config.json"),statePath=path.join(home,"state.json"),snapshotPath=path.join(home,"snapshot.json");
const candidates=[path.join(process.env["ProgramFiles(x86)"]||"C:/Program Files (x86)","Steam","steamapps","common","Path of Exile 2","logs","Client.txt"),path.join(process.env.ProgramFiles||"C:/Program Files","Grinding Gear Games","Path of Exile 2","logs","Client.txt")];
if(!fs.existsSync(configPath))fs.writeFileSync(configPath,JSON.stringify({logPath:candidates.find(p=>fs.existsSync(p))||candidates[0],activeCharacter:"",characters:{}},null,2));
if(process.argv[2]==="setup"){console.log("Edit "+configPath);process.exit(0)}
const cfg=JSON.parse(fs.readFileSync(configPath,"utf8").replace(/^\uFEFF/,""));
const name=String(cfg.activeCharacter||"").trim();
if(!name||!Object.hasOwn(cfg.characters||{},name)){console.error("Set activeCharacter and add that exact name under characters in "+configPath);process.exit(1)}
const profile=cfg.characters[name];
let state=fs.existsSync(statePath)?JSON.parse(fs.readFileSync(statePath,"utf8")):{characters:{}};
const initial=Number.isInteger(profile.level)&&profile.level>=1&&profile.level<=100?profile.level:null;
const character=Object.hasOwn(state.characters,name)?state.characters[name]:{level:initial,deaths:0,zones:0,lastZone:null};
Object.defineProperty(state.characters,name,{value:character,enumerable:true,writable:true,configurable:true});
let build=null,buildError=null;
if(profile.guidance===true&&profile.buildFile){try{build=normalizeBuild(JSON.parse(fs.readFileSync(profile.buildFile,"utf8").replace(/^\uFEFF/,"")))}catch(e){buildError=e.message}}
let cursor=null,identity=null,decoder=new StringDecoder("utf8"),pending="",session={startedUtc:new Date().toISOString(),deaths:0,zones:0,levels:0,zone:null},lastEvent=null,logStatus="waiting";
function save(p,v){const tmp=p+".tmp";fs.writeFileSync(tmp,JSON.stringify(v,null,2));fs.renameSync(tmp,p)}
function publish(){
 save(snapshotPath,{schema:1,publishedUtc:new Date().toISOString(),character:name,level:character.level,attribution:"manual",logStatus,session,totals:character,lastEvent,guide:build?{name:build.name,author:build.author,link:build.link,...classifyTargets(build,character.level)}:null,buildError});
}
function apply(ev){if(!ev)return;
 if(ev.type==="level"){if(character.level===ev.level)return;character.level=ev.level;session.levels++}
 if(ev.type==="death"){character.deaths++;session.deaths++}
 if(ev.type==="zone"){character.zones++;session.zones++;character.lastZone=ev.zone;session.zone=ev.zone}
 lastEvent={...ev,at:new Date().toISOString()};save(statePath,state);
}
function poll(){
 let fd;
 try{
  fd=fs.openSync(cfg.logPath,"r");const st=fs.fstatSync(fd),key=String(st.dev)+":"+String(st.ino);
  if(cursor===null||identity!==key||st.size<cursor){cursor=st.size;identity=key;decoder=new StringDecoder("utf8");pending="";logStatus="watching";return}
  const size=Math.min(st.size-cursor,262144);
  if(size>0){const buf=Buffer.alloc(size),n=fs.readSync(fd,buf,0,size,cursor);cursor+=n;
   const lines=(pending+decoder.write(buf.subarray(0,n))).split(/\r?\n/);pending=lines.pop();if(pending.length>65536)pending="";
   for(const line of lines)apply(parseLine(line,name));
  }
  logStatus="watching";
 }catch(e){logStatus="log unavailable: "+(e.code||e.message)}
 finally{if(fd!==undefined)fs.closeSync(fd)}
}
function tick(){try{poll();publish()}catch(e){console.error(e.message)}}
console.log("Tracking "+name+" (manually selected). Snapshot: "+snapshotPath);
tick();setInterval(tick,2000);
