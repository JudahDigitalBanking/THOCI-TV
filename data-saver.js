/* THOCI TV Low-Data controls */
(() => {
  "use strict";
  const presets = { auto: null, "144p": 140000, "240p": 280000, "360p": 520000, "480p": 900000, "720p": 1800000 };
  const storageKey = "thoci-tv-data-quality";
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const likelyMobileData = mobile && connection && (
    connection.saveData === true ||
    /2g|3g|slow-2g/i.test(connection.effectiveType || "") ||
    connection.type === "cellular"
  );
  let quality = localStorage.getItem(storageKey) || (likelyMobileData ? "240p" : "auto");
  if (!Object.prototype.hasOwnProperty.call(presets, quality)) quality = "auto";

  const applyQuality = (hls) => {
    if (!hls || !Array.isArray(hls.levels) || !hls.levels.length) return;
    if (quality === "auto") {
      hls.autoLevelCapping = -1;
      hls.currentLevel = -1;
      return;
    }
    const cap = presets[quality];
    let chosen = -1;
    let chosenRate = -1;
    hls.levels.forEach((level, index) => {
      const rate = level.bitrate || level.averageBitrate || 0;
      if (rate <= cap && rate > chosenRate) {
        chosen = index;
        chosenRate = rate;
      }
    });
    if (chosen < 0) chosen = 0;
    hls.autoLevelCapping = chosen;
    hls.currentLevel = chosen;
    hls.nextLevel = chosen;
  };

  const mount = () => {
    const anchor = document.querySelector("#live .livevisual") ||
                   document.querySelector("#liveVideo")?.parentElement;
    if (!anchor || document.getElementById("thociDataSaverPanel")) return;
    const panel = document.createElement("div");
    panel.id = "thociDataSaverPanel";
    panel.innerHTML = '<label for="thociQuality">Streaming quality</label>' +
      '<select id="thociQuality" aria-label="Choose streaming quality">' +
      '<option value="auto">Auto (adaptive)</option>' +
      '<option value="144p">144p — Ultra Saver</option>' +
      '<option value="240p">240p — Data Saver</option>' +
      '<option value="360p">360p — Standard</option>' +
      '<option value="480p">480p</option><option value="720p">720p HD</option>' +
      '</select><p id="thociQualityHint" aria-live="polite"></p>' +
      '<small>Lower quality uses less data. Bitrate control applies to supported HLS streams with quality variants.</small>';
    const style = document.createElement("style");
    style.textContent = '#thociDataSaverPanel{display:flex!important;visibility:visible!important;position:relative;z-index:5;flex-wrap:wrap;align-items:center;gap:10px;margin:14px 0;padding:14px;border:1px solid #cbd5e1;border-radius:12px;background:#f8fafc;color:#17233b;font:14px Arial,sans-serif}#thociDataSaverPanel label{font-weight:700}#thociDataSaverPanel select{min-width:155px;padding:9px;border:1px solid #94a3b8;border-radius:8px;background:white;color:#17233b}#thociDataSaverPanel p{width:100%;margin:0;color:#334155}#thociDataSaverPanel small{width:100%;color:#475569}';
    document.head.appendChild(style);
    anchor.appendChild(panel);
    const select = panel.querySelector("select");
    select.value = quality;
    select.addEventListener("change", () => {
      quality = select.value;
      localStorage.setItem(storageKey, quality);
      applyQuality(window.__thociHls);
      updateHint();
    });
    updateHint();
  };

  function updateHint() {
    const hint = document.getElementById("thociQualityHint");
    if (hint) hint.textContent = quality === "auto" ? "Auto quality selected" : quality + " selected — lower quality saves mobile data";
  }

  window.__THOCIApplyQuality = applyQuality;
  window.__THOCIDataSaver = { getQuality: () => quality, apply: applyQuality };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
  const observer = new MutationObserver(() => {
    if (!document.getElementById("thociDataSaverPanel")) mount();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("thoci-hls-ready", () => applyQuality(window.__thociHls));
})();