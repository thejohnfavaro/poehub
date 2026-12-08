// Named scene changes and system chat can describe the same transition.
export function parseScene(line){
 const m=line.match(/\[(?:INFO|DEBUG) Client \d+\]\s*:?\s*\[SCENE\]\s+Set Source\s+\[([^\]\r\n]+)\]\s*$/i);
 if(!m)return null;
 const zone=m[1].trim();
 if(!zone||/^\((?:null|unknown)\)$/i.test(zone))return {type:"scene-reset"};
 return {type:"zone",zone,source:"scene"};
}
export function logTime(line,fallback=Date.now()){
 const m=line.match(/^(\d{4})\/(\d\d)\/(\d\d) (\d\d):(\d\d):(\d\d)/);
 if(!m)return fallback;
 const t=new Date(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6]).getTime();
 return Number.isFinite(t)?t:fallback;
}
export function createAreaTracker(){
 let last=null;
 return {
  reset(){last=null},
  accept(event,at){
   if(event?.type==="scene-reset"){last=null;return false}
   if(event?.type!=="zone")return false;
   const source=event.source||"message";
   const name=event.zone.trim().replace(/\s+/g," ").toLowerCase();
   // Coalesce one complementary scene/system message pair. A later explicit
   // re-entry into the same area remains a real visit.
   if(last&&last.name===name&&last.source!==source&&!last.paired&&Math.abs(at-last.at)<=20000){
     last.paired=true;return false;
   }
   if(last&&last.name===name&&source==="scene"&&last.source==="scene"&&Math.abs(at-last.at)<=20000)return false;
   last={name,source,at,paired:false};return true;
  }
 };
}
