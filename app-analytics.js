/* THOCI TV app reach analytics — privacy-minimal first-party session counting. */
(()=> {
 const endpoint="https://jqvwvayrjmwphgpdnrbm.supabase.co/functions/v1/thoci-audience";
 if(!window.db&&window.supabase?.createClient)window.db=window.supabase.createClient("https://jqvwvayrjmwphgpdnrbm.supabase.co","sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP");
 const key="sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP";
 const visitorKey="thoci-app-visitor-v1";
 const visitorId=localStorage.getItem(visitorKey)||crypto.randomUUID();
 localStorage.setItem(visitorKey,visitorId);
 let sessionId=crypto.randomUUID(),started=Date.now(),timer=null,closed=false;
 const page=()=>location.pathname+(location.hash||"");
 async function send(action){
  try{
   let userId=null;
   if(window.db?.auth){const {data}=await window.db.auth.getUser();userId=data?.user?.id||null;}
   else if(window.supabase?.createClient){/* Advertising page auth is independent; no account is assumed. */}
   await fetch(endpoint,{method:"POST",keepalive:action==="app_end",headers:{"Content-Type":"application/json","apikey":key},body:JSON.stringify({action,visitor_id:visitorId,session_id:sessionId,user_id:userId,page_path:page(),duration_seconds:Math.max(0,Math.floor((Date.now()-started)/1000))})});
  }catch(e){console.debug("THOCI app analytics unavailable",e);}
 }
 function start(){closed=false;started=Date.now();sessionId=crypto.randomUUID();send("app_heartbeat");if(timer)clearInterval(timer);timer=setInterval(()=>{if(document.visibilityState==="visible")send("app_heartbeat")},30000);}
 function end(){if(closed)return;closed=true;if(timer)clearInterval(timer);timer=null;send("app_end");}
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){if(closed)start();else send("app_heartbeat")}else end();});
 window.addEventListener("pagehide",end);
 window.addEventListener("hashchange",()=>{end();start();});
 start();
})();