/* THOCI TV Global Data Saver — default ON, member can opt out on this device. */
(() => {
  "use strict";
  const KEY = "thoci-tv-global-data-saver";
  let enabled = localStorage.getItem(KEY) !== "off";
  const isLive = el => !!el.closest("#live,#channel,#thociHomeAutoplay,#thociHomePlayer,#thociChannelPlayer");
  function tune(root=document) {
    root.querySelectorAll?.("img").forEach(img => {
      if (!img.hasAttribute("loading")) img.loading = "lazy";
      img.decoding = "async";
      if ("fetchPriority" in img && !img.closest(".hero,.hero-carousel")) img.fetchPriority = "low";
    });
    root.querySelectorAll?.("iframe").forEach(frame => {
      if (!frame.hasAttribute("loading")) frame.loading = "lazy";
    });
    root.querySelectorAll?.("video").forEach(video => {
      if (enabled) {
        video.preload = isLive(video) ? "metadata" : "none";
        video.setAttribute("playsinline", "");
      }
    });
    root.querySelectorAll?.("audio").forEach(audio => {
      if (enabled) audio.preload = "none";
    });
  }
  function updateButton() {
    const button = document.getElementById("thociGlobalDataSaver");
    if (!button) return;
    button.textContent = enabled ? "▣ Data Saver: ON" : "Data Saver: OFF";
    button.title = enabled ? "Low-data mode is active. Tap to use standard data." : "Standard data mode is active. Tap to save data.";
    button.setAttribute("aria-pressed", String(enabled));
  }
  function renderControl() {
    if (document.getElementById("thociGlobalDataSaver")) return;
    const button = document.createElement("button");
    button.id = "thociGlobalDataSaver";
    button.type = "button";
    button.setAttribute("aria-label", "Toggle THOCI TV data saver");
    button.style.cssText = "position:fixed;right:12px;bottom:14px;z-index:99990;border:1px solid #d8ad4b;border-radius:999px;padding:10px 14px;background:#071b49;color:#fff;font:700 12px system-ui;box-shadow:0 4px 18px #0003";
    button.addEventListener("click", () => {
      enabled = !enabled;
      localStorage.setItem(KEY, enabled ? "on" : "off");
      apply();
    });
    document.body.appendChild(button);
    updateButton();
  }
  function apply() {
    document.documentElement.dataset.thociDataSaver = enabled ? "on" : "off";
    window.THOCI_GLOBAL_DATA_SAVER = enabled;
    tune();
    updateButton();
    window.dispatchEvent(new CustomEvent("thoci:data-saver-changed", {detail:{enabled}}));
  }
  window.THOCISetDataSaver = value => {
    enabled = !!value;
    localStorage.setItem(KEY, enabled ? "on" : "off");
    apply();
  };
  window.THOCI_GLOBAL_DATA_SAVER = enabled;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => {renderControl();apply();});
  else {renderControl();apply();}
  const observer = new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
    if (node.nodeType === 1) tune(node);
  })));
  observer.observe(document.documentElement, {childList:true,subtree:true});
})();
