import {createClient} from "https://esm.sh/@supabase/supabase-js@2.49.8";
const SUPABASE_URL="https://jqvwvayrjmwphgpdnrbm.supabase.co";
const SUPABASE_KEY="sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP";
const API="https://thoci-office-api.onrender.com";
const db=createClient(SUPABASE_URL,SUPABASE_KEY), $=id=>document.getElementById(id);
let user=null,isAdmin=false,activeRecognition=null;
function esc(s){return String(s??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function notice(msg,bad=false){const e=$("pageNotice");e.textContent=msg;e.classList.add("show");e.style.background=bad?"#fff0ef":"#edf4ff";e.style.color=bad?"#9d2424":"#173d75"}
async function session(){return (await db.auth.getSession()).data.session}
async function api(path,body){const s=await session();if(!s?.access_token)throw Error("Please sign in again.");const r=await fetch(API+path,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+s.access_token},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error||"Request failed.");return d}
async function loadArticles(){const {data,error}=await db.from("thoci_dream_teachings").select("id,title,excerpt,body").eq("published",true).order("published_at",{ascending:false});if(error){$("dreamArticles").textContent="Teachings are temporarily unavailable.";return}$("dreamArticles").innerHTML=(data||[]).map(x=>'<article class="article"><span class="badge">Dream teaching</span><h3>'+esc(x.title)+'</h3><p>'+esc(x.excerpt||x.body.slice(0,170))+'</p><button class="ghost" data-read="'+x.id+'">Read teaching</button><div id="article-'+x.id+'" class="article-body hide">'+esc(x.body)+'</div></article>').join("")||"New teachings will be published here soon."}
async function refresh(){const {data:{user:u}}=await db.auth.getUser();user=u;$("authArea").classList.toggle("hide",!!user);$("memberArea").classList.toggle("hide",!user);$("signOut").classList.toggle("hide",!user);$("adminArea").classList.add("hide");if(!user)return;const {data,error}=await db.rpc("is_thoci_admin");isAdmin=!error&&data===true;if(isAdmin)$("adminArea").classList.remove("hide");await loadMine();if(isAdmin){await loadAdminDreams();await loadAdminTeachings();updateDreamPushStatus()}}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),{error}=await db.auth.signInWithPassword({email:f.get("email"),password:f.get("password")});if(error)return notice(error.message,true);await refresh();notice("You are signed in.")});
$("signupForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),{data,error}=await db.auth.signUp({email:f.get("email"),password:f.get("password"),options:{data:{full_name:f.get("name")}}});if(error)return notice(error.message,true);if(data.session){await refresh();notice("Your account is ready.")}else notice("Account created. Confirm your email, then sign in.")});
$("signOut").onclick=async()=>{await db.auth.signOut();await refresh()};
$("offeringForm").addEventListener("submit",async e=>{e.preventDefault();try{const f=new FormData(e.currentTarget),amount=Number(f.get("amount"));if(!Number.isSafeInteger(amount)||amount<1)throw Error("Enter a valid offering amount.");const result=await api("/api/dreams/initialize",{amount_ngn:amount,contact:f.get("contact"),request_type:f.get("request_type")});location.href=result.authorization_url}catch(err){notice(err.message,true)}});
function requestLabel(x){return x.request_type==="personal_prophecy"?"Personal prophecy":"Dream interpretation"}
async function loadMine(){const {data,error}=await db.from("thoci_dream_offerings").select("*").eq("user_id",user.id).order("created_at",{ascending:false});if(error){$("myDreams").textContent=error.message;return}
$("myDreams").innerHTML=(data||[]).map(x=>'<div class="dream-item" data-request-card="'+x.id+'"><div class="actions"><span class="badge '+(x.payment_status==="paid"?"ok":"")+'">Payment: '+esc(x.payment_status)+'</span><span class="badge">'+esc(requestLabel(x))+' • '+esc(x.status.replaceAll("_"," "))+'</span></div><p class="muted">Offering: ₦'+Number(x.amount_ngn).toLocaleString("en-NG")+' • '+new Date(x.created_at).toLocaleString()+'</p>'+
(x.status==="awaiting_dream"?'<form class="form request-submit" data-id="'+x.id+'"><label>'+(x.request_type==="personal_prophecy"?"Describe what you are seeking personal prophecy and biblical guidance about":"Describe your dream")+'</label><textarea name="dream" required minlength="10" maxlength="10000" placeholder="'+(x.request_type==="personal_prophecy"?"Explain the matter you are seeking prayerful prophetic guidance about.":"Write your dream in as much detail as you remember, including how you felt.")+'"></textarea><div class="voice-row"><button type="button" class="ghost voice-start" data-target="'+x.id+'">🎙 Dictate by voice</button><button type="button" class="ghost voice-stop hide" data-target="'+x.id+'">Stop voice input</button><span class="voice-status" id="voice-status-'+x.id+'">Speak and your words will be transcribed into text.</span></div><button class="gold">Submit privately as text</button></form>':"")+
(x.dream_text?'<p><b>Your '+(x.request_type==="personal_prophecy"?"personal prophecy request":"submitted dream")+'</b></p><p>'+esc(x.dream_text)+'</p>':"")+
(x.status==="submitted"?'<p class="muted">Your request has been received and is awaiting a written response.</p>':"")+
(x.status==="responded"?'<div class="notice show"><b>Private written response from THOCI</b><p class="interpretation-text">'+esc(x.interpretation)+'</p><button type="button" class="print-btn" data-print="'+x.id+'">Print private response</button></div>':"")+'</div>').join("")||"No requests yet. Choose a service and make an offering to begin."}
document.addEventListener("submit",async e=>{const form=e.target.closest(".request-submit");if(!form)return;e.preventDefault();try{const text=new FormData(form).get("dream");await api("/api/dreams/submit",{dream_id:form.dataset.id,dream_text:text});notice("Your request has been submitted privately as text.");await loadMine()}catch(err){notice(err.message,true)}});
async function loadAdminDreams(){const {data,error}=await db.from("thoci_dream_offerings").select("*").order("created_at",{ascending:false});if(error){$("adminDreams").textContent=error.message;return}
$("adminDreams").innerHTML=(data||[]).map(x=>'<div class="dream-item"><b>'+esc(x.member_name)+'</b> • '+esc(x.member_email)+'<p class="muted">'+esc(x.member_contact)+' • ₦'+Number(x.amount_ngn).toLocaleString("en-NG")+' • '+esc(x.payment_reference||"No reference")+'</p><span class="badge">'+esc(requestLabel(x))+' • '+esc(x.status)+'</span><p><b>Submitted text:</b><br>'+esc(x.dream_text||"Not submitted yet")+'</p>'+
(x.status==="submitted"||x.status==="responded"?'<form class="form response-form" data-id="'+x.id+'"><label>Write your text-only response</label><textarea name="interpretation" required minlength="10" maxlength="10000" placeholder="Write your biblical reflection and pastoral guidance...">'+esc(x.interpretation||"")+'</textarea><button class="gold">Save & send written response</button></form>':"")+'</div>').join("")||"No private requests have been received."}
document.addEventListener("submit",async e=>{const form=e.target.closest(".response-form");if(!form)return;e.preventDefault();try{await api("/api/dreams/respond",{dream_id:form.dataset.id,interpretation:new FormData(form).get("interpretation")});notice("Your written response has been saved and delivered privately.");await loadAdminDreams()}catch(err){notice(err.message,true)}});
function urlBase64ToUint8Array(value){
 const padding="=".repeat((4-value.length%4)%4);
 const base64=(value+padding).replace(/-/g,"+").replace(/_/g,"/");
 const raw=atob(base64),out=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
 return out;
}
async function updateDreamPushStatus(){
 const status=$("dreamNotificationStatus"),button=$("enableDreamNotifications");
 if(!status||!button)return;
 if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window)){
  status.textContent="This browser does not support background push notifications.";button.disabled=true;return;
 }
 if(Notification.permission==="denied"){
  status.textContent="Notifications are blocked. Allow them in Android/browser site settings.";return;
 }
 try{
  const registration=await navigator.serviceWorker.getRegistration("./");
  const subscription=registration?await registration.pushManager.getSubscription():null;
  status.textContent=subscription?"Background push notifications are enabled on this device.": "Enable background alerts on this device.";
  button.textContent=subscription?"Refresh this device's push registration":"Enable background push alerts";
 }catch(_){status.textContent="Ready to enable background notifications."}
}
$("enableDreamNotifications").addEventListener("click",async()=>{
 const status=$("dreamNotificationStatus"),button=$("enableDreamNotifications");
 button.disabled=true;status.textContent="Setting up secure background notifications…";
 try{
  if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window))throw Error("This browser does not support background push notifications. Use Chrome on Android.");
  const permission=await Notification.requestPermission();
  if(permission!=="granted")throw Error("Please allow notifications in your browser or Android site settings.");
  const registration=await navigator.serviceWorker.register("./service-worker.js",{updateViaCache:"none"});
  await navigator.serviceWorker.ready;
  const keyResponse=await fetch(API+"/api/dreams/push/public-key",{cache:"no-store"});
  const keyData=await keyResponse.json();
  if(!keyResponse.ok||!keyData.public_key)throw Error(keyData.error||"Push notification service is not configured.");
  let subscription=await registration.pushManager.getSubscription();
  if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(keyData.public_key)});
  await api("/api/dreams/push/subscribe",{subscription:subscription.toJSON()});
  status.textContent="Success! This device will receive dream and personal prophecy alerts even when THOCI TV is closed.";
  button.textContent="Refresh this device's push registration";
  notice("Background dream notifications are now enabled on this device.");
 }catch(err){status.textContent=err.message||"Could not enable background notifications.";notice(status.textContent,true)}
 finally{button.disabled=false}
});
async function loadAdminTeachings(){const {data,error}=await db.from("thoci_dream_teachings").select("id,title,published").order("created_at",{ascending:false});if(error)return;$("adminTeachings").innerHTML=(data||[]).map(x=>'<div class="dream-item">'+esc(x.title)+' <span class="badge">'+(x.published?"Published":"Draft")+'</span> <button class="ghost" data-toggle="'+x.id+'" data-published="'+x.published+'">'+(x.published?"Unpublish":"Publish")+'</button> <button class="ghost" data-delete="'+x.id+'">Delete</button></div>').join("")}
$("teachingForm").addEventListener("submit",async e=>{e.preventDefault();try{const f=new FormData(e.currentTarget),published=f.get("published")==="on";const {error}=await db.from("thoci_dream_teachings").insert({title:f.get("title"),slug:f.get("slug").toLowerCase().trim().replace(/[^a-z0-9-]+/g,"-"),excerpt:f.get("excerpt"),body:f.get("body"),featured_image_url:f.get("image")||null,published,published_at:published?new Date().toISOString():null,created_by:user.id});if(error)throw error;e.currentTarget.reset();notice("Teaching saved.");await loadArticles();await loadAdminTeachings()}catch(err){notice(err.message,true)}});
document.addEventListener("click",async e=>{
 const start=e.target.closest(".voice-start"),stop=e.target.closest(".voice-stop");
 if(start){const id=start.dataset.target,form=document.querySelector('.request-submit[data-id="'+id+'"]'),box=form?.querySelector('textarea[name="dream"]'),status=$("voice-status-"+id),Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Speech){status.textContent="This browser does not support voice input. Use your keyboard microphone or type your message.";return}
  if(activeRecognition){try{activeRecognition.stop()}catch{}}
  const rec=new Speech();activeRecognition=rec;rec.lang="en-NG";rec.continuous=true;rec.interimResults=true;let finalText=box.value?box.value+" ":"";
  rec.onresult=ev=>{let interim="";for(let i=ev.resultIndex;i<ev.results.length;i++){const phrase=ev.results[i][0].transcript;if(ev.results[i].isFinal)finalText+=phrase+" ";else interim+=phrase}box.value=(finalText+interim).trim();status.textContent="Converting speech to text — review before submitting."};
  rec.onerror=ev=>{status.textContent="Voice input stopped ("+ev.error+"). You can continue typing.";start.classList.remove("hide");stop.classList.add("hide")};
  rec.onend=()=>{status.textContent="Speech converted to text. Review it, then submit.";start.classList.remove("hide");stop.classList.add("hide");activeRecognition=null};
  try{rec.start();start.classList.add("hide");stop.classList.remove("hide");status.textContent="Listening… speak clearly."}catch{status.textContent="Could not start voice input. Try again."}
 }
 if(stop&&activeRecognition){try{activeRecognition.stop()}catch{}}
 const read=e.target.closest("[data-read]");if(read){$("article-"+read.dataset.read).classList.toggle("hide");read.textContent=read.textContent==="Read teaching"?"Close teaching":"Read teaching";return}
 const toggle=e.target.closest("[data-toggle]");if(toggle){const next=toggle.dataset.published!=="true";const {error}=await db.from("thoci_dream_teachings").update({published:next,published_at:next?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq("id",toggle.dataset.toggle);if(error)notice(error.message,true);else{await loadArticles();await loadAdminTeachings()}return}
 const del=e.target.closest("[data-delete]");if(del&&confirm("Delete this teaching?")){const {error}=await db.from("thoci_dream_teachings").delete().eq("id",del.dataset.delete);if(error)notice(error.message,true);else{await loadArticles();await loadAdminTeachings()}return}
 const print=e.target.closest("[data-print]");if(print){const {data,error}=await db.from("thoci_dream_offerings").select("member_name,request_type,dream_text,interpretation,responded_at").eq("id",print.dataset.print).eq("user_id",user.id).single();if(error||!data){notice("Could not load this private response for printing.",true);return}const w=window.open("","_blank","width=800,height=900");if(!w){notice("Allow pop-ups to print your response.",true);return}w.document.write('<!doctype html><html><head><title>THOCI Private Written Response</title><style>body{font:16px/1.8 Georgia,serif;max-width:760px;margin:40px auto;padding:0 24px;color:#17233b}h1{color:#071b49}small{color:#9a701c;font:700 12px Arial}pre{white-space:pre-wrap;font:16px/1.8 Georgia,serif}footer{margin-top:50px;border-top:1px solid #ddd;padding-top:15px;font:12px Arial;color:#667}</style></head><body><small>THE HEIRS OF CHRIST INTERNATIONAL • THOCI TV</small><h1>Dream / Personal Prophecy — Private Written Response</h1><p>'+esc(requestLabel(data))+' • '+esc(data.member_name)+'</p><pre>'+esc(data.interpretation)+'</pre><footer>Confidential personal guidance • Please keep this document private.</footer><script>window.onload=()=>window.print()</script></body></html>');w.document.close()}
});
db.auth.onAuthStateChange(()=>setTimeout(refresh,0));
await loadArticles();await refresh();
const q=new URLSearchParams(location.search);if(q.get("payment")==="return"&&q.get("dream_id")){try{const reference=q.get("reference")||q.get("trxref")||"";const result=await api("/api/dreams/verify",{dream_id:q.get("dream_id"),reference});if(result.success===false||result.verified===false||result.payment_status==="failed"){throw Error(result.message||"We could not confirm your payment yet. Please refresh or contact THOCI before proceeding.")}const kind=q.get("request_type")==="personal_prophecy"?"Personal prophecy and biblical guidance":"Dream interpretation";const name=user?.user_metadata?.full_name||user?.email||"Not provided";const message=["Hello Apostle Professor Judah One,","I have completed my offering for a THOCI private "+kind+" request.","Name: "+name,"Request ID: "+q.get("dream_id"),"Payment reference: "+reference,"Please receive my dream/request here on WhatsApp. I will send the details in this chat.","Thank you."].join("\\n");const wa="https://wa.me/2348101589945?text="+encodeURIComponent(message);history.replaceState({},"","dream-centre.html#access");notice("Payment verified. Opening WhatsApp so you can send your dream directly to THOCI.");setTimeout(()=>location.href=wa,700)}catch(err){notice(err.message||"Payment verification is pending. Please do not send another payment until its status is confirmed.",true)}}
