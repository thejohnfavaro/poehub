import fs from "node:fs";import path from "node:path";import os from "node:os";
import {writeJson} from "./storage.mjs";
import {detectIdentity,parseLine} from "./core.mjs";import {makeTreeIndex,historicalScan} from "./progress.mjs";
const home=path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),".local","share"),"PoEHub");
function read(file){return JSON.parse(fs.readFileSync(path.join(home,file),"utf8").replace(/^\uFEFF/,""))}
function write(file,data){fs.mkdirSync(home,{recursive:true});writeJson(path.join(home,file),data)}
const command=process.argv[2];
try{
 if(command==="tree"){
  const url="https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/main/data.json";
  const r=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error("Tree download HTTP "+r.status);
  const raw=await r.text();if(raw.length>25000000)throw Error("Tree export too large");
  const nodes=makeTreeIndex(JSON.parse(raw));write("passive-index.json",{source:url,updated:new Date().toISOString(),nodes});console.log("Updated "+Object.keys(nodes).length+" passive lookup entries.");
 }else if(command==="history"){
  const cfg=read("config.json"),fd=fs.openSync(cfg.logPath,"r");
  let raw;try{const size=fs.fstatSync(fd).size,offset=Math.max(0,size-32*1024*1024),buf=Buffer.alloc(size-offset),n=fs.readSync(fd,buf,0,buf.length,offset);raw=buf.subarray(0,n).toString("utf8");if(offset)raw=raw.slice(raw.indexOf("\n")+1);raw=raw.slice(0,raw.lastIndexOf("\n")+1)}finally{fs.closeSync(fd)}
  const report=historicalScan(raw.split(/\r?\n/),Object.keys(cfg.characters||{}),detectIdentity,parseLine);write("history.json",report);console.log("Scanned recent log (up to 32 MB): "+report.matched+" named events. Historical records are separate from live totals.");
 }else if(command==="diagnostics"){
  const cfg=read("config.json");let s=null;try{s=read("snapshot.json")}catch{}
  console.log(JSON.stringify({logExists:fs.existsSync(cfg.logPath),registeredCharacters:Object.keys(cfg.characters||{}).length,snapshotAgeSeconds:s?Math.round((Date.now()-Date.parse(s.publishedUtc))/1000):null,status:s?.logStatus||"No snapshot",attribution:s?.attribution||null,level:s?.level??null,treeAvailable:!!s?.treeAvailable,areaDiagnostics:s?.areaDiagnostics||null,lastArea:s?.session?.zone||null,lastGeneratedArea:s?.progress?.latestGeneration||null,recentEvents:s?.progress?.recent?.map(e=>({type:e.type,at:e.at}))||[]},null,2));
 }else throw Error("Use tree, history or diagnostics");
}catch(e){console.error(e.message);process.exitCode=1}
