/* THOCI TV Free Phone Studio
 * Browser camera preview and local recording only. This does NOT transmit a live stream.
 * No paid services, credentials, or third-party tracking are used.
 */
(() => {
  "use strict";
  if (window.__thociFreePhoneStudioLoaded) return;
  window.__thociFreePhoneStudioLoaded = true;
  const css = `
  #thociStudioLaunch{position:fixed;right:18px;bottom:20px;z-index:9998;border:0;border-radius:999px;padding:13px 18px;background:#d8ad4b;color:#071b49;font-weight:900;box-shadow:0 8px 28px #071b4940}
  #thociStudioModal{position:fixed;inset:0;z-index:9999;background:#071326eF;display:none;overflow:auto;padding:18px}
  #thociStudioModal.open{display:block}
  #thociStudioCard{max-width:760px;margin:24px auto;background:#fff;border-radius:18px;padding:22px;color:#17233b}
  #thociStudioCard h2{font:32px Georgia;color:#071b49;margin:0 0 8px}
  #thociStudioVideo{width:100%;max-height:55vh;aspect-ratio:16/9;background:#071326;border-radius:12px;object-fit:contain}
  #thociStudioCard button{border:0;border-radius:9px;padding:11px 15px;font-weight:800;margin:5px 5px 5px 0;background:#071b49;color:white}
  #thociStudioCard button.secondary{background:#e9edf5;color:#071b49}
  #thociStudioNotice{padding:12px;background:#f2f5fa;border-radius:10px;margin:12px 0;font-size:14px}
  #thociStudioCard a{color:#174a98;text-decoration:underline}
  @media(max-width:600px){#thociStudioCard{padding:16px;margin:8px auto}#thociStudioLaunch{right:12px;bottom:12px}}
  `;
  const style=document.createElement("style");style.textContent=css;document.head.appendChild(style);
  const modal=document.createElement("div");modal.id="thociStudioModal";modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");modal.setAttribute("aria-label","THOCI TV Free Phone Studio");
  modal.innerHTML=`<div id="thociStudioCard">
    <div style="display:flex;justify-content:space-between;gap:12px;align-items:center"><div><div style="font-size:11px;letter-spacing:.15em;font-weight:900;color:#a77b24">THOCI TV • FREE TOOL</div><h2>Phone Studio</h2></div><button class="secondary" id="thociStudioClose" type="button" aria-label="Close">Close ✕</button></div>
    <p>Use your phone camera to prepare and record a ministry programme without a subscription.</p>
    <video id="thociStudioVideo" playsinline autoplay muted></video>
    <div style="margin:12px 0"><button id="thociStudioStart" type="button">Start camera</button><button id="thociStudioRecord" type="button" disabled>Start recording</button><button id="thociStudioStop" type="button" disabled>Stop recording</button><button id="thociStudioCameraOff" class="secondary" type="button">Turn camera off</button></div>
    <div id="thociStudioNotice" role="status" aria-live="polite">Ready. Camera access is requested only after you tap Start camera.</div>
    <div id="thociStudioDownload"></div>
    <hr style="border:0;border-top:1px solid #e6e9ef;margin:18px 0">
    <h3 style="color:#071b49">Go live on social channels</h3>
    <p>For a free live service today, use the official Facebook or YouTube mobile app on this phone. Sign in to THOCI's authorised channel, select Go Live, grant camera/microphone access and start the broadcast there.</p>
    <p><a href="https://www.facebook.com/live/producer/" target="_blank" rel="noopener">Facebook Live Producer</a> · <a href="https://studio.youtube.com/" target="_blank" rel="noopener">YouTube Studio</a></p>
    <div style="background:#fff8e7;border-left:4px solid #d8ad4b;padding:12px;border-radius:8px;font-size:13px"><b>Important:</b> This free in-app studio previews the camera and records a file on your device. It does not send a live stream to THOCI TV, Facebook or YouTube, and it does not run when your phone is closed. A real 24/7 channel needs an always-on video host/origin and delivery bandwidth; no such free unlimited service is currently connected. Do not broadcast films or music unless THOCI has the required rights.</div>
  </div>`;
  document.body.appendChild(modal);
  const launch=document.createElement("button");launch.id="thociStudioLaunch";launch.type="button";launch.textContent="📹 Phone Studio";launch.setAttribute("aria-haspopup","dialog");document.body.appendChild(launch);
  const $=id=>document.getElementById(id),video=$("thociStudioVideo"),notice=$("thociStudioNotice");
  let stream=null,recorder=null,chunks=[],recordedUrl=null;
  const say=s=>notice.textContent=s;
  function close(){modal.classList.remove("open");stopCamera();}
  function stopCamera(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}video.srcObject=null;$("thociStudioRecord").disabled=true;$("thociStudioCameraOff").disabled=true;}
  launch.addEventListener("click",()=>modal.classList.add("open"));
  $("thociStudioClose").addEventListener("click",close);
  modal.addEventListener("click",e=>{if(e.target===modal)close();});
  $("thociStudioStart").addEventListener("click",async()=>{
    if(!navigator.mediaDevices?.getUserMedia){say("Camera access is unavailable. Open THOCI TV over HTTPS in a supported browser.");return;}
    try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user"},audio:true});video.srcObject=stream;await video.play();$("thociStudioRecord").disabled=false;$("thociStudioCameraOff").disabled=false;say("Camera and microphone are ready. Check your framing and sound before recording.");}
    catch(e){say("Could not start camera: "+(e.message||"Permission was denied. Check browser camera and microphone permissions."));}
  });
  $("thociStudioRecord").addEventListener("click",()=>{
    if(!stream||!window.MediaRecorder){say("Recording is not supported in this browser.");return;}
    try{chunks=[];const mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(x=>MediaRecorder.isTypeSupported(x));recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
      recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
      recorder.onstop=()=>{if(recordedUrl)URL.revokeObjectURL(recordedUrl);const blob=new Blob(chunks,{type:recorder.mimeType||"video/webm"});recordedUrl=URL.createObjectURL(blob);const a=document.createElement("a");a.href=recordedUrl;a.download="THOCI-TV-recording-"+new Date().toISOString().replace(/[:.]/g,"-")+".webm";a.textContent="Download your recording";a.style.display="inline-block";a.style.margin="12px 0";$("thociStudioDownload").replaceChildren(a);say("Recording saved temporarily in this page. Tap Download your recording to keep it on your phone.");};
      recorder.start(1000);$("thociStudioRecord").disabled=true;$("thociStudioStop").disabled=false;say("Recording in progress. Keep this page open and your phone awake.");
    }catch(e){say("Recording could not start: "+e.message);}
  });
  $("thociStudioStop").addEventListener("click",()=>{if(recorder&&recorder.state!=="inactive"){recorder.stop();$("thociStudioStop").disabled=true;$("thociStudioRecord").disabled=!stream;}});
  $("thociStudioCameraOff").addEventListener("click",()=>{stopCamera();say("Camera and microphone are off.");});
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&recorder?.state==="recording")say("Recording is still running only while the browser remains active. Avoid locking or closing your phone.");});
  window.addEventListener("pagehide",()=>{stopCamera();if(recordedUrl)URL.revokeObjectURL(recordedUrl);});
})();
