(()=>{"use strict";
const $=id=>document.getElementById(id),db=window.db;
const player=$("thociRadioPlayer"),status=$("thociRadioStatus"),now=$("thociRadioNow"),queue=$("thociRadioQueue"),playBtn=$("thociRadioPlayBtn");
if(!player||!db)return;
let tracks=[],position=0,streamMode=false,externalMode=false,radioWasPlaying=false,introPending=true,liveRadioRoom=null,liveRadioAudio=null,liveStatusTimer=null,radioLiveAvailable=false;
let radioWeeklyRows=[],scheduledRadioTrackId=null,lastScheduledSlotKey="";
function activeScheduledRadioSlot(){const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Lagos",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));const day={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}[p.weekday],minutes=Number(p.hour)*60+Number(p.minute);return radioWeeklyRows.find(x=>Number(x.day_of_week)===day&&x.media_url&&minutes>=Number(String(x.start_time||"00:00").slice(0,2))*60+Number(String(x.start_time||"00:00").slice(3,5))&&minutes<Number(String(x.end_time||"00:00").slice(0,2))*60+Number(String(x.end_time||"00:00").slice(3,5)))||null;}
function playScheduledRadioSlot(slot){if(!slot?.media_url||!/^https:\/\//i.test(slot.media_url))return false;const found=tracks.findIndex(t=>t.media_url===slot.media_url);if(found>=0){scheduledRadioTrackId=tracks[found].id;playTrack(found,true);say("Scheduled programme • "+slot.title);return true;}return false;}
function applyScheduledRadioSlot(){const slot=activeScheduledRadioSlot();if(!slot)return;const key=[slot.day_of_week,slot.start_time,slot.title].join("|");if(key===lastScheduledSlotKey)return;lastScheduledSlotKey=key;if(!player.paused&&!streamMode&&!externalMode)playScheduledRadioSlot(slot);}
function activeRadioAudio(){return liveRadioAudio||player}
function setRadioMediaSession(title,playing){
 if(!("mediaSession" in navigator))return;
 try{
  if("MediaMetadata" in window)navigator.mediaSession.metadata=new MediaMetadata({title:title||"THOCI Radio",artist:"The Heirs of Christ International",album:"THOCI Radio • Raising Heirs • Taking Nations"});
  navigator.mediaSession.playbackState=playing?"playing":"paused";
  for(const [action,handler] of [
   ["play",()=>{const a=activeRadioAudio();a?.play?.().catch(()=>say("Tap Play in THOCI Radio to resume listening."));}],
   ["pause",()=>activeRadioAudio()?.pause?.()],
   ["stop",()=>activeRadioAudio()?.pause?.()],
   ["seekbackward",d=>{const a=activeRadioAudio();if(a&&Number.isFinite(a.duration))a.currentTime=Math.max(0,a.currentTime-(d.seekOffset||10));}],
   ["seekforward",d=>{const a=activeRadioAudio();if(a&&Number.isFinite(a.duration))a.currentTime=Math.min(a.duration,a.currentTime+(d.seekOffset||10));}]
  ]){try{navigator.mediaSession.setActionHandler(action,handler)}catch{}}
 }catch(e){console.debug("THOCI Radio media session unavailable:",e)}
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function say(t){if(status)status.textContent=t}
function ensureNowPlaying(){
 let card=$("thociRadioNowPlaying");
 if(card)return card;
 card=document.createElement("section");card.id="thociRadioNowPlaying";
 card.setAttribute("aria-live","polite");
 card.style.cssText="margin:16px 0 10px;padding:17px 18px;border-radius:15px;background:linear-gradient(120deg,#061638,#123c7c);border:1px solid #d8ad4b;color:#fff;box-shadow:0 10px 28px #06163835;display:flex;align-items:center;gap:15px";
 card.innerHTML='<div aria-hidden="true" style="font-size:30px">🎶</div><div style="min-width:0;flex:1"><div style="font-size:10px;font-weight:950;letter-spacing:.19em;color:#f1cf7b">THOCI RADIO • NOW PLAYING</div><div id="thociRadioNowPlayingTitle" style="font:22px Georgia,serif;line-height:1.25;margin:5px 0;overflow-wrap:anywhere">Preparing the station…</div><div id="thociRadioNowPlayingMeta" style="font-size:12px;color:#dbeafe">The Heirs of Christ International</div></div><div aria-hidden="true" style="display:flex;align-items:flex-end;gap:3px;height:26px"><i class="thoci-radio-bar"></i><i class="thoci-radio-bar"></i><i class="thoci-radio-bar"></i><i class="thoci-radio-bar"></i></div>';
 const style=document.createElement("style");style.textContent="#thociRadioNowPlaying .thoci-radio-bar{display:block;width:4px;height:8px;border-radius:4px;background:#f1cf7b;animation:thociRadioEqualize .85s ease-in-out infinite alternate}#thociRadioNowPlaying .thoci-radio-bar:nth-child(2){animation-delay:.2s}#thociRadioNowPlaying .thoci-radio-bar:nth-child(3){animation-delay:.4s}#thociRadioNowPlaying .thoci-radio-bar:nth-child(4){animation-delay:.1s}@keyframes thociRadioEqualize{to{height:25px}}#thociRadioNowPlaying.paused .thoci-radio-bar{animation-play-state:paused;height:7px}@media(max-width:480px){#thociRadioNowPlaying{padding:14px}#thociRadioNowPlayingTitle{font-size:19px!important}}";
 document.head.appendChild(style);
 if(status?.parentElement)status.insertAdjacentElement("afterend",card);
 else if(player?.parentElement)player.parentElement.insertBefore(card,player);
 return card;
}
function setNowPlaying(title,meta="The Heirs of Christ International",active=false){
 const card=ensureNowPlaying(),heading=$("thociRadioNowPlayingTitle"),detail=$("thociRadioNowPlayingMeta");
 if(heading)heading.textContent=title||"THOCI Radio";
 if(detail)detail.textContent=meta;
 card.classList.toggle("paused",!active);
}
const liveStyle=document.createElement("style");liveStyle.textContent="#thociRadioLiveIndicator{display:inline-flex;align-items:center;gap:9px;padding:8px 13px;margin:14px 0 4px;border-radius:30px;background:#e8f3ff;color:#075bb5;font-size:12px;font-weight:950;letter-spacing:.12em;border:1px solid #83c5ff}#thociRadioLiveIndicator[hidden],#thociRadioLiveListenBtn[hidden]{display:none!important}#thociRadioLiveIndicator .thoci-radio-live-dot{width:10px;height:10px;border-radius:50%;background:#0878e8;box-shadow:0 0 0 5px #0878e833;animation:thociRadioBluePulse 1.7s infinite}#thociRadioLiveListenBtn{background:#0878e8!important;color:#fff!important;border:2px solid #83c5ff!important;box-shadow:0 0 0 0 #1685ff88;animation:thociRadioBluePulse 1.7s infinite;font-weight:950;letter-spacing:.025em}#thociRadioLiveListenBtn:before{content:'';display:inline-block;width:10px;height:10px;margin-right:9px;border-radius:50%;background:#fff;box-shadow:0 0 0 4px #ffffff35;vertical-align:middle}@keyframes thociRadioBluePulse{0%{box-shadow:0 0 0 0 #1685ff88}70%{box-shadow:0 0 0 11px #1685ff00}100%{box-shadow:0 0 0 0 #1685ff00}}";
document.head.appendChild(liveStyle);
const initialLiveButton=$("thociRadioLiveListenBtn");if(initialLiveButton)initialLiveButton.hidden=true;
function paintLiveIndicator(live){
 radioLiveAvailable=!!live;
 const button=$("thociRadioLiveListenBtn"),indicator=$("thociRadioLiveIndicator");
 if(button){button.hidden=!live&&!liveRadioRoom;button.disabled=false;button.textContent=liveRadioRoom?"Disconnect Live Radio":"LISTEN TO LIVE BROADCAST";}
 if(indicator){indicator.hidden=!live;indicator.innerHTML=live?'<span class="thoci-radio-live-dot"></span><span>LIVE NOW</span>':"";}
}
async function checkRadioLive(){
 if(document.visibilityState==="hidden"||liveRadioRoom)return;
 try{
  const response=await fetch("https://jqvwvayrjmwphgpdnrbm.supabase.co/functions/v1/thoci-livekit-token",{method:"POST",headers:{"Content-Type":"application/json","apikey":"sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP"},body:JSON.stringify({role:"viewer",identity:"thoci-radio-status-"+crypto.randomUUID(),name:"THOCI Radio Status",room:"thoci-radio-live"})});
  const credentials=await response.json();if(!response.ok||!credentials.token||!credentials.serverUrl){paintLiveIndicator(false);return}
  let sdk;for(const source of ["https://cdn.jsdelivr.net/npm/livekit-client@2.25.0/+esm","https://unpkg.com/livekit-client@2.25.0/dist/livekit-client.esm.mjs","https://esm.sh/livekit-client@2.25.0"]){try{sdk=await import(source);if(sdk?.Room)break}catch{}}
  if(!sdk?.Room){paintLiveIndicator(false);return}
  const room=new sdk.Room({adaptiveStream:false,dynacast:false});
  await room.connect(credentials.serverUrl,credentials.token,{autoSubscribe:false});
  const live=[...room.remoteParticipants.values()].some(p=>{const pubs=p.audioTrackPublications||new Map();return [...pubs.values()].some(pub=>pub.source==="microphone"||pub.kind==="audio"||pub.track?.kind==="audio")});
  await room.disconnect();paintLiveIndicator(live);
 }catch(error){console.debug("THOCI Radio live status check failed:",error);paintLiveIndicator(false)}
}
function startRadioLiveStatus(){checkRadioLive();if(liveStatusTimer)clearInterval(liveStatusTimer);liveStatusTimer=setInterval(checkRadioLive,12000);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")checkRadioLive()});}
async function connectLiveRadio(){
 const button=$("thociRadioLiveListenBtn"),status=$("thociRadioLiveListenStatus"),host=$("thociRadioLiveAudioHost");
 if(liveRadioRoom){try{await liveRadioRoom.disconnect()}catch{}liveRadioRoom=null;liveRadioAudio=null;if(host)host.replaceChildren();if(button)button.textContent="LISTEN TO LIVE BROADCAST";paintLiveIndicator(radioLiveAvailable);if(status)status.textContent="Disconnected from live Radio.";return}
 if(button){button.disabled=true;button.textContent="Station introduction…"}
 try{
  await new Promise(resolve=>playStationIntro(resolve));
  if(button)button.textContent="Connecting…";
  let sdk,lastError;for(const source of ["https://cdn.jsdelivr.net/npm/livekit-client@2.25.0/+esm","https://unpkg.com/livekit-client@2.25.0/dist/livekit-client.esm.mjs","https://esm.sh/livekit-client@2.25.0"]){try{sdk=await import(source);if(sdk?.Room&&sdk?.RoomEvent)break;throw new Error("LiveKit SDK loaded without required exports.")}catch(error){lastError=error;console.warn("LiveKit listener SDK source failed:",source,error)}}if(!sdk?.Room)throw new Error("Could not load the LiveKit listening library. Check your internet connection and try again. "+(lastError?.message||""));
  const response=await fetch("https://jqvwvayrjmwphgpdnrbm.supabase.co/functions/v1/thoci-livekit-token",{method:"POST",headers:{"Content-Type":"application/json","apikey":"sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP"},body:JSON.stringify({role:"viewer",identity:"thoci-radio-listener-"+crypto.randomUUID(),name:"THOCI Radio Listener",room:"thoci-radio-live"})});
  const credentials=await response.json();if(!response.ok)throw new Error(credentials.error||"Live Radio is not available.");
  const room=new sdk.Room({adaptiveStream:false,dynacast:false});
  const attachRadioAudio=(track)=>{if(!track||track.kind!=="audio"||!host)return;try{if(liveRadioAudio)liveRadioAudio.remove();const audio=track.attach();liveRadioAudio=audio;audio.autoplay=true;audio.controls=true;audio.playsInline=true;audio.setAttribute("playsinline","");audio.setAttribute("preload","auto");audio.setAttribute("aria-label","THOCI Radio live audio");audio.style.cssText="width:100%;margin-top:10px";audio.addEventListener("play",()=>setRadioMediaSession("THOCI Radio • LIVE BROADCAST",true));audio.addEventListener("pause",()=>setRadioMediaSession("THOCI Radio • LIVE BROADCAST",false));audio.addEventListener("ended",()=>setRadioMediaSession("THOCI Radio • LIVE BROADCAST",false));host.replaceChildren(audio);audio.play().then(()=>{if(status)status.textContent="🔴 Connected to THOCI Radio live. Audio is playing.";setNowPlaying("THOCI Radio • LIVE BROADCAST","Live with The Heirs of Christ International",true)}).catch(()=>{if(status)status.textContent="Connected to the live presenter. Tap Play below to enable audio.";setNowPlaying("THOCI Radio • LIVE BROADCAST","Live presenter connected • Tap Play to listen",false)});setRadioMediaSession("THOCI Radio • LIVE BROADCAST",true);}catch(error){console.warn("THOCI Radio audio attach failed",error);if(status)status.textContent="Connected, but the audio player could not attach. Disconnect and reconnect.";}};
  room.on(sdk.RoomEvent.TrackSubscribed,(track)=>attachRadioAudio(track));
  room.on(sdk.RoomEvent.TrackUnsubscribed,(track)=>{try{track.detach().forEach(el=>el.remove())}catch{}liveRadioAudio=null;if(status)status.textContent="The presenter audio stopped. Waiting for the live audio track…";setNowPlaying("Waiting for live audio…","Live broadcast connection is active",false)});
  room.on(sdk.RoomEvent.TrackSubscriptionFailed,(sid,participant)=>{if(status)status.textContent="Could not subscribe to "+(participant?.identity||"the presenter")+" audio. Please reconnect."});
  room.on(sdk.RoomEvent.Disconnected,()=>{liveRadioRoom=null;if(host)host.replaceChildren();if(button){button.disabled=false;button.textContent="🔵 LISTEN TO LIVE BROADCAST"}paintLiveIndicator(radioLiveAvailable);if(status)status.textContent="The live Radio broadcast ended or connection was lost.";});
  liveRadioRoom=room;await room.connect(credentials.serverUrl,credentials.token);
  player.pause();streamMode=true;
  for(const participant of room.remoteParticipants.values()){for(const publication of participant.audioTrackPublications.values()){if(publication.track)attachRadioAudio(publication.track);else if(!publication.isSubscribed)await publication.setSubscribed(true)}}
  if(status&&!liveRadioAudio)status.textContent=room.remoteParticipants.size?"Connected to THOCI Radio. Waiting for the presenter audio…":"Connected to THOCI Radio room. Waiting for the presenter to go live…";
  if(button){button.disabled=false;button.textContent="Disconnect Live Radio"}
 }catch(err){if(status)status.textContent=err.message||"Could not connect to live Radio.";if(button){button.disabled=false;button.textContent="🔵 LISTEN TO LIVE BROADCAST"}paintLiveIndicator(radioLiveAvailable)}
}

const stationIntro="You are listening to THOCI Radio, The Heirs of Christ International. Raising Heirs, Taking Nations. Stay tuned for worship, fervent prayer, sound biblical teaching and life-transforming messages. Featuring the ministry and teachings of Apostle Professor Judah One, also known as Apostle Paul Owobamirin. THOCI Radio. Christ in you, the hope of glory.";
function playStationIntro(next){
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){next();return}
 try{
  window.speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(stationIntro);u.rate=0.96;u.pitch=0.95;
  u.onend=next;u.onerror=next;window.speechSynthesis.speak(u);
 }catch(e){next()}
}
function speakIntroThenPlay(){
 playStationIntro(()=>player.play().catch(()=>say("Introduction finished. Tap Play to begin listening.")));
}
function youtubeId(url){try{const u=new URL(url);if(u.hostname.includes("youtu.be"))return u.pathname.split("/").filter(Boolean)[0]||"";if(u.pathname.startsWith("/embed/"))return u.pathname.split("/")[2]||"";return u.searchParams.get("v")||""}catch{return ""}}
function externalHost(){let host=$("thociRadioExternalHost");if(!host){host=document.createElement("div");host.id="thociRadioExternalHost";host.style.cssText="width:100%;margin-top:14px;aspect-ratio:16/9;background:#020817;border-radius:12px;overflow:hidden";player.parentElement.insertBefore(host,player)}return host}
function playTrack(i,autoplay=true){
 if(!tracks.length){say("No published audio programmes are available yet. The administrator can upload audio in the Audio Library.");return}
 position=(i+tracks.length)%tracks.length;const t=tracks[position];streamMode=false;externalMode=false;setNowPlaying(t.title||"THOCI Radio", "Playlist • "+(position+1)+" of "+tracks.length+" • "+(autoplay?"Starting after station introduction":"Ready to play"),autoplay);
 player.pause();player.loop=false;now.textContent=t.title||"THOCI Radio";
 const videoId=youtubeId(t.media_url||"");
 if(videoId){
  player.removeAttribute("src");player.load();player.hidden=true;externalMode=true;
  const host=externalHost();host.hidden=false;
  const renderEmbed=auto=>{host.innerHTML='<iframe title="'+esc(t.title||"Radio programme")+'" src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(videoId)+'?autoplay='+(auto?'1':'0')+'&rel=0" style="width:100%;height:100%;border:0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>'};
  if(autoplay){const start=()=>{renderEmbed(true);setNowPlaying(t.title||"THOCI Radio","Playlist • YouTube audio • On this device",true)};if(introPending){introPending=false;playStationIntro(start)}else start()}else renderEmbed(false);
  say("Official YouTube prayer chant • Use the embedded player controls to listen.");
 }else{
  const host=$("thociRadioExternalHost");if(host){host.hidden=true;host.replaceChildren()}player.hidden=false;player.src=t.media_url;
  say("Playlist mode • "+(position+1)+" of "+tracks.length+" • On-device playback");
  if(autoplay){const start=()=>player.play().catch(()=>say("Tap Play to start this track."));if(introPending){introPending=false;playStationIntro(start)}else start();setNowPlaying(t.title||"THOCI Radio","Playlist • "+(position+1)+" of "+tracks.length+" • On this device",true);}
 }
 paintQueue();
}
function paintQueue(){
 if(!queue)return;
 queue.innerHTML=tracks.length?tracks.map((t,i)=>'<article class="card"><div class="card-body"><small>RADIO PROGRAMME '+String(i+1).padStart(2,"0")+'</small><h3>'+esc(t.title||"Untitled audio")+'</h3><button type="button" class="btn '+(i===position?"blue":"ghost")+'" data-radio-track="'+i+'">'+(i===position?"Play / Now selected":"Play programme")+'</button></div></article>').join(""):'<p class="empty">No published audio programmes are available yet.</p>';
 queue.querySelectorAll("[data-radio-track]").forEach(b=>b.addEventListener("click",()=>playTrack(Number(b.dataset.radioTrack))));
}
async function load(){
 try{
  const [setting,audio]=await Promise.all([
   db.from("thoci_settings").select("value").eq("key","thoci_radio_stream").maybeSingle(),
   db.from("thoci_audios").select("id,title,media_url,published").eq("published",true).order("created_at",{ascending:false}).limit(200)
  ]);
  if(audio.error)throw audio.error;
  tracks=(audio.data||[]).filter(x=>/^https:\/\//i.test(x.media_url||"")&&(/\.(mp3|m4a|aac|ogg|oga|wav)(?:$|[?#])/i.test(x.media_url||"")||!!youtubeId(x.media_url||"")));
  paintQueue();
  const url=setting.data?.value?.url;
  const form=$("thociRadioSettingsForm");if(form&&url)form.elements.url.value=url;
  if(url&&/^https:\/\//i.test(url)){
   streamMode=true;player.pause();player.src=url;player.loop=false;now.textContent="THOCI Radio • Live stream";
   say("Stream URL connected. Actual on-air status depends on the external radio provider transmitting.");
  }else if(tracks.length){const slot=activeScheduledRadioSlot();if(slot&&playScheduledRadioSlot(slot)){}else{playTrack(0,false);say("No continuous stream is configured. Published audio is available as a listener-side playlist.");}}
  else{now.textContent="Station awaiting audio source";say("Connect an always-on stream or publish audio programmes in the THOCI Audio Library.");}
 }catch(e){say("Radio could not load: "+(e.message||"Please refresh."));}
}
player.addEventListener("ended",()=>{if(!streamMode&&!externalMode&&tracks.length)playTrack(position+1,true)});
$("thociRadioLiveListenBtn")?.addEventListener("click",connectLiveRadio);
playBtn?.addEventListener("click",()=>{if(!player.paused){player.pause();return}const slot=activeScheduledRadioSlot();if(slot&&playScheduledRadioSlot(slot))return;if(!player.src){if(tracks.length){playTrack(0,true);return}else{say("No radio stream or published audio is configured yet.");return}}if(introPending){introPending=false;speakIntroThenPlay()}else player.play().catch(()=>say("Tap Play to start listening."));});
player.addEventListener("pause",()=>{if(playBtn)playBtn.textContent="▶ Start Listening";$("thociRadioNowPlaying")?.classList.add("paused");if(!streamMode&&!externalMode&&tracks.length)setNowPlaying(tracks[position]?.title||"THOCI Radio","Playlist paused • Tap Start Listening to resume",false)});
player.addEventListener("play",()=>{$("thociRadioNowPlaying")?.classList.remove("paused");if(playBtn)playBtn.textContent="Ⅱ Pause Radio";if(!streamMode&&!externalMode){setNowPlaying(tracks[position]?.title||"THOCI Radio","PLAYLIST PLAYING • On this device • "+(position+1)+" of "+tracks.length,true);say("THOCI Radio playlist is playing on this device. Tracks advance automatically while the player remains open.");}setRadioMediaSession(now?.textContent||"THOCI Radio",true);});
player.addEventListener("pause",()=>{if(!liveRadioAudio)setRadioMediaSession(now?.textContent||"THOCI Radio",false)});
player.addEventListener("error",()=>{if(streamMode||externalMode){say("Audio source unavailable. Check the stream or media URL.");return}say("This track is unavailable. Moving to the next playlist item…");if(tracks.length>1)setTimeout(()=>playTrack(position+1,true),1400);});
player.addEventListener("play",()=>{if(streamMode)say("Radio stream playback started. Provider transmission is not independently verified.");});
const form=$("thociRadioSettingsForm");
form?.addEventListener("submit",async e=>{
 e.preventDefault();if(window.isAdmin!==true){say("Only an authorised THOCI administrator can change the station source.");return}
 const url=String(new FormData(form).get("url")||"").trim(),notice=$("thociRadioSettingsNotice");
 if(!/^https:\/\//i.test(url)){notice.textContent="Enter a secure HTTPS audio stream URL.";notice.classList.add("show");return}
 const {error}=await db.from("thoci_settings").upsert({key:"thoci_radio_stream",value:{url},updated_at:new Date().toISOString()},{onConflict:"key"});
 if(error){notice.textContent="Could not save radio source: "+error.message;notice.classList.add("show");return}
 notice.textContent="Radio stream URL saved. The external provider must remain online and actively transmit for continuous broadcasting.";notice.classList.add("show");
 streamMode=true;player.pause();player.src=url;now.textContent="THOCI Radio • Live stream";say("Stream source configured. Tap Play to listen.");
});
ensureNowPlaying();
setRadioMediaSession("THOCI Radio",false);
const tv=$("liveVideo");
if(tv){
 tv.addEventListener("play",()=>{radioWasPlaying=!player.paused;if(radioWasPlaying)player.pause();});
 tv.addEventListener("ended",()=>{if(radioWasPlaying){radioWasPlaying=false;player.play().catch(()=>say("TV broadcast ended. Tap Play to resume THOCI Radio."));}});
}
async function loadRadioSchedule(){
 let box=$("thociRadioWeeklySchedule");
 if(!box){box=document.createElement("section");box.id="thociRadioWeeklySchedule";box.style.cssText="grid-column:1/-1;width:100%;margin:24px 0;padding:18px;border:1px solid #dce6f5;border-radius:16px;background:#071b49;color:#fff";const parent=queue?.parentElement;if(parent)parent.insertBefore(box,queue);else return}
 const [weeklyResult,archiveResult]=await Promise.all([
  db.from("thoci_radio_schedule").select("day_of_week,start_time,end_time,title,description").eq("is_active",true).eq("schedule_kind","weekly").order("day_of_week",{ascending:true}).order("start_time",{ascending:true}).limit(100),
  db.from("thoci_radio_schedule").select("title,starts_at,ends_at,media_url").eq("is_active",true).eq("schedule_kind","broadcast").order("starts_at",{ascending:false}).limit(5)
 ]);
 if(weeklyResult.error||archiveResult.error){box.innerHTML='<h3 style="margin-top:0;color:#f1cf7b">THOCI Radio Weekly Programme</h3><p>Programme schedule is temporarily unavailable.</p>';return}
 const days=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"],weekly=weeklyResult.data||[],archives=archiveResult.data||[];radioWeeklyRows=weekly;
 const fmt=t=>String(t||"").slice(0,5);
 box.innerHTML='<h3 style="margin:0 0 12px;color:#f1cf7b">📻 THOCI RADIO • WEEKLY PROGRAMME</h3>'+days.map((day,i)=>{const items=weekly.filter(x=>Number(x.day_of_week)===i);return '<details style="border-top:1px solid #ffffff30;padding:9px 0"><summary style="font-weight:850;cursor:pointer">'+day+'</summary><div style="padding:8px 0">'+items.map(x=>'<div style="padding:6px 0"><b>'+fmt(x.start_time)+'–'+fmt(x.end_time)+' WAT</b> • '+esc(x.title)+'<div style="font-size:12px;color:#d5e3f7">'+esc(x.description||"")+'</div></div>').join("")+'</div></details>'}).join("")+(archives.length?'<h4 style="color:#f1cf7b;margin:18px 0 8px">RECENT LIVE BROADCASTS</h4>'+archives.map(x=>'<div style="padding:6px 0;border-top:1px solid #ffffff30">'+esc(x.title)+' • '+new Date(x.starts_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Lagos"})+' WAT</div>').join(""):"");
}
window.addEventListener("thoci:radio-recording-saved",()=>{load();loadRadioSchedule()});
startRadioLiveStatus();
loadRadioSchedule();
window.addEventListener("thoci:media-loaded",()=>{if(!streamMode){tracks=(window.thociAudios||[]).filter(x=>/^https:\/\//i.test(x.media_url||"")&&(/\.(mp3|m4a|aac|ogg|oga|wav)(?:$|[?#])/i.test(x.media_url||"")||!!youtubeId(x.media_url||"")));paintQueue();if(!player.src&&tracks.length)playTrack(0,false)}});
window.addEventListener("thoci-admin-ready",()=>{const f=$("thociRadioSettingsForm");if(f)f.hidden=window.isAdmin!==true});
if(form)form.hidden=!(window.isAdmin===true);
load();
})();