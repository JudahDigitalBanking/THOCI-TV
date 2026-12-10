(()=>{"use strict";
const API="https://thoci-office-api.onrender.com";
const KEY_URL=API+"/api/dreams/push/public-key";
const SUB_URL=API+"/api/notifications/subscribe";
const VAPID_KEY_NAME="thoci-broadcast-push-v1";
const css=`#thociBroadcastOptin{position:fixed;right:14px;bottom:14px;z-index:99990;width:min(340px,calc(100vw - 28px));padding:13px 14px;border:1px solid #d8ad4b;border-radius:14px;background:linear-gradient(145deg,#071b49,#123b79);color:#fff;box-shadow:0 10px 32px #0005;font:13px/1.45 system-ui,Arial}#thociBroadcastOptin strong{display:block;font-size:14px;margin-bottom:3px}#thociBroadcastOptin p{margin:0 0 9px;color:#e1e9f7}#thociBroadcastOptin button{border:0;border-radius:8px;padding:9px 12px;background:#e6bd61;color:#101b31;font-weight:850}#thociBroadcastOptin .dismiss{float:right;background:transparent;color:#fff;border:1px solid #ffffff66;padding:7px 9px}`;
function decodeKey(value){const pad="=".repeat((4-value.length%4)%4);const raw=atob((value+pad).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
async function enable(button,status){button.disabled=true;button.textContent="Enabling…";try{
 if(!("serviceWorker"in navigator)||!("PushManager"in window)||!("Notification"in window))throw new Error("This browser does not support background notifications. Please use Chrome.");
 const permission=await Notification.requestPermission();if(permission!=="granted")throw new Error("Please allow notifications in your browser settings.");
 const reg=await navigator.serviceWorker.register("./service-worker.js");
 await navigator.serviceWorker.ready;
 const response=await fetch(KEY_URL,{cache:"no-store"});if(!response.ok)throw new Error("Notification service is temporarily unavailable.");
 const {public_key}=await response.json();if(!public_key)throw new Error("Notification key is missing.");
 let sub=await reg.pushManager.getSubscription();
 if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeKey(public_key)});
 const saved=await fetch(SUB_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({subscription:sub.toJSON()})});
 const result=await saved.json();if(!saved.ok)throw new Error(result.error||"Could not activate alerts.");
 localStorage.setItem(VAPID_KEY_NAME,"enabled");status.textContent="You're subscribed. We'll alert this device when THOCI TV goes live or premieres.";button.textContent="Alerts enabled";button.disabled=true;
 }catch(e){status.textContent=e.message||"Could not enable alerts.";button.disabled=false;button.textContent="Try again";}}
function mount(){if(document.getElementById("thociBroadcastOptin"))return;let enabled=false;try{enabled=localStorage.getItem(VAPID_KEY_NAME)==="enabled"&&Notification.permission==="granted"}catch(_){}
 const style=document.createElement("style");style.textContent=css;document.head.appendChild(style);
 const box=document.createElement("aside");box.id="thociBroadcastOptin";box.setAttribute("aria-label","THOCI TV notifications");
 box.innerHTML='<button class="dismiss" type="button" aria-label="Dismiss">×</button><strong>Never miss THOCI TV LIVE or Premieres</strong><p id="thociBroadcastOptinStatus">'+(enabled?"Broadcast alerts are enabled on this device.":"Get a notification even when THOCI TV is closed. Enable alerts on this device.")+'</p><button id="thociBroadcastEnable" type="button" '+(enabled?'disabled':'')+'>'+(enabled?"Alerts enabled":"Enable THOCI Alerts")+'</button>';
 document.body.appendChild(box);box.querySelector(".dismiss").addEventListener("click",()=>box.remove());
 box.querySelector("#thociBroadcastEnable").addEventListener("click",e=>enable(e.currentTarget,box.querySelector("p")));
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})();