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

  // Muted autoplay is the browser-safe default; visitors can enable sound themselves.
  function installHomeAutoplay() {
    const screen=document.querySelector("#home .screen-inner");
    if(!screen||screen.dataset.thociAutoplayInstalled==="1")return;
    screen.dataset.thociAutoplayInstalled="1";
    const box=document.createElement("div");
    box.style.cssText="width:100%;min-height:220px;aspect-ratio:16/9;background:#020916;border-radius:12px;overflow:hidden;position:relative";
    box.innerHTML='<div style="display:grid;place-items:center;min-height:220px;color:white">Loading THOCI TV…</div>';
    screen.replaceChildren(box);
    function start(){
      const items=(window.thociVideos||[]).filter(x=>safeUrl(x.media_url));
      const item=items.find(x=>/youtube\\.com|youtu\\.be|\\.(mp4|webm|mov)(?:$|[?#])/i.test(x.media_url||""))||items[0];
      if(!item){box.innerHTML='<div style="display:grid;place-items:center;min-height:220px;color:white">Welcome to THOCI TV</div>';return;}
      const url=safeUrl(item.media_url),yt=url.match(/(?:youtube\\.com\\/(?:watch\\?(?:.*&)?v=|embed\\/)|youtu\\.be\\/)([A-Za-z0-9_-]{11})/);
      if(yt){
        box.innerHTML='<iframe title="THOCI TV autoplay" src="https://www.youtube-nocookie.com/embed/'+yt[1]+'?autoplay=1&mute=1&playsinline=1&controls=1&rel=0" style="width:100%;height:100%;min-height:220px;border:0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
      }else if(/\\.(mp4|webm|mov)(?:$|[?#])/i.test(url)){
        box.innerHTML='<video src="'+esc(url)+'" autoplay muted playsinline controls style="width:100%;height:100%;max-height:420px;background:#000"></video>';
        const v=box.querySelector("video");v.play().catch(()=>{});
      }else{box.innerHTML='<div style="color:white;text-align:center;padding:35px">Featured THOCI TV programme<br><a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener">Open programme</a></div>';}
    }
    if(window.thociVideos?.length)start();
    window.addEventListener("thoci:media-loaded",start,{once:true});
  }
  installHomeAutoplay();

  // Free THOCI TV continuous-play channel. Viewer-side playlist, not a cloud-origin broadcast.
  function installContinuousChannel() {
    const pub = document.getElementById("public");
    if (!pub || document.getElementById("channel")) return;
    const nav = document.getElementById("links");
    if(nav&&!nav.querySelector('a[href="#mountzion"]')){const a=document.createElement("a");a.href="#mountzion";a.textContent="Mount Zion Movies";nav.insertBefore(a,nav.firstChild);}
    if(!document.getElementById("mountzion")){
      const m=document.createElement("section");m.className="page";m.id="mountzion";
      m.innerHTML='<div class="section"><div class="tag">Nigerian Christian cinema</div><h2 style="font:42px Georgia;color:var(--navy)">Mount Zion Ministries Movies</h2><p class="muted">Watch films and Christian drama from Mount Zion through its official YouTube channels. Videos remain hosted by their publishers, supporting the original ministry and respecting their media rights.</p><div class="panel" style="padding:12px;background:#071735"><iframe title="Mount Zion Christian Movies — official uploads" src="https://www.youtube-nocookie.com/embed/videoseries?list=UUGyPHwlkRV_Ai7aLRXpXJow" style="width:100%;aspect-ratio:16/9;border:0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div><div class="grid" style="margin-top:18px"><article class="card"><div class="card-body"><h3>Mount Zion Films</h3><p>Official film production channel.</p><a class="text-btn" href="https://www.youtube.com/@MOUNTZIONFILMS" target="_blank" rel="noopener noreferrer">Visit official channel →</a></div></article><article class="card"><div class="card-body"><h3>Damilola Mike-Bamiloye</h3><p>Christian movies, drama and faith-based stories.</p><a class="text-btn" href="https://www.youtube.com/@damilolamike-bamiloye" target="_blank" rel="noopener noreferrer">Visit official channel →</a></div></article></div><p class="muted">Some titles may not be available for embedding in every country or device. Use the official channel links if a video cannot play here.</p></div>';
      pub.appendChild(m);
    }
    if (nav && !nav.querySelector('a[href="#channel"]')) {
      const link=document.createElement("a"); link.href="#channel"; link.textContent="24/7 Channel";
      const live=nav.querySelector('a[href="#live"]'); nav.insertBefore(link,live?.nextSibling||nav.firstChild);
    }
    const section=document.createElement("section"); section.className="page"; section.id="channel";
    section.innerHTML=`<div class="section">
      <div class="tag">Free continuous playback</div><h2 style="font:42px Georgia;color:var(--navy)">THOCI TV LIVE 24/7</h2>
      <p class="muted">A rotating playlist of published THOCI video messages and authorised Christian media. The next programme starts automatically while this page remains open.</p>
      <div class="livebox" style="display:block;background:#071735;padding:14px">
       <div id="thociChannelPlayer" style="width:100%;aspect-ratio:16/9;min-height:220px;background:#020916;border-radius:12px;overflow:hidden;display:grid;place-items:center;color:white">
        <div style="text-align:center;padding:25px"><div style="font-size:48px">▶</div><b>THOCI TV 24/7</b><p style="color:#c8d4e8">Loading the free Christian television playlist…</p></div></div>
       <div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap;padding:14px 4px;color:white">
        <div><span class="pill"><span class="dot"></span> CONTINUOUS PLAY</span><div id="thociChannelNow" style="margin-top:9px;font-weight:800">Ready to start</div><small id="thociChannelStatus" style="color:#c8d4e8">Free • No subscription required</small></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" id="thociChannelPrev" type="button">Previous</button><button class="btn" id="thociChannelNext" type="button">Next programme</button></div></div></div>
      <h3 style="font:27px Georgia;color:var(--navy);margin-top:28px">On the channel playlist</h3><div id="thociChannelQueue" class="grid"><p class="empty">Loading published programmes…</p></div>
      <p class="muted" style="margin-top:18px">Keep this page open with an internet connection. Some phones pause media when locked or backgrounded. This free playlist is not an always-on broadcast when nobody is watching.</p></div>`;
    pub.appendChild(section);
    if (location.hash === "#channel") section.classList.add("active");
    if (typeof go === "function") go();
    let playlist=[],index=0,started=false,ytPlayer=null;
    const player=()=>document.getElementById("thociChannelPlayer");
    const status=m=>{const el=document.getElementById("thociChannelStatus");if(el)el.textContent=m;};
    const urlOf=x=>safeUrl(x?.media_url);
    const kindOf=(url,item)=>{const y=url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);if(y)return{type:"youtube",id:y[1],list:new URL(url).searchParams.get("list")};if(/audiomack\.com/i.test(url))return{type:"audiomack"};if(/\.(mp3|m4a|aac|ogg|wav)(?:$|[?#])/i.test(url))return{type:"audio"};if(/\.(mp4|webm|mov)(?:$|[?#])/i.test(url))return{type:"file"};return{type:"external"};};
    function loadYT(cb){if(window.YT?.Player){cb();return;}window.thociYTCallbacks=window.thociYTCallbacks||[];window.thociYTCallbacks.push(cb);if(!document.getElementById("thoci-youtube-api")){const s=document.createElement("script");s.id="thoci-youtube-api";s.src="https://www.youtube.com/iframe_api";document.head.appendChild(s);const old=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{if(old)old();(window.thociYTCallbacks||[]).splice(0).forEach(fn=>fn());};}}
    function next(){if(!playlist.length)return;index=(index+1)%playlist.length;show();}
    function show(){
      if(!playlist.length){player().innerHTML='<p style="color:white;padding:30px">No programmes available yet. Add authorised video or audio links in the THOCI TV administrator dashboard.</p>';status("Waiting for programmes");return;}
      const item=playlist[index],url=urlOf(item),kind=kindOf(url,item);
      document.getElementById("thociChannelNow").textContent="Now playing: "+(item.title||"THOCI TV programme");
      if(kind.type==="file"||kind.type==="audio"){
        const tag=kind.type==="audio"?"audio":"video";
        player().innerHTML='<'+tag+' id="thociContinuousMedia" controls autoplay playsinline preload="auto" style="width:100%;height:100%;max-height:70vh;background:#000" src="'+esc(url)+'"></'+tag+'>';
        const v=document.getElementById("thociContinuousMedia");v.addEventListener("ended",next);v.addEventListener("error",()=>{status("Programme unavailable; advancing…");setTimeout(next,1200);});
        v.muted=true;v.play().then(()=>status("Playing muted • use the player sound control to unmute; next programme starts automatically")).catch(()=>status("Your browser blocked autoplay. Tap the player once to start."));
      }else if(kind.type==="audiomack"){
        const u=new URL(url),p=u.pathname.split("/").filter(Boolean),slug=p[p.length-1],artist=p[p.length-3];
        const embed="https://audiomack.com/embed/song/"+encodeURIComponent(artist)+"/"+encodeURIComponent(slug);
        player().innerHTML='<iframe title="'+esc(item.title)+'" src="'+embed+'" style="width:100%;height:220px;border:0;background:#071735" allow="autoplay" loading="eager"></iframe><p style="color:white;text-align:center"><button class="btn" id="thociExternalNext">Next programme</button></p>';
        document.getElementById("thociExternalNext")?.addEventListener("click",next);status("Audiomack player • use Next after listening");
      }else if(kind.type==="youtube"){
        player().innerHTML='<div id="thociYouTubePlayer" style="width:100%;height:100%;min-height:220px"></div>';
        loadYT(()=>{const vars={autoplay:1,controls:1,rel:0,playsinline:1};if(kind.list){vars.listType="playlist";vars.list=kind.list;vars.loop=1;vars.playlist=kind.list;}
          vars.mute=1;ytPlayer=new YT.Player("thociYouTubePlayer",{videoId:kind.id,playerVars:vars,events:{onReady:e=>{e.target.mute();e.target.playVideo();status("Playing muted • use YouTube sound control to unmute");},onStateChange:e=>{if(e.data===YT.PlayerState.ENDED&&!kind.list)next();},onError:()=>{status("Video unavailable; advancing…");setTimeout(next,1500);}}});});
      }else{
        player().innerHTML='<div style="color:white;text-align:center;padding:30px"><p>Externally hosted programme</p><a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener">Open programme</a><p><button class="btn ghost" id="thociExternalNext">Next programme</button></p></div>';
        document.getElementById("thociExternalNext")?.addEventListener("click",next);status("External link • use Next to continue");
      }
      document.querySelectorAll("[data-channel-index]").forEach(el=>el.style.outline=Number(el.dataset.channelIndex)===index?"3px solid var(--gold)":"");
    }
    function renderQueue(){const q=document.getElementById("thociChannelQueue");q.innerHTML=playlist.length?playlist.map((x,i)=>'<button type="button" class="card" data-channel-index="'+i+'" style="text-align:left;border:1px solid var(--line);padding:0;overflow:hidden;background:white"><div class="thumb">'+(i+1)+'</div><div class="card-body"><small>'+esc(x._kind==="audio"?"GOSPEL MUSIC / AUDIO":"VIDEO PROGRAMME")+'</small><h3>'+esc(x.title||"THOCI TV programme")+'</h3><p>'+esc(x.speaker||"THOCI TV")+'</p><span class="text-btn">Play programme →</span></div></button>').join(""):'<p class="empty">No published videos or audio yet. Add authorised programmes in the administrator dashboard.</p>';}
    function refresh(){const videos=(window.thociVideos||[]).map(x=>({...x,_kind:"video"})),audios=(window.thociAudios||[]).map(x=>({...x,_kind:"audio"}));playlist=videos.concat(audios).filter(x=>urlOf(x)).sort((a,b)=>new Date(a.created_at||0)-new Date(b.created_at||0));if(index>=playlist.length)index=0;renderQueue();if(!started&&location.hash==="#channel"&&playlist.length){started=true;show();}else if(!started)status(playlist.length+" published programme(s) ready • playback starts when you open this channel");else if(playlist.length)show();}
    window.addEventListener("hashchange",()=>{if(location.hash==="#channel"&&!started){refresh();if(playlist.length){started=true;index=0;show();}}});
    document.getElementById("thociChannelNext").addEventListener("click",next);
    document.getElementById("thociChannelPrev").addEventListener("click",()=>{if(playlist.length){index=(index-1+playlist.length)%playlist.length;show();}});
    document.getElementById("thociChannelQueue").addEventListener("click",e=>{const b=e.target.closest("[data-channel-index]");if(b){index=Number(b.dataset.channelIndex);started=true;show();}});
    window.addEventListener("thoci:media-loaded",refresh);refresh();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",installContinuousChannel);else installContinuousChannel();

})();