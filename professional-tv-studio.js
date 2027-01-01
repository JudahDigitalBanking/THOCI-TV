/* THOCI TV Professional Studio: authenticated LiveKit publishing with composed scenes. */
(()=>{"use strict";
const $=id=>document.getElementById(id);
const SUPABASE_URL="https://jqvwvayrjmwphgpdnrbm.supabase.co",SUPABASE_KEY="sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP",TOKEN_URL=SUPABASE_URL+"/functions/v1/thoci-livekit-token",RECORDING_URL=SUPABASE_URL+"/functions/v1/thoci-livekit-recording",ROOM_NAME="thoci-tv-main";
let lowerThirdVisible=false;let sb=null,room=null,sdk=null,activeSocialRelay=null,activeYoutubeRelay=null,activeCloudRecording=null,relayStatus=null,cameraStream=null,screenStream=null,sourceVideo=null,activeSource=null,remoteCameras=new Map(),mediaItems=[],mediaIndex=-1,mediaUrl=null,raf=0,canvasStream=null,mixCtx=null,mixDestination=null,micSource=null,mediaSource=null,micGain=null,mediaGain=null,recorder=null,chunks=[],muted=false,live=false,activePresentation="",showLogo=true,showClock=true,showPrayer=true,prayerLineText="Prayer: 0700-7000566"+String.fromCharCode(10)+"WhatsApp: +2348101589945";
const brandLogo=new Image();brandLogo.src="./logo.svg";
const canvas=document.createElement("canvas");canvas.width=1920;canvas.height=1080;const ctx=canvas.getContext("2d");
const status=t=>{const e=$("status");if(e)e.textContent=t;const s=$("broadcastStatus");if(s)s.textContent=t;};
const err=e=>{console.error("THOCI Studio",e);status("ERROR · "+(e?.message||e));};
function addControls(){
 const bar=document.querySelector(".toolbar");if(!bar)return;
 const go=document.createElement("button");go.id="goLive";go.className="gold";go.textContent="🔴 GO LIVE TO THOCI TV";bar.insertBefore(go,bar.querySelector("#record"));
 const stop=document.createElement("button");stop.id="endLive";stop.textContent="■ END LIVE";stop.disabled=true;bar.insertBefore(stop,bar.querySelector("#record"));
 const label=document.createElement("span");label.id="broadcastStatus";label.className="status";label.textContent="LIVEKIT · OFFLINE";bar.append(label);
 const preview=document.querySelector(".preview");const slide=$("slide");
 if(slide){const ref=document.createElement("div");ref.id="slideRef";ref.className="muted";slide.after(ref);}
}
function refreshRemoteCameras(){const s=$("remoteCamera");if(!s)return;const chosen=s.value;s.innerHTML="<option value=\"local\">This device — local camera</option>";remoteCameras.forEach((v,id)=>{const o=document.createElement("option");o.value=id;o.textContent=v.participant.name||id;s.append(o)});if([...s.options].some(o=>o.value===chosen))s.value=chosen;}
function drawCover(text){ctx.fillStyle="#071b49";ctx.fillRect(0,0,1920,1080);ctx.fillStyle="#e1b84e";ctx.textAlign="center";ctx.font="bold 58px Georgia";if(brandLogo.complete&&brandLogo.naturalWidth)ctx.drawImage(brandLogo,760,300,400,400);ctx.fillStyle="#fff";ctx.font="42px Georgia";ctx.fillText(text||"RAISING HEIRS · TAKING NATIONS",960,535);}
function draw(){
 ctx.fillStyle="#030914";ctx.fillRect(0,0,canvas.width,canvas.height);
 const source=activeSource||sourceVideo;
 if(source&&source.readyState>=2&&source.videoWidth){const scale=Math.max(canvas.width/source.videoWidth,canvas.height/source.videoHeight);const w=source.videoWidth*scale,h=source.videoHeight*scale;ctx.drawImage(source,(canvas.width-w)/2,(canvas.height-h)/2,w,h);}else drawCover("RAISING HEIRS · TAKING NATIONS");
 // Optional media picture-in-picture, keeping presenter visible.
 const m=$("media"),im=$("image");
 if(m&&m.style.display!=="none"&&m.readyState>=2&&m.videoWidth){const w=520,h=w*m.videoHeight/m.videoWidth;ctx.fillStyle="#fff";ctx.fillRect(1350,35,535,Math.min(h+35,345));ctx.drawImage(m,1360,45,515,Math.min(h,325));}
 else if(im&&im.style.display!=="none"&&im.complete&&im.naturalWidth){ctx.drawImage(im,1370,50,500,280);}
 // Compact corner branding keeps the camera picture unobstructed.
 if(showLogo&&brandLogo.complete&&brandLogo.naturalWidth){ctx.fillStyle="#071b49d9";ctx.fillRect(1822,24,70,70);ctx.save();ctx.shadowColor="#ffe38a";ctx.shadowBlur=14+Math.sin(Date.now()/260)*7;ctx.drawImage(brandLogo,1830,32,54,54);ctx.restore();}
 if(showPrayer&&prayerLineText){const lines=prayerLineText.split(String.fromCharCode(10)).slice(0,2);ctx.font="bold 14px Arial";ctx.textAlign="left";const width=Math.min(430,Math.max(...lines.map(x=>ctx.measureText(x).width))+18);ctx.fillStyle="#071b49e8";ctx.fillRect(20,24,width,48);ctx.strokeStyle="#e1b84e";ctx.lineWidth=1;ctx.strokeRect(20,24,width,48);ctx.fillStyle="#ffe08a";lines.forEach((line,i)=>ctx.fillText(line,29,43+i*19));}
 if(showClock){const now=new Intl.DateTimeFormat("en-NG",{timeZone:"Africa/Lagos",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date());ctx.font="bold 18px Arial";ctx.textAlign="center";ctx.fillStyle="#071b49dd";ctx.fillRect(1770,1000,115,34);ctx.strokeStyle="#e1b84e";ctx.strokeRect(1770,1000,115,34);ctx.fillStyle="#fff";ctx.fillText(now,1827,1023);}
 if(lowerThirdVisible){ctx.fillStyle="#071b49f2";ctx.fillRect(55,835,980,145);ctx.fillStyle="#e1b84e";ctx.fillRect(55,835,9,145);ctx.fillStyle="#fff";ctx.textAlign="left";ctx.font="bold 43px Arial";ctx.fillText(($("lowerTitle").textContent||"").slice(0,55),88,900);ctx.fillStyle="#f7d981";ctx.font="27px Arial";ctx.fillText(($("lowerSub").textContent||"").slice(0,85),88,950);}
 const ticker=$("tickerText")?.textContent||"";if(ticker){const t=(ticker+"     •     ").repeat(4);const offset=(Date.now()/35)%(ctx.measureText(t).width||2000);ctx.fillStyle="#e1b84e";ctx.fillRect(0,1044,1920,36);ctx.fillStyle="#071b49";ctx.font="bold 18px Arial";ctx.fillText(t,1920-offset,1068);ctx.fillText(t,1920-offset+(ctx.measureText(t).width),1068);}
 const ref=$("reference")?.value||"",scripture=$("scriptureText")?.value||"",lyrics=$("lyricsText")?.value||"",presentation=activePresentation==="scripture"?scripture:activePresentation==="lyrics"?lyrics:"",presentationTitle=activePresentation==="lyrics"?($("lyricsTitle")?.value||"WORSHIP LYRICS"):ref;
 if(presentation){ctx.fillStyle="#071b49e8";ctx.fillRect(220,210,1480,600);ctx.strokeStyle="#e1b84e";ctx.lineWidth=8;ctx.strokeRect(220,210,1480,600);ctx.fillStyle="#e1b84e";ctx.textAlign="center";ctx.font="bold 38px Arial";ctx.fillText(presentationTitle.slice(0,70),960,300);ctx.fillStyle="#fff";ctx.font="48px Georgia";const words=presentation.split(/\s+/);let lines=[],line="";for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>1300){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);lines.slice(0,7).forEach((x,i)=>ctx.fillText(x,960,410+i*62));}
 raf=requestAnimationFrame(draw);
}
async function initAuth(){
 if(!window.supabase){await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";s.onload=resolve;s.onerror=()=>reject(new Error("Authentication library could not load."));document.head.append(s);});}
 if(!sb)sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:localStorage}});
 const {data,error}=await sb.auth.getSession();if(error)throw error;if(!data.session)throw new Error("Sign in to THOCI TV as an authorised administrator first, then open the studio from the admin dashboard.");
 return data.session;
}
async function loadSDK(){if(sdk)return sdk;const sources=["https://cdn.jsdelivr.net/npm/livekit-client@2.25.0/+esm","https://unpkg.com/livekit-client@2.25.0/dist/livekit-client.esm.mjs"];let last;for(const u of sources){try{sdk=await import(u);if(sdk.Room&&sdk.RoomEvent)return sdk;}catch(e){last=e;}}throw new Error("LiveKit client could not load: "+(last?.message||"network error"));}
async function getPublisherToken(){const {data}=await sb.auth.getSession(),token=data.session?.access_token;if(!token)throw new Error("Administrator session expired. Sign in again.");const r=await fetch(TOKEN_URL,{method:"POST",headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY,"Authorization":"Bearer "+token},body:JSON.stringify({role:"publisher",identity:"thoci-camera-"+(crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random().toString(16).slice(2)),name:"THOCI TV Professional Studio",room:ROOM_NAME})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"The server refused broadcast access. Confirm administrator permission and LiveKit configuration.");if(!d.serverUrl||!d.token)throw new Error("Secure LiveKit credentials were not returned.");return d;}
function getSourceVideo(){if(!$("sourceVideo")){const v=document.createElement("video");v.id="sourceVideo";v.autoplay=true;v.muted=true;v.playsInline=true;v.style.display="none";document.body.append(v);}return $("sourceVideo");}
async function refreshCameras(){const select=$("cameraDevice");if(!select||!navigator.mediaDevices?.enumerateDevices)return;const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==="videoinput");const previous=select.value;select.innerHTML="";devices.forEach((d,i)=>{const o=document.createElement("option");o.value=d.deviceId;o.textContent=d.label||"Camera "+(i+1);select.append(o)});if(devices.some(d=>d.deviceId===previous))select.value=previous;}
async function setCamera(deviceId){if(cameraStream)cameraStream.getTracks().forEach(t=>t.stop());cameraStream=await navigator.mediaDevices.getUserMedia({video:{...(deviceId?{deviceId:{exact:deviceId}}:{}),width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30}},audio:false});sourceVideo=getSourceVideo();sourceVideo.srcObject=cameraStream;await sourceVideo.play();activeSource=null;$("video").srcObject=cameraStream;await refreshCameras();status("CAMERA READY · "+(cameraStream.getVideoTracks()[0]?.label||"LOCAL CAMERA"));}
async function setScreen(){if(screenStream)screenStream.getTracks().forEach(t=>t.stop());screenStream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});sourceVideo=getSourceVideo();sourceVideo.srcObject=screenStream;await sourceVideo.play();$("video").srcObject=screenStream;screenStream.getVideoTracks()[0].addEventListener("ended",()=>{if(!live)status("SCREEN SHARE ENDED");});status("SCREEN SHARE READY · SCENE PREVIEW");}
async function setupAudio(){
 mixCtx=new AudioContext();mixDestination=mixCtx.createMediaStreamDestination();micGain=mixCtx.createGain();mediaGain=mixCtx.createGain();micGain.gain.value=+$("micVol").value/100;mediaGain.gain.value=+$("mediaVol").value/100;
 {const mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});micSource=mixCtx.createMediaStreamSource(mic);micSource.connect(micGain);micGain.connect(mixDestination);window.__thociStudioMic=mic;}
 const m=$("media");if(m&&m.src&&!mediaSource){try{mediaSource=mixCtx.createMediaElementSource(m);mediaSource.connect(mediaGain);mediaGain.connect(mixDestination);mediaGain.connect(mixCtx.destination);}catch(e){console.warn("Media deck audio mix unavailable",e);}}
 await mixCtx.resume();ensureMediaAudioSource();
}
async function goLive(){
 if(live)return;try{
 status("CHECKING ADMIN ACCESS…");await initAuth();await loadSDK();
 if(!cameraStream&&!screenStream)await setCamera();
 await setupAudio();
 canvasStream=canvas.captureStream(30);const audioTracks=mixDestination.stream.getAudioTracks();audioTracks.forEach(t=>canvasStream.addTrack(t));
 const credentials=await getPublisherToken();const {Room,RoomEvent}=sdk;room=new Room({adaptiveStream:true,dynacast:true});
 room.on(RoomEvent.Disconnected,()=>{if(live){live=false;status("LIVE CONNECTION LOST · RECONNECT REQUIRED");$("goLive").disabled=false;$("endLive").disabled=true;}});
 room.on(RoomEvent.TrackSubscribed,(track,publication,participant)=>{
  if(track.kind!=="video")return;
  const video=document.createElement("video");video.autoplay=true;video.playsInline=true;video.muted=true;video.style.display="none";video.dataset.participant=participant.identity;document.body.append(video);
  track.attach(video);remoteCameras.set(participant.identity,{video,participant,track});refreshRemoteCameras();
  if($("status"))status("REMOTE CAMERA CONNECTED · "+(participant.name||participant.identity));
 });
 room.on(RoomEvent.TrackUnsubscribed,(track,publication,participant)=>{
  const item=remoteCameras.get(participant.identity);
  if(item&&item.track===track){track.detach(item.video);item.video.remove();remoteCameras.delete(participant.identity);if(activeSource===item.video){activeSource=sourceVideo;$("video").srcObject=sourceVideo?.srcObject||null;}refreshRemoteCameras();}
 });
 room.on(RoomEvent.ParticipantDisconnected,(participant)=>{
  const item=remoteCameras.get(participant.identity);if(item){item.video.remove();remoteCameras.delete(participant.identity);if(activeSource===item.video){activeSource=sourceVideo;$("video").srcObject=sourceVideo?.srcObject||null;}refreshRemoteCameras();}
 });
 await room.connect(credentials.serverUrl,credentials.token);
 const videoTrack=new sdk.LocalVideoTrack(canvasStream.getVideoTracks()[0]);await room.localParticipant.publishTrack(videoTrack,{simulcast:true});
 const audioTrack=new sdk.LocalAudioTrack(audioTracks[0]);await room.localParticipant.publishTrack(audioTrack);
 live=true;$("goLive").disabled=true;$("endLive").disabled=false;status("🔴 LIVE ON THOCI TV · "+ROOM_NAME);checkRelayStatus().catch(err);updateRelayButtons();try{await startCloudRecording();status("🔴 LIVE ON THOCI TV · CLOUD RECORDING ACTIVE");}catch(recordError){console.error("Automatic THOCI cloud recording failed",recordError);status("🔴 LIVE ON THOCI TV · CLOUD RECORDING NEEDS ATTENTION: "+(recordError?.message||recordError));if($("cloudRecordingStatus"))$("cloudRecordingStatus").textContent="AUTOMATIC CLOUD RECORDING FAILED · "+(recordError?.message||recordError);}
 }catch(e){err(e);await cleanupTracks(false);$("goLive").disabled=false;}
}
async function relayRequest(action,details={}){
 const {data}=await sb.auth.getSession(),token=data.session?.access_token;
 if(!token)throw new Error("Administrator session expired. Sign in again.");
 const response=await fetch(SUPABASE_URL+"/functions/v1/thoci-facebook-relay",{method:"POST",headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY,"Authorization":"Bearer "+token},body:JSON.stringify({action,...details})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(result.error||"External broadcast request failed.");
 return result;
}
function updateRelayButtons(){
 const checked=!!relayStatus,fbPasted=!!($("facebookRtmpUrl")?.value.trim()&&$("facebookStreamKey")?.value.trim()),ytPasted=!!($("youtubeRtmpUrl")?.value.trim()&&$("youtubeStreamKey")?.value.trim()),fb=!!(relayStatus?.facebookConfigured||relayStatus?.tiktokConfigured||fbPasted),yt=!!(relayStatus?.youtubeConfigured||ytPasted);
 $("startFacebookRelay").disabled=!(live&&checked&&fb&&relayStatus.externalRelayEnabled&&!activeSocialRelay);
 $("stopFacebookRelay").disabled=!activeSocialRelay;
 $("startYoutubeRelay").disabled=!(live&&checked&&yt&&!activeYoutubeRelay);
 $("stopYoutubeRelay").disabled=!activeYoutubeRelay;
 $("startCloudRecording").disabled=!(live&&!activeCloudRecording);$("stopCloudRecording").disabled=!activeCloudRecording;
}
async function checkRelayStatus(){
 $("checkDestinations").disabled=true;$("destinationStatus").textContent="Checking secure server configuration…";
 try{
  await initAuth();relayStatus=await relayRequest("status");
  $("facebookDestinationList").textContent=relayStatus.facebookDestinations?.length?relayStatus.facebookDestinations.join(" · "):"No Facebook Page RTMPS destinations configured.";
  $("youtubeDestinationList").textContent=relayStatus.youtubeDestinations?.length?relayStatus.youtubeDestinations.join(" · "):"No YouTube RTMPS destinations configured.";
  $("relaySafetyNote").textContent=(relayStatus.externalRelayEnabled?"Facebook/TikTok relay safety gate enabled.":"Facebook/TikTok relay locked: owner must verify the LiveKit plan and enable the server safety setting.")+" YouTube uses a separate monthly safety allowance.";
  $("destinationStatus").textContent="LiveKit "+(relayStatus.livekitConfigured?"connected":"not configured")+" · "+(relayStatus.facebookDestinationCount||0)+" Facebook Page(s) · "+(relayStatus.youtubeDestinationCount||0)+" YouTube channel(s) · "+(relayStatus.tiktokConfigured?"TikTok ready":"TikTok not configured");
 }catch(error){$("destinationStatus").textContent="CHECK FAILED · "+error.message;relayStatus=null;}
 finally{$("checkDestinations").disabled=false;updateRelayButtons();}
}
async function startSocialRelay(){
 if(!live||!room)throw new Error("Start the THOCI TV programme first.");
 const url=$("facebookRtmpUrl").value.trim(),key=$("facebookStreamKey").value.trim();const destinations=url&&key?[{platform:"Facebook",url,key}]:[];
 $("startFacebookRelay").disabled=true;$("destinationStatus").textContent="Starting Facebook/TikTok simulcast…";
 try{activeSocialRelay=await relayRequest("start",{destinations});$("destinationStatus").textContent="🔴 SOCIAL SIMULCAST STARTED · "+(activeSocialRelay.destinations||[]).join(" · ");$("stopFacebookRelay").disabled=false;}
 catch(error){$("destinationStatus").textContent="SOCIAL SIMULCAST NOT STARTED · "+error.message;throw error;}
 finally{updateRelayButtons();}
}
async function stopSocialRelay(){
 if(!activeSocialRelay)return;$("stopFacebookRelay").disabled=true;
 try{await relayRequest("stop",{egressId:activeSocialRelay.egressId});activeSocialRelay=null;$("destinationStatus").textContent="Facebook/TikTok simulcast stop requested.";}
 catch(error){$("destinationStatus").textContent="STOP NEEDS ATTENTION · "+error.message;throw error;}
 finally{updateRelayButtons();}
}
async function startYoutubeRelay(){
 if(!live||!room)throw new Error("Start the THOCI TV programme first.");
 const url=$("youtubeRtmpUrl").value.trim(),key=$("youtubeStreamKey").value.trim();const destinations=url&&key?[{platform:"YouTube",url,key}]:[];
 $("startYoutubeRelay").disabled=true;$("destinationStatus").textContent="Starting protected YouTube simulcast…";
 try{activeYoutubeRelay=await relayRequest("start_youtube",{destinations});$("destinationStatus").textContent="🔴 YOUTUBE SIMULCAST STARTED · "+(activeYoutubeRelay.destinations||[]).join(" · ")+" · allowance "+activeYoutubeRelay.maxSeconds+" seconds";$("stopYoutubeRelay").disabled=false;}
 catch(error){$("destinationStatus").textContent="YOUTUBE NOT STARTED · "+error.message;throw error;}
 finally{updateRelayButtons();}
}
async function stopYoutubeRelay(){
 if(!activeYoutubeRelay)return;$("stopYoutubeRelay").disabled=true;
 try{await relayRequest("stop_youtube",{egressId:activeYoutubeRelay.egressId});activeYoutubeRelay=null;$("destinationStatus").textContent="YouTube simulcast stop requested.";}
 catch(error){$("destinationStatus").textContent="YOUTUBE STOP NEEDS ATTENTION · "+error.message;throw error;}
 finally{updateRelayButtons();}
}
async function recordingRequest(action,details={}){
 const {data}=await sb.auth.getSession(),token=data.session?.access_token;
 if(!token)throw new Error("Administrator session expired. Sign in again.");
 const response=await fetch(RECORDING_URL,{method:"POST",headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY,"Authorization":"Bearer "+token},body:JSON.stringify({action,...details})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(result.error||"Cloud recording request failed.");
 return result;
}
async function startCloudRecording(){
 if(!live||!room)throw new Error("Start the THOCI TV programme first.");
 $("startCloudRecording").disabled=true;$("cloudRecordingStatus").textContent="Starting secure cloud recording…";
 try{activeCloudRecording=await recordingRequest("start",{title:$("title").value.trim()||"THOCI TV Live Broadcast",room:ROOM_NAME});$("cloudRecordingStatus").textContent="🔴 CLOUD RECORDING ACTIVE · "+activeCloudRecording.filepath;updateRelayButtons();}
 catch(error){$("cloudRecordingStatus").textContent="CLOUD RECORDING NOT STARTED · "+error.message;throw error;}
 finally{updateRelayButtons();}
}
async function stopCloudRecording(){
 if(!activeCloudRecording)return;$("stopCloudRecording").disabled=true;$("cloudRecordingStatus").textContent="Stopping and publishing recording to the THOCI TV archive…";
 const saved=activeCloudRecording;
 try{const result=await recordingRequest("stop",{egressId:saved.egressId,filepath:saved.filepath,title:saved.title,room:ROOM_NAME});activeCloudRecording=null;$("cloudRecordingStatus").textContent="✅ "+(result.message||"Cloud recording saved.")+(result.recordingUrl?" · "+result.recordingUrl:"");}
 catch(error){$("cloudRecordingStatus").textContent="ARCHIVE NEEDS ATTENTION · "+error.message;throw error;}
 finally{updateRelayButtons();}
}
async function endLive(){
 if(!live&&!room)return;status("ENDING BROADCAST…");
 try{if(activeSocialRelay)await stopSocialRelay();if(activeYoutubeRelay)await stopYoutubeRelay();if(activeCloudRecording)await stopCloudRecording();}
 catch(e){status("STOP ACTION NEEDS ATTENTION · "+e.message+" · Broadcast remains live so you can retry.");return;}
 live=false;try{if(room)await room.disconnect()}catch(e){console.warn(e)}room=null;
 await cleanupTracks(true);$("goLive").disabled=false;$("endLive").disabled=true;updateRelayButtons();status("BROADCAST ENDED");
}
async function cleanupTracks(stopCamera){if(canvasStream)canvasStream.getTracks().forEach(t=>t.stop());canvasStream=null;if(window.__thociStudioMic){window.__thociStudioMic.getTracks().forEach(t=>t.stop());window.__thociStudioMic=null;}if(mixCtx){try{await mixCtx.close()}catch{}mixCtx=null;}mixDestination=null;micSource=null;mediaSource=null;micGain=null;mediaGain=null;if(stopCamera){[cameraStream,screenStream].filter(Boolean).forEach(s=>s.getTracks().forEach(t=>t.stop()));cameraStream=screenStream=null;sourceVideo=null;$("video").srcObject=null;}}
function recordComposed(){if(!cameraStream&&!screenStream){status("Start camera or screen share first.");return;}try{const stream=canvas.captureStream(30);if(mixDestination)mixDestination.stream.getAudioTracks().forEach(t=>stream.addTrack(t));const mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(x=>MediaRecorder.isTypeSupported(x));recorder=new MediaRecorder(stream,mime?{mimeType:mime}:{});chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>{const url=URL.createObjectURL(new Blob(chunks,{type:recorder.mimeType||"video/webm"}));const a=document.createElement("a");a.href=url;a.download="THOCI-TV-studio-"+new Date().toISOString().replace(/[:.]/g,"-")+".webm";a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);$("recordState").textContent="Composed programme recording saved to this device.";};recorder.start(1000);$("record").disabled=true;$("stopRecord").disabled=false;status(live?"🔴 LIVE + LOCAL RECORDING":"LOCAL COMPOSED RECORDING");}catch(e){err(e);}}
addControls();
$("camera").onclick=()=>setCamera($("cameraDevice")?.value).catch(err);$("cameraDevice")?.addEventListener("change",e=>setCamera(e.target.value).catch(err));$("remoteCamera")?.addEventListener("change",e=>{const item=remoteCameras.get(e.target.value);if(item){activeSource=item.video;$("video").srcObject=item.video.srcObject;status("PROGRAM SOURCE · REMOTE PHONE CAMERA");}else{activeSource=sourceVideo;$("video").srcObject=sourceVideo?.srcObject||null;status("PROGRAM SOURCE · LOCAL CAMERA");}});navigator.mediaDevices?.addEventListener?.("devicechange",()=>refreshCameras().catch(err));refreshCameras().catch(err);$("screen").onclick=()=>setScreen().catch(err);
$("stop").onclick=()=>{[cameraStream,screenStream].filter(Boolean).forEach(s=>s.getTracks().forEach(t=>t.stop()));cameraStream=screenStream=null;sourceVideo=null;activeSource=null;$("video").srcObject=null;status("PREVIEW STOPPED");};
$("goLive").onclick=goLive;$("endLive").onclick=endLive;async function loadSavedDestinations(){try{await initAuth();const saved=await relayRequest("get_destinations");for(const x of(saved.destinations||[])){if(x.platform==="Facebook"){$("facebookRtmpUrl").value=x.url;$("facebookStreamKey").value=x.key;}if(x.platform==="YouTube"){$("youtubeRtmpUrl").value=x.url;$("youtubeStreamKey").value=x.key;}}$("savedKeysStatus").textContent=(saved.destinations||[]).length?"Saved stream details loaded securely. You can edit and save updates.":"No stream details saved yet. Enter them once and press Save / Update.";updateRelayButtons();}catch(e){$("savedKeysStatus").textContent="Sign in as THOCI administrator to load saved stream details.";}}async function saveBroadcastKeys(){const destinations=[];if($("facebookRtmpUrl").value.trim()&&$("facebookStreamKey").value.trim())destinations.push({platform:"Facebook",url:$("facebookRtmpUrl").value.trim(),key:$("facebookStreamKey").value.trim()});if($("youtubeRtmpUrl").value.trim()&&$("youtubeStreamKey").value.trim())destinations.push({platform:"YouTube",url:$("youtubeRtmpUrl").value.trim(),key:$("youtubeStreamKey").value.trim()});if(!destinations.length)throw new Error("Enter at least one complete destination before saving.");await initAuth();const result=await relayRequest("save_destinations",{destinations});$("savedKeysStatus").textContent=result.message+" · "+result.saved.join(", ");updateRelayButtons();} $("saveBroadcastKeys").onclick=()=>saveBroadcastKeys().catch(err);loadSavedDestinations();$("facebookRtmpUrl").addEventListener("input",updateRelayButtons);$("facebookStreamKey").addEventListener("input",updateRelayButtons);$("youtubeRtmpUrl").addEventListener("input",updateRelayButtons);$("youtubeStreamKey").addEventListener("input",updateRelayButtons);$("checkDestinations").onclick=()=>checkRelayStatus().catch(err);$("startFacebookRelay").onclick=()=>startSocialRelay().catch(err);$("stopFacebookRelay").onclick=()=>stopSocialRelay().catch(err);$("startYoutubeRelay").onclick=()=>startYoutubeRelay().catch(err);$("stopYoutubeRelay").onclick=()=>stopYoutubeRelay().catch(err);$("startCloudRecording").onclick=()=>startCloudRecording().catch(err);$("stopCloudRecording").onclick=()=>stopCloudRecording().catch(err);
$("micVol").oninput=e=>{if(micGain)micGain.gain.value=+e.target.value/100;};$("mediaVol").oninput=e=>{if(mediaGain)mediaGain.gain.value=+e.target.value/100;$("media").volume=+e.target.value/100;};
$("record").onclick=recordComposed;$("stopRecord").onclick=()=>{if(recorder&&recorder.state!=="inactive")recorder.stop();$("record").disabled=false;$("stopRecord").disabled=true;};
function loadMediaAt(i,autoPlay=true){if(!mediaItems.length)return;mediaIndex=(i+mediaItems.length)%mediaItems.length;const it=mediaItems[mediaIndex],m=$("media"),im=$("image");m.pause();m.onended=null;m.removeAttribute("src");im.style.display="none";m.style.display="block";if(it.file.type.startsWith("image/")){m.style.display="none";im.src=it.url;im.style.display="block";status("PLAYLIST IMAGE · "+it.file.name);}else{m.src=it.url;m.load();m.volume=+$("mediaVol").value/100;m.onended=()=>loadMediaAt(mediaIndex+1,true);if(autoPlay){const start=()=>m.play().then(()=>status("PLAYING "+(mediaIndex+1)+" OF "+mediaItems.length+" · "+it.file.name)).catch(()=>status("Playlist is ready. Tap Play to begin; the next item will play automatically."));m.addEventListener("canplay",start,{once:true});}if(live)status("MEDIA PLAYLIST UPDATED · next item will auto-play.");}document.querySelectorAll("#playlist li").forEach((li,n)=>li.style.outline=n===mediaIndex?"2px solid #d8b65f":"none");ensureMediaAudioSource();}
function ensureMediaAudioSource(){const m=$("media");if(!mixCtx||!m||!m.src||mediaSource)return;try{mediaSource=mixCtx.createMediaElementSource(m);mediaGain=mixCtx.createGain();mediaGain.gain.value=+$("mediaVol").value/100;mediaSource.connect(mediaGain);mediaGain.connect(mixDestination);mediaGain.connect(mixCtx.destination);}catch(e){console.warn("Media audio routing unavailable",e);}}
$("files").onchange=e=>{for(const f of e.target.files){mediaItems.push({file:f,url:URL.createObjectURL(f)});}const list=$("playlist");list.innerHTML="";mediaItems.forEach((it,i)=>{const li=document.createElement("li"),b=document.createElement("button");li.append(document.createTextNode((i+1)+". "+it.file.name));b.textContent="Play";b.onclick=()=>loadMediaAt(i,true);li.append(b);list.append(li);});if(mediaItems.length)loadMediaAt(0,true);};
$("playMedia").onclick=()=>$("media").play().catch(()=>status("Tap Play again to allow browser playback."));$("pauseMedia").onclick=()=>$("media").pause();$("clearMedia").onclick=()=>{$("media").pause();$("media").onended=null;$("media").removeAttribute("src");$("image").style.display="none";mediaSource=null;mediaItems.forEach(x=>URL.revokeObjectURL(x.url));mediaItems=[];mediaIndex=-1;$("playlist").innerHTML="";};
const toggleLogo=$("toggleLogo"),toggleClock=$("toggleClock"),togglePrayer=$("togglePrayer"),updatePrayer=$("updatePrayerLine"),prayerInput=$("prayerLineText");if(toggleLogo)toggleLogo.onclick=()=>{showLogo=!showLogo;toggleLogo.textContent=showLogo?"Hide Logo":"Show Logo";};if(toggleClock)toggleClock.onclick=()=>{showClock=!showClock;toggleClock.textContent=showClock?"Hide Clock":"Show Clock";$("previewClock").style.display=showClock?"block":"none";};if(togglePrayer)togglePrayer.onclick=()=>{showPrayer=!showPrayer;togglePrayer.textContent=showPrayer?"Hide Prayer Line":"Show Prayer Line";$("previewPrayer").style.display=showPrayer?"block":"none";};if(updatePrayer)updatePrayer.onclick=()=>{prayerLineText=(prayerInput?.value||"").trim()||("Prayer: 0700-7000566"+String.fromCharCode(10)+"WhatsApp: +2348101589945");$("previewPrayer").textContent=prayerLineText;$("previewPrayer").style.display=showPrayer?"block":"none";};function updateNigeriaClock(){const el=$("previewClock");if(el)el.textContent=new Intl.DateTimeFormat("en-NG",{timeZone:"Africa/Lagos",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date())+" WAT";}updateNigeriaClock();setInterval(updateNigeriaClock,1000);$("showLower").onclick=()=>{ $("lowerTitle").textContent=$("title").value.trim()||"LIVE WITH THOCI"; $("lowerSub").textContent=$("subtitle").value.trim()||"Raising Heirs • Taking Nations"; lowerThirdVisible=true; $("lower").style.display="block"; status("LOWER THIRD ON · PREVIEW + BROADCAST"); }; $("hideLower").onclick=()=>{ lowerThirdVisible=false; $("lower").style.display="none"; status("LOWER THIRD HIDDEN"); };$("applyTicker").onclick=()=>$("tickerText").textContent=$("ticker").value+" · ";
async function fetchBiblePassage(){
 const reference=$("bibleSearch").value.trim()||$("reference").value.trim();
 if(!reference){$("bibleStatus").textContent="Enter a Bible reference, e.g. John 3:16.";return;}
 const translation=$("bibleTranslation").value||"kjv";
 $("fetchBible").disabled=true;$("bibleStatus").textContent="Loading "+reference+" ("+translation.toUpperCase()+")…";
 try{
  const apiUrl="https://bible-api.com/"+encodeURIComponent(reference).replace(/%20/g,"+")+"?translation="+encodeURIComponent(translation);
  const response=await fetch(apiUrl,{method:"GET",headers:{Accept:"application/json"},cache:"no-store"});
  const data=await response.json().catch(()=>null);
  if(!response.ok)throw new Error(data?.error||data?.message||("Bible service returned HTTP "+response.status+"."));
  if(!Array.isArray(data?.verses)||!data.verses.length)throw new Error(data?.error||"No verses found. Check the book, chapter and verse.");
  $("reference").value=data.reference||reference;
  $("scriptureText").value=data.verses.map(v=>"("+v.verse+") "+String(v.text||"").trim()).join("\n");
  $("bibleStatus").textContent=(data.reference||reference)+" · "+(data.translation_name||translation.toUpperCase())+" · "+data.verses.length+" verse(s) loaded.";
  status("SCRIPTURE LOADED · "+(data.translation_name||translation.toUpperCase()));
 }catch(error){
  console.error("THOCI Bible lookup failed",error);
  $("bibleStatus").textContent="Unable to load passage: "+(error.message||"Network error")+". You can still paste scripture text manually.";
 }finally{$("fetchBible").disabled=false;}
}
$("fetchBible").onclick=fetchBiblePassage;
$("bibleSearch").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();fetchBiblePassage();}});
$("showScripture").onclick=()=>{const ref=$("reference").value.trim(),body=$("scriptureText").value.trim();if(!body){$("bibleStatus").textContent="Load or enter scripture text before displaying it.";return;}activePresentation="scripture";$("scriptureOverlayRef").textContent=ref||"HOLY BIBLE";$("scriptureOverlayText").textContent=body;$("scriptureOverlay").style.display="block";status("BIBLE SCRIPTURE ON · PREVIEW + BROADCAST");};
$("hideScripture").onclick=()=>{if(activePresentation==="scripture")activePresentation="";$("scriptureOverlay").style.display="none";status("SCRIPTURE DISPLAY HIDDEN");};
$("showLyrics").onclick=()=>{activePresentation="lyrics";$("slide").textContent=(($("lyricsTitle").value||"WORSHIP LYRICS")+"\\n"+$("lyricsText").value);$("slide").style.whiteSpace="pre-wrap";status("WORSHIP LYRICS DISPLAY ON");};$("hideLyrics").onclick=()=>{if(activePresentation==="lyrics")activePresentation="";status("LYRICS DISPLAY HIDDEN");};$("quickImages").onclick=()=>$("files").click();$("quickMedia").onclick=()=>$("files").click();$("quickShare").onclick=()=>setScreen().catch(err);$("quickAudio").onclick=()=>$("micVol").scrollIntoView({behavior:"smooth",block:"center"});
document.querySelectorAll(".scene").forEach(b=>b.onclick=()=>{if(b.dataset.scene==="camera")setCamera($("cameraDevice")?.value).catch(err);else if(b.dataset.scene==="screen")setScreen().catch(err);else{activeSource=null;sourceVideo=null;$("video").srcObject=null;status("STANDBY SCENE");}});
$("muteButton")?.addEventListener("click",()=>{if(micGain){muted=!muted;micGain.gain.value=muted?0:+$("micVol").value/100;$("muteButton").textContent=muted?"Unmute microphone":"Mute microphone";}});
window.addEventListener("beforeunload",()=>{if(room)room.disconnect();[cameraStream,screenStream].filter(Boolean).forEach(s=>s.getTracks().forEach(t=>t.stop()));mediaItems.forEach(x=>URL.revokeObjectURL(x.url));cancelAnimationFrame(raf);});
getSourceVideo();raf=requestAnimationFrame(draw);status("STUDIO READY · SIGN IN THROUGH THOCI TV ADMIN DASHBOARD TO PUBLISH");
})();