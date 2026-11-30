/* THOCI-TV public media discovery */
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const category = x => {
    const t = ((x.title || "") + " " + (x.speaker || "")).toLowerCase();
    if (/testimon|thanksgiving|healing report/.test(t)) return "Testimonies";
    if (/worship|praise|hymn|gospel music|song/.test(t)) return "Worship";
    if (/teach|word encounter|bible study|revelation|lesson/.test(t)) return "Teachings";
    return "Sermons";
  };
  const card = (x, kind) => {
    const url = String(x.media_url || ""), safe = esc(url), title = esc(x.title), cat = category(x);
    const native = kind === "video" && /\.(mp4|webm|mov)(?:$|[?#])/i.test(url);
    const player = kind === "video"
      ? (native ? '<video controls preload="metadata" playsinline src="' + safe + '" style="width:100%;max-height:240px;background:#071735"></video>' : '<a href="' + safe + '" target="_blank" rel="noopener">Open video →</a>')
      : '<audio controls preload="none" src="' + safe + '" style="width:100%"></audio>';
    return '<article class="card"><div class="thumb">' + (kind === "audio" ? "♫" : "▶") + '</div><div class="card-body"><span class="category-badge">' + cat + '</span><h3>' + title + '</h3><p>' + esc(x.speaker || "THOCI TV") + '</p>' + player + '<div class="media-actions"><a href="' + safe + '" download>Download</a><button type="button" data-thoci-share="' + safe + '" data-title="' + title + '">Share</button></div></div></article>';
  };
  function render() {
    const videos = window.thociVideos || [], audios = window.thociAudios || [];
    const filter = (items, q, c) => items.filter(x => {
      const hay = ((x.title || "") + " " + (x.speaker || "")).toLowerCase();
      return (!q || hay.includes(q)) && (!c || category(x) === c);
    });
    const v = filter(videos, (($("videoSearch") || {}).value || "").toLowerCase(), ($("videoCategory") || {}).value || "");
    const a = filter(audios, (($("audioSearch") || {}).value || "").toLowerCase(), ($("audioCategory") || {}).value || "");
    if ($("videoGrid")) $("videoGrid").innerHTML = v.length ? v.map(x => card(x, "video")).join("") : '<p class="empty">No videos match this search or category yet.</p>';
    if ($("audioGrid")) $("audioGrid").innerHTML = a.length ? a.map(x => card(x, "audio")).join("") : '<p class="empty">No audio matches this search or category yet.</p>';
    const latest = videos.map(x => Object.assign({_kind:"video"}, x)).concat(audios.map(x => Object.assign({_kind:"audio"}, x))).sort((x,y) => new Date(y.created_at) - new Date(x.created_at)).slice(0,6);
    if ($("latestMedia")) $("latestMedia").innerHTML = latest.length ? latest.map(x => card(x, x._kind)).join("") : '<p class="empty">Newly published THOCI media will appear here.</p>';
  }
  ["videoSearch","videoCategory","audioSearch","audioCategory"].forEach(id => {
    const el = $(id); if (el) el.addEventListener("input", render);
  });
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-thoci-share]"); if (!b) return;
    const url = b.getAttribute("data-thoci-share"), title = b.getAttribute("data-title") || "THOCI TV media";
    try {
      if (navigator.share) await navigator.share({title, text:"Watch or listen on THOCI TV", url});
      else { await navigator.clipboard.writeText(url); b.textContent = "Link copied"; }
    } catch (err) { if (err.name !== "AbortError") alert("Unable to share this link on this device."); }
  });
  const observer = new MutationObserver(render);
  const watch = () => {
    if (window.thociVideos || window.thociAudios) render();
    const vg = $("videoGrid"), ag = $("audioGrid");
    if (vg) observer.observe(vg, {childList:true});
    if (ag) observer.observe(ag, {childList:true});
  };
  document.addEventListener("DOMContentLoaded", watch);
  watch();
})();