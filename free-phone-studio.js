/* THOCI TV quick access to the integrated administrator phone broadcast studio. */
(() => {
  "use strict";
  if (window.__thociPhoneStudioShortcut) return;
  window.__thociPhoneStudioShortcut = true;
  const style=document.createElement("style");
  style.textContent="#thociStudioLaunch{position:fixed;right:16px;bottom:18px;z-index:9998;border:0;border-radius:999px;padding:13px 17px;background:#d8ad4b;color:#071b49;font-weight:900;box-shadow:0 8px 28px #071b4940}#thociStudioLaunch[hidden]{display:none!important}";
  document.head.appendChild(style);
  const panel=document.getElementById("adminPanel");
  const button=document.createElement("button");
  button.id="thociStudioLaunch";button.type="button";button.textContent="📡 GO LIVE";
  const syncVisibility=()=>{button.hidden=!panel||panel.classList.contains("hide");};
  button.addEventListener("click",()=>{
    const target=document.getElementById("thociPhoneLiveStudio");
    if(target)target.scrollIntoView({behavior:"smooth",block:"center"});
    else location.hash="#admin";
    document.getElementById("thociStartPhoneLive")?.focus({preventScroll:true});
  });
  document.body.appendChild(button);
  syncVisibility();
  if(panel)new MutationObserver(syncVisibility).observe(panel,{attributes:true,attributeFilter:["class"]});
})();
