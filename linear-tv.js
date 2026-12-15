(()=>{"use strict";
const API="https://jqvwvayrjmwphgpdnrbm.supabase.co/rest/v1/thoci_videos";
const SCHEDULE_API="https://jqvwvayrjmwphgpdnrbm.supabase.co/rest/v1/thoci_broadcast_schedule";
const KEY="sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let channels=[],activeChannel=null,index=0,items=[],scheduledItemId=null,scheduledQueueLoop=false,scheduleTimer=null,scheduledFallbackTimer=null,youtubePlayer=null,youtubeApiPromise=null,completedScheduledIds=new Set();
const TV_STATE_KEY="thoci_tv_resume_v1";
let restoreState=null;
function readTvState(){try{return JSON.parse(localStorage.getItem(TV_STATE_KEY)||"null")}catch(_){return null}}
function saveTvState(media){
 try{
  if(!activeChannel||!items[index])return;
  localStorage.setItem(TV_STATE_KEY,JSON.stringify({
   channel:activeChannel.name,index,title:items[index].title,mediaUrl:items[index].media_url,
   position:media&&Number.isFinite(media.currentTime)?media.currentTime:0,
   wasPlaying:media?!media.paused:true,updatedAt:Date.now()
  }));
 }catch(_){}
}
function source(url){
 try{const u=new URL(url);if(/\.m3u8$/i.test(u.pathname))return{kind:"hls",url};if(/\.m4a$|\.mp3$|\.aac$|\.ogg$|\.wav$/i.test(u.pathname))return{kind:"audio",url};if(/\.mp4$|\.webm$|\.m4v$|\.mov$/i.test(u.pathname))return{kind:"video",url};if(u.hostname.includes("youtube.com")||u.hostname==="youtu.be"){const list=u.searchParams.get("list");if(list)return{kind:"youtube_playlist",list};let id=u.hostname==="youtu.be"?u.pathname.slice(1):u.searchParams.get("v");if(!id&&u.pathname.includes("/embed/"))id=u.pathname.split("/embed/")[1];return id?{kind:"youtube",id}:null}if(u.hostname.includes("tiktok.com")){const m=u.pathname.match(/video\/(\d+)/);return m?{kind:"tiktok",id:m[1]}:null}return null}catch{return null}
}
function status(msg,bad=false){const el=$("thociChannelStatus");if(el){el.textContent=msg;el.style.background=bad?"#fff0ef":"#eaf5ee";el.style.color=bad?"#9d2424":"#17643a"}}
function ensureYoutubeApi(){
 if(window.YT?.Player)return Promise.resolve();
 if(!youtubeApiPromise)youtubeApiPromise=new Promise((resolve,reject)=>{
  const prior=window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady=()=>{if(typeof prior==="function")prior();resolve();};
  const script=document.createElement("script");script.src="https://www.youtube.com/iframe_api";script.onerror=reject;document.head.appendChild(script);
 });
 return youtubeApiPromise;
}
function advanceAfterEnd(){if(scheduledItemId&&scheduledQueueLoop&&items.length){play((index+1)%items.length);return;}if(scheduledItemId){completedScheduledIds.add(scheduledItemId);scheduledItemId=null;scheduledQueueLoop=false;if(channels.length){status("Scheduled programme finished. Returning to the continuous THOCI TV channel playlist.");selectChannel(0);}else{status("Scheduled programme finished. No further published programmes are available.");}return;}play(index+1)}
// Official Damilola Mike-Bamiloye / Mount Zion Films uploads playlist, embedded directly from the creator's YouTube channel.
const CURATED=[{id:"mount-zion-films-official",title:"Mount Zion Films • Official Movies & Drama",speaker:"MOUNT ZION FILMS",media_url:"https://www.youtube.com/playlist?list=UUGyPHwlkRV_Ai7aLRXpXJow",playlist_category:"Christian Movie Channel Nigeria"}];
function buildChannels(rows){
 const map=new Map();
 rows.forEach(v=>{
  let cat=(v.playlist_category||"THOCI General").trim();
  if(/yoruba christian films|christian channel yoruba/i.test(cat))cat="Christian Movie Channel Nigeria";
  if(!map.has(cat))map.set(cat,[]);
  map.get(cat).push(v);
 });
 const movieChannel=map.get("Christian Movie Channel Nigeria")||[];
 const known=new Set(movieChannel.map(v=>v.media_url));
 CURATED.forEach(v=>{if(!known.has(v.media_url))movieChannel.push(v);});
 map.set("Christian Movie Channel Nigeria",movieChannel);
 const advert=rows.find(v=>/Apostle Professor Judah One Welcomes You/i.test(v.title||"")&&source(v.media_url)?.kind==="video");
 const mainContent=rows.filter(v=>!advert||v.id!==advert.id);
 const mainPlaylist=mainContent.flatMap(v=>advert?[v,advert]:[v]);
 const categoryChannels=[...map.entries()].filter(([name])=>!/(^movies?$|christian films|christian movie|movie channel|film channel)/i.test(name)).map(([name,videos])=>({name,videos})).sort((a,b)=>a.name.localeCompare(b.name));
 channels=[{name:"THOCI TV • 24/7 Main Channel",videos:mainPlaylist},...categoryChannels];
 const tabs=$("thociChannelTabs"),cards=$("thociChannelCards");
 tabs.innerHTML=channels.map((c,i)=>'<button type="button" class="btn '+(i===0?"blue":"ghost")+'" data-channel="'+i+'" style="white-space:nowrap">'+esc(c.name)+'</button>').join("");
 cards.innerHTML=channels.map((c,i)=>'<article class="card"><div class="thumb"><span>▶ THOCI TV</span></div><div class="card-body"><small>CHANNEL '+String(i+1).padStart(2,"0")+'</small><h3>'+esc(c.name)+'</h3><p>'+c.videos.length+' programmes in this playlist</p><button class="btn blue" type="button" data-channel="'+i+'">Watch channel →</button></div></article>').join("");
 tabs.querySelectorAll("[data-channel]").forEach(b=>b.addEventListener("click",()=>selectChannel(Number(b.dataset.channel))));
 cards.querySelectorAll("[data-channel]").forEach(b=>b.addEventListener("click",()=>{selectChannel(Number(b.dataset.channel));location.hash="#channels"}));
 if(channels.length){
  const saved=restoreState;
  const savedChannel=saved?channels.findIndex(c=>c.name===saved.channel):-1;
  selectChannel(savedChannel>=0?savedChannel:0,saved);
 }else status("No published videos are available yet. Upload and publish MP4 or supported YouTube/TikTok programmes in the THOCI TV dashboard.");
}
function paintQueue(){
 const q=$("thociChannelQueue");if(!q)return;
 q.innerHTML=items.map((v,i)=>'<div style="padding:10px 0;border-bottom:1px solid #e5e7eb;'+(i===index?"font-weight:900;color:#9a701c":"")+'"><button type="button" data-play-index="'+i+'" style="border:0;background:none;text-align:left;padding:0;color:inherit;width:100%"><small>'+(i===index?"▶ ON AIR NOW":i===index+1?"UP NEXT":"PROGRAMME "+(i+1))+'</small><br>'+esc(v.title)+'</button></div>').join("")||'<p class="empty">This channel has no programmes.</p>';
 q.querySelectorAll("[data-play-index]").forEach(b=>b.addEventListener("click",()=>play(Number(b.dataset.playIndex))));
}
let resumePlaybackOnReturn=false;
let mediaSessionActionsBound=false;
let nativeBackgroundActive=false;
let nativePreparedUrl="";
function currentMedia(){
 return $("thociLinearVideo")||$("thociLinearAudio")||$("thociLinearHls");
}
function updateMediaSession(media){
 if(!("mediaSession" in navigator))return;
 try{
  if("MediaMetadata" in window){
   navigator.mediaSession.metadata=new MediaMetadata({
    title:items[index]?.title||"THOCI TV",
    artist:items[index]?.speaker||"The Heirs Of Christ International",
    album:activeChannel?.name||"THOCI TV • Raising Heirs, Taking Nations"
   });
  }
  navigator.mediaSession.playbackState=media&&!media.paused?"playing":"paused";
  if(!mediaSessionActionsBound){
   const actions={
    play:()=>{const m=currentMedia();if(m)m.play().catch(()=>status("Tap Play in THOCI TV to resume.",true));},
    pause:()=>{const m=currentMedia();if(m)m.pause();},
    nexttrack:()=>play(index+1),
    previoustrack:()=>play(index-1),
    seekbackward:details=>{const m=currentMedia();if(m&&Number.isFinite(m.duration))m.currentTime=Math.max(0,m.currentTime-(details.seekOffset||10));},
    seekforward:details=>{const m=currentMedia();if(m&&Number.isFinite(m.duration))m.currentTime=Math.min(m.duration,m.currentTime+(details.seekOffset||10));}
   };
   Object.entries(actions).forEach(([name,handler])=>{try{navigator.mediaSession.setActionHandler(name,handler);}catch(_){}});
   mediaSessionActionsBound=true;
  }
 }catch(error){console.debug("THOCI TV media session unavailable:",error);}
}
function nativeBridge(){return window.ThociNativePlayer&&typeof window.ThociNativePlayer.isAvailable==="function"&&window.ThociNativePlayer.isAvailable();}
function nativeUrlFor(media){return media?.dataset?.thociNativeUrl||media?.currentSrc||media?.src||"";}
function prepareNativeMedia(media){
 if(!nativeBridge())return;
 const url=nativeUrlFor(media);
 if(!/^https?:\/\//i.test(url)||url===nativePreparedUrl)return;
 nativePreparedUrl=url;
 try{window.ThociNativePlayer.prepare(url,items[index]?.title||"THOCI TV",items[index]?.speaker||"The Heirs Of Christ International",media.currentTime||0);}catch(e){console.debug("THOCI native media prepare:",e);}
}
function bindMobileResume(media){
 media.addEventListener("play",()=>{resumePlaybackOnReturn=true;updateMediaSession(media);prepareNativeMedia(media);saveTvState(media);});
 media.addEventListener("timeupdate",()=>saveTvState(media));
 media.addEventListener("pause",()=>saveTvState(media));
 media.addEventListener("pause",()=>{if("mediaSession" in navigator)try{navigator.mediaSession.playbackState="paused";}catch(_){}});
 media.addEventListener("ended",()=>{resumePlaybackOnReturn=false;if("mediaSession" in navigator)try{navigator.mediaSession.playbackState="none";}catch(_){}});
 media.addEventListener("loadedmetadata",()=>updateMediaSession(media));
 media.addEventListener("timeupdate",()=>{
  if(!("mediaSession" in navigator)||!Number.isFinite(media.duration)||!media.duration)return;
  try{navigator.mediaSession.setPositionState({duration:media.duration,playbackRate:media.playbackRate,position:Math.min(media.currentTime,media.duration)});}catch(_){}
 });
 updateMediaSession(media);
}
async function resumeTvPlayback(){
 if(document.hidden||!resumePlaybackOnReturn)return;
 const media=currentMedia();
 if(!media)return;
 if(media.ended){resumePlaybackOnReturn=false;advanceAfterEnd();return;}
 if(nativeBridge()&&nativeBackgroundActive){
  let nativePosition=-1;
  try{
   nativePosition=window.ThociNativePlayer.getPosition();
   window.ThociNativePlayer.pauseBackground();
   if(Number.isFinite(nativePosition)&&nativePosition>=0){
    media.currentTime=nativePosition/1000;
   }
  }catch(error){console.debug("THOCI native playback pause/sync:",error);}
  try{
   await media.play();
   try{window.ThociNativePlayer.stopBackground();}catch(_){}
   nativeBackgroundActive=false;
   nativePreparedUrl="";
   status("THOCI TV playback resumed.");
  }catch(error){
   try{window.ThociNativePlayer.playBackground();}catch(_){}
   status("THOCI TV is reconnecting to the programme. Tap Play if it does not resume.",true);
  }
  updateMediaSession(media);
  return;
 }
 if(!media.paused)return;
 try{
  await media.play();
  status("THOCI TV playback resumed.");
 }catch(error){
  status("Android has paused playback. Tap Play once to continue THOCI TV.",true);
 }
 updateMediaSession(media);
}
function retryResumeWhenForeground(){
 if(document.hidden)return;
 [0,300,900,1800].forEach(delay=>window.setTimeout(()=>{
  if(!document.hidden)resumeTvPlayback();
 },delay));
}
document.addEventListener("visibilitychange",()=>{
 if(document.hidden){
  const media=currentMedia();
  if(media&&!media.ended){
   resumePlaybackOnReturn=true;
   if(nativeBridge()&&nativePreparedUrl){
    try{nativeBackgroundActive=true;window.ThociNativePlayer.playBackground();media.pause();}catch(e){nativeBackgroundActive=false;console.debug("THOCI native background handoff:",e);}
   }
  }
 }else{
  // Keep the native player alive until the WebView successfully resumes.
  // resumeTvPlayback() now performs the position sync and safe handback.
  retryResumeWhenForeground();
 }
});
window.thociNativeOnResume=()=>{if(resumePlaybackOnReturn&&nativePreparedUrl){nativeBackgroundActive=true;retryResumeWhenForeground();}};
window.addEventListener("pageshow",retryResumeWhenForeground);
window.addEventListener("focus",retryResumeWhenForeground);
window.addEventListener("online",retryResumeWhenForeground);
let comingSoonTimer=null;
function clearComingSoon(box){if(comingSoonTimer){clearInterval(comingSoonTimer);comingSoonTimer=null;}box?.querySelector("#thociComingSoon")?.remove();}
function ensureComingSoon(box){
 if(getComputedStyle(box).position==="static")box.style.position="relative";
 let el=box.querySelector("#thociComingSoon");
 if(!el){el=document.createElement("div");el.id="thociComingSoon";el.style.cssText="position:absolute;left:16px;bottom:16px;z-index:50;max-width:min(78%,560px);padding:11px 16px;border-left:4px solid #f2ce78;border-radius:0 9px 9px 0;background:rgba(5,15,35,.88);color:#fff;font:700 14px/1.45 Arial,sans-serif;box-shadow:0 4px 18px #0008;pointer-events:none;display:none;";box.appendChild(el);}
 return el;
}
function updateComingSoon(box,remaining){
 const el=ensureComingSoon(box),next=items.length>1?items[(index+1)%items.length]:null;
 if(!next){el.style.display="none";return;}
 el.innerHTML='<span style="display:block;color:#f2ce78;font-size:10px;letter-spacing:.13em;margin-bottom:3px">COMING SOON....</span>'+esc(next.title);
 el.style.display=remaining<=45?"block":"none";
}
function bindComingSoon(box,media){
 const tick=()=>{if(Number.isFinite(media.duration)&&media.duration>0)updateComingSoon(box,media.duration-media.currentTime);};
 media.addEventListener("timeupdate",tick);media.addEventListener("loadedmetadata",tick);tick();
}
function updateHeader(v){
 $("thociNowChannel").textContent=activeChannel?.name||"THOCI TV";
 $("thociNowTitle").textContent=v?.title||"No programme selected";
 $("thociNowPresenter").textContent=v?.speaker||"";
}
async function play(i){
 if(!items.length)return;if(scheduledFallbackTimer){clearTimeout(scheduledFallbackTimer);scheduledFallbackTimer=null;}if(youtubePlayer){try{youtubePlayer.destroy()}catch(_){}youtubePlayer=null;}index=(i+items.length)%items.length;
 const restore=restoreState&&restoreState.mediaUrl===items[index].media_url?restoreState:null;
 restoreState=null;
 const v=items[index],s=source(v.media_url),box=$("thociLinearPlayer");if(!box)return;clearComingSoon(box);
 updateHeader(v);paintQueue();
 if(!s){box.innerHTML='<div style="padding:25px;text-align:center;color:white"><h3>Programme source unavailable</h3><p>This video URL is not a supported TV playback source.</p><button class="btn" id="thociSkipUnsupported">Next programme</button></div>'; $("thociSkipUnsupported").onclick=()=>play(index+1);return}
 if(s.kind==="audio"){
   box.innerHTML='<div style="height:100%;min-height:240px;display:grid;place-items:center;text-align:center;padding:28px;background:radial-gradient(circle,#214d8b,#071735);color:white"><div><div style="font-size:54px">♫</div><h2 style="font:30px Georgia;margin:12px 0">THOCI Gospel Music</h2><p>'+esc(v.title)+'</p><audio id="thociLinearAudio" controls autoplay style="width:min(100%,520px)" src="'+esc(s.url)+'"></audio><p style="font-size:12px;opacity:.8">Free CC0 instrumental • WSOS™</p></div></div>';
   const ado=$("thociLinearAudio");ado.dataset.thociNativeUrl=s.url;bindMobileResume(ado);if(restore&&restore.position>0)ado.addEventListener("loadedmetadata",()=>{try{ado.currentTime=restore.position}catch(_){}} ,{once:true});ado.addEventListener("ended",advanceAfterEnd);ado.addEventListener("error",()=>status("This audio track could not be loaded. Moving to the next track.",true));ado.play().catch(()=>status("Tap Play to start the gospel music; your browser may block autoplay."));
 }else if(s.kind==="video"){
   box.innerHTML='<video id="thociLinearVideo" controls autoplay playsinline style="width:100%;height:100%;object-fit:contain;background:#000" src="'+esc(s.url)+'"></video>';
   const vdo=$("thociLinearVideo");vdo.muted=true;vdo.dataset.thociNativeUrl=s.url;bindMobileResume(vdo);if(restore&&restore.position>0)vdo.addEventListener("loadedmetadata",()=>{try{vdo.currentTime=restore.position}catch(_){}} ,{once:true});vdo.addEventListener("ended",advanceAfterEnd);vdo.addEventListener("error",()=>status("A programme could not be played. Moving to the next item.",true));vdo.play().catch(()=>status("Tap Play on the programme player. Some browsers block autoplay until you interact."));
 }else if(s.kind==="hls"){
   box.innerHTML='<video id="thociLinearHls" controls autoplay playsinline style="width:100%;height:100%;object-fit:contain;background:#000"></video>';
   const hv=$("thociLinearHls");hv.muted=true;hv.dataset.thociNativeUrl=s.url;bindMobileResume(hv);if(restore&&restore.position>0)hv.addEventListener("loadedmetadata",()=>{try{hv.currentTime=restore.position}catch(_){}} ,{once:true});
   if(hv.canPlayType("application/vnd.apple.mpegurl")){hv.src=s.url;hv.play().catch(()=>status("Tap Play to start the live channel."));}
   else{const mod=await import("https://cdn.jsdelivr.net/npm/hls.js@1.5.20/+esm").catch(()=>null);const Hls=mod?.default;if(Hls&&Hls.isSupported()){const engine=new Hls({enableWorker:true});engine.loadSource(s.url);engine.attachMedia(hv);engine.on(Hls.Events.MANIFEST_PARSED,()=>hv.play().catch(()=>status("Tap Play to start the live channel.")));engine.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal)status("The HLS stream is unavailable. Check the stream origin and playlist.",true);});}else status("This browser does not support HLS playback.",true);}
 }else if(s.kind==="youtube_playlist"){
   box.innerHTML='<iframe title="'+esc(v.title)+'" src="https://www.youtube-nocookie.com/embed/videoseries?list='+encodeURIComponent(s.list)+'&autoplay=1&mute=1&playsinline=1&rel=0&loop=1&playlist='+encodeURIComponent(s.list)+'" style="width:100%;height:100%;border:0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
   status("Playing the scheduled YouTube playlist. YouTube will advance through its playlist automatically.");
 }else if(s.kind==="youtube"){
   box.innerHTML='<div id="thociLinearYoutube" style="width:100%;height:100%;min-height:240px"></div>';
   try{await ensureYoutubeApi();youtubePlayer=new YT.Player("thociLinearYoutube",{videoId:s.id,playerVars:{autoplay:1,mute:1,playsinline:1,rel:0},events:{onReady:e=>e.target.playVideo(),onStateChange:e=>{if(e.data===YT.PlayerState.ENDED)advanceAfterEnd();},onError:()=>status("YouTube could not play this programme.",true)}});}catch(_){status("YouTube player could not load. Check the TV internet connection.",true);}
 }else{
   box.innerHTML='<iframe title="'+esc(v.title)+'" src="https://www.tiktok.com/player/v1/'+encodeURIComponent(s.id)+'?autoplay=1" style="width:100%;height:100%;border:0" allow="autoplay; fullscreen" allowfullscreen></iframe>';
   status("Playing TikTok programme. Moving to the next item automatically when its scheduled viewing window allows.");
   if(scheduledItemId&&scheduledQueueLoop)scheduledFallbackTimer=setTimeout(advanceAfterEnd,300000);
   else if(!scheduledItemId)scheduledFallbackTimer=setTimeout(()=>play(index+1),120000);
 }
 status("Now playing: "+v.title);
}
function selectChannel(i,saved=null){
 activeChannel=channels[i];if(!activeChannel)return;items=activeChannel.videos.slice();index=0;
 if(saved&&saved.mediaUrl){
  const savedIndex=items.findIndex(v=>v.media_url===saved.mediaUrl);
  if(savedIndex>=0){index=savedIndex;restoreState=saved;}
 }
 $("thociChannelTabs").querySelectorAll("[data-channel]").forEach((b,n)=>{b.classList.toggle("blue",n===i);b.classList.toggle("ghost",n!==i)});
 play(0);
}
$("thociChannelPrev")?.addEventListener("click",()=>play(index-1));
$("thociChannelNext")?.addEventListener("click",()=>play(index+1));
async function applyScheduledProgramme(){
 try{
  const now=new Date().toISOString();
  const url=SCHEDULE_API+"?select=id,title,presenter,category,media_url,source_kind,starts_at,ends_at&published=eq.true&status=in.(scheduled,live)&starts_at=lte."+encodeURIComponent(now)+"&ends_at=gt."+encodeURIComponent(now)+"&order=starts_at.desc&limit=1";
  const response=await fetch(url,{headers:{apikey:KEY,Accept:"application/json"}});
  if(!response.ok)throw new Error("Programme schedule request failed ("+response.status+")");
  const rows=await response.json(),current=rows[0];
  if(current&&current.id!==scheduledItemId&&!completedScheduledIds.has(current.id)){
   let playbackUrl=current.media_url,categoryItems=null;
   if(current.category){
    const params=new URLSearchParams({select:"id,title,speaker,media_url,created_at,published,playlist_category",published:"eq.true",playlist_category:"eq."+current.category,order:"created_at.asc",limit:"200"});
    const categoryResponse=await fetch(API+"?"+params.toString(),{headers:{apikey:KEY,Accept:"application/json"}});
    if(!categoryResponse.ok)throw new Error("Programme category request failed ("+categoryResponse.status+")");
    const found=await categoryResponse.json();
    categoryItems=found.filter(v=>source(v.media_url));
    if(!categoryItems.length)categoryItems=null;
   }
   if(categoryItems){
    scheduledQueueLoop=true;
    items=categoryItems;
    playbackUrl=items[0].media_url;
   }else{
    scheduledQueueLoop=false;
    if(current.source_kind==="live"){
     const streamResponse=await fetch("https://jqvwvayrjmwphgpdnrbm.supabase.co/rest/v1/thoci_settings?select=value&key=eq.live_stream",{headers:{apikey:KEY,Accept:"application/json"}});
     if(!streamResponse.ok)throw new Error("Saved live stream settings could not be loaded ("+streamResponse.status+")");
     const streamRows=await streamResponse.json(),liveSettings=streamRows[0]?.value;
     playbackUrl=liveSettings?.url||null;
    }
    if(!source(playbackUrl)){status("The scheduled programme source is not supported yet. Check its media URL or live stream settings.",true);return;}
    items=[{title:current.title,speaker:current.presenter||"THOCI TV",media_url:playbackUrl}];
   }
   scheduledItemId=current.id;activeChannel={name:"THOCI TV • SCHEDULED"};index=0;play(0);
   status("Now airing by schedule: "+current.title);
  }else if(!current&&scheduledItemId){
   scheduledItemId=null;scheduledQueueLoop=false;
   if(channels.length)selectChannel(0);else status("No programme is scheduled at this time.");
  }
 }catch(error){console.warn("THOCI scheduled playout:",error);status("The programme guide is available, but scheduled auto-selection could not refresh. Check your connection.",true);}
}
async function init(){
 try{
 restoreState=readTvState();
 const res=await fetch(API+"?select=id,title,speaker,media_url,created_at,published,playlist_category&published=eq.true&order=created_at.desc&limit=200",{headers:{apikey:KEY,Accept:"application/json"}});
 if(!res.ok)throw new Error("Playlist request failed ("+res.status+")");
 const rows=await res.json();
 const usable=rows.filter(v=>source(v.media_url));
 buildChannels(usable);
 status("THOCI TV 24/7 Main Channel ready • "+usable.length+" published programmes • THOCI advert follows each programme. Tap Play if your browser blocks autoplay.");
 await applyScheduledProgramme();
 if(scheduleTimer)clearInterval(scheduleTimer);scheduleTimer=setInterval(applyScheduledProgramme,15000);
 }catch(e){console.error("THOCI linear TV:",e);status("TV channels could not load. Please refresh or contact the THOCI TV administrator.",true)}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
