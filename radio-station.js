(()=>{"use strict";
const $=id=>document.getElementById(id),db=window.db;
const player=$("thociRadioPlayer"),status=$("thociRadioStatus"),now=$("thociRadioNow"),queue=$("thociRadioQueue"),playBtn=$("thociRadioPlayBtn");
if(!player||!db)return;
let tracks=[],position=0,streamMode=false,radioWasPlaying=false,introPending=true,liveRadioRoom=null,liveRadioAudio=null,liveStatusTimer=null,radioLiveAvailable=false;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function say(t){if(status)status.textContent=t}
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
  const attachRadioAudio=(track)=>{if(!track||track.kind!=="audio"||!host)return;try{if(liveRadioAudio)liveRadioAudio.remove();const audio=track.attach();liveRadioAudio=audio;audio.autoplay=true;audio.controls=true;audio.playsInline=true;audio.setAttribute("playsinline","");audio.style.cssText="width:100%;margin-top:10px";host.replaceChildren(audio);audio.play().then(()=>{if(status)status.textContent="🔴 Connected to THOCI Radio live. Audio is playing."}).catch(()=>{if(status)status.textContent="Connected to the live presenter. Tap Play below to enable audio."});if("mediaSession" in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:"THOCI Radio Live",artist:"The Heirs of Christ International",album:"THOCI Radio"});navigator.mediaSession.playbackState="playing";}}catch(error){console.warn("THOCI Radio audio attach failed",error);if(status)status.textContent="Connected, but the audio player could not attach. Disconnect and reconnect.";}};
  room.on(sdk.RoomEvent.TrackSubscribed,(track)=>attachRadioAudio(track));
  room.on(sdk.RoomEvent.TrackUnsubscribed,(track)=>{try{track.detach().forEach(el=>el.remove())}catch{}liveRadioAudio=null;if(status)status.textContent="The presenter audio stopped. Waiting for the live audio track…"});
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
function playTrack(i,autoplay=true){
 if(!tracks.length){say("No published audio programmes are available yet. The administrator can upload audio in the Audio Library.");return}
 position=(i+tracks.length)%tracks.length;const t=tracks[position];streamMode=false;introPending=true;
 player.pause();player.src=t.media_url;player.loop=false;now.textContent=t.title||"THOCI Radio";
 say("Playlist mode • "+(position+1)+" of "+tracks.length+" • On-device playback");
 if(autoplay)speakIntroThenPlay();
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
   db.from("thoci_audios").select("id,title,media_url,published").eq("published",true).order("created_at",{ascending:true}).limit(200)
  ]);
  if(audio.error)throw audio.error;
  tracks=(audio.data||[]).filter(x=>/^https:\/\//i.test(x.media_url||"")&&/\.(mp3|m4a|aac|ogg|oga|wav)(?:$|[?#])/i.test(x.media_url||""));
  paintQueue();
  const url=setting.data?.value?.url;
  const form=$("thociRadioSettingsForm");if(form&&url)form.elements.url.value=url;
  if(url&&/^https:\/\//i.test(url)){
   streamMode=true;player.pause();player.src=url;player.loop=false;now.textContent="THOCI Radio • Live stream";
   say("Stream URL connected. Actual on-air status depends on the external radio provider transmitting.");
  }else if(tracks.length){playTrack(0,false);say("No continuous stream is configured. Published audio is available as a listener-side playlist.");}
  else{now.textContent="Station awaiting audio source";say("Connect an always-on stream or publish audio programmes in the THOCI Audio Library.");}
 }catch(e){say("Radio could not load: "+(e.message||"Please refresh."));}
}
player.addEventListener("ended",()=>{if(!streamMode&&tracks.length)playTrack(position+1,true)});
$("thociRadioLiveListenBtn")?.addEventListener("click",connectLiveRadio);
playBtn?.addEventListener("click",()=>{if(!player.paused){player.pause();return}if(!player.src){if(tracks.length){playTrack(0,true);return}else{say("No radio stream or published audio is configured yet.");return}}speakIntroThenPlay();});
player.addEventListener("pause",()=>{if(playBtn)playBtn.textContent="▶ Start Listening"});
player.addEventListener("play",()=>{if(playBtn)playBtn.textContent="Ⅱ Pause Radio";if("mediaSession" in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:now?.textContent||"THOCI Radio",artist:"The Heirs of Christ International",album:"THOCI Radio"});navigator.mediaSession.playbackState="playing";navigator.mediaSession.setActionHandler("play",()=>player.play().catch(()=>{}));navigator.mediaSession.setActionHandler("pause",()=>player.pause());}});
player.addEventListener("pause",()=>{if("mediaSession" in navigator)navigator.mediaSession.playbackState="paused"});
player.addEventListener("error",()=>say("Audio source unavailable. Check the stream or media URL."));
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
const tv=$("liveVideo");
if(tv){
 tv.addEventListener("play",()=>{radioWasPlaying=!player.paused;if(radioWasPlaying)player.pause();});
 tv.addEventListener("ended",()=>{if(radioWasPlaying){radioWasPlaying=false;player.play().catch(()=>say("TV broadcast ended. Tap Play to resume THOCI Radio."));}});
}
window.addEventListener("thoci:radio-recording-saved",()=>{load()});
startRadioLiveStatus();
window.addEventListener("thoci:media-loaded",()=>{if(!streamMode){tracks=(window.thociAudios||[]).filter(x=>/^https:\/\//i.test(x.media_url||"")&&/\.(mp3|m4a|aac|ogg|oga|wav)(?:$|[?#])/i.test(x.media_url||""));paintQueue();if(!player.src&&tracks.length)playTrack(0,false)}});
window.addEventListener("thoci-admin-ready",()=>{const f=$("thociRadioSettingsForm");if(f)f.hidden=window.isAdmin!==true});
if(form)form.hidden=!(window.isAdmin===true);
load();
})();