/* Public THOCI Connect ticker. Reads only active notices from the public announcements setting. */
(function(){
 "use strict";
 const bar=document.getElementById("thociAnnouncementBar");
 const track=document.getElementById("thociAnnouncementTrack");
 if(!bar||!track)return;
 const FALLBACK="Welcome to The Heirs Of Christ International Television. Stay Connected and Be Blessed. • Raising Heirs • Taking Nations.";
 function draw(messages){
  const clean=messages.map(x=>String(x||"").trim()).filter(Boolean);
  const message=clean.join("     •     ");
  if(!message){bar.hidden=true;track.replaceChildren();return;}
  const makeGroup=()=>{const g=document.createElement("div");g.className="thoci-announcement-group";const t=document.createElement("span");t.className="thoci-announcement-text";t.textContent=message;g.appendChild(t);return g;};
  track.replaceChildren(makeGroup(),makeGroup());
  track.lastElementChild.setAttribute("aria-hidden","true");
  bar.hidden=false;
 }
 async function refresh(){
  try{
   const response=await fetch("https://jqvwvayrjmwphgpdnrbm.supabase.co/rest/v1/thoci_settings?select=value&key=eq.announcements",{headers:{apikey:"sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP",Authorization:"Bearer sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP"},cache:"no-store"});
   if(!response.ok)throw new Error("Announcement service returned "+response.status);
   const rows=await response.json();
   const value=rows&&rows[0]&&rows[0].value;
   const active=Array.isArray(value)?value.filter(x=>x&&x.active&&String(x.message||"").trim()).map(x=>x.message):[];
   draw(active);
  }catch(error){
   console.warn("THOCI announcement service unavailable; showing ministry notice.",error);
   draw([FALLBACK]);
  }
 }
 void refresh();
 window.setInterval(refresh,30000);
 window.addEventListener("focus",refresh);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh();});
})();