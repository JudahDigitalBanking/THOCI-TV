/* THOCI TV quick access to the integrated phone broadcast studio. */
(() => {
  "use strict";
  if (window.__thociPhoneStudioShortcut) return;
  window.__thociPhoneStudioShortcut = true;
  const style=document.createElement("style");
  style.textContent="#thociStudioLaunch{position:fixed;right:16px;bottom:18px;z-index:9998;border:0;border-radius:999px;padding:13px 17px;background:#d8ad4b;color:#071b49;font-weight:900;box-shadow:0 8px 28px #071b4940}";
  document.head.appendChild(style);
  const button=document.createElement("button");
  button.id="thociStudioLaunch";button.type="button";button.textContent="📡 GO LIVE";
  button.addEventListener("click",()=>{
    const target=document.getElementById("thociPhoneLiveStudio");
    if(!target){location.hash="#live";return;}
    if(location.hash!=="#live")location.hash="#live";
    target.scrollIntoView({behavior:"smooth",block:"center"});
    const start=document.getElementById("thociStartPhoneLive");
    if(start&&!start.disabled){start.focus({preventScroll:true});}
  });
  document.body.appendChild(button);
})();
