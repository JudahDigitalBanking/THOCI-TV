/* THOCI TV Global Data Saver — default ON, member can opt out on this device. */
(() => {
  "use strict";
  const KEY = "thoci-tv-global-data-saver";
  let enabled = localStorage.getItem(KEY) !== "off";
  const isLive = el => !!el.closest("#live,#channel,#thociHomeAutoplay,#thociHomePlayer,#thociChannelPlayer");
  function elements(root, selector) {
    const found = Array.from(root.querySelectorAll?.(selector) || []);
    if (root.nodeType === 1 && root.matches?.(selector)) found.unshift(root);
    return found;
  }
  function tune(root=document) {
    elements(root, "img").forEach(img => {
      if (!img.hasAttribute("loading")) img.loading = "lazy";
      img.decoding = "async";
      if ("fetchPriority" in img && !img.closest(".hero,.hero-carousel")) img.fetchPriority = "low";
    });
    elements(root, "iframe").forEach(frame => {
      if (!frame.hasAttribute("loading")) frame.loading = "lazy";
    });
    elements(root, "video").forEach(video => {
      if (!video.dataset.thociOriginalPreload) {
        video.dataset.thociOriginalPreload = video.getAttribute("preload") || "auto";
      }
      video.preload = enabled ? (isLive(video) ? "metadata" : "none") : video.dataset.thociOriginalPreload;
      video.setAttribute("playsinline", "");
    });
    elements(root, "audio").forEach(audio => {
      if (!audio.dataset.thociOriginalPreload) {
        audio.dataset.thociOriginalPreload = audio.getAttribute("preload") || "auto";
      }
      audio.preload = enabled ? "none" : audio.dataset.thociOriginalPreload;
    });
  }
  function updateButton() {
    const button = document.getElementById("thociGlobalDataSaver");
    if (!button) return;
    button.textContent = enabled ? "▣ Saver ON" : "Saver OFF";
    button.title = enabled ? "Data Saver is ON. Tap to turn it OFF." : "Data Saver is OFF. Tap to turn it ON.";
    button.setAttribute("aria-pressed", String(enabled));
  }
  function renderControl() {
    if (document.getElementById("thociGlobalDataSaver")) return;
    const button = document.createElement("button");
    button.id = "thociGlobalDataSaver";
    button.type = "button";
    button.setAttribute("aria-label", "Toggle THOCI TV data saver");
    button.style.cssText = "position:fixed;right:7px;bottom:8px;z-index:99990;border:1px solid #d8ad4b;border-radius:999px;padding:4px 7px;background:#071b49;color:#fff;font:600 9px/1.2 system-ui;box-shadow:0 2px 7px #0002;min-height:0;min-width:0;letter-spacing:0;opacity:.92";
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
