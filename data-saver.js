/* THOCI TV Low-Data controls: quality selector and mobile-data default */
(() => {
 const presets={auto:null,"144p":140000,"240p":280000,"360p":520000,"480p":900000,"720p":1800000};
 const isMobile=()=>/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
 const conn=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
 const isMobileData=()=>isMobile()&&(!conn||conn.type!=="wifi")&&(conn.saveData||/2g|3g|4g|slow-2g/i.test(conn.effectiveType||"")||conn.type==="cellular"||conn.type!=="wifi");
 const key="thoci-tv-data-quality";
 let quality=localStorage.getItem(key)||((isMobileData())?"240p":"auto");
 if(!(quality in presets)) quality="auto";
 const addUI=()=>{
  const video=document.getElementById("liveVideo");if(!video||document.getElementById("thociDataSaverPanel"))return;
  const box=document.createElement("div");box.id="thociDataSaverPanel";box.innerHTML='<div class="thoci-data-row"><label for="thociQuality">Streaming quality</label><select id="thociQuality"><option value="auto">Auto (adaptive)</option><option value="144p">144p — Ultra Saver</option><option value="240p">240p — Data Saver</option><option value="360p">360p — Standard</option><option value="480p">480p</option><option value="720p">720p HD</option></select><span id="thociQualityHint" aria-live="polite"></span></div><div class="thoci-data-note">Data Saver limits video bitrate when the stream provides selectable quality levels.</div>';
  video.insertAdjacentElement("afterend",box);
  const style=document.createElement("style");style.textContent="#thociDataSaverPanel{margin:10px 0;padding:12px;border:1px solid #dce1ea;border-radius:12px;background:#f7f8fb;color:#17233b;font-size:13px}.thoci-data-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.thoci-data-row label{font-weight:800}.thoci-data-row select{border:1px solid #cfd7e4;background:white;border-radius:8px;padding:8px}.thoci-data-note{color:#68748a;font-size:12px;margin-top:6px}";document.head.appendChild(style);
  const sel=box.querySelector("select");sel.value=quality;sel.addEventListener("change",()=>{quality=sel.value;localStorage.setItem(key,quality);apply(window.__thociHls);});
  updateHint();
 };
 const updateHint=()=>{const h=document.getElementById("thociQualityHint");if(h)h.textContent=quality==="auto"?"Adaptive bitrate": "Target bitrate cap";};
 const apply=hls=>{if(!hls||!hls.levels)return; if(quality==="auto"){hls.autoLevelEnabled=true;hls.autoLevelCapping=-1;}else{const cap=presets[quality];let best=-1;hls.levels.forEach((l,i)=>{const br=l.bitrate||l.averageBitrate||0;if(br<=cap&&(best<0||(hls.levels[best].bitrate||0)<br))best=i;});if(best<0)best=0;hls.autoLevelCapping=best;hls.currentLevel=best;hls.nextLevel=best;}updateHint();};
 window.__THOCIApplyQuality=apply;
 window.__THOCIDataSaver={getQuality:()=>quality,apply,defaults:{mobileData:"240p",wifi:"auto"}};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",addUI);else addUI();
})();
