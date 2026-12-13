/* Public THOCI Connect ticker: displays the same active notices managed in THOCI TV. */
(function(){
 "use strict";
 const db=window.supabase.createClient("https://jqvwvayrjmwphgpdnrbm.supabase.co","sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP",{auth:{persistSession:false,autoRefreshToken:false}});
 const bar=document.getElementById("thociAnnouncementBar"),track=document.getElementById("thociAnnouncementTrack");
 function draw(items){
  const active=(Array.isArray(items)?items:[]).filter(x=>x&&x.active&&String(x.message||"").trim());
  if(!active.length){bar.hidden=true;track.replaceChildren();return;}
  const message=active.map(x=>String(x.message).trim()).join("     •     ");
  const group=()=>{const g=document.createElement("div");g.className="thoci-announcement-group";const t=document.createElement("span");t.className="thoci-announcement-text";t.textContent=message;g.append(t);return g;};
  track.replaceChildren(group(),group());track.lastElementChild.setAttribute("aria-hidden","true");bar.hidden=false;
 }
 async function refresh(){try{const {data,error}=await db.from("thoci_settings").select("value").eq("key","announcements").maybeSingle();if(error)throw error;draw(Array.isArray(data&&data.value)?data.value:[]);}catch(e){console.warn("THOCI Connect announcement refresh deferred:",e.message);}}
 if(bar&&track){void refresh();setInterval(refresh,30000);addEventListener("focus",refresh);document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh();});}
})();