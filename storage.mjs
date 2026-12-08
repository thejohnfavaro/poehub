import fs from "node:fs";
import {randomUUID} from "node:crypto";
export const isSharingError=e=>["EPERM","EACCES","EBUSY"].includes(e?.code);
// State uses atomic replacement only. The derived display snapshot may be
// updated in place when a Windows reader allows writing but prevents renaming.
export function writeJson(file,value,{allowInPlace=false,io=fs}={}){
 const text=JSON.stringify(value,null,2),tmp=file+"."+process.pid+"."+randomUUID()+".tmp";
 try{
  io.writeFileSync(tmp,text,{encoding:"utf8",flag:"wx"});
  try{io.renameSync(tmp,file);return "atomic"}
  catch(e){
   if(!allowInPlace||!isSharingError(e))throw e;
   // No unlink of the destination: preserve it if opening for write fails.
   // A reader can observe partial JSON; the widget retains its last valid data.
   io.writeFileSync(file,text,{encoding:"utf8",flag:"w"});return "in-place";
  }
 }finally{
  try{io.unlinkSync(tmp)}catch(e){if(e.code!=="ENOENT"){/* best-effort cleanup, do not mask write result */}}
 }
}
export function createStateFlusher(file,write=writeJson){
 let dirty=false;
 return {mark(){dirty=true},flush(value){if(!dirty)return false;write(file,value);dirty=false;return true},get dirty(){return dirty}};
}
