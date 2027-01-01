/* THOCI-TV public media discovery */
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let hlsLibraryPromise=null;
  function attachHls(video,url){
    if(!video||!url)return;
    if(video.canPlayType("application/vnd.apple.mpegurl")){video.src=url;return;}
    if(!window.Hls){
      if(!hlsLibraryPromise)hlsLibraryPromise=new Promise(resolve=>{
        const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/hls.js@1.5.18/dist/hls.min.js";s.async=true;
        s.onload=()=>resolve(!!window.Hls);s.onerror=()=>resolve(false);document.head.appendChild(s);
      });
      hlsLibraryPromise.then(ok=>{if(ok)attachHls(video,url);else video.insertAdjacentHTML("afterend",'<p class="muted">HLS playback is unavailable in this browser.</p>');});return;
    }
    if(window.Hls.isSupported()){
      const hls=new window.Hls({enableWorker:true,lowLatencyMode:true,backBufferLength:12,maxBufferLength:12,startLevel:-1});
      hls.loadSource(url);hls.attachMedia(video);
      hls.on(window.Hls.Events.MANIFEST_PARSED,()=>{window.__thociHls=hls;window.__THOCIDataSaver?.apply(hls);window.dispatchEvent(new Event("thoci-hls-ready"));});
      hls.on(window.Hls.Events.ERROR,(_,data)=>{if(data.fatal){if(data.type===window.Hls.ErrorTypes.NETWORK_ERROR)hls.startLoad();else if(data.type===window.Hls.ErrorTypes.MEDIA_ERROR)hls.recoverMediaError();else hls.destroy();}});
      video._thociHls=hls;
    }else video.insertAdjacentHTML("afterend",'<p class="muted">This browser does not support HLS streaming.</p>');
  }
  const safeUrl = value => {
    try { const u = new URL(String(value || ""), location.href); return u.protocol === "https:" ? u.href : ""; }
    catch { return ""; }
  };
  const founderVideos = [
    {title:"The Four Seasons That You Must Not Joke With as a Leading Light",speaker:"Apostle Paul Owobamirin • Heir General",media_url:"https://www.youtube.com/watch?v=mK4IxfvbiIc",playlist_category:"Teachings",created_at:"2026-12-01T00:00:01Z"},
    {title:"Crusade at Oke Ogbo, Oniyanrin 2",speaker:"Apostle Paul Owobamirin • Heir General",media_url:"https://www.youtube.com/watch?v=BLe0ou1FUsA",playlist_category:"Sermons",created_at:"2026-12-01T00:00:02Z"},
    {title:"Manifestation of the Sons of God",speaker:"Apostle Paul Owobamirin • CREM Osogbo • 16 June 2024",media_url:"https://www.facebook.com/OwobamirinPaul/videos/manifestation-of-the-sons-of-god-apostle-paul-owobamirin-crem-osogbo-youth-fathe/1021751592641902/",playlist_category:"Teachings",created_at:"2026-12-01T00:00:03Z"},
    {title:"Heir General Facebook Video 1 — Title pending",speaker:"Apostle Professor Judah One • Heir General",media_url:"https://www.facebook.com/share/v/1G8YssXppL/",playlist_category:"Teachings",created_at:"2027-01-01T00:00:04Z"},
    {title:"Heir General Facebook Video 2 — Title pending",speaker:"Apostle Professor Judah One • Heir General",media_url:"https://www.facebook.com/share/v/1AHZK6oR2h/",playlist_category:"Teachings",created_at:"2027-01-01T00:00:05Z"},
    {title:"Live Service with Judah One — Prayer Ground",speaker:"Apostle Professor Judah One • Heir General",media_url:"https://www.facebook.com/61594995191915/videos/live-service-with-judah-one-prayer-ground-give-your-tithe-offering-through-the-t/1151657071021092/",playlist_category:"Sermons",created_at:"2027-01-01T00:00:06Z"},
    {title:"Heir General Facebook Video 3 — Title pending",speaker:"Apostle Professor Judah One • Heir General",media_url:"https://www.facebook.com/share/v/1AT33RYDA5/",playlist_category:"Teachings",created_at:"2027-01-01T00:00:07Z"}
  ];
  const category = x => {
    const raw = String(x.playlist_category || "").trim();
    const key = raw.toLowerCase();
    // Map the detailed admin playlists into clear viewer-facing filters.
    if (/testimon|thanksgiving|healing report|advert/.test(key)) return "Testimonies";
    if (/worship|praise|hymn|gospel music|song|prayer|intercession/.test(key)) return "Worship";
    if (/word encounter|revelation time|solution hour|teach|bible study|lesson/.test(key)) return "Teachings";
    if (/documentar/.test(key)) return "Documentaries";
    if (/movie|film|cinema/.test(key)) return "Movies";
    if (/judah one channel/.test(key)) return "JUDAH ONE Channel";
    if (/sermon/.test(key)) return "Sermons";
    if (raw && !/^(other|uncategorised)$/i.test(raw)) return raw;
    const t = ((x.title || "") + " " + (x.speaker || "")).toLowerCase();
    if (/testimon|thanksgiving|healing report/.test(t)) return "Testimonies";
    if (/worship|praise|hymn|gospel music|song|prayer chant/.test(t)) return "Worship";
    if (/movie|film|cinema/.test(t)) return "Movies";
    if (/documentar/.test(t)) return "Documentaries";
    if (/teach|word encounter|bible study|revelation|lesson/.test(t)) return "Teachings";
    return "Sermons";
  };
  const card = (x, kind) => {
    const url = safeUrl(x.media_url), safe = esc(url), title = esc(x.title), cat = category(x);
    const native = kind === "video" && /\.(mp4|webm|mov)(?:$|[?#])/i.test(url);
    const yt = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    const am = (() => { try { const u = new URL(url); const p = u.pathname.split("/").filter(Boolean); return u.hostname.endsWith("audiomack.com") && p.length >= 3 && p[p.length-2] === "song" ? p[p.length-2] + "/" + p[p.length-3] + "/" + p[p.length-1] : ""; } catch { return ""; } })();
    const tt = url.match(/tiktok\.com\/(?:@[^/]+\/video\/|player\/v1\/)([0-9]+)/i);
    const player = !url ? '<p class="muted">This media link is unavailable.</p>' : tt
      ? '<iframe title="' + title + '" src="https://www.tiktok.com/player/v1/' + tt[1] + '?controls=1&music_info=1&description=1" style="width:100%;height:560px;max-height:78vh;border:0;border-radius:10px;background:#071735" allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>'
      : am
      ? '<iframe title="' + title + '" src="https://audiomack.com/embed/' + am + '" scrolling="no" frameborder="0" allow="autoplay" style="width:100%;height:170px;border:0;border-radius:10px;background:#071735" loading="lazy"></iframe>'
      : yt
        ? '<div class="thoci-branded-player" style="background:#071735;border-radius:12px;overflow:hidden;border:1px solid #d7b45b"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;color:#f5d88f;font-size:11px;letter-spacing:.12em;font-weight:800"><span>THOCI TV</span><span>FEATURED MESSAGE</span></div><div style="aspect-ratio:16/9"><iframe title="' + title + '" src="https://www.youtube-nocookie.com/embed/' + yt[1] + '?rel=0&modestbranding=1&playsinline=1" style="width:100%;height:100%;border:0;display:block" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div></div>'
        : kind === "video" && /facebook\.com/i.test(url) && (/\/(?:videos?|reel)\//i.test(new URL(url).pathname) || /\/share\/v\//i.test(new URL(url).pathname) || /story\.php/i.test(new URL(url).pathname))
          ? '<iframe title="' + title + '" src="https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(url) + '&show_text=0" style="width:100%;aspect-ratio:16/9;border:0;border-radius:10px;background:#071735" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>'
          : kind === "video"
          ? (native ? '<video controls preload="metadata" playsinline src="' + safe + '" style="width:100%;max-height:240px;background:#071735"></video>' : '<a href="' + safe + '" target="_blank" rel="noopener noreferrer">Open video →</a>')
          : '<audio controls preload="none" src="' + safe + '" style="width:100%"></audio>';
    const actions = url ? '<div class="media-actions">' + (tt ? '<a href="' + safe + '" target="_blank" rel="noopener noreferrer">Open on TikTok</a>' : am ? '<a href="' + safe + '" target="_blank" rel="noopener noreferrer">Open on Audiomack</a>' : yt ? '<a href="' + safe + '" target="_blank" rel="noopener noreferrer">Open on YouTube ↗</a>' : '<a href="' + safe + '" download>Download</a>') + '<button type="button" data-thoci-share="' + safe + '" data-title="' + title + '">Share</button></div>' : '';
    return '<article class="card"><div class="thumb">' + (kind === "audio" ? "♫" : "▶") + '</div><div class="card-body"><span class="category-badge">' + cat + '</span><h3>' + title + '</h3><p>' + esc(x.speaker || "THOCI TV") + '</p>' + player + actions + '</div></article>';
  };
  function render() {
    const videos = (window.thociVideos || []).concat(founderVideos), audios = (window.thociAudios || []).concat([{title:"My God, You Are Good — Mercy Chinwo (Official Video)",speaker:"Mercy Chinwo",media_url:"https://www.youtube.com/watch?v=VLwym3wmBd0"},{title:"You Are My God — Mercy Chinwo (Official Video)",speaker:"Mercy Chinwo",media_url:"https://www.youtube.com/watch?v=CZFqxjjOeIA"},{title:"Doing of the Lord — Moses Bliss & Nathaniel Bassey",speaker:"Moses Bliss & Nathaniel Bassey",media_url:"https://www.youtube.com/watch?v=cTbLb68tH10"},{title:"Way Maker — Sinach (Official Live Video)",speaker:"Sinach",media_url:"https://www.youtube.com/watch?v=QM8jQHE5AAk"}]), errors = window.thociMediaLoadErrors || {};
    const filter = (items, q, c) => items.filter(x => {
      const hay = ((x.title || "") + " " + (x.speaker || "") + " " + (x.playlist_category || "")).toLowerCase();
      return (!q || hay.includes(q)) && (!c || category(x) === c);
    });
    const videoSelect=$("videoCategory");
    if(videoSelect){const current=videoSelect.value,known=new Set(Array.from(videoSelect.options).map(o=>o.value));videos.forEach(x=>{const cat=category(x);if(cat&&!known.has(cat)){const opt=document.createElement("option");opt.value=cat;opt.textContent=cat;videoSelect.appendChild(opt);known.add(cat);}});videoSelect.value=current;}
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

  // Free THOCI TV continuous-play channel. Viewer-side playlist, not a cloud-origin broadcast.
  function installContinuousChannel() {
    const pub = document.getElementById("public");
    if (!pub || document.getElementById("channel")) return;
    const nav = document.getElementById("links");
    if (nav && !nav.querySelector('a[href="#channel"]')) {
      const link=document.createElement("a"); link.href="#channel"; link.textContent="TV Channel";
      const live=nav.querySelector('a[href="#live"]'); nav.insertBefore(link,live?.nextSibling||nav.firstChild);
    }
    const home=document.getElementById("home");
    if(home&&!document.getElementById("thociHomePlayer")){const panel=document.createElement("section");panel.className="section";panel.id="thociHomeAutoplay";panel.innerHTML=`<div class="tag">THOCI TV • CONTINUOUS PROGRAMMES</div><h2 style="font:36px Georgia;color:var(--navy)">Now Playing on THOCI TV</h2><p class="muted">Sermons, spiritual teachings, Gospel music, worship and ministry programmes play in a continuous loop.</p><div class="livebox" style="display:block;background:#071735;padding:14px"><div id="thociHomePlayer" aria-label="THOCI TV video player" style="width:100%;aspect-ratio:16/9;min-height:220px;background:#020916;border-radius:12px;overflow:hidden;display:grid;place-items:center;color:white"><div style="text-align:center;padding:25px"><div style="font-size:48px">▶</div><b>THOCI TV</b><p style="color:#c8d4e8">Loading the featured programme…</p></div></div></div>`;const anchor=home.querySelector(".hero-carousel");(anchor||home.firstChild)?.after(panel);}
    const section=document.createElement("section"); section.className="page"; section.id="channel";
    section.innerHTML=`<div class="section">
      <div class="tag">Continuous programme playlist</div><h2 style="font:42px Georgia;color:var(--navy)">THOCI TV CHANNEL</h2>
      <p class="muted">A continuous viewer-side playlist of published THOCI video programmes. It loops while this page stays open; it is not an unattended 24/7 broadcast. Gospel music is included when published in the media library.</p>
      <div class="livebox" style="display:block;background:#071735;padding:14px">
       <div id="thociChannelPlayer" style="width:100%;aspect-ratio:16/9;min-height:220px;background:#020916;border-radius:12px;overflow:hidden;display:grid;place-items:center;color:white">
        <div style="text-align:center;padding:25px"><div style="font-size:48px">▶</div><b>THOCI TV CHANNEL</b><p style="color:#c8d4e8">Loading video-only programmes…</p></div></div>
       <div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap;padding:14px 4px;color:white">
        <div><span class="pill"><span class="dot"></span> PLAYLIST PLAYBACK</span><div id="thociChannelNow" style="margin-top:9px;font-weight:800">Ready to start</div><small id="thociChannelStatus" style="color:#c8d4e8">Free • No subscription required</small></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" id="thociChannelPrev" type="button">Previous</button><button class="btn" id="thociChannelNext" type="button">Next programme</button></div></div></div>
      <h3 style="font:27px Georgia;color:var(--navy);margin-top:28px">THOCI TV Programme Guide</h3><p class="muted">Upcoming broadcasts and scheduled programmes • Nigeria time (WAT)</p><div id="thociProgrammeGuide" class="grid"><p class="empty">Loading the programme guide…</p></div>
      <h3 style="font:27px Georgia;color:var(--navy);margin-top:28px">On the channel playlist</h3><div id="thociChannelQueue" class="grid"><p class="empty">Loading published programmes…</p></div>
      <p class="muted" style="margin-top:18px">Keep this page open with an internet connection. Some phones pause media when locked or backgrounded. This free playlist is not an always-on broadcast when nobody is watching.</p></div>`;
    pub.appendChild(section);
    if (location.hash === "#channel") section.classList.add("active");
    if (typeof go === "function") go();
    let playlist=[],index=0,started=false,ytPlayer=null;
    const syncChannelId="thoci-tv-channel";
    const syncHostRequested=new URLSearchParams(location.search).get("thoci-host")==="1";
    const syncAdmin=typeof isAdmin!=="undefined"?isAdmin:window.isAdmin;
    let syncHost=syncHostRequested&&syncAdmin===true;
    let syncApplying=false,lastSyncStamp="",lastSyncWrite=0,pendingSharedState=null;
    const syncPosition=()=>{try{const v=document.getElementById("thociContinuousMedia"),a=document.getElementById("thociContinuousAudio");if(v&&Number.isFinite(v.currentTime))return v.currentTime;if(a&&Number.isFinite(a.currentTime))return a.currentTime;if(ytPlayer&&typeof ytPlayer.getCurrentTime==="function")return Number(ytPlayer.getCurrentTime())||0;}catch(_){}return 0;};
    const syncSeek=seconds=>{const t=Math.max(0,Number(seconds)||0);try{const v=document.getElementById("thociContinuousMedia"),a=document.getElementById("thociContinuousAudio");if(v&&Math.abs((v.currentTime||0)-t)>5)v.currentTime=t;if(a&&Math.abs((a.currentTime||0)-t)>5)a.currentTime=t;if(ytPlayer&&typeof ytPlayer.seekTo==="function"&&Math.abs((ytPlayer.getCurrentTime?.()||0)-t)>5)ytPlayer.seekTo(t,true);}catch(_){}};
    window.addEventListener("thoci-admin-ready",()=>{if(syncHostRequested){syncHost=true;status("Synchronized channel host mode is active.");publishChannelState();}});
    async function publishChannelState(){if(!syncHost||syncApplying||!playlist.length||!window.db)return;const item=playlist[index],url=urlOf(item);if(!url)return;const now=Date.now();if(now-lastSyncWrite<3500)return;lastSyncWrite=now;const v=document.getElementById("thociContinuousMedia"),a=document.getElementById("thociContinuousAudio");let playing=true;if(v)playing=!v.paused&&!v.ended;else if(a)playing=!a.paused&&!a.ended;else if(ytPlayer?.getPlayerState)playing=ytPlayer.getPlayerState()===1;const row={channel_id:syncChannelId,item_id:String(item.id||item.media_url),media_url:url,playlist_index:index,position_seconds:syncPosition(),is_playing:playing,updated_at:new Date().toISOString()};const {error}=await window.db.from("thoci_multitv_progress").upsert(row,{onConflict:"channel_id"});if(error)console.warn("THOCI sync write failed:",error.message);}
    function applyChannelState(state){if(!state||!state.media_url)return;if(!playlist.length){pendingSharedState=state;return;}const stamp=state.updated_at||"";if(stamp&&stamp===lastSyncStamp)return;lastSyncStamp=stamp;let nextIndex=Number(state.playlist_index)||0;const match=playlist.findIndex(x=>urlOf(x)===state.media_url);if(match>=0)nextIndex=match;if(nextIndex<0||nextIndex>=playlist.length)return;const changed=nextIndex!==index;syncApplying=true;if(changed){index=nextIndex;started=true;show();}setTimeout(()=>{syncSeek(state.position_seconds);const v=document.getElementById("thociContinuousMedia"),a=document.getElementById("thociContinuousAudio");try{if(state.is_playing===false){v?.pause();a?.pause();ytPlayer?.pauseVideo?.();}else{if(v?.paused)v.play().catch(()=>{});if(a?.paused)a.play().catch(()=>{});if(ytPlayer?.getPlayerState?.()!==1)ytPlayer?.playVideo?.();}}catch(_){}syncApplying=false;},changed?1400:250);}
    async function connectSharedChannel(){if(!window.db)return;try{const {data,error}=await window.db.from("thoci_multitv_progress").select("channel_id,item_id,media_url,playlist_index,position_seconds,is_playing,updated_at").eq("channel_id",syncChannelId).maybeSingle();if(!error&&data)applyChannelState(data);window.db.channel("thoci-tv-channel-sync").on("postgres_changes",{event:"*",schema:"public",table:"thoci_multitv_progress",filter:"channel_id=eq."+syncChannelId},payload=>{if(payload.new?.channel_id===syncChannelId&&!syncHost)applyChannelState(payload.new);}).subscribe();status(syncHost?"Synchronized channel host mode is active.":"Synchronized channel • joining current programme.");}catch(e){console.warn("THOCI sync connection failed:",e);}}
    const activeHome=()=>document.getElementById("home")?.classList.contains("active");
    const player=()=>document.getElementById(activeHome()?"thociHomePlayer":"thociChannelPlayer");
    const status=m=>{["thociChannelStatus"].forEach(id=>{const el=document.getElementById(id);if(el)el.textContent=m;});};
    const urlOf=x=>x?._kind==="promo"?"":safeUrl(x?.media_url);
    const kindOf=(url,item)=>{if(item?._scheduledKind==="embed")return{type:"embed"};if(item?._scheduledKind==="hls")return{type:"hls"};if(item?._kind==="promo")return{type:"promo"};const u=new URL(url),list=u.searchParams.get("list");if(list&&!u.searchParams.get("v"))return{type:"youtube-playlist",list};const tt=url.match(/tiktok\.com\/(?:@[^/]+\/video\/|player\/v1\/)([0-9]+)/i);if(tt)return{type:"tiktok",id:tt[1]};const y=url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);if(y)return{type:"youtube",id:y[1],list};if(item?._scheduledKind==="embed")return{type:"embed"};if(item?._kind==="audio")return{type:"audio"};if(/facebook\.com/i.test(u.hostname)&&(/\/(?:videos?|reel)\//i.test(u.pathname)||/\/share\/v\//i.test(u.pathname)||/story\.php/i.test(u.pathname)))return{type:"facebook"};if(/\.m3u8(?:$|[?#])/i.test(url))return{type:"hls"};if(/\.(mp4|m4v|webm|mov)(?:$|[?#])/i.test(url))return{type:"file"};return{type:"external"};};
    function loadYT(cb){let done=false,timer=null;const finish=ok=>{if(done)return;done=true;if(timer)clearTimeout(timer);cb(!!ok&&!!window.YT?.Player);};if(window.YT?.Player){finish(true);return;}window.thociYTCallbacks=window.thociYTCallbacks||[];window.thociYTCallbacks.push(()=>finish(!!window.YT?.Player));const previous=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{if(typeof previous==="function")try{previous();}catch(e){};(window.thociYTCallbacks||[]).splice(0).forEach(fn=>fn());};timer=setTimeout(()=>finish(false),10000);let script=document.getElementById("thoci-youtube-api");if(!script){script=document.createElement("script");script.id="thoci-youtube-api";script.async=true;script.src="https://www.youtube.com/iframe_api";script.onerror=()=>finish(false);document.head.appendChild(script);}else script.addEventListener("error",()=>finish(false),{once:true});}
    function next(){if(!playlist.length)return;index=(index+1)%playlist.length;show();}
    function show(){
      if(!playlist.length){player().innerHTML='<p style="color:white;padding:30px">No programmes available yet. Add authorised video or audio links in the THOCI TV administrator dashboard.</p>';status("Waiting for programmes");return;}
      const item=playlist[index],url=urlOf(item),kind=kindOf(url,item);
      ["thociChannelNow"].forEach(id=>{const el=document.getElementById(id);if(el)el.textContent="Now playing: "+(item.title||"THOCI TV programme");});
      if(kind.type==="promo"){const founderPhoto="https://jqvwvayrjmwphgpdnrbm.supabase.co/storage/v1/object/public/thoci-media/leadership/88e143b9-630e-4f38-a0ba-e9a604b27496-728.jpg";const thociLogo="https://thoci-tv.onrender.com/logo.svg";
        if(!document.getElementById("thoci-promo-styles")){const style=document.createElement("style");style.id="thoci-promo-styles";style.textContent=`
          #thociPromo{position:relative;isolation:isolate;width:100%;aspect-ratio:16/9;min-height:0;max-height:min(72vh,680px);display:grid;grid-template-columns:minmax(0,30%) minmax(0,1fr);gap:clamp(10px,2.4vw,28px);align-items:center;text-align:center;padding:clamp(10px,2.8vw,30px);color:#fff;background:radial-gradient(circle at 50% 15%,#28569a,#061638 72%);overflow:hidden;border-radius:10px;box-sizing:border-box;animation:thociPromoIn .75s cubic-bezier(.2,.75,.25,1) both}
          #thociPromo:before{content:"THE HEIRS OF CHRIST INTERNATIONAL • THOCI TV • RAISING HEIRS • TAKING NATIONS";position:absolute;inset:-30%;z-index:-1;display:flex;align-items:center;justify-content:center;text-align:center;font-size:clamp(18px,3vw,38px);font-weight:900;letter-spacing:.22em;line-height:3.4;color:#fff;opacity:.055;transform:rotate(-24deg);pointer-events:none;overflow-wrap:anywhere}
          #thociPromo:after{content:"THOCI TV  •  RAISING HEIRS • TAKING NATIONS";position:absolute;right:clamp(8px,2vw,22px);bottom:clamp(7px,1.5vw,16px);z-index:3;color:#fff;background:#061638a8;border:1px solid #f0cd7b88;border-radius:5px;padding:4px 8px;font-size:clamp(7px,1vw,11px);font-weight:900;letter-spacing:.1em;text-shadow:0 1px 3px #000}
          #thociPromo .thoci-promo-photo{width:min(100%,210px);height:clamp(90px,22vw,245px);max-height:100%;object-fit:cover;object-position:center 20%;border:2px solid #f0cd7b;border-radius:12px;box-shadow:0 8px 24px #0006}
          #thociPromo .thoci-promo-logo{width:clamp(48px,10vw,112px);height:auto;max-height:clamp(38px,10vw,92px);object-fit:contain;margin-bottom:clamp(2px,1vw,8px)}
          #thociPromo h2{font:clamp(19px,4.8vw,54px)/1.05 Georgia,serif;margin:clamp(5px,1.2vw,14px) 0;color:#fff}
          #thociPromo p{margin:clamp(3px,.8vw,9px) 0;font-size:clamp(9px,1.5vw,16px)}
          #thociPromo small{font-size:clamp(7px,1.1vw,12px);letter-spacing:.12em;color:#f0cd7b}
          #thociPromo b{font-size:clamp(8px,1.25vw,14px)}
          @keyframes thociPromoIn{from{opacity:0;transform:scale(.975) translateY(10px);filter:blur(3px)}to{opacity:1;transform:scale(1) translateY(0);filter:blur(0)}}
          @media(max-width:520px){#thociPromo{grid-template-columns:minmax(0,27%) minmax(0,1fr);gap:8px;padding:9px;max-height:56vh}#thociPromo .thoci-promo-photo{height:clamp(82px,24vw,145px);width:100%}#thociPromo h2{font-size:clamp(17px,5vw,27px)}#thociPromo p{font-size:clamp(8px,2.3vw,11px)}#thociPromo .thoci-promo-logo{width:clamp(40px,11vw,65px);max-height:48px}}
          @media(max-width:350px){#thociPromo{grid-template-columns:1fr 1.5fr;gap:5px;padding:6px}#thociPromo .thoci-promo-photo{height:82px}#thociPromo small{letter-spacing:.04em}}
        `;document.head.appendChild(style);}
        const host=player();host.style.transition="opacity .35s ease, transform .35s ease";host.style.opacity="0";host.style.transform="translateY(5px)";
        host.innerHTML=`<div id="thociPromo"><div style="display:flex;min-width:0;flex-direction:column;align-items:center;justify-content:center;gap:clamp(3px,1vw,10px)"><img class="thoci-promo-photo" src="${founderPhoto}" alt="Apostle Professor Judah One"><b>APOSTLE PROFESSOR JUDAH ONE</b></div><div id="thociPromoText" style="min-width:0;position:relative;z-index:1"><img class="thoci-promo-logo" src="${thociLogo}" alt="THOCI TV logo"><small>THE HEIRS OF CHRIST INTERNATIONAL</small><h2>RAISING HEIRS<br><span style="color:#f0cd7b">TAKING NATIONS</span></h2><p>Faith • Truth • Transformation</p><b>THOCI TV • WATCH • WORSHIP • GROW</b><p>Join the Heirs family today.</p></div></div>`;
        requestAnimationFrame(()=>{host.style.opacity="1";host.style.transform="translateY(0)";});
        status("THOCI advert • responsive full-screen layout, branded watermark and transitions.");
        const narration="Welcome to The Heirs of Christ International Television, THOCI TV. Apostle Professor Judah One welcomes you. Join us as we raise heirs and take nations. Enjoy inspiring biblical teachings, powerful sermons, prayer, testimonies and uplifting gospel worship. Watch, grow in the Word, and become part of the Heirs family. The Heirs of Christ International. Raising Heirs, Taking Nations.";
        let finished=false;const finish=()=>{if(finished)return;finished=true;next();};const fallback=setTimeout(finish,28000);
        if("speechSynthesis" in window&&"SpeechSynthesisUtterance" in window){try{window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(narration);utterance.lang="en-NG";utterance.rate=0.92;utterance.pitch=1;utterance.onend=()=>{clearTimeout(fallback);finish();};utterance.onerror=()=>{status("THOCI advert is playing; spoken narration is unavailable in this browser.");};window.speechSynthesis.speak(utterance);}catch(err){status("THOCI advert is playing; voice-over could not start in this browser.");}}
      }else if(kind.type==="tiktok"){
        player().innerHTML='<iframe id="thociTikTokPlayer" title="'+esc(item.title)+'" src="https://www.tiktok.com/player/v1/'+kind.id+'?controls=1&music_info=1&description=1&autoplay=1" style="width:100%;height:min(78vh,650px);min-height:480px;border:0;background:#000" allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe><p style="color:white;text-align:center;margin:10px 0"><button class="btn" id="thociTikTokNext" type="button">Next programme</button></p>';
        const frame=document.getElementById("thociTikTokPlayer");window.__thociTikTokFrame=frame?.contentWindow||null;
        if(!window.__thociTikTokMessageHandler){window.__thociTikTokMessageHandler=true;window.addEventListener("message",event=>{const d=event.data;if(!event.origin.includes("tiktok.com")||event.source!==window.__thociTikTokFrame||!d||d["x-tiktok-player"]!==true)return;if(d.type==="onStateChange"&&Number(d.value)===0)next();if(d.type==="onPlayerError"){status("TikTok video could not load ("+(d.value?.errorCode||"error")+"); advancing…");setTimeout(next,1800);}});}
        document.getElementById("thociTikTokNext")?.addEventListener("click",next);status("Apostle Judah One TikTok embed • use Next if autoplay is blocked or the player does not signal completion.");
      }else if(kind.type==="audio"){
        if(/audiomack\.com/i.test(url)){const path=url.replace(/^https?:\/\/[^/]+\//,"").replace(/\?.*$/,"");player().innerHTML='<iframe title="'+esc(item.title)+'" src="https://audiomack.com/embed/'+path+'" style="width:100%;height:220px;border:0;background:#000" allow="autoplay" loading="lazy"></iframe><p style="color:white;text-align:center"><button class="btn" id="thociAudioNext">Next track</button></p>';document.getElementById("thociAudioNext")?.addEventListener("click",next);status("Gospel audio player • use Next track if the provider does not auto-advance");}
        else {player().innerHTML='<audio id="thociContinuousAudio" controls autoplay playsinline preload="auto" style="width:100%;margin:12% 0" src="'+esc(url)+'"></audio>';const a=document.getElementById("thociContinuousAudio");a.addEventListener("ended",next);a.addEventListener("error",()=>{status("Audio unavailable; advancing…");setTimeout(next,1200);});a.play().then(()=>status("Gospel audio playing • next track starts automatically")).catch(()=>status("Tap Play to start Gospel audio; the playlist will continue automatically."));}
      }else if(kind.type==="hls"){
        player().innerHTML='<video id="thociContinuousMedia" controls autoplay muted playsinline webkit-playsinline preload="auto" style="width:100%;height:100%;max-height:70vh;aspect-ratio:16/9;background:#000"></video>';
        const v=document.getElementById("thociContinuousMedia");let recovery=null,failed=false;
        const clearRecovery=()=>{if(recovery){clearTimeout(recovery);recovery=null;}};
        const recover=()=>{if(failed)return;failed=true;status("The live stream stalled. Moving to the next programme…");setTimeout(next,2500);};
        v.addEventListener("ended",next);v.addEventListener("error",recover);
        v.addEventListener("playing",()=>{clearRecovery();status("Live stream playing • tap the speaker icon for sound");});
        v.addEventListener("waiting",()=>{status("Buffering stream…");clearRecovery();recovery=setTimeout(recover,35000);});
        attachHls(v,url);
        v.addEventListener("loadedmetadata",()=>v.play().catch(()=>status("Tap Play once to start the live stream.")),{once:true});
        setTimeout(()=>{if(!v.currentTime&&!failed&&v.readyState<2)recover();},45000);
      }else if(kind.type==="file"){
        player().innerHTML='<video id="thociContinuousMedia" controls autoplay muted playsinline webkit-playsinline preload="auto" style="width:100%;height:100%;max-height:70vh;aspect-ratio:16/9;background:#000" src="'+esc(url)+'"></video><p style="color:white;text-align:center;margin:8px 0">If sound is off, tap the speaker icon on the video controls.</p>';
        const v=document.getElementById("thociContinuousMedia");let recovery=null,failed=false;
        const clearRecovery=()=>{if(recovery){clearTimeout(recovery);recovery=null;}};
        const recover=()=>{if(failed)return;failed=true;status("This programme is not responding. Skipping to the next programme…");setTimeout(next,2200);};
        v.addEventListener("ended",next);v.addEventListener("error",recover);
        v.addEventListener("playing",()=>{clearRecovery();status("THOCI TV is playing • tap the speaker icon for sound");});
        v.addEventListener("waiting",()=>{status("Buffering THOCI TV…");clearRecovery();recovery=setTimeout(recover,35000);});
        v.addEventListener("stalled",()=>{status("Connection interrupted • attempting to buffer…");clearRecovery();recovery=setTimeout(recover,40000);});
        v.play().catch(()=>status("Tap the video Play button once to start the channel."));
      }else if(kind.type==="embed"){
        player().innerHTML='<iframe title="'+esc(item.title)+'" src="'+esc(url)+'" style="width:100%;height:100%;min-height:220px;aspect-ratio:16/9;border:0;background:#000" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="eager"></iframe>';
        status("Scheduled broadcast is on air • embedded provider stream.");
      }else if(kind.type==="facebook"){
        const fb="https://www.facebook.com/plugins/video.php?href="+encodeURIComponent(url)+"&show_text=0&autoplay=1";
        player().innerHTML='<iframe title="'+esc(item.title)+'" src="'+fb+'" style="width:100%;aspect-ratio:16/9;border:0;background:#000" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe><p style="color:white;text-align:center"><button class="btn" id="thociExternalNext">Next programme</button></p>';
        document.getElementById("thociExternalNext")?.addEventListener("click",next);status("Apostle Paul Owobamirin Facebook video • playback depends on Facebook embed availability; use Next if it finishes.");
      }else if(kind.type==="youtube-playlist"){
        player().innerHTML='<div id="thociYouTubePlayer" style="width:100%;height:100%;min-height:220px"></div>';
        loadYT(ok=>{if(!ok){player().innerHTML='<div style="color:white;text-align:center;padding:24px"><p>YouTube is taking too long to respond.</p><a class="btn" href="https://www.youtube.com/playlist?list='+encodeURIComponent(kind.list)+'" target="_blank" rel="noopener">Open playlist on YouTube</a> <button class="btn ghost" id="thociYTNextFallback" type="button">Next programme</button></div>';document.getElementById("thociYTNextFallback")?.addEventListener("click",next);status("YouTube player did not load; use Open playlist or Next.");return;}ytPlayer=new YT.Player("thociYouTubePlayer",{playerVars:{autoplay:1,controls:1,rel:0,playsinline:1,listType:"playlist",list:kind.list,origin:location.origin},events:{onReady:e=>{e.target.mute();e.target.setVolume(85);e.target.playVideo();status("Autoplay started muted to satisfy browser rules • tap the player sound control to enable audio");},onStateChange:e=>{if(e.data===YT.PlayerState.ENDED){const endedPlayer=e.target;const data=endedPlayer.getPlaylist?.()||[];const pos=endedPlayer.getPlaylistIndex?.()??0;if(!data.length||pos>=data.length-1){setTimeout(()=>{if(ytPlayer===endedPlayer)next();},900);}}},onError:()=>{status("Movie unavailable; advancing…");setTimeout(next,1500);},onAutoplayBlocked:()=>status("Tap Play once to start this playlist; it will then advance automatically.")}});});
      }else if(kind.type==="youtube"){
        const mount=player();
        mount.innerHTML='<div id="thociYouTubePlayer" style="width:100%;height:100%;min-height:220px;background:#000"></div><div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;padding:10px;background:#071735"><button class="btn" id="thociYTStart" type="button">▶ Play programme</button><button class="btn ghost" id="thociYTNextFallback" type="button">Next programme</button></div>';
        let ready=false, recoveryTimer=null;
        const directEmbed=()=>{
          if(!mount.isConnected)return;
          try{ytPlayer?.destroy?.();}catch(_){}
          const frame=document.createElement("iframe");
          frame.title=item.title||"THOCI TV programme";
          frame.src="https://www.youtube-nocookie.com/embed/"+kind.id+"?autoplay=1&mute=1&playsinline=1&controls=1&rel=0&modestbranding=1";
          frame.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";
          frame.allowFullscreen=true;
          frame.referrerPolicy="strict-origin-when-cross-origin";
          frame.style.cssText="width:100%;height:100%;min-height:220px;aspect-ratio:16/9;border:0;display:block;background:#000";
          const host=$("#thociYouTubePlayer");if(host){host.innerHTML="";host.appendChild(frame);}
          status("Playing in the embedded THOCI TV player. If autoplay is blocked, tap Play inside the video.");
        };
        const startDirect=()=>{directEmbed();};
        $("#thociYTStart",mount)?.addEventListener("click",startDirect);
        $("#thociYTNextFallback",mount)?.addEventListener("click",next);
        status("Connecting to the video provider…");
        loadYT(ok=>{
          if(!ok){directEmbed();return;}
          const vars={autoplay:1,controls:1,rel:0,playsinline:1,origin:location.origin,enablejsapi:1};
          if(kind.list){vars.listType="playlist";vars.list=kind.list;vars.loop=1;vars.playlist=kind.list;}
          try{
            ytPlayer=new YT.Player("thociYouTubePlayer",{videoId:kind.id,playerVars:vars,events:{
              onReady:e=>{ready=true;if(recoveryTimer)clearTimeout(recoveryTimer);try{e.target.mute();e.target.setVolume(85);e.target.playVideo();}catch(_){directEmbed();}status("Programme ready • playing muted initially; tap the player sound control for audio.");},
              onStateChange:e=>{if(e.data===YT.PlayerState.ENDED){const data=e.target.getPlaylist?.()||[];const pos=e.target.getPlaylistIndex?.()??0;if(!kind.list||!data.length||pos>=data.length-1)next();}},
              onError:e=>{status("This video cannot play in the embedded player ("+e.data+"). Trying the alternate player…");setTimeout(()=>{if(mount.isConnected)directEmbed();},700);},
              onAutoplayBlocked:()=>status("Tap Play inside the video to begin; the channel will continue automatically where supported.")
            }});
            recoveryTimer=setTimeout(()=>{if(!ready&&mount.isConnected){status("The video player is slow to respond. Switching player…");directEmbed();}},16000);
          }catch(err){console.warn("THOCI YouTube player initialisation failed",err);directEmbed();}
        });
      }else if(kind.type==="embed"){
        player().innerHTML='<iframe title="'+esc(item.title)+'" src="'+esc(url)+'" style="width:100%;height:100%;min-height:220px;aspect-ratio:16/9;border:0;background:#000" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
        status("Scheduled provider broadcast • tap Play if autoplay is blocked.");
      }else{
        player().innerHTML='<div style="color:white;text-align:center;padding:30px"><p>Externally hosted programme</p><a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener">Open programme</a><p><button class="btn ghost" id="thociExternalNext">Next programme</button></p></div>';
        document.getElementById("thociExternalNext")?.addEventListener("click",next);status("External link • use Next to continue");
      }
      document.querySelectorAll("[data-channel-index]").forEach(el=>el.style.outline=Number(el.dataset.channelIndex)===index?"3px solid var(--gold)":"");
    }
    function renderProgrammeGuide(){
      const boxes=[document.getElementById("thociProgrammeGuide"),document.getElementById("thociProgrammesGuide")].filter(Boolean);if(!boxes.length)return;
      let markup="";
      if(window.thociScheduleError)markup='<p class="empty">Programme guide is temporarily unavailable.</p>';
      else {
        const items=window.thociSchedule||[],now=Date.now();
        if(!items.length)markup='<p class="empty">No upcoming broadcasts have been published yet. Please check again soon.</p>';
        else markup=items.map(x=>{const start=new Date(x.starts_at),end=new Date(x.ends_at),live=end.getTime()>now&&(x.status==="live"||start.getTime()<=now);const when=start.toLocaleString("en-NG",{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Africa/Lagos"})+" WAT";return '<article class="card"><div class="card-body"><small>'+(live?'<span class="pill"><span class="dot"></span> ON AIR</span>':esc(when))+' • '+esc(x.category||"Programme")+'</small><h3>'+esc(x.title)+'</h3><p>'+esc(x.presenter||"THOCI TV")+'</p><p>'+esc(x.description||"")+'</p>'+(live?'<a class="btn" href="#live">Watch on THOCI TV</a>':'<small>Duration: '+Math.max(1,Math.round((end-start)/60000))+' minutes</small>')+'</div></article>';}).join("");
      }
      boxes.forEach(box=>box.innerHTML=markup);
    }
    window.addEventListener("thoci:schedule-loaded",renderProgrammeGuide);
    function renderQueue(){const visible=playlist.map((x,i)=>({x,i})).filter(({x})=>x._kind!=="promo");const html=visible.length?visible.map(({x,i})=>'<button type="button" class="card" data-channel-index="'+i+'" style="text-align:left;border:1px solid var(--line);padding:0;overflow:hidden;background:white"><div class="thumb">'+(i+1)+'</div><div class="card-body"><small>'+esc(x._kind==="audio"?"GOSPEL MUSIC / AUDIO":x._kind==="promo"?"THOCI MINISTRY ADVERT":"VIDEO PROGRAMME")+'</small><h3>'+esc(x.title||"THOCI TV programme")+'</h3><p>'+esc(x.speaker||"THOCI TV")+'</p><span class="text-btn">Play programme →</span></div></button>').join(""):'<p class="empty">No published programmes yet.</p>';["thociChannelQueue"].forEach(id=>{const q=document.getElementById(id);if(q)q.innerHTML=html;});}
    const curated=[
      {title:"Apostle Paul Owobamirin — The Four Seasons That You Must Not Joke With as a Leading Light",speaker:"Heir General • Apostle Paul Owobamirin",media_url:"https://www.youtube.com/watch?v=mK4IxfvbiIc",playlist_category:"Teachings",created_at:"2026-12-01T00:00:01Z",_kind:"video"},
      {title:"Apostle Paul Owobamirin — Crusade at Oke Ogbo, Oniyanrin 2",speaker:"Heir General • Apostle Paul Owobamirin",media_url:"https://www.youtube.com/watch?v=BLe0ou1FUsA",playlist_category:"Sermons",created_at:"2026-12-01T00:00:02Z",_kind:"video"},
      {title:"Manifestation of the Sons of God — Apostle Paul Owobamirin",speaker:"Apostle Paul Owobamirin • CREM Osogbo • 16 June 2024",media_url:"https://www.facebook.com/OwobamirinPaul/videos/manifestation-of-the-sons-of-god-apostle-paul-owobamirin-crem-osogbo-youth-fathe/1021751592641902/",playlist_category:"Teachings",created_at:"2026-12-01T00:00:03Z",_kind:"video"},
      {title:"Heir General Facebook Video 1 — Title pending",speaker:"Apostle Professor Judah One • Heir General",media_url:"https://www.facebook.com/share/v/1G8YssXppL/",playlist_category:"Teachings",created_at:"2027-01-01T00:00:04Z",_kind:"video"},
      {title:"Heir General Facebook Video 2 — Title pending",speaker:"Apostle Professor Judah One • Heir General",media_url:"https://www.facebook.com/share/v/1AHZK6oR2h/",playlist_category:"Teachings",created_at:"2027-01-01T00:00:05Z",_kind:"video"},
      {title:"Live Service with Judah One — Prayer Ground",speaker:"Apostle Professor Judah One • Heir General",media_url:"https://www.facebook.com/61594995191915/videos/live-service-with-judah-one-prayer-ground-give-your-tithe-offering-through-the-t/1151657071021092/",playlist_category:"Sermons",created_at:"2027-01-01T00:00:06Z",_kind:"video"},
      {title:"Heir General Facebook Video 3 — Title pending",speaker:"Apostle Professor Judah One • Heir General",media_url:"https://www.facebook.com/share/v/1AT33RYDA5/",playlist_category:"Teachings",created_at:"2027-01-01T00:00:07Z",_kind:"video"}
    ];
    let activeScheduleId=null;
    function refresh(){
      const now=Date.now(),schedule=window.thociSchedule||[];
      const active=schedule.find(x=>new Date(x.ends_at).getTime()>now&&(x.status==="live"||new Date(x.starts_at).getTime()<=now));
      if(active){
        let scheduledUrl=active.media_url,scheduledKind=active.source_kind;
        if(scheduledKind==="live"){const live=window.thociLiveStream||{};scheduledUrl=live.url||"";scheduledKind=live.kind||"embed";}
        if(scheduledUrl){
          const prior=activeScheduleId;activeScheduleId=active.id;
          const scheduledItem={title:active.title,speaker:active.presenter||"THOCI TV",media_url:scheduledUrl,_kind:"video",_scheduledKind:scheduledKind,playlist_category:active.category||"Scheduled Broadcast"};
          playlist=[scheduledItem];index=0;renderQueue();if(prior!==active.id){started=true;show();}return;
        }
        status("A scheduled live programme is due, but no live source is configured in the Broadcast Control Room. Playing the regular THOCI playlist until the source is connected.");
      }else if(activeScheduleId){activeScheduleId=null;}
      const videos=(window.thociVideos||[]).map(x=>({...x,_kind:"video"})).filter(x=>urlOf(x)).concat(curated);
      const isMovie=x=>/movie|film|cinema|mount\s*zion/i.test([x.title,x.speaker,x.playlist_category].join(" "));
      const movies=videos.filter(isMovie);
      const founderSermons=curated.slice();
      const sermons=founderSermons.concat(videos.filter(x=>!isMovie(x)&&!founderSermons.some(f=>f.media_url===x.media_url)&&/sermon|teaching|word encounter|preach|message|revelation/i.test([x.title,x.speaker,x.playlist_category].join(" "))));
      const gospel=(window.thociAudios||[]).filter(x=>urlOf(x)&&/worship|gospel|praise|hymn|song|music/i.test([x.title,x.playlist_category,x.speaker].join(" "))).map(x=>({...x,_kind:"audio"}));
      const remaining=videos.filter(x=>!isMovie(x)&&!sermons.some(y=>y.media_url===x.media_url));
      const ordered=[];
      const count=Math.max(movies.length,gospel.length,sermons.length,remaining.length);
      for(let i=0;i<count;i++){if(movies[i])ordered.push(movies[i]);if(gospel[i])ordered.push(gospel[i]);if(sermons[i])ordered.push(sermons[i]);if(remaining[i])ordered.push(remaining[i]);}
      playlist=ordered.flatMap(item=>[item,{title:"THOCI — Raising Heirs • Taking Nations (Ministry Advert)",speaker:"The Heirs Of Christ International • THOCI TV",media_url:"",_kind:"promo",_after:item.title}]);
       const cinematicAdvert={title:"Apostle Professor Judah One Welcomes You – THOCI TV",speaker:"The Heirs Of Christ International • THOCI TV",media_url:"https://jqvwvayrjmwphgpdnrbm.supabase.co/storage/v1/object/public/thoci-media/video/9931714d-135b-4208-a29a-2845416a2ca8-THOCI_TV_Advert_Mobile.mp4",_kind:"video",playlist_category:"THOCI Advert"};
       // Start with the ministry's own hosted MP4 instead of relying on a third-party YouTube embed.
       playlist=playlist.filter(x=>x.media_url!==cinematicAdvert.media_url);
       playlist.unshift(cinematicAdvert);
      if(index>=playlist.length)index=0;
      renderQueue();
      if(playlist.length){if(!started){started=true;show();}}else status("Waiting for published videos and Gospel music.");
    }
    window.addEventListener("hashchange",()=>{setTimeout(()=>{if(["","#home","#channel"].includes(location.hash)){if(playlist.length)show();else refresh();}},100);});
    document.getElementById("thociChannelNext").addEventListener("click",next);
    document.getElementById("thociHomeNext")?.addEventListener("click",next);
    document.getElementById("thociHomePrev")?.addEventListener("click",()=>{if(playlist.length){index=(index-1+playlist.length)%playlist.length;show();}});
    document.getElementById("thociChannelPrev").addEventListener("click",()=>{if(playlist.length){index=(index-1+playlist.length)%playlist.length;show();}});
    ["thociChannelQueue"].forEach(id=>document.getElementById(id)?.addEventListener("click",e=>{const b=e.target.closest("[data-channel-index]");if(b){index=Number(b.dataset.channelIndex);started=true;show();}}));
    window.addEventListener("thoci:media-loaded",refresh);window.addEventListener("thoci:schedule-loaded",()=>{renderProgrammeGuide();refresh();});renderProgrammeGuide();refresh();connectSharedChannel();setInterval(refresh,15000);setInterval(()=>{if(syncHost)publishChannelState();},5000);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",installContinuousChannel);else installContinuousChannel();

})();