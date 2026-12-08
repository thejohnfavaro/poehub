(function(root){
"use strict";
const slots={weapon:"Weapon",weapon1:"Weapon 1",weapon2:"Weapon 2",mainhand:"Main hand",offhand:"Off hand",helm:"Helmet",helmet:"Helmet",bodyarmour:"Body armour",bodyarmor:"Body armour",bodyarmour1:"Body armour",bodyarmor1:"Body armour",helmet1:"Helmet",helm1:"Helmet",gloves1:"Gloves",boots1:"Boots",belt1:"Belt",amulet1:"Amulet",body:"Body armour",chest:"Body armour",gloves:"Gloves",boots:"Boots",belt:"Belt",amulet:"Amulet",ring:"Ring",ring1:"Ring 1",ring2:"Ring 2",leftfinger:"Left ring",rightfinger:"Right ring",flask:"Flask",flask1:"Flask 1",flask2:"Flask 2",charm:"Charm",charm1:"Charm 1",charm2:"Charm 2",charm3:"Charm 3",shield:"Shield",quiver:"Quiver"};
function readable(raw){
 return String(raw||"").trim().replace(/([a-z])([A-Z])/g,"$1 $2").replace(/([A-Za-z])(\d+)/g,"$1 $2").replace(/_/g," ").replace(/\s+/g," ").trim();
}
function rawTarget(t){try{const a=JSON.parse(t.key);return Array.isArray(a)?{id:String(a[1]??""),parent:String(a[2]??"")}:{} }catch{return {}}}
function isOpaque(s){return !s||/^\d+$/.test(s)||/^0x[\da-f]+$/i.test(s)||/^[a-f\d]{8,}$/i.test(s)||/^(?:node|passive(?: skill)?|skill|support|stat|id)[ _-]*\d+$/i.test(s)}
function gemName(s){return readable(String(s||"").split("/").pop().replace(/^(?:SkillGem|SupportGem|Skill_Gem_|Support_Gem_)/i,""))}
function targetView(t){
 const r=rawTarget(t),cat=t.category;
 const supplied=typeof t.displayName==="string"&&t.displayName.trim()?t.displayName.trim():null;
 if(cat==="Passive"){
   const name=supplied||readable(t.title);
   const opaque=!supplied;
   return {title:opaque&&!supplied?"Unnamed passive node":name,detail:t.detail||"",raw:opaque?String(r.id||t.title):"",opaque:opaque&&!supplied};
 }
 if(cat==="Gear"){
   const id=r.id||String(t.title||"").split(" · ")[0];
   const k=id.toLowerCase().replace(/[^a-z0-9]/g,"");
   const slot=slots[k]||(!isOpaque(id)&&!/[/\\]/.test(id)?readable(id):"Equipment slot");
   const unique=t.uniqueName||String(t.title||"").split(" · ").slice(1).join(" · ");
   return {title:unique?slot+" · "+unique:slot,detail:t.detail||"",raw:slots[k]?"":id,opaque:false};
 }
 if(cat==="Skill"||cat==="Support"){
   const name=supplied||gemName(r.id||t.title);
   const parent=t.parentName||gemName(r.parent);
   return {title:isOpaque(name)?(cat==="Skill"?"Unnamed skill gem":"Unnamed support gem"):name,detail:[cat==="Support"&&parent&&!isOpaque(parent)?"Link to "+parent:"",t.detail||""].filter(Boolean).join("\n"),raw:isOpaque(name)?String(r.id||t.title):"",opaque:isOpaque(name)};
 }
 return {title:readable(t.title)||"Guide target",detail:t.detail||"",raw:"",opaque:false};
}
function timing(t,level){
 if(t.from==null)return "No level specified";
 if(!Number.isInteger(level))return "Guide level "+t.from+(t.to!=null&&t.to!==t.from?"–"+t.to:"");
 if(t.from>level)return "At level "+t.from+" · "+(t.from-level)+" "+(t.from-level===1?"level":"levels")+" away";
 if(t.to!=null&&t.to>t.from)return "Guide levels "+t.from+"–"+t.to;
 return "Guide level "+t.from;
}
function statusView(s){
 if(s.identityKnown===false)return {identity:"No character confirmed",status:"Tracking paused · Select your character in Windows setup"};
 const identity=s.attribution==="level-event"?"Detected from level-up":"Selected in Windows setup";
 const status=s.logStatus==="watching"?"Tracking game log":String(s.logStatus||"Waiting for game log");
 return {identity,status};
}
const api={targetView,timing,statusView};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.PoEHubFormat=api;
})(typeof globalThis!=="undefined"?globalThis:this);
