/* THOCI-TV public media discovery */
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const safeUrl = value => {
    try { const u = new URL(String(value || ""), location.href); return u.protocol === "https:" ? u.href : ""; }
    catch { return ""; }
  };
  const category = x => {
    const t = ((x.title || "") + " " + (x.speaker || "")).toLowerCase();
    if (/testimon|thanksgiving|healing report/.test(t)) return "Testimonies";
    if (/worship|praise|hymn|gospel music|song|prayer chant/.test(t)) return "Worship";
    if (/teach|word encounter|bible study|revelation|lesson/.test(t)) return "Teachings";
    return "Sermons";
  };
  const card = (x, kind) => {
    const url = safeUrl(x.media_url), safe = esc(url), title = esc(x.title), cat = category(x);
    const native = kind === "video" && /\.(mp4|webm|mov)(?:$|[?#])/i.test(url);
    const yt = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    const am = (() => { try { const u = new URL(url); const p = u.pathname.split("/").filter(Boolean); return u.hostname.endsWith("audiomack.com") && p.length >= 3 && p[p.length-2] === "song" ? p[p.length-2] + "/" + p[p.length-3] + "/" + p[p.length-1] : ""; } catch { return ""; } })();
    const player = !url ? '<p class="muted">This media link is unavailable.</p>' : am
      ? '<iframe title="' + title + '" src="https://audiomack.com/embed/' + am + '" scrolling="no" frameborder="0" allow="autoplay" style="width:100%;height:170px;border:0;border-radius:10px;background:#071735" loading="lazy"></iframe>'
      : yt
        ? '<a href="' + safe + '" target="_blank" rel="noopener noreferrer" aria-label="Play ' + title + ' on YouTube" style="display:block;position:relative;aspect-ratio:16/9;background:#071735;border-radius:10px;overflow:hidden"><img src="https://i.ytimg.com/vi/' + yt[1] + '/hqdefault.jpg" alt="Preview for ' + title + '" loading="lazy" style="width:100%;height:100%;object-fit:cover"><span style="position:absolute;inset:0;display:grid;place-items:center;color:white;font-size:46px;text-shadow:0 2px 8px #000;background:#0002">▶</span></a><p class="muted" style="margin-top:8px">Opens the original YouTube recording for playback.</p>'
        : kind === "video"
          ? (native ? '<video controls preload="metadata" playsinline src="' + safe + '" style="width:100%;max-height:240px;background:#071735"></video>' : '<a href="' + safe + '" target="_blank" rel="noopener noreferrer">Open video →</a>')
          : '<audio controls preload="none" src="' + safe + '" style="width:100%"></audio>';
    const actions = url ? '<div class="media-actions">' + (am ? '<a href="' + safe + '" target="_blank" rel="noopener noreferrer">Open on Audiomack</a>' : yt ? '<a href="' + safe + '" target="_blank" rel="noopener noreferrer">Play on YouTube</a>' : '<a href="' + safe + '" download>Download</a>') + '<button type="button" data-thoci-share="' + safe + '" data-title="' + title + '">Share</button></div>' : '';
    return '<article class="card"><div class="thumb">' + (kind === "audio" ? "♫" : "▶") + '</div><div class="card-body"><span class="category-badge">' + cat + '</span><h3>' + title + '</h3><p>' + esc(x.speaker || "THOCI TV") + '</p>' + player + actions + '</div></article>';
  };
  function render() {
    const videos = window.thociVideos || [], audios = window.thociAudios || [], errors = window.thociMediaLoadErrors || {};
    const filter = (items, q, c) => items.filter(x => {
      const hay = ((x.title || "") + " " + (x.speaker || "")).toLowerCase();
      return (!q || hay.includes(q)) && (!c || category(x) === c);
    });
    const v = filter(videos, (($("videoSearch") || {}).value || "").toLowerCase(), ($("videoCategory") || {}).value || "");
    const a = filter(audios, (($("audioSearch") || {}).value || "").toLowerCase(), ($("audioCategory") || {}).value || "");
    if ($("videoGrid")) $("videoGrid").innerHTML = errors.videos ? '<p class="empty">The video library could not load right now. Please refresh or try again shortly.</p>' : v.length ? v.map(x => card(x, "video")).join("") : '<p class="empty">No videos match this search or category yet.</p>';
    if ($("audioGrid")) $("audioGrid").innerHTML = errors.audios ? '<p class="empty">The audio library could not load right now. Please refresh or try again shortly.</p>' : a.length ? a.map(x => card(x, "audio")).join("") : '<p class="empty">No audio matches this search or category yet.</p>';
    const latest = videos.map(x => Object.assign({_kind:"video"}, x)).concat(audios.map(x => Object.assign({_kind:"audio"}, x))).sort((x,y) => new Date(y.created_at) - new Date(x.created_at)).slice(0,6);
    if ($("latestMedia")) $("latestMedia").innerHTML = latest.length ? latest.map(x => card(x, x._kind)).join("") : (errors.videos || errors.audios) ? '<p class="empty">Latest media could not load right now. Please refresh shortly.</p>' : '<p class="empty">Newly published THOCI media will appear here.</p>';
  }
  ["videoSearch","videoCategory","audioSearch","audioCategory"].forEach(id => {
    const el = $(id); if (el) { el.addEventListener("input", render); el.addEventListener("change", render); }
  });
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-thoci-share]"); if (!b) return;
    const url = b.getAttribute("data-thoci-share"), title = b.getAttribute("data-title") || "THOCI TV media";
    try {
      if (navigator.share) await navigator.share({title, text:"Watch or listen on THOCI TV", url});
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); b.textContent = "Link copied"; }
      else { const input = document.createElement("textarea"); input.value = url; input.style.position = "fixed"; input.style.opacity = "0"; document.body.appendChild(input); input.select(); document.execCommand("copy"); input.remove(); b.textContent = "Link copied"; }
    } catch (err) { if (err.name !== "AbortError") alert("Unable to share this link on this device."); }
  });
  window.addEventListener("thoci:media-loaded", render);
  render();
})();