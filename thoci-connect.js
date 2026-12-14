(()=>{"use strict";
const URL="https://jqvwvayrjmwphgpdnrbm.supabase.co";
const KEY="sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP";
const db=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const whatsappHref=value=>{const digits=String(value||"").replace(/\D/g,"");return digits.length>=8&&digits.length<=15?"https://wa.me/"+digits:"";};
const whatsappProfileLink=value=>{const href=whatsappHref(value);return href?'<p class="tc-whatsapp-profile"><a class="tc-whatsapp-button" href="'+href+'" target="_blank" rel="noopener noreferrer">WhatsApp · Message this member</a></p>':"";};
let user=null,profile=null,activeChat=null,activeGroup=null,liveRoom=null,liveSessionId=null,liveRole=null,currentView="feed",realtimeChannel=null,realtimeUserId=null,mediaLiveTimer=null,mediaLiveSdk=null,mediaLiveCheckBusy=false;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const status=(id,msg,ok=false)=>{const el=$(id);if(el){el.textContent=msg;el.style.color=ok?"#17643a":"#9a4d16"}};
async function getMediaLiveSdk(){
 if(mediaLiveSdk)return mediaLiveSdk;
 let lastError;
 for(const url of ["https://cdn.jsdelivr.net/npm/livekit-client@2.25.0/+esm","https://unpkg.com/livekit-client@2.25.0/dist/livekit-client.esm.mjs","https://esm.sh/livekit-client@2.25.0"]){
  try{const sdk=await import(url);if(sdk?.Room){mediaLiveSdk=sdk;return sdk;}}catch(error){lastError=error;}
 }
 throw lastError||new Error("Live broadcast status service is unavailable.");
}
async function checkThociMediaRoom(roomName){
 let room=null;
 try{
  const response=await fetch(URL+"/functions/v1/thoci-livekit-token",{method:"POST",headers:{"Content-Type":"application/json",apikey:KEY},body:JSON.stringify({role:"viewer",identity:"thoci-connect-status-"+roomName+"-"+crypto.randomUUID(),name:"THOCI Connect Live Status",room:roomName})});
  const tokenData=await response.json().catch(()=>({}));
  if(!response.ok||!tokenData.token||!tokenData.serverUrl)return false;
  const sdk=await getMediaLiveSdk();room=new sdk.Room({adaptiveStream:false,dynacast:false});
  await room.connect(tokenData.serverUrl,tokenData.token,{autoSubscribe:false});
  return [...room.remoteParticipants.values()].some(participant=>[...participant.videoTrackPublications.values(),...participant.audioTrackPublications.values()].some(publication=>publication.kind==="video"||publication.kind==="audio"||publication.track));
 }catch(error){console.debug("THOCI media live check ("+roomName+"):",error);return false;}
 finally{if(room){try{await room.disconnect();}catch{}}}
}
const JUDAH_LIVE_ALERT_DISMISSED="thoci-judah-live-alert-dismissed";
function paintThociMediaLiveAlert(tvLive){
 const box=$("#tc-media-live-alert"),tv=$("#tc-live-tv-alert-link"),radio=$("#tc-live-radio-alert-link"),copy=$("#tc-media-live-alert-text");
 if(!box||!tv)return;
 if(!tvLive){try{localStorage.removeItem(JUDAH_LIVE_ALERT_DISMISSED);}catch{}}
 let dismissed=false;try{dismissed=localStorage.getItem(JUDAH_LIVE_ALERT_DISMISSED)==="1";}catch{}
 tv.hidden=!tvLive;
 if(radio)radio.hidden=true;
 box.hidden=!tvLive||dismissed;
 if(copy)copy.textContent=tvLive?"Apostle Professor Judah One is broadcasting live now on JUDAH ONE Channel.":"";
}
document.addEventListener("click",event=>{
 const join=event.target.closest("#tc-live-tv-alert-link");
 const decline=event.target.closest("#tc-live-alert-decline");
 if(!join&&!decline)return;
 try{localStorage.setItem(JUDAH_LIVE_ALERT_DISMISSED,"1");}catch{}
 const box=$("#tc-media-live-alert");if(box)box.hidden=true;
});
async function checkThociMediaLiveStatus(){
 if(mediaLiveCheckBusy||!user||!profile?.connect_enabled||document.hidden)return;
 mediaLiveCheckBusy=true;
 try{
  // The Connect alert is exclusively for an active Judah One TV broadcast.
  // Do not trigger it from THOCI Radio or from a saved/stale stream URL.
  const tvLive=await checkThociMediaRoom("thoci-tv-main");
  paintThociMediaLiveAlert(tvLive);
 }finally{mediaLiveCheckBusy=false;}
}
function startThociMediaLiveAlerts(){
 if(mediaLiveTimer)clearInterval(mediaLiveTimer);
 checkThociMediaLiveStatus();
 mediaLiveTimer=setInterval(checkThociMediaLiveStatus,20000);
}
function stopThociMediaLiveAlerts(){
 if(mediaLiveTimer){clearInterval(mediaLiveTimer);mediaLiveTimer=null;}
 paintThociMediaLiveAlert(false);
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&user&&profile?.connect_enabled)checkThociMediaLiveStatus();});

function authNotice(message,ok=false){
 let el=$("#tc-auth-feedback");
 if(!el){el=document.createElement("div");el.id="tc-auth-feedback";el.setAttribute("role","status");el.setAttribute("aria-live","polite");el.style.cssText="position:relative;z-index:30;margin:12px auto;max-width:900px;padding:13px 16px;border-radius:10px;text-align:center;font-weight:650;border:1px solid;";const main=document.querySelector("main");if(main)main.prepend(el);}
 el.textContent=message;el.style.color=ok?"#17643a":"#8a3f12";el.style.background=ok?"#eaf7ee":"#fff5e9";el.style.borderColor=ok?"#a9d9b7":"#efc99f";
}
const authRedirectUrl=()=>"https://thoci-tv.onrender.com/connect.html?email_confirmed=1";

const show=(id)=>{["#tc-auth","#tc-consent","#tc-app"].forEach(x=>$(x).hidden=true);$(id).hidden=false};
const initials=n=>(n||"H").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
async function leadershipMap(){const {data,error}=await db.rpc("thoci_connect_leadership_directory");if(error){console.warn("Leadership directory unavailable:",error.message);return new Map();}const map=new Map();(data||[]).forEach(x=>{if(!map.has(x.user_id))map.set(x.user_id,[x.office_title,x.jurisdiction].filter(Boolean).join(" • "));});return map;}
async function uploadMedia(file,kind){
 if(!file||!file.size)return null;
 if(file.size>25*1024*1024)throw new Error("This picture is larger than 25 MB. Please choose a smaller photo.");
 const mime=file.type||"";
 const allowed=["image/jpeg","image/png","image/webp","image/gif"];
 if(!allowed.includes(mime))throw new Error("This photo format ("+(mime||"unknown")+") is not supported. Please choose a JPG or PNG picture from your phone.");
 const ext=(file.name&&file.name.includes(".")?file.name.split(".").pop():({"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif"}[mime])).toLowerCase().replace(/[^a-z0-9]/g,"");
 const path=user.id+"/"+kind+"/"+crypto.randomUUID()+"."+ext;
 status("#tc-profile-status","Uploading "+(kind==="avatars"?"profile picture":"cover photo")+"… please keep this page open.");
 const {error}=await db.storage.from("thoci-connect-media").upload(path,file,{cacheControl:"3600",upsert:false,contentType:mime});
 if(error)throw new Error("Photo upload failed: "+(error.message||"Storage rejected the file.")+" Please try a JPG or PNG under 25 MB.");
 return db.storage.from("thoci-connect-media").getPublicUrl(path).data.publicUrl;
}
function profileMediaUrl(value){if(!value)return null;if(/^https?:\/\//i.test(value))return value;return db.storage.from("thoci-connect-media").getPublicUrl(value).data.publicUrl;}
function personAvatar(id,name,value){
 const url=profileMediaUrl(value),fallback=esc(initials(name));
 return '<button type="button" class="tc-avatar tc-person-avatar" data-open-profile="'+esc(id)+'" aria-label="View '+esc(name||"THOCI member")+' profile picture">'+(url?'<img src="'+esc(url)+'" alt="'+esc(name||"Profile picture")+'" loading="lazy">':fallback)+'</button>';
}
function switchView(v){if(!["feed","stories","friends","messages","notifications","groups","pages","profile","live"].includes(v))v="feed";currentView=v;try{localStorage.setItem("thoci-connect-current-view",v);sessionStorage.setItem("thoci-connect-current-view",v);}catch(_){};$$(".tc-view").forEach(x=>x.classList.toggle("active",x.id==="view-"+v));$$(".tc-nav").forEach(x=>x.classList.toggle("active",x.dataset.view===v));$$(".tc-bottom-nav [data-mobile-view]").forEach(x=>x.classList.toggle("active",x.dataset.mobileView===v));$("#tc-mobile-view").value=v;({feed:loadFeed,stories:loadStories,friends:()=>{loadRequests();loadSuggestedPeople("#tc-friend-suggestions",20);},messages:()=>{if(activeChat)loadChat();},notifications:loadNotifications,groups:loadGroups,pages:loadPages,profile:loadProfile,live:loadLive})[v]?.();}
async function refreshIdentity(){const {data,error}=await db.from("heirs_profiles").select("*").eq("user_id",user.id).maybeSingle();if(error)throw error;profile=data;if(!profile?.connect_enabled){show("#tc-consent");return false;}$("#tc-user-name").textContent=profile.display_name||user.email;$("#tc-member-no").textContent=profile.thoci_connect_membership_number||"THOCI Member";$("#tc-avatar").textContent=initials(profile.display_name);const nextParam=new URLSearchParams(location.search).get("next");if(nextParam){const targetUrl=new URL(nextParam,location.origin);if(targetUrl.origin===location.origin&&targetUrl.pathname!==location.pathname){location.replace(targetUrl.href);return true;}}show("#tc-app");startThociMediaLiveAlerts();setupRealtime();ensureNotificationBadgeElements();refreshNotificationBadges();loadSuggestedPeople("#tc-suggested-people",8);let restoreView="feed";try{const saved=localStorage.getItem("thoci-connect-current-view")||sessionStorage.getItem("thoci-connect-current-view");if(saved&&["feed","stories","friends","messages","notifications","groups","pages","profile","live"].includes(saved))restoreView=saved;}catch(_){}switchView(restoreView);return true;}
async function boot(){
 const params=new URLSearchParams(location.search),callbackError=params.get("error_description")||params.get("error");
 const {data:{session},error}=await db.auth.getSession();
 if(callbackError){authNotice("Email confirmation could not be completed: "+callbackError.replace(/\+/g," "),false);}
 if(params.get("email_confirmed")==="1"){
  if(session?.user?.email_confirmed_at){authNotice("Your email address has been confirmed successfully. Welcome to THOCI Connect!",true);}
  else if(!callbackError){authNotice("The confirmation link was opened, but no active session was returned. Please log in; if your account is still unconfirmed, request a new confirmation email.",false);}
  const clean=new URL(location.href);clean.searchParams.delete("email_confirmed");clean.searchParams.delete("error");clean.searchParams.delete("error_description");clean.searchParams.delete("error_code");history.replaceState({},document.title,clean.pathname+clean.search+clean.hash);
 }
 if(error){show("#tc-auth");status("#tc-auth-status","Could not restore your sign-in session: "+error.message);return;}
 if(!session){show("#tc-auth");return;}
 user=session.user;
 try{await refreshIdentity();}catch(e){show("#tc-auth");status("#tc-auth-status","Could not load your membership profile: "+e.message);}
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-auth-tab]");if(!b)return;const tab=b.dataset.authTab;$$("[data-auth-tab]").forEach(x=>x.classList.toggle("active",x===b));$("#tc-signup").hidden=tab!=="signup";$("#tc-login").hidden=tab!=="login";status("#tc-auth-status","");});
$("#tc-signup").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),email=String(f.get("email")||"").trim().toLowerCase(),password=String(f.get("password")||""),confirm=String(f.get("password_confirm")||"");if(password!==confirm){status("#tc-auth-status","Your passwords do not match. Please check and try again.");return;}if(!f.get("consent")){status("#tc-auth-status","Please read and accept the THOCI membership consent before registering.");return;}const btn=e.submitter||e.currentTarget.querySelector('button[type="submit"]');if(btn)btn.disabled=true;status("#tc-auth-status","Creating your THOCI account…");try{const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:authRedirectUrl(),data:{full_name:String(f.get("full_name")||"").trim(),phone:String(f.get("phone")||"").trim(),contact:String(f.get("phone")||"").trim(),country:String(f.get("country")||"").trim(),thoci_membership_consent:true}}});if(error)throw error;if(data.user&&Array.isArray(data.user.identities)&&data.user.identities.length===0){status("#tc-auth-status","This email address is already registered. Please use Log in, or select Resend THOCI confirmation email if your account is still awaiting confirmation.");document.querySelector('[data-auth-tab="login"]')?.click();$("#tc-login").elements.email.value=email;return;}if(!data.session){status("#tc-auth-status","Your registration has been received. We have requested your THOCI confirmation email. Check your inbox and spam folder. Do not submit the form repeatedly; if the email does not arrive, use Resend THOCI confirmation email after the cooldown.",true);return;}user=data.user;await refreshIdentity();}catch(err){const message=err?.message||"Registration could not be completed. Please try again.";status("#tc-auth-status",message.includes("rate limit")||message.includes("too many")?"Too many attempts were made. Please wait a few minutes before trying again.":message);}finally{if(btn)btn.disabled=false;}});
let resendCooldownTimer=null;
function startResendCooldown(seconds=45){const b=$("#tc-resend-confirmation");if(!b)return;b.disabled=true;let remaining=Math.max(1,Number(seconds)||45);b.textContent="Resend available in "+remaining+"s";clearInterval(resendCooldownTimer);resendCooldownTimer=setInterval(()=>{remaining--;if(remaining<=0){clearInterval(resendCooldownTimer);b.disabled=false;b.textContent="Resend THOCI confirmation email";}else b.textContent="Resend available in "+remaining+"s";},1000);}
$("#tc-resend-confirmation").addEventListener("click",async()=>{const activeTab=$(".tc-auth-tabs button.active")?.dataset.authTab||"signup",signupEmail=$("#tc-signup").elements.email.value.trim(),loginEmail=$("#tc-login").elements.email.value.trim(),email=activeTab==="login"?(loginEmail||signupEmail):(signupEmail||loginEmail);if(!email){status("#tc-auth-status","Enter your registered email address first.");return;}const b=$("#tc-resend-confirmation");b.disabled=true;status("#tc-auth-status","Requesting a fresh THOCI confirmation email…");try{const {error}=await db.auth.resend({type:"signup",email,options:{emailRedirectTo:authRedirectUrl()}});if(error)throw error;status("#tc-auth-status","A fresh confirmation email has been requested. Check your inbox and spam folder. Use the newest email only; older links may expire.",true);startResendCooldown(45);}catch(err){const message=err?.message||"Unknown error";const wait=Number(message.match(/after\s+(\d+)\s+seconds?/i)?.[1])||45;status("#tc-auth-status","Could not resend confirmation: "+message);startResendCooldown(wait);} });
$("#tc-login").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),btn=e.submitter||e.currentTarget.querySelector('button[type="submit"]');if(btn)btn.disabled=true;status("#tc-auth-status","Signing in…");try{const {data,error}=await db.auth.signInWithPassword({email:f.get("email"),password:f.get("password")});if(error)throw error;user=data.user;await refreshIdentity();}catch(err){status("#tc-auth-status",err.message);}finally{if(btn)btn.disabled=false;}});
$("#tc-accept-existing").addEventListener("click",async()=>{if(!$("#tc-existing-consent").checked){status("#tc-consent-status","Please tick the consent box to continue.");return;}try{const {data,error}=await db.rpc("thoci_accept_connect_membership");if(error)throw error;await refreshIdentity();}catch(e){status("#tc-consent-status",e.message);}});
$("#tc-signout-consent").addEventListener("click",()=>db.auth.signOut().then(()=>location.reload()));
$("#tc-logout").addEventListener("click",()=>db.auth.signOut().then(()=>location.reload()));
$$(".tc-nav").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.view)));
$$("[data-mobile-view]").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.mobileView)));
$("#tc-mobile-view").addEventListener("change",e=>switchView(e.target.value));
async function loadFeed(){
 const host=$("#tc-feed-list");loadHomeStories();host.innerHTML='<p class="tc-muted">Loading posts…</p>';
 const [{data:posts,error},{data:shares,error:shareError}]=await Promise.all([
  db.from("heirs_connect_posts").select("id,author_id,body,media_url,media_type,visibility,created_at,author:heirs_profiles!heirs_connect_posts_author_id_fkey(display_name,avatar_url)").order("created_at",{ascending:false}).limit(50),
  db.from("heirs_connect_post_shares").select("id,source_post_id,shared_by,caption,created_at,source:heirs_connect_posts!heirs_connect_post_shares_source_post_id_fkey(id,author_id,body,media_url,media_type,visibility,created_at,author:heirs_profiles!heirs_connect_posts_author_id_fkey(display_name,avatar_url))").eq("destination_type","wall").order("created_at",{ascending:false}).limit(50)
 ]);
 if(error){host.textContent=error.message;return;}if(shareError)console.warn("Shared posts unavailable:",shareError.message);
 const unique=new Map();
 (posts||[]).forEach(p=>unique.set(String(p.id),{...p,_share:null}));
 (shares||[]).filter(s=>s.source).forEach(s=>{const key=String(s.source.id);if(!unique.has(key)||!unique.get(key)._share)unique.set(key,{...s.source,_share:s,created_at:s.created_at});});
 const items=[...unique.values()].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,70);
 if(!items.length){host.innerHTML='<div class="tc-card tc-muted">No posts yet. Share the first encouraging message with your THOCI family.</div>';return;}
 const ids=[...new Set(items.map(p=>p.id))];
 const [leaders,reactionsResult,commentsResult]=await Promise.all([
  leadershipMap(),
  db.from("heirs_connect_reactions").select("post_id,user_id,reaction").in("post_id",ids),
  db.from("heirs_connect_comments").select("id,post_id,body,author_id,created_at,author:heirs_profiles!heirs_connect_comments_author_id_fkey(display_name)").in("post_id",ids).order("created_at")
 ]);
 const reactionsByPost=new Map(),commentsByPost=new Map();
 (reactionsResult.data||[]).forEach(x=>{if(!reactionsByPost.has(x.post_id))reactionsByPost.set(x.post_id,[]);reactionsByPost.get(x.post_id).push(x);});
 (commentsResult.data||[]).forEach(x=>{if(!commentsByPost.has(x.post_id))commentsByPost.set(x.post_id,[]);commentsByPost.get(x.post_id).push(x);});
 host.innerHTML="";
 for(const p of items){
  const reactions=reactionsByPost.get(p.id)||[],comments=commentsByPost.get(p.id)||[];
  const n=p.author?.display_name||"THOCI Member",role=leaders.get(p.author_id),avatar=personAvatar(p.author_id,n,p.author?.avatar_url);
  const media=p.media_url?(p.media_type==="video"?'<video class="tc-post-media" controls playsinline preload="none" src="'+esc(p.media_url)+'"></video>':p.media_type==="link"?'<p><a href="'+esc(p.media_url)+'" target="_blank" rel="noopener noreferrer">Open shared link ↗</a></p>':'<a href="'+esc(p.media_url)+'" target="_blank" rel="noopener noreferrer"><img class="tc-post-media" loading="lazy" decoding="async" src="'+esc(p.media_url)+'" alt="Post media"></a>'):"";
  const shareBanner=p._share?'<div class="tc-share-context">↗ A THOCI member shared this post'+(p._share.caption?'<p>'+esc(p._share.caption)+'</p>':'')+'</div>':'';
  const card=document.createElement("article");card.className="tc-card";
  const ownerActions=p.author_id===user.id?'<div class="tc-post-owner-actions"><button type="button" data-edit-post="'+p.id+'">Edit post</button><button type="button" data-delete-post="'+p.id+'">Delete post</button></div>':'';
  card.innerHTML=ownerActions+shareBanner+'<div class="tc-post-head">'+avatar+'<div><button type="button" class="tc-open-profile" data-open-profile="'+p.author_id+'">'+esc(n)+'</button>'+(role?'<small class="tc-post-role">'+esc(role)+'</small>':'')+'<small>'+new Date(p.created_at).toLocaleString()+'</small></div></div>'+(p.body?'<div class="tc-post-body">'+esc(p.body)+'</div>':'')+media+'<div class="tc-post-actions"><button data-react="'+p.id+'">👍 '+reactions.length+' Like</button><button data-focus-comment="'+p.id+'">Comment</button><button data-share-post="'+p.id+'">↗ Share</button><span class="tc-muted">'+comments.length+' comments</span></div><div class="tc-comments">'+comments.map(c=>'<div class="tc-comment"><b>'+esc(c.author?.display_name||"Member")+'</b> '+esc(c.body)+'</div>').join("")+'</div><form class="tc-comment-form" data-comment="'+p.id+'"><input name="body" placeholder="Write a comment…" required><button class="tc-secondary">Send</button></form>';
  host.append(card);
 }
}
function ensureShareDialog(){
 let modal=$("#tc-share-modal");if(modal)return modal;
 modal=document.createElement("div");modal.id="tc-share-modal";modal.className="tc-profile-modal";modal.hidden=true;
 modal.innerHTML='<div class="tc-profile-dialog tc-share-dialog" role="dialog" aria-modal="true" aria-labelledby="tc-share-title"><button type="button" class="tc-profile-close" data-share-close aria-label="Close">×</button><div class="tc-card"><h2 id="tc-share-title">Share this post</h2><p class="tc-muted">Choose where this post should appear.</p><form id="tc-share-form" class="tc-form"><label>Share to<select name="destination" required><option value="wall">My wall</option></select></label><label>Add a message (optional)<textarea name="caption" rows="3" maxlength="500" placeholder="Say something about this post…"></textarea></label><button class="tc-primary" type="submit">Share post</button><p class="tc-status" id="tc-share-status" aria-live="polite"></p></form></div></div>';
 document.body.append(modal);modal.addEventListener("click",e=>{if(e.target===modal||e.target.closest("[data-share-close]"))modal.hidden=true;});
 $("#tc-share-form").addEventListener("submit",async e=>{
  e.preventDefault();const form=e.currentTarget,f=new FormData(form),btn=form.querySelector('button[type="submit"]'),value=String(f.get("destination")||"wall"),[type,id]=value.split(":");
  btn.disabled=true;status("#tc-share-status","Sharing post…");
  try{const {error}=await db.from("heirs_connect_post_shares").insert({source_post_id:form.dataset.postId,shared_by:user.id,destination_type:type,destination_id:id||null,caption:String(f.get("caption")||"").trim()||null});if(error)throw error;modal.hidden=true;form.reset();await loadFeed();if(type==="page")await loadPages();if(type==="group"&&activeGroup===id)await loadGroupChat();alert(type==="wall"?"Post shared to your wall.":type==="page"?"Post shared to the selected page.":"Post shared to the selected group.");}
  catch(err){status("#tc-share-status","Share failed: "+err.message);}
  finally{btn.disabled=false;}
 });
 return modal;
}
async function openShareDialog(postId){
 const modal=ensureShareDialog(),select=$("#tc-share-form").elements.destination;select.innerHTML='<option value="wall">My wall</option>';
 const [{data:pages,error:pageError},{data:groups,error:groupError}]=await Promise.all([
  db.from("heirs_connect_page_admins").select("page_id,admin_role,page:heirs_connect_pages!heirs_connect_page_admins_page_id_fkey(name)").eq("user_id",user.id).in("admin_role",["owner","admin","editor"]),
  db.from("heirs_group_members").select("group_id,group:heirs_groups!heirs_group_members_group_id_fkey(name,is_announcement_only,is_active)").eq("user_id",user.id)
 ]);
 if(pageError)console.warn("Could not load shareable pages:",pageError.message);
 (pages||[]).forEach(x=>{if(x.page)select.add(new Option("Page: "+x.page.name,"page:"+x.page_id));});
 if(groupError)console.warn("Could not load shareable groups:",groupError.message);
 (groups||[]).forEach(x=>{if(x.group?.is_active&&!x.group.is_announcement_only)select.add(new Option("Group: "+x.group.name,"group:"+x.group_id));});
 const form=$("#tc-share-form");form.dataset.postId=postId;form.reset();$("#tc-share-status").textContent="";modal.hidden=false;
}
$("#tc-refresh-feed").addEventListener("click",loadFeed);
$("#tc-post-form").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget;if(form.dataset.posting==="1")return;form.dataset.posting="1";const f=new FormData(form),btn=form.querySelector("button[type=submit]");btn.disabled=true;try{const file=f.get("media_file"),uploaded=await uploadMedia(file,"posts"),mediaUrl=uploaded||String(f.get("media_url")||"").trim(),mediaType=uploaded?(file.type.startsWith("video/")?"video":"image"):(f.get("media_type")||null);if(!String(f.get("body")||"").trim()&&!mediaUrl)throw new Error("Write a message or attach media before posting.");if(mediaUrl&&f.get("visibility")==="friends")throw new Error("Uploaded or linked media is accessible by its URL. Friends-only posts must be text-only; choose Public or remove the media.");const {error}=await db.from("heirs_connect_posts").insert({author_id:user.id,body:String(f.get("body")||"").trim()||null,media_url:mediaUrl||null,media_type:mediaType,visibility:f.get("visibility")||"public"});if(error)throw error;form.reset();await loadFeed();}catch(err){alert("Post failed: "+err.message);}finally{btn.disabled=false;form.dataset.posting="0";}});
$("#tc-feed-list").addEventListener("click",async e=>{const del=e.target.closest("[data-delete-post]");if(del){if(!confirm("Delete this post permanently?"))return;del.disabled=true;const {error}=await db.from("heirs_connect_posts").delete().eq("id",del.dataset.deletePost).eq("author_id",user.id);if(error){alert("Post could not be deleted: "+error.message);del.disabled=false;}else await loadFeed();return;}const edit=e.target.closest("[data-edit-post]");if(edit){const card=edit.closest("article"),body=card.querySelector(".tc-post-body"),oldBody=body?.textContent||"",next=prompt("Edit your post:",oldBody);if(next===null)return;const clean=next.trim();if(!clean&&!card.querySelector(".tc-post-media")){alert("A post must contain text or media.");return;}edit.disabled=true;const {error}=await db.from("heirs_connect_posts").update({body:clean||null,updated_at:new Date().toISOString()}).eq("id",edit.dataset.editPost).eq("author_id",user.id);if(error){alert("Post could not be edited: "+error.message);edit.disabled=false;}else await loadFeed();return;}const share=e.target.closest("[data-share-post]");if(share){openShareDialog(share.dataset.sharePost);return;}const r=e.target.closest("[data-react]");if(r){const id=r.dataset.react;const {data}=await db.from("heirs_connect_reactions").select("user_id").eq("post_id",id).eq("user_id",user.id).maybeSingle();const q=data?db.from("heirs_connect_reactions").delete().eq("post_id",id).eq("user_id",user.id):db.from("heirs_connect_reactions").insert({post_id:id,user_id:user.id,reaction:"like"});const {error}=await q;if(error)alert(error.message);else loadFeed();}const c=e.target.closest("[data-focus-comment]");if(c)c.closest("article").querySelector("input").focus();});
$("#tc-feed-list").addEventListener("submit",async e=>{const f=e.target.closest("[data-comment]");if(!f)return;e.preventDefault();const {error}=await db.from("heirs_connect_comments").insert({post_id:f.dataset.comment,author_id:user.id,body:new FormData(f).get("body")});if(error)alert(error.message);else loadFeed();});
$("#tc-story-form").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,f=new FormData(form),btn=form.querySelector("button[type=submit]");btn.disabled=true;try{const file=f.get("media_file"),uploaded=await uploadMedia(file,"stories"),mediaUrl=uploaded||String(f.get("media_url")||"").trim();if(!mediaUrl)throw new Error("Choose a photo/video or provide a media URL.");const mediaType=uploaded?(file.type.startsWith("video/")?"video":"image"):f.get("media_type");const {error}=await db.from("heirs_connect_stories").insert({author_id:user.id,media_url:mediaUrl,media_type:mediaType,caption:f.get("caption")||null});if(error)throw error;form.reset();loadStories();}catch(err){alert("Story failed: "+err.message);}finally{btn.disabled=false;}});

async function loadHomeStories(){
 const host=$("#tc-home-stories-list");if(!host)return;
 const {data,error}=await db.from("heirs_connect_stories").select("id,media_url,media_type,caption,created_at,author:heirs_profiles!heirs_connect_stories_author_id_fkey(display_name,avatar_url)").gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(12);
 if(error){host.textContent="Stories are temporarily unavailable.";return;}
 host.innerHTML='<button type="button" class="tc-story-tile tc-story-add" data-go-view="stories"><span>＋</span><b>Add story</b></button>'+(data||[]).map(x=>'<button type="button" class="tc-story-tile" data-go-view="stories" title="'+esc(x.author?.display_name||"THOCI Member")+'"><span class="tc-story-image">'+(x.media_type==="video"?"▶":'<img src="'+esc(x.media_url)+'" alt="">')+'</span><b>'+esc(x.author?.display_name||"Member")+'</b></button>').join("") ;
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-go-view]");if(b)switchView(b.dataset.goView);});

async function loadStories(){const {data,error}=await db.from("heirs_connect_stories").select("id,media_url,media_type,caption,created_at,author:heirs_profiles!heirs_connect_stories_author_id_fkey(display_name)").gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(40);$("#tc-stories-list").innerHTML=error?'<p>'+esc(error.message)+'</p>':(data||[]).map(s=>'<article class="tc-card"><b>'+esc(s.author?.display_name||"Member")+'</b>'+(s.media_type==="video"?'<video controls class="tc-post-media" src="'+esc(s.media_url)+'"></video>':'<img class="tc-post-media" src="'+esc(s.media_url)+'">')+'<p>'+esc(s.caption||"")+'</p><small class="tc-muted">24-hour story</small></article>').join("")||'<p class="tc-muted">No active stories yet.</p>';const {data:r}=await db.from("heirs_connect_posts").select("id,body,media_url,author:heirs_profiles!heirs_connect_posts_author_id_fkey(display_name,avatar_url)").eq("media_type","video").order("created_at",{ascending:false}).limit(20);$("#tc-reels-list").innerHTML=(r||[]).map(p=>'<article class="tc-card"><b>'+esc(p.author?.display_name||"Member")+'</b><video class="tc-post-media" controls playsinline src="'+esc(p.media_url)+'"></video><p>'+esc(p.body||"")+'</p></article>').join("")||'<p class="tc-muted">Video posts will appear here as Reels.</p>';}
async function loadSuggestedPeople(target,limit=12){
 const host=$(target);if(!host)return;
 const [profiles,requests,follows]=await Promise.all([
  db.from("heirs_profiles").select("user_id,display_name,thoci_connect_membership_number,membership_number,avatar_url").eq("connect_enabled",true).neq("user_id",user.id).limit(60),
  db.from("heirs_connect_friend_requests").select("requester_id,recipient_id,status").or("requester_id.eq."+user.id+",recipient_id.eq."+user.id),
  db.from("heirs_connect_follows").select("followed_id").eq("follower_id",user.id)
 ]);
 if(profiles.error){host.textContent="Member suggestions are temporarily unavailable.";return;}
 const excluded=new Set([user.id]);
 (requests.data||[]).forEach(r=>{const other=r.requester_id===user.id?r.recipient_id:r.requester_id;if(r.status==="pending"||r.status==="accepted")excluded.add(other);});
 const following=new Set((follows.data||[]).map(x=>x.followed_id));
 const people=(profiles.data||[]).filter(p=>!excluded.has(p.user_id)).slice(0,limit);
 const leaders=await leadershipMap();
 host.innerHTML=people.map(p=>'<div class="tc-card tc-person">'+personAvatar(p.user_id,p.display_name,p.avatar_url)+'<div><button type="button" class="tc-open-profile" data-open-profile="'+p.user_id+'">'+esc(p.display_name)+'</button><div class="tc-muted">'+esc(p.thoci_connect_membership_number||p.membership_number||"THOCI Member")+'</div>'+(leaders.get(p.user_id)?'<div class="tc-post-role">✦ '+esc(leaders.get(p.user_id))+'</div>':'')+'</div><button class="tc-primary" data-follow="'+p.user_id+'" data-following="'+(following.has(p.user_id)?"true":"false")+'">'+(following.has(p.user_id)?"Following":"Follow")+'</button><button class="tc-secondary" data-friend="'+p.user_id+'">Add friend</button></div>').join("")||'<p class="tc-muted">No new member suggestions right now.</p>';
}
async function searchPeople(term,target){
 const host=$(target),messageMode=target==="#tc-message-people";
 const {data,error}=await db.from("heirs_profiles").select("user_id,display_name,thoci_connect_membership_number,membership_number,avatar_url").eq("connect_enabled",true).ilike("display_name","%"+term+"%").neq("user_id",user.id).limit(30);
 if(error){host.textContent=error.message;return;}
 const leaders=await leadershipMap();
 const {data:following}=await db.from("heirs_connect_follows").select("followed_id").eq("follower_id",user.id);
 const followingIds=new Set((following||[]).map(x=>x.followed_id));
 host.innerHTML=(data||[]).map(p=>'<div class="tc-card tc-person">'+personAvatar(p.user_id,p.display_name,p.avatar_url)+'<div><button type="button" class="tc-open-profile" data-open-profile="'+p.user_id+'">'+esc(p.display_name)+'</button>'+(leaders.get(p.user_id)?'<div class="tc-post-role">✦ '+esc(leaders.get(p.user_id))+'</div>':'')+'<div class="tc-muted">'+esc(p.thoci_connect_membership_number||p.membership_number||"THOCI Member")+'</div></div>'+(messageMode?'<button class="tc-primary" data-chat-user="'+p.user_id+'">Message</button>':'<button class="tc-primary" data-follow="'+p.user_id+'" data-following="'+(followingIds.has(p.user_id)?"true":"false")+'">'+(followingIds.has(p.user_id)?"Following":"Follow")+'</button><button class="tc-secondary" data-friend="'+p.user_id+'">Add friend</button>')+'</div>').join("")||'<p class="tc-muted">No members found.</p>';
}
$("#tc-people-search").addEventListener("submit",e=>{e.preventDefault();searchPeople(new FormData(e.currentTarget).get("term"),"#tc-people-list");});
async function handleFriendAndFollowClick(e){
 const followButton=e.target.closest("[data-follow]");
 const friendButton=e.target.closest("[data-friend]");
 if(followButton){
  const target=followButton.dataset.follow;if(!target||target===user.id)return;
  followButton.disabled=true;
  try{
   const query=followButton.dataset.following==="true"
    ?db.from("heirs_connect_follows").delete().eq("follower_id",user.id).eq("followed_id",target)
    :db.from("heirs_connect_follows").insert({follower_id:user.id,followed_id:target});
   const {error}=await query;if(error)throw error;
   await Promise.all([loadRequests(),loadSuggestedPeople("#tc-friend-suggestions",20),loadSuggestedPeople("#tc-suggested-people",8)]);
  }catch(err){alert("Follow update failed: "+err.message);}finally{followButton.disabled=false;}
  return;
 }
 if(!friendButton)return;
 const target=friendButton.dataset.friend;if(!target||target===user.id)return;
 friendButton.disabled=true;const originalLabel=friendButton.textContent;friendButton.textContent="Please wait…";
 try{
  const {data:rows,error:lookupError}=await db.from("heirs_connect_friend_requests").select("id,requester_id,recipient_id,status").or("and(requester_id.eq."+user.id+",recipient_id.eq."+target+"),and(requester_id.eq."+target+",recipient_id.eq."+user.id+")");
  if(lookupError)throw lookupError;
  const existing=(rows||[]).find(r=>(r.requester_id===user.id&&r.recipient_id===target)||(r.requester_id===target&&r.recipient_id===user.id));
  if(existing?.status==="accepted"){friendButton.textContent="Friends";return;}
  if(existing?.status==="pending"){
   if(existing.recipient_id===user.id){
    const {error}=await db.from("heirs_connect_friend_requests").update({status:"accepted",updated_at:new Date().toISOString()}).eq("id",existing.id).eq("recipient_id",user.id).eq("status","pending");
    if(error)throw error;friendButton.textContent="Friends";
   }else{friendButton.textContent="Request sent";}
   await loadRequests();return;
  }
  if(existing&&existing.requester_id===user.id&&["declined","cancelled"].includes(existing.status)){
   const {error}=await db.from("heirs_connect_friend_requests").update({status:"pending",updated_at:new Date().toISOString()}).eq("id",existing.id).eq("requester_id",user.id);
   if(error)throw error;
  }else{
   const {error}=await db.from("heirs_connect_friend_requests").insert({requester_id:user.id,recipient_id:target});
   if(error)throw error;
  }
  friendButton.textContent="Request sent";
  await Promise.all([loadRequests(),loadSuggestedPeople("#tc-friend-suggestions",20),loadSuggestedPeople("#tc-suggested-people",8)]);
 }catch(err){friendButton.textContent=originalLabel;alert("Friend request could not be completed: "+err.message);}
 finally{friendButton.disabled=false;}
}
["#tc-people-list","#tc-friend-suggestions","#tc-suggested-people"].forEach(selector=>{const root=$(selector);if(root)root.addEventListener("click",handleFriendAndFollowClick);});
async function loadRequests(){const [incoming,accepted,sent,following,followers]=await Promise.all([
 db.from("heirs_connect_friend_requests").select("id,requester_id,requester:heirs_profiles!heirs_connect_friend_requests_requester_id_fkey(display_name,avatar_url)").eq("recipient_id",user.id).eq("status","pending"),
 db.from("heirs_connect_friend_requests").select("id,requester_id,recipient_id,requester:heirs_profiles!heirs_connect_friend_requests_requester_id_fkey(display_name,avatar_url),recipient:heirs_profiles!heirs_connect_friend_requests_recipient_id_fkey(display_name,avatar_url)").or("requester_id.eq."+user.id+",recipient_id.eq."+user.id).eq("status","accepted"),
 db.from("heirs_connect_friend_requests").select("id,recipient_id,recipient:heirs_profiles!heirs_connect_friend_requests_recipient_id_fkey(display_name,avatar_url)").eq("requester_id",user.id).eq("status","pending"),
 db.from("heirs_connect_follows").select("followed_id,followed:heirs_profiles!heirs_connect_follows_followed_id_fkey(display_name,avatar_url)").eq("follower_id",user.id),
 db.from("heirs_connect_follows").select("follower_id,follower:heirs_profiles!heirs_connect_follows_follower_id_fkey(display_name,avatar_url)").eq("followed_id",user.id)
 ]);
 const followingIds=new Set((following.data||[]).map(x=>x.followed_id));
 $("#tc-requests").innerHTML=incoming.error?esc(incoming.error.message):(incoming.data||[]).map(r=>{const name=r.requester?.display_name||"Member";return '<div class="tc-card tc-person">'+personAvatar(r.requester_id,name,r.requester?.avatar_url)+'<button type="button" class="tc-open-profile" data-open-profile="'+r.requester_id+'">'+esc(name)+'</button><button class="tc-primary" data-accept="'+r.id+'">Accept</button><button class="tc-secondary" data-decline="'+r.id+'">Decline</button></div>';}).join("")||'<p class="tc-muted">No pending friend requests.</p>';

 $("#tc-friends-list").innerHTML=accepted.error?esc(accepted.error.message):(accepted.data||[]).map(r=>{const id=r.requester_id===user.id?r.recipient_id:r.requester_id,person=r.requester_id===user.id?r.recipient:r.requester,name=person?.display_name||"THOCI Member",avatar=profileMediaUrl(person?.avatar_url);return '<div class="tc-card tc-person tc-friend-row"><button type="button" class="tc-avatar tc-person-avatar" data-open-profile="'+id+'" aria-label="Open '+esc(name)+' profile">'+(avatar?'<img src="'+esc(avatar)+'" alt="" loading="lazy" onerror="this.remove();this.parentElement.textContent=\''+esc(initials(name))+'\'">':esc(initials(name)))+'</button><button type="button" class="tc-open-profile" data-open-profile="'+id+'">'+esc(name)+'</button><button type="button" class="tc-primary" data-chat-user="'+id+'">Message</button></div>';}).join("")||'<p class="tc-muted">Your accepted friends will appear here.</p>';
 $("#tc-sent-requests").innerHTML=sent.error?esc(sent.error.message):(sent.data||[]).map(r=>{const name=r.recipient?.display_name||"THOCI Member";return '<div class="tc-card tc-person">'+personAvatar(r.recipient_id,name,r.recipient?.avatar_url)+'<button type="button" class="tc-open-profile" data-open-profile="'+r.recipient_id+'">'+esc(name)+'</button><span class="tc-muted">Request sent • awaiting response</span><button type="button" class="tc-secondary" data-cancel-request="'+r.id+'">Cancel request</button></div>';}).join("")||'<p class="tc-muted">You have no pending sent requests.</p>';

 $("#tc-following-list").innerHTML=following.error?esc(following.error.message):(following.data||[]).map(r=>{const name=r.followed?.display_name||"THOCI Member",avatar=profileMediaUrl(r.followed?.avatar_url);return '<div class="tc-card tc-person tc-friend-row"><button type="button" class="tc-avatar tc-person-avatar" data-open-profile="'+r.followed_id+'" aria-label="Open '+esc(name)+' profile">'+(avatar?'<img src="'+esc(avatar)+'" alt="" loading="lazy" onerror="this.remove();this.parentElement.textContent=\''+esc(initials(name))+'\'">':esc(initials(name)))+'</button><button type="button" class="tc-open-profile" data-open-profile="'+r.followed_id+'">'+esc(name)+'</button><button type="button" class="tc-secondary" data-unfollow="'+r.followed_id+'">Unfollow</button></div>';}).join("")||'<p class="tc-muted">You are not following anyone yet.</p>';
 $("#tc-followers-list").innerHTML=followers.error?esc(followers.error.message):(followers.data||[]).map(r=>{const name=r.follower?.display_name||"THOCI Member",avatar=profileMediaUrl(r.follower?.avatar_url);return '<div class="tc-card tc-person tc-friend-row"><button type="button" class="tc-avatar tc-person-avatar" data-open-profile="'+r.follower_id+'" aria-label="Open '+esc(name)+' profile">'+(avatar?'<img src="'+esc(avatar)+'" alt="" loading="lazy" onerror="this.remove();this.parentElement.textContent=\''+esc(initials(name))+'\'">':esc(initials(name)))+'</button><button type="button" class="tc-open-profile" data-open-profile="'+r.follower_id+'">'+esc(name)+'</button><button type="button" class="tc-secondary" data-follow-back="'+r.follower_id+'" data-following="'+(followingIds.has(r.follower_id)?"true":"false")+'">'+(followingIds.has(r.follower_id)?"Following":"Follow back")+'</button></div>';}).join("")||'<p class="tc-muted">Your followers will appear here.</p>';
}
$("#tc-following-list").addEventListener("click",async e=>{const b=e.target.closest("[data-unfollow]");if(!b)return;const {error}=await db.from("heirs_connect_follows").delete().eq("follower_id",user.id).eq("followed_id",b.dataset.unfollow);if(error)alert(error.message);loadRequests();});
$("#tc-followers-list").addEventListener("click",async e=>{const b=e.target.closest("[data-follow-back]");if(!b)return;const query=b.dataset.following==="true"?db.from("heirs_connect_follows").delete().eq("follower_id",user.id).eq("followed_id",b.dataset.followBack):db.from("heirs_connect_follows").insert({follower_id:user.id,followed_id:b.dataset.followBack});const {error}=await query;if(error)alert(error.message);loadRequests();});
$("#tc-requests").addEventListener("click",async e=>{const b=e.target.closest("[data-accept],[data-decline]");if(!b)return;b.disabled=true;try{const id=b.dataset.accept||b.dataset.decline;const {error}=await db.from("heirs_connect_friend_requests").update({status:b.dataset.accept?"accepted":"declined",updated_at:new Date().toISOString()}).eq("id",id).eq("recipient_id",user.id).eq("status","pending");if(error)throw error;await loadRequests();await Promise.all([loadSuggestedPeople("#tc-friend-suggestions",20),loadSuggestedPeople("#tc-suggested-people",8)]);}catch(err){alert("Friend request could not be updated: "+err.message);}finally{b.disabled=false;}});
$("#tc-sent-requests").addEventListener("click",async e=>{const b=e.target.closest("[data-cancel-request]");if(!b)return;b.disabled=true;try{const {error}=await db.from("heirs_connect_friend_requests").update({status:"cancelled",updated_at:new Date().toISOString()}).eq("id",b.dataset.cancelRequest).eq("requester_id",user.id).eq("status","pending");if(error)throw error;await loadRequests();await Promise.all([loadSuggestedPeople("#tc-friend-suggestions",20),loadSuggestedPeople("#tc-suggested-people",8)]);}catch(err){alert("Friend request could not be cancelled: "+err.message);}finally{b.disabled=false;}});
$("#tc-message-search").addEventListener("submit",e=>{e.preventDefault();searchPeople(new FormData(e.currentTarget).get("term"),"#tc-message-people");});
$("#tc-message-people").addEventListener("click",e=>{const b=e.target.closest("[data-chat-user]");if(!b)return;activeChat=b.dataset.chatUser;const name=b.closest(".tc-person")?.querySelector(".tc-open-profile")?.textContent||"THOCI Member";$("#tc-chat-title").textContent="Conversation with "+name;loadChat();});
$("#tc-friends-list").addEventListener("click",e=>{const b=e.target.closest("[data-chat-user]");if(!b)return;activeChat=b.dataset.chatUser;const name=b.closest(".tc-person")?.querySelector(".tc-open-profile")?.textContent||"THOCI Member";$("#tc-chat-title").textContent="Conversation with "+name;switchView("messages");loadChat();});
async function loadChat(){if(!activeChat)return;const {data,error}=await db.from("heirs_connect_messages").select("*").or("and(sender_id.eq."+user.id+",recipient_id.eq."+activeChat+"),and(sender_id.eq."+activeChat+",recipient_id.eq."+user.id+")").order("created_at");$("#tc-chat-log").innerHTML=error?esc(error.message):(data||[]).map(m=>'<div class="tc-bubble '+(m.sender_id===user.id?"mine":"")+'">'+esc(m.body||"")+'<small class="tc-muted"> '+new Date(m.created_at).toLocaleTimeString()+'</small></div>').join("");$("#tc-chat-log").scrollTop=$("#tc-chat-log").scrollHeight;const unread=(data||[]).filter(m=>m.recipient_id===user.id&&!m.read_at).map(m=>m.id);if(unread.length)await db.from("heirs_connect_messages").update({read_at:new Date().toISOString()}).in("id",unread);}
$("#tc-message-form").addEventListener("submit",async e=>{e.preventDefault();if(!activeChat){alert("Find and select a member first.");return;}const form=e.currentTarget,f=new FormData(form),btn=form.querySelector("button[type=submit]");btn.disabled=true;try{const body=String(f.get("body")||"").trim();if(!body)throw new Error("Write a message first.");const {error}=await db.from("heirs_connect_messages").insert({sender_id:user.id,recipient_id:activeChat,body});if(error)throw error;form.reset();loadChat();}catch(err){alert("Message failed: "+err.message);}finally{btn.disabled=false;}});
async function loadGroups(){
 const [{data,error},{data:members, error:memberError}] = await Promise.all([
  db.from("heirs_groups").select("id,name,description,group_type,visibility,is_announcement_only").eq("is_active",true).order("name").limit(100),
  db.from("heirs_group_members").select("group_id,user_id,member_role")
 ]);
 if(error){$("#tc-groups-list").textContent=error.message;return;}
 if(memberError)console.warn("Group membership list unavailable:",memberError.message);
 const joined=new Set((members||[]).filter(m=>m.user_id===user.id).map(m=>m.group_id)),myRoles=new Map((members||[]).filter(m=>m.user_id===user.id).map(m=>[m.group_id,m.member_role])),counts=new Map();(members||[]).forEach(m=>counts.set(m.group_id,(counts.get(m.group_id)||0)+1));
 const icons={general:"🌍",ministry:"📖",department:"🤝",prayer:"🙏",announcement:"📢"};
 $("#tc-groups-list").innerHTML=(data||[]).map(g=>'<article class="tc-card tc-group-card"><div class="tc-group-card-cover"><span>'+(icons[g.group_type]||"✦")+'</span></div><div class="tc-group-card-body"><span class="tc-eyebrow">'+esc(g.group_type||"community")+' GROUP</span><h3>'+esc(g.name)+'</h3><p class="tc-muted">'+esc(g.description||"THOCI community group")+'</p><div class="tc-group-card-meta"><span>🌐 Public group</span><span>👥 '+(counts.get(g.id)||0)+' members</span><span>'+(g.is_announcement_only?"Official updates":"Discussion & posts")+'</span></div>'+(joined.has(g.id)?'<button class="tc-primary" data-open-group="'+g.id+'" data-group-name="'+esc(g.name)+'" data-group-description="'+esc(g.description||"")+'" data-announcements="'+(g.is_announcement_only?"true":"false")+'">Open group</button>'+(myRoles.get(g.id)==="owner"?"":'<button class="tc-secondary" data-leave-group="'+g.id+'">Leave group</button>'):'<button class="tc-secondary" data-join-group="'+g.id+'">Join group</button>')+'</div></article>').join("")||'<p class="tc-muted">No groups are available yet.</p>';
}
async function loadGroupChat(){
 if(!activeGroup)return;
 const [{data,error},{data:shares,error:shareError},{data:group}]=await Promise.all([
  db.from("heirs_messages").select("id,body,sender_id,created_at,sender:heirs_profiles!heirs_messages_sender_id_fkey(display_name,avatar_url)").eq("group_id",activeGroup).is("deleted_at",null).order("created_at",{ascending:true}).limit(100),
  db.from("heirs_connect_post_shares").select("id,shared_by,caption,created_at,source:heirs_connect_posts!heirs_connect_post_shares_source_post_id_fkey(id,author_id,body,media_url,media_type,created_at,author:heirs_profiles!heirs_connect_posts_author_id_fkey(display_name,avatar_url))").eq("destination_type","group").eq("destination_id",activeGroup).order("created_at",{ascending:false}).limit(50),
  db.from("heirs_groups").select("id,name,description,is_announcement_only").eq("id",activeGroup).maybeSingle()
 ]);
 if(group){$("#tc-group-chat-title").textContent=group.name;$("#tc-group-description").textContent=group.description||"A place to connect, encourage and grow together.";$("#tc-group-about-copy").textContent=group.description||"A THOCI Connect community group.";$("#tc-group-composer-wrap").dataset.announcementOnly=group.is_announcement_only?"true":"false";$("#tc-group-composer-wrap").hidden=!!group.is_announcement_only;$("#tc-group-message-form").hidden=!!group.is_announcement_only;}
 $("#tc-group-chat-log").innerHTML=error?esc(error.message):(data||[]).map(m=>'<div class="tc-bubble '+(m.sender_id===user.id?"mine":"")+'"><b>'+esc(m.sender?.display_name||"Member")+'</b><br>'+esc(m.body||"")+'<small class="tc-muted"> '+new Date(m.created_at).toLocaleTimeString()+'</small></div>').join("")||'<p class="tc-muted">No chat messages yet. Start the conversation.</p>';
 $("#tc-group-wall").innerHTML=shareError?'<p class="tc-muted">Group posts could not be loaded: '+esc(shareError.message)+'</p>':(shares||[]).map(s=>{const p=s.source||{},author=p.author?.display_name||"THOCI Member",avatar=profileMediaUrl(p.author?.avatar_url);const media=p.media_url?(p.media_type==="video"?'<video class="tc-post-media" controls playsinline src="'+esc(p.media_url)+'"></video>':'<img class="tc-post-media" src="'+esc(p.media_url)+'" alt="Group post media">'):"";const ownerTools=p.author_id===user.id?'<div class="tc-post-owner-actions"><button type="button" data-group-edit-post="'+p.id+'">Edit</button><button type="button" data-group-delete-post="'+p.id+'">Delete</button></div>':'';return '<article class="tc-card tc-group-post">'+ownerTools+'<div class="tc-post-head">'+personAvatar(p.author_id,author,p.author?.avatar_url)+'<div><button type="button" class="tc-open-profile" data-open-profile="'+p.author_id+'">'+esc(author)+'</button><small>'+new Date(s.created_at).toLocaleString()+'</small></div></div>'+(s.caption?'<p>'+esc(s.caption)+'</p>':'')+(p.body?'<div class="tc-post-body">'+esc(p.body)+'</div>':'')+media+'</article>';}).join("")||'<div class="tc-card tc-muted">Welcome! Be the first to share a post with this group.</div>';
}
$("#tc-groups-list").addEventListener("click",async e=>{
 const join=e.target.closest("[data-join-group]"),open=e.target.closest("[data-open-group]"),leave=e.target.closest("[data-leave-group]");
 if(leave){if(!confirm("Leave this THOCI group?"))return;leave.disabled=true;const {error}=await db.from("heirs_group_members").delete().eq("group_id",leave.dataset.leaveGroup).eq("user_id",user.id);if(error){alert("Could not leave group: "+error.message);leave.disabled=false;}else{if(activeGroup===leave.dataset.leaveGroup){activeGroup=null;$("#tc-group-chat").hidden=true;}await loadGroups();}return;}
 if(join){join.disabled=true;const groupId=join.dataset.joinGroup;const {error}=await db.from("heirs_group_members").insert({group_id:groupId,user_id:user.id});if(error&&error.code!=="23505"){alert("Could not join group: "+error.message);join.disabled=false;return;}await loadGroups();const openButton=$('#tc-groups-list [data-open-group="'+groupId+'"]');if(openButton){activeGroup=groupId;$("#tc-group-chat").hidden=false;await loadGroupChat();$("#tc-group-chat").scrollIntoView({behavior:"smooth",block:"start"});}return;}
 if(open){activeGroup=open.dataset.openGroup;$("#tc-group-chat").hidden=false;$("#tc-group-chat-title").textContent=open.dataset.groupName||"THOCI Group";$("#tc-group-description").textContent=open.dataset.groupDescription||"A place to connect, encourage and grow together.";$("#tc-group-chat").scrollIntoView({behavior:"smooth",block:"start"});await loadGroupChat();}
});
$("#tc-group-wall").addEventListener("click",async e=>{const del=e.target.closest("[data-group-delete-post]");if(del){if(!confirm("Delete your post?"))return;del.disabled=true;const {error}=await db.from("heirs_connect_posts").delete().eq("id",del.dataset.groupDeletePost).eq("author_id",user.id);if(error){alert(error.message);del.disabled=false;}else await loadGroupChat();return;}const edit=e.target.closest("[data-group-edit-post]");if(edit){const card=edit.closest("article"),old=card.querySelector(".tc-post-body")?.textContent||"",next=prompt("Edit your group post:",old);if(next===null)return;const body=next.trim();if(!body&&!card.querySelector(".tc-post-media")){alert("A post must contain text or media.");return;}edit.disabled=true;const {error}=await db.from("heirs_connect_posts").update({body:body||null,updated_at:new Date().toISOString()}).eq("id",edit.dataset.groupEditPost).eq("author_id",user.id);if(error){alert(error.message);edit.disabled=false;}else await loadGroupChat();}});
async function loadGroupMembers(){if(!activeGroup)return;const host=$("#tc-group-members");if(!host)return;host.hidden=false;host.innerHTML='<p class="tc-muted">Loading members…</p>';const {data,error}=await db.from("heirs_group_members").select("user_id,member_role,joined_at").eq("group_id",activeGroup).order("joined_at",{ascending:true});if(error){host.textContent=error.message;return;}const ids=(data||[]).map(m=>m.user_id);if(!ids.length){host.textContent="No members yet.";return;}const {data:profiles, error:profileError}=await db.from("heirs_profiles").select("user_id,display_name,avatar_url").in("user_id",ids);if(profileError){host.textContent=profileError.message;return;}const byId=new Map((profiles||[]).map(p=>[p.user_id,p]));host.innerHTML=(data||[]).map(m=>{const p=byId.get(m.user_id)||{},name=p.display_name||"THOCI Member";return '<div class="tc-card tc-person">'+personAvatar(m.user_id,name,p.avatar_url)+'<div><button type="button" class="tc-open-profile" data-open-profile="'+m.user_id+'">'+esc(name)+'</button><div class="tc-muted">'+esc(m.member_role||"member")+'</div></div></div>';}).join("");}
$("#tc-group-chat").addEventListener("click",e=>{const tab=e.target.closest("[data-group-tab]");if(!tab)return;const view=tab.dataset.groupTab;$("#tc-group-wall").hidden=view!=="discussion";$("#tc-group-members").hidden=view!=="members";$("#tc-group-about").hidden=view!=="about";$("#tc-group-composer-wrap").hidden=view!=="discussion"||$("#tc-group-composer-wrap").dataset.announcementOnly==="true";$("#tc-group-chat-thread").hidden=view!=="discussion";$("[data-group-tab]").forEach(b=>b.classList.toggle("active",b===tab));if(view==="members")loadGroupMembers();});
$("#tc-group-post-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!activeGroup){alert("Open a group first.");return;}
 const form=e.currentTarget,f=new FormData(form),btn=form.querySelector('button[type="submit"]');btn.disabled=true;
 try{
  const file=f.get("media_file"),uploaded=await uploadMedia(file,"posts"),body=String(f.get("body")||"").trim(),mediaUrl=uploaded||null,mediaType=uploaded?(file.type.startsWith("video/")?"video":"image"):null;
  if(!body&&!mediaUrl)throw new Error("Write a message or attach a photo/video.");
  const {data:post,error}=await db.from("heirs_connect_posts").insert({author_id:user.id,body:body||null,media_url:mediaUrl,media_type:mediaType,visibility:"public"}).select("id").single();
  if(error)throw error;
  const {error:shareError}=await db.from("heirs_connect_post_shares").insert({source_post_id:post.id,shared_by:user.id,destination_type:"group",destination_id:activeGroup});
  if(shareError)throw shareError;
  form.reset();await loadGroupChat();
 }catch(err){alert("Group post failed: "+err.message);}finally{btn.disabled=false;}
});
$("#tc-group-message-form").addEventListener("submit",async e=>{e.preventDefault();if(!activeGroup)return;const form=e.currentTarget,body=String(new FormData(form).get("body")||"").trim();if(!body)return;const btn=form.querySelector('button[type="submit"]');btn.disabled=true;const {error}=await db.from("heirs_messages").insert({group_id:activeGroup,sender_id:user.id,message_type:"text",body});if(error)alert("Group message failed: "+error.message);else{form.reset();await loadGroupChat();}btn.disabled=false;});

$("#tc-page-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget),name=f.get("name"),slug=name.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+Math.random().toString(36).slice(2,6);const {data,error}=await db.from("heirs_connect_pages").insert({name,slug,category:f.get("category")||"Ministry",description:f.get("description")||null,created_by:user.id}).select().single();if(error)alert(error.message);else{e.currentTarget.reset();loadPages();}});
$("#tc-pages-list").addEventListener("click",async e=>{const b=e.target.closest("[data-follow-page]");if(!b)return;b.disabled=true;try{const q=b.dataset.following==="true"?db.from("heirs_connect_page_follows").delete().eq("page_id",b.dataset.followPage).eq("user_id",user.id):db.from("heirs_connect_page_follows").insert({page_id:b.dataset.followPage,user_id:user.id});const {error}=await q;if(error)throw error;await loadPages();}catch(err){alert("Page follow update failed: "+err.message);}finally{b.disabled=false;}});
$("#tc-pages-list").addEventListener("submit",async e=>{const form=e.target.closest("[data-page-post]");if(!form)return;e.preventDefault();const f=new FormData(form),btn=form.querySelector("button[type=submit]");btn.disabled=true;try{const file=f.get("media_file"),mediaUrl=await uploadMedia(file,"pages"),body=String(f.get("body")||"").trim();if(!body&&!mediaUrl)throw new Error("Write an update or attach media.");const mediaType=mediaUrl?(file&&file.name?(file.type.startsWith("video/")?"video":"image"):null):null;const {error}=await db.from("heirs_connect_page_posts").insert({page_id:form.dataset.pagePost,author_id:user.id,body:body||null,media_url:mediaUrl,media_type:mediaType});if(error)throw error;form.reset();await loadPages();}catch(err){alert("Page update failed: "+err.message);}finally{btn.disabled=false;}});
async function loadPages(){
 const [{data,error},{data:followed},{data:admins},{data:posts,error:postError},{data:shares,error:shareError}]=await Promise.all([
  db.from("heirs_connect_pages").select("*").order("created_at",{ascending:false}).limit(100),
  db.from("heirs_connect_page_follows").select("page_id").eq("user_id",user.id),
  db.from("heirs_connect_page_admins").select("page_id,admin_role").eq("user_id",user.id),
  db.from("heirs_connect_page_posts").select("id,page_id,author_id,body,media_url,media_type,created_at,author:heirs_profiles!heirs_connect_page_posts_author_id_fkey(display_name)").order("created_at",{ascending:false}).limit(100),
  db.from("heirs_connect_post_shares").select("id,destination_id,caption,created_at,source:heirs_connect_posts!heirs_connect_post_shares_source_post_id_fkey(body,media_url,media_type,author:heirs_profiles!heirs_connect_posts_author_id_fkey(display_name))").eq("destination_type","page").order("created_at",{ascending:false}).limit(100)
 ]);
 const follows=new Set((followed||[]).map(x=>x.page_id)),adminPages=new Set((admins||[]).filter(x=>["owner","admin","editor"].includes(x.admin_role)).map(x=>x.page_id)),byPage={},sharesByPage={};
 (posts||[]).forEach(post=>(byPage[post.page_id]??=[]).push(post));
 (shares||[]).forEach(post=>(sharesByPage[post.destination_id]??=[]).push(post));
 $("#tc-pages-list").innerHTML=error?esc(error.message):postError?esc(postError.message):shareError?esc(shareError.message):(data||[]).map(p=>{
  const pagePosts=(byPage[p.id]||[]).map(post=>'<div class="tc-page-post"><b>'+esc(post.author?.display_name||"THOCI Member")+'</b><small>'+new Date(post.created_at).toLocaleString()+'</small>'+(post.body?'<p>'+esc(post.body)+'</p>':'')+(post.media_url?(post.media_type==="video"?'<video class="tc-post-media" controls playsinline src="'+esc(post.media_url)+'"></video>':'<img class="tc-post-media" src="'+esc(post.media_url)+'" alt="Page update media">'):'')+'</div>').join("");
  const sharedPosts=(sharesByPage[p.id]||[]).map(s=>'<div class="tc-page-post tc-shared-destination"><b>↗ Shared post</b><small>'+new Date(s.created_at).toLocaleString()+'</small>'+(s.caption?'<p>'+esc(s.caption)+'</p>':'')+'<small class="tc-muted">Original post by '+esc(s.source?.author?.display_name||"THOCI Member")+'</small>'+(s.source?.body?'<p>'+esc(s.source.body)+'</p>':'')+(s.source?.media_url?(s.source.media_type==="video"?'<video class="tc-post-media" controls playsinline src="'+esc(s.source.media_url)+'"></video>':'<img class="tc-post-media" src="'+esc(s.source.media_url)+'" alt="Shared post media">'):'')+'</div>').join("");
  const publisher=adminPages.has(p.id)?'<form class="tc-page-publish" data-page-post="'+p.id+'"><textarea name="body" rows="2" placeholder="Share an update as this page…"></textarea><input name="media_file" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"><button class="tc-primary" type="submit">Publish page update</button></form>':'';
  return '<article class="tc-card"><span class="tc-eyebrow">'+esc(p.category)+'</span><h3>'+esc(p.name)+'</h3><p class="tc-muted">'+esc(p.description||"")+'</p>'+(p.is_verified?'<b>✓ Verified THOCI page</b>':'')+'<button class="tc-secondary" data-follow-page="'+p.id+'" data-following="'+(follows.has(p.id)?'true':'false')+'">'+(follows.has(p.id)?'Following · Unfollow':'Follow page')+'</button>'+publisher+'<div class="tc-page-posts">'+(pagePosts+sharedPosts||'<p class="tc-muted">No page updates yet.</p>')+'</div></article>';
 }).join("")||'<p class="tc-muted">Create a page for your ministry, department or organisation.</p>';
}
async function loadProfile(){const {data,error}=await db.from("heirs_profiles").select("*").eq("user_id",user.id).single();if(error){$("#tc-profile-card").textContent=error.message;return;}profile=data;const pf=$("#tc-profile-edit");pf.elements.display_name.value=data.display_name||"";pf.elements.bio.value=data.bio||"";pf.elements.website_url.value=data.website_url||"";pf.elements.whatsapp_number.value=data.whatsapp_number||"";pf.elements.city.value=data.city||"";pf.elements.country.value=data.country||"";const [leaders,followers,following,posts]=await Promise.all([leadershipMap(),db.from("heirs_connect_follows").select("follower_id",{count:"exact",head:true}).eq("followed_id",user.id),db.from("heirs_connect_follows").select("followed_id",{count:"exact",head:true}).eq("follower_id",user.id),db.from("heirs_connect_posts").select("id",{count:"exact",head:true}).eq("author_id",user.id)]);const role=leaders.get(user.id);const cover=profileMediaUrl(data.cover_url)?'<img src="'+esc(profileMediaUrl(data.cover_url))+'" alt="Profile cover photo">' :"";$("#tc-profile-card").innerHTML='<div class="tc-prof-cover">'+cover+'</div><div class="tc-prof-head"><img class="tc-prof-avatar" src="'+esc(profileMediaUrl(data.avatar_url)||"./logo.svg")+'" alt="Profile photo"><h2 class="tc-prof-name">'+esc(data.display_name||"THOCI Member")+'</h2>'+(role?'<div class="tc-prof-role">✦ '+esc(role)+'</div>':'<div class="tc-muted">THOCI Connect Member</div>')+(data.bio?'<p class="tc-prof-bio">'+esc(data.bio)+'</p>':'')+((data.city||data.country)?'<p class="tc-muted">'+esc([data.city,data.country].filter(Boolean).join(", "))+'</p>':'')+(data.website_url?'<p><a href="'+esc(data.website_url)+'" target="_blank" rel="noopener noreferrer">'+esc(data.website_url)+'</a></p>':'')+whatsappProfileLink(data.whatsapp_number)+'<div class="tc-prof-stats"><span><b>'+(posts.count||0)+'</b> Posts</span><span><b>'+(followers.count||0)+'</b> Followers</span><span><b>'+(following.count||0)+'</b> Following</span><span>THOCI ID <b>'+esc(data.thoci_connect_membership_number||data.membership_number||"Pending")+'</b></span></div><p class="tc-muted">Member since '+new Date(data.created_at).toLocaleDateString()+' • Membership: '+esc(data.membership_status||"Active")+'</p></div>';}


async function openMemberProfile(memberId){
 const modalId="tc-member-profile-modal";
 let modal=document.getElementById(modalId);
 if(!modal){modal=document.createElement("div");modal.id=modalId;modal.className="tc-profile-modal";modal.innerHTML='<div class="tc-profile-dialog" role="dialog" aria-modal="true" aria-label="Member profile"><button type="button" class="tc-profile-close" aria-label="Close profile">×</button><div id="tc-member-profile-content"><p class="tc-muted">Loading profile…</p></div></div>';document.body.appendChild(modal);modal.addEventListener("click",e=>{if(e.target===modal||e.target.closest(".tc-profile-close"))modal.hidden=true;});
  modal.addEventListener("submit",async e=>{
   const form=e.target.closest("#tc-leadership-edit-member");if(!form)return;e.preventDefault();
   const btn=form.querySelector('button[type="submit"]'),notice=form.querySelector("[data-admin-edit-status]"),fields=new FormData(form);
   btn.disabled=true;notice.textContent="Saving member profile and leadership appointment…";
   try{
    const {error}=await db.rpc("thoci_admin_update_connect_member_profile",{
     p_user_id:form.dataset.memberId,p_display_name:String(fields.get("display_name")||"").trim(),
     p_bio:String(fields.get("bio")||""),p_city:String(fields.get("city")||""),p_country:String(fields.get("country")||""),
     p_department:String(fields.get("department")||""),p_website_url:String(fields.get("website_url")||""),
     p_office_title:String(fields.get("office_title")||""),p_hierarchy_level:String(fields.get("hierarchy_level")||"International"),
     p_jurisdiction:String(fields.get("jurisdiction")||"")
    });
    if(error)throw error;
    notice.textContent="Saved. The member profile and leadership title have been updated.";
    await openMemberProfile(form.dataset.memberId);
    loadSuggestedPeople("#tc-suggested-people",8);
    if(currentView==="friends")loadSuggestedPeople("#tc-friend-suggestions",20);
   }catch(err){notice.textContent="Could not save: "+err.message;}
   finally{btn.disabled=false;}
  });}
 modal.hidden=false;const host=modal.querySelector("#tc-member-profile-content");host.innerHTML='<p class="tc-muted">Loading profile…</p>';
 try{
  const [{data,error},leaders]=await Promise.all([db.from("heirs_profiles").select("*").eq("user_id",memberId).single(),leadershipMap()]);
  if(error)throw error;
  const [followers,following,posts]=await Promise.all([db.from("heirs_connect_follows").select("follower_id",{count:"exact",head:true}).eq("followed_id",memberId),db.from("heirs_connect_follows").select("followed_id",{count:"exact",head:true}).eq("follower_id",memberId),db.from("heirs_connect_posts").select("id,body,media_url,media_type,created_at").eq("author_id",memberId).order("created_at",{ascending:false}).limit(6)]);
  const role=leaders.get(memberId),coverUrl=profileMediaUrl(data.cover_url),cover=coverUrl?'<img src="'+esc(coverUrl)+'" alt="Cover photo">':"",avatar=profileMediaUrl(data.avatar_url)||"./logo.svg";
  let appointment=null;
  if(profile?.role==="general_overseer"){
   const {data:activeAppointment}=await db.from("heirs_leadership_appointments").select("office_title,hierarchy_level,jurisdiction").eq("user_id",memberId).eq("is_active",true).order("appointed_at",{ascending:false}).limit(1).maybeSingle();
   appointment=activeAppointment;
  }
  const recent=(posts.data||[]).map(p=>'<article class="tc-profile-recent">'+(p.body?'<p>'+esc(p.body)+'</p>':'')+(p.media_url?(p.media_type==="video"?'<video controls playsinline src="'+esc(p.media_url)+'"></video>':'<img src="'+esc(p.media_url)+'" alt="Member post">'):'')+'<small>'+new Date(p.created_at).toLocaleString()+'</small></article>').join("");
  const adminEditor=profile?.role==="general_overseer"?'<form id="tc-leadership-edit-member" class="tc-card tc-form" data-member-id="'+esc(memberId)+'" style="margin-top:18px;text-align:left"><span class="tc-eyebrow">HEIR GENERAL ACCESS</span><h3>Edit member profile & appoint title</h3><label>Display name<input name="display_name" maxlength="100" required value="'+esc(data.display_name||"")+'"></label><label>Bio<textarea name="bio" rows="3" maxlength="500">'+esc(data.bio||"")+'</textarea></label><div class="tc-profile-fields"><label>City<input name="city" maxlength="100" value="'+esc(data.city||"")+'"></label><label>Country<input name="country" maxlength="100" value="'+esc(data.country||"")+'"></label><label>Department<input name="department" maxlength="100" value="'+esc(data.department||"")+'"></label><label>Website<input name="website_url" type="url" maxlength="250" value="'+esc(data.website_url||"")+'"></label></div><hr><h4>Leadership appointment</h4><p class="tc-note">Leave the title blank if this member should not hold an official THOCI leadership title.</p><label>Official title<input name="office_title" maxlength="120" value="'+esc(appointment?.office_title||role?.split(" • ")[0]||"")+'" placeholder="e.g. Regional Overseer"></label><label>Leadership level<select name="hierarchy_level"><option '+((appointment?.hierarchy_level||"International")==="International"?"selected":"")+' value="International">International</option><option '+(appointment?.hierarchy_level==="National"?"selected":"")+' value="National">National</option><option '+(appointment?.hierarchy_level==="Regional"?"selected":"")+' value="Regional">Regional</option><option '+(appointment?.hierarchy_level==="Local"?"selected":"")+' value="Local">Local</option><option '+(appointment?.hierarchy_level==="Department"?"selected":"")+' value="Department">Department</option></select></label><label>Jurisdiction / location<input name="jurisdiction" maxlength="160" value="'+esc(appointment?.jurisdiction||"")+'" placeholder="e.g. Lagos State, Nigeria • THOCI"></label><button class="tc-primary" type="submit">Save member profile & title</button><div class="tc-status" data-admin-edit-status aria-live="polite"></div></form>':"";
  host.innerHTML='<div class="tc-prof-cover">'+cover+'</div><div class="tc-prof-head"><img class="tc-prof-avatar" src="'+esc(avatar)+'" alt="Profile photo"><h2 class="tc-prof-name">'+esc(data.display_name||"THOCI Member")+'</h2>'+(role?'<div class="tc-prof-role">✦ '+esc(role)+'</div>':'<div class="tc-muted">THOCI Connect Member</div>')+(data.bio?'<p class="tc-prof-bio">'+esc(data.bio)+'</p>':'')+((data.city||data.country)?'<p class="tc-muted">'+esc([data.city,data.country].filter(Boolean).join(", "))+'</p>':'')+(data.website_url?'<p><a href="'+esc(data.website_url)+'" target="_blank" rel="noopener noreferrer">'+esc(data.website_url)+'</a></p>':'')+whatsappProfileLink(data.whatsapp_number)+'<div class="tc-prof-stats"><span><b>'+(posts.data?.length||0)+'</b> Recent posts</span><span><b>'+(followers.count||0)+'</b> Followers</span><span><b>'+(following.count||0)+'</b> Following</span></div></div>'+adminEditor+'<h3 class="tc-subtitle">Recent activity</h3>'+(recent||'<p class="tc-muted">No posts shared yet.</p>');

 }catch(err){host.innerHTML='<p class="tc-status">'+esc(err.message)+'</p>';}
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-open-profile]");if(!b)return;const memberId=b.getAttribute("data-open-profile");if(!memberId)return;e.preventDefault();e.stopPropagation();openMemberProfile(memberId);},true);

function installPasswordVisibilityToggles(){
 document.querySelectorAll('#tc-auth input[type="password"]').forEach(input=>{
  if(input.dataset.visibilityReady)return;input.dataset.visibilityReady="1";
  const wrap=document.createElement("span");wrap.className="tc-password-wrap";
  input.parentNode.insertBefore(wrap,input);wrap.appendChild(input);
  const button=document.createElement("button");button.type="button";button.className="tc-password-toggle";button.textContent="Show";button.setAttribute("aria-label","Show password");
  button.addEventListener("click",()=>{const reveal=input.type==="password";input.type=reveal?"text":"password";button.textContent=reveal?"Hide":"Show";button.setAttribute("aria-label",reveal?"Hide password":"Show password");});
  wrap.appendChild(button);
 });
}
installPasswordVisibilityToggles();
function ensureNotificationBadgeElements(){
 const desktop=$(".tc-nav[data-view='notifications']");
 const mobile=$(".tc-mobile-actions [data-mobile-view='notifications']");
 if(desktop&&!$("#tc-notifications-badge")){const badge=document.createElement("span");badge.id="tc-notifications-badge";badge.style.cssText="display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;margin-left:7px;border-radius:99px;background:#d43b3b;color:#fff;font-size:11px;font-weight:800;padding:0 5px";badge.hidden=true;desktop.appendChild(badge);}
 if(mobile&&!$("#tc-mobile-notifications-badge")){const badge=document.createElement("span");badge.id="tc-mobile-notifications-badge";badge.style.cssText="position:absolute;transform:translate(10px,-9px);min-width:16px;height:16px;border-radius:99px;background:#d43b3b;color:#fff;font-size:10px;font-weight:800;padding:1px 4px";badge.hidden=true;mobile.style.position="relative";mobile.appendChild(badge);}
}
function updateNotificationBadges(count){
 const value=Number(count)||0;
 ["#tc-notifications-badge","#tc-mobile-notifications-badge"].forEach(sel=>{const el=$(sel);if(el){el.textContent=value>99?"99+":String(value);el.hidden=value<1;}});
 $$(".tc-nav[data-view='notifications'],[data-mobile-view='notifications']").forEach(el=>el.setAttribute("aria-label",value?("Notifications, "+value+" unread"):"Notifications"));
}
async function refreshNotificationBadges(){
 if(!user)return;
 const {count,error}=await db.from("heirs_connect_notifications").select("id",{count:"exact",head:true}).eq("user_id",user.id).is("read_at",null);
 if(!error)updateNotificationBadges(count||0);
}
function showFriendRequestAlert(requestId,requesterName){
 let toast=$("#tc-friend-request-toast");
 if(!toast){toast=document.createElement("div");toast.id="tc-friend-request-toast";toast.setAttribute("role","alert");toast.setAttribute("aria-live","assertive");toast.style.cssText="position:fixed;z-index:9999;top:16px;right:16px;left:16px;max-width:430px;margin-left:auto;background:#071b49;color:#fff;padding:16px;border-radius:14px;box-shadow:0 12px 34px #0005;display:flex;gap:12px;align-items:center;justify-content:space-between;font-weight:600";document.body.appendChild(toast);}
 toast.innerHTML='<span>👥 '+esc(requesterName)+' sent you a friend request.</span><button type="button" data-review-friend-request="'+esc(requestId)+'" style="background:#e5b94f;color:#071b49;border:0;border-radius:8px;padding:9px 12px;font-weight:800;white-space:nowrap">Review request</button><button type="button" aria-label="Dismiss notification" data-dismiss-friend-toast style="background:transparent;color:#fff;border:0;font-size:20px">×</button>';
 clearTimeout(toast._timer);toast._timer=setTimeout(()=>toast.remove(),12000);
}
async function loadNotifications(){
 const host=$("#tc-notifications-list");if(!host)return;
 const {data,error}=await db.from("heirs_connect_notifications").select("id,message,notification_type,entity_id,created_at,read_at,actor:heirs_profiles!heirs_connect_notifications_actor_id_fkey(display_name)").eq("user_id",user.id).order("created_at",{ascending:false}).limit(60);
 if(error){host.textContent=error.message;return;}
 host.innerHTML=(data||[]).map(n=>'<article class="tc-card tc-person" style="'+(n.read_at?'opacity:.68':'border-left:4px solid #d8ad4b')+'"><div class="tc-avatar">'+esc(initials(n.actor?.display_name||"THOCI"))+'</div><div><b>'+esc(n.actor?.display_name||"THOCI Connect")+'</b><p style="margin:3px 0">'+esc(n.message)+'</p><small class="tc-muted">'+new Date(n.created_at).toLocaleString()+'</small></div>'+(n.notification_type==="friend_request"&&!n.read_at?'<button class="tc-primary" data-review-friend-request="'+esc(n.entity_id||"")+'">Accept / Review</button>':'')+(n.read_at?'':'<button class="tc-secondary" data-read-notice="'+n.id+'">Mark read</button>')+'</article>').join("")||'<p class="tc-muted">You are all caught up. New activity will appear here.</p>';
 await refreshNotificationBadges();
}
$("#tc-notifications-refresh")?.addEventListener("click",loadNotifications);
$("#tc-notifications-list")?.addEventListener("click",async e=>{
 const review=e.target.closest("[data-review-friend-request]");
 if(review){const id=review.dataset.reviewFriendRequest;await db.from("heirs_connect_notifications").update({read_at:new Date().toISOString()}).eq("entity_id",id).eq("user_id",user.id);switchView("friends");return;}
 const b=e.target.closest("[data-read-notice]");if(!b)return;
 const {error}=await db.from("heirs_connect_notifications").update({read_at:new Date().toISOString()}).eq("id",b.dataset.readNotice).eq("user_id",user.id);
 if(error)alert(error.message);else loadNotifications();
});
document.addEventListener("click",async e=>{
 const review=e.target.closest("#tc-friend-request-toast [data-review-friend-request]");
 if(review){const id=review.dataset.reviewFriendRequest;await db.from("heirs_connect_notifications").update({read_at:new Date().toISOString()}).eq("entity_id",id).eq("user_id",user.id);$("#tc-friend-request-toast")?.remove();switchView("friends");}
 if(e.target.closest("[data-dismiss-friend-toast]"))$("#tc-friend-request-toast")?.remove();
});
async function connectLiveRoom(roomName,role,sessionId){
 status("#tc-live-status",role==="publisher"?"Preparing your live broadcast…":"Connecting to the live broadcast…");
 const {data,error}=await db.functions.invoke("thoci-connect-livekit-token",{body:{room_name:roomName,role}});
 if(error)throw error;if(data?.error)throw new Error(data.error);
 const {Room,RoomEvent}=await import("https://esm.sh/livekit-client@2.15.6?bundle");
 liveRoom=new Room({adaptiveStream:true,dynacast:true});liveRole=role;liveSessionId=sessionId;
 const stage=$("#tc-live-stage");stage.innerHTML="";
 liveRoom.on(RoomEvent.TrackSubscribed,track=>{const el=track.attach();el.className="tc-live-media";stage.appendChild(el);});
 liveRoom.on(RoomEvent.TrackUnsubscribed,track=>track.detach().forEach(el=>el.remove()));
 await liveRoom.connect(data.serverUrl,data.token);
 if(role==="publisher"){
  await liveRoom.localParticipant.enableCameraAndMicrophone();
  for(const pub of liveRoom.localParticipant.videoTrackPublications.values()){if(pub.track){const el=pub.track.attach();el.className="tc-live-media";stage.appendChild(el);}}
  const {error:updateError}=await db.from("heirs_connect_live_sessions").update({status:"live",started_at:new Date().toISOString()}).eq("id",sessionId);
  if(updateError)throw updateError;$("#tc-live-stop").hidden=false;status("#tc-live-status","You are live on THOCI Connect.",true);
 }else{
  for(const participant of liveRoom.remoteParticipants.values()){for(const pub of participant.trackPublications.values()){if(pub.track){const el=pub.track.attach();el.className="tc-live-media";stage.appendChild(el);}}}
  $("#tc-live-stop").hidden=false;status("#tc-live-status","Connected to THOCI Connect Live.",true);
 }
}
$("#tc-live-form").addEventListener("submit",async e=>{
 e.preventDefault();const title=new FormData(e.currentTarget).get("title"),roomName="connect-"+crypto.randomUUID();
 try{const {data,error}=await db.from("heirs_connect_live_sessions").insert({host_id:user.id,title,room_name:roomName,status:"scheduled"}).select("id").single();if(error)throw error;await connectLiveRoom(roomName,"publisher",data.id);e.currentTarget.reset();loadLive();}
 catch(err){status("#tc-live-status",err.message);if(liveSessionId)await db.from("heirs_connect_live_sessions").update({status:"ended",ended_at:new Date().toISOString()}).eq("id",liveSessionId);}
});
$("#tc-live-stop").addEventListener("click",async()=>{
 if(liveRoom){await liveRoom.disconnect();liveRoom=null;}
 if(liveRole==="publisher"&&liveSessionId)await db.from("heirs_connect_live_sessions").update({status:"ended",ended_at:new Date().toISOString()}).eq("id",liveSessionId);
 liveSessionId=null;liveRole=null;$("#tc-live-stop").hidden=true;$("#tc-live-stage").innerHTML='<p class="tc-muted">You have left the live session.</p>';status("#tc-live-status","Live session ended.",true);loadLive();
});

function previewProfileUpload(inputId,previewId){
 const input=$("#"+inputId),preview=$("#"+previewId);if(!input||!preview)return;
 input.addEventListener("change",()=>{
  const file=input.files&&input.files[0];if(!file){preview.textContent="No new picture selected";return;}
  if(!["image/jpeg","image/png","image/webp","image/gif"].includes(file.type)){preview.textContent="Please choose a JPG, PNG, WEBP or GIF picture.";input.value="";return;}
  if(file.size>25*1024*1024){preview.textContent="Image must be 25 MB or smaller.";input.value="";return;}
  const old=preview.querySelector("img");if(old)URL.revokeObjectURL(old.src);
  const img=document.createElement("img");img.src=URL.createObjectURL(file);img.alt="Selected image preview";
  preview.replaceChildren(img,document.createTextNode("Ready to upload: "+file.name+" • "+Math.round(file.size/1024)+" KB"));
 });
}
previewProfileUpload("tc-profile-edit-avatar-file","tc-avatar-preview");
previewProfileUpload("tc-profile-edit-cover-file","tc-cover-preview");
$("#tc-profile-edit").addEventListener("submit",async e=>{
 e.preventDefault();const form=e.currentTarget,f=new FormData(form),btn=form.querySelector('button[type="submit"]');
 if(!user){status("#tc-profile-status","Your secure session has expired. Please sign in again.");return;}
 btn.disabled=true;
 try{
  const avatarFile=form.querySelector('[name="avatar_file"]').files?.[0]||null;
  const coverFile=form.querySelector('[name="cover_file"]').files?.[0]||null;
  const uploaded=avatarFile?await uploadMedia(avatarFile,"avatars"):null;
  const coverUploaded=coverFile?await uploadMedia(coverFile,"covers"):null;
  const avatarUrl=uploaded||profileMediaUrl(profile?.avatar_url)||null;
  const coverUrl=coverUploaded||profileMediaUrl(profile?.cover_url)||null;
  status("#tc-profile-status","Saving your profile…");
  const {data,error}=await db.from("heirs_profiles").update({display_name:f.get("display_name"),avatar_url:avatarUrl,cover_url:coverUrl,bio:String(f.get("bio")||"").trim()||null,website_url:String(f.get("website_url")||"").trim()||null,whatsapp_number:String(f.get("whatsapp_number")||"").trim()||null,city:f.get("city")||null,country:f.get("country")||null}).eq("user_id",user.id).select().maybeSingle();
  if(error)throw error;if(!data)throw new Error("Your profile was not updated. Please sign in again and retry.");
  profile=data;status("#tc-profile-status",uploaded||coverUploaded?"Photo uploaded and profile updated successfully.":"Profile updated successfully.",true);
  $("#tc-user-name").textContent=f.get("display_name");$("#tc-avatar").textContent=initials(f.get("display_name"));
  await loadProfile();
 }catch(err){status("#tc-profile-status",err?.message||"Upload failed. Please try again.");}
 finally{btn.disabled=false;}
});
async function loadLive(){
 const {data,error}=await db.from("heirs_connect_live_sessions").select("id,title,status,room_name,created_at,host:heirs_profiles!heirs_connect_live_sessions_host_id_fkey(display_name)").eq("status","live").order("created_at",{ascending:false}).limit(30);
 $("#tc-live-sessions").innerHTML=error?esc(error.message):(data||[]).map(s=>'<article class="tc-card"><b>'+esc(s.title)+'</b><p class="tc-muted">'+esc(s.host?.display_name||"THOCI Connect Member")+' • LIVE</p><button class="tc-primary" data-join-live="'+s.id+'" data-room="'+esc(s.room_name)+'">Join live</button></article>').join("")||'<p class="tc-muted">No Connect broadcasts are live right now.</p>';
}
$("#tc-live-sessions").addEventListener("click",async e=>{const b=e.target.closest("[data-join-live]");if(!b)return;try{await connectLiveRoom(b.dataset.room,"viewer",b.dataset.joinLive);}catch(err){status("#tc-live-status",err.message);}});

function setupRealtime(){if(!user||!profile?.connect_enabled)return;if(realtimeChannel&&realtimeUserId===user.id)return;if(realtimeChannel)db.removeChannel(realtimeChannel);realtimeUserId=user.id;realtimeChannel=db.channel("thoci-connect-"+user.id)
 .on("postgres_changes",{event:"*",schema:"public",table:"heirs_connect_notifications",filter:"user_id=eq."+user.id},()=>{refreshNotificationBadges();if(currentView==="notifications")loadNotifications();})
 .on("postgres_changes",{event:"INSERT",schema:"public",table:"heirs_connect_friend_requests",filter:"recipient_id=eq."+user.id},async payload=>{const request=payload.new;if(!request?.id)return;const {data}=await db.from("heirs_profiles").select("display_name").eq("user_id",request.requester_id).maybeSingle();showFriendRequestAlert(request.id,data?.display_name||"A THOCI member");refreshNotificationBadges();if(currentView==="friends")loadRequests();})
 .on("postgres_changes",{event:"*",schema:"public",table:"heirs_connect_messages"},()=>{if(activeChat)loadChat();})
 .on("postgres_changes",{event:"*",schema:"public",table:"heirs_connect_live_sessions"},()=>{if(currentView==="live")loadLive();})
 .on("postgres_changes",{event:"*",schema:"public",table:"heirs_connect_posts"},()=>{if(currentView==="feed")loadFeed();if(currentView==="stories")loadStories();})
 .on("postgres_changes",{event:"*",schema:"public",table:"heirs_connect_comments"},()=>{if(currentView==="feed")loadFeed();})
 .on("postgres_changes",{event:"*",schema:"public",table:"heirs_connect_reactions"},()=>{if(currentView==="feed")loadFeed();})
 .on("postgres_changes",{event:"*",schema:"public",table:"heirs_connect_friend_requests"},()=>{if(currentView==="friends")loadRequests();})
 .on("postgres_changes",{event:"*",schema:"public",table:"heirs_connect_follows"},()=>{if(currentView==="friends")loadRequests();})
 .on("postgres_changes",{event:"*",schema:"public",table:"heirs_connect_page_follows"},()=>{if(currentView==="pages")loadPages();})
 .on("postgres_changes",{event:"*",schema:"public",table:"heirs_connect_stories"},()=>{if(currentView==="stories")loadStories();})
 .on("postgres_changes",{event:"*",schema:"public",table:"heirs_connect_page_posts"},()=>{if(currentView==="pages")loadPages();})
 .subscribe();}
db.auth.onAuthStateChange((event,session)=>{
 if(event==="SIGNED_OUT"){stopThociMediaLiveAlerts();user=null;profile=null;realtimeUserId=null;if(realtimeChannel){db.removeChannel(realtimeChannel);realtimeChannel=null;}show("#tc-auth");}
 else if(session&&event==="SIGNED_IN"){user=session.user;if(user.email_confirmed_at&&new URLSearchParams(location.search).get("email_confirmed")==="1")authNotice("Your email address has been confirmed successfully. Welcome to THOCI Connect!",true);setTimeout(()=>refreshIdentity().catch(e=>{console.error(e);authNotice("Your email is confirmed, but your THOCI membership profile could not be loaded. Please contact THOCI support.",false);}),0);}
 else if(session&&event==="TOKEN_REFRESHED"){user=session.user;/* Keep the current Connect view open during silent token refreshes. */}
});
boot();
})();