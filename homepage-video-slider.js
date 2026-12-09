/* THOCI TV homepage carousel mirrors the published 24/7 TV playlist. */
(() => {
  const host=document.getElementById("thociFeaturedVideos");
  if(!host)return;
  const API="https://jqvwvayrjmwphgpdnrbm.supabase.co/rest/v1/";
  const KEY="sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP";
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const safeUrl=value=>{try{const u=new URL(String(value||""),location.href);return u.protocol==="https:"?u.href:""}catch{return""}};
  const getSource=url=>{
    let u;try{u=new URL(url)}catch{return null}
    if(/\\.m3u8$/i.test(u.pathname))return{type:"hls",thumb:""};
    if(/\\.(mp4|m4v|webm|mov)$/i.test(u.pathname))return{type:"file",thumb:""};
    if(u.hostname==="youtu.be"||u.hostname.includes("youtube.com")){
      const list=u.searchParams.get("list");if(list)return{type:"youtube_playlist",list,thumb:""};
      const id=u.hostname==="youtu.be"?u.pathname.slice(1):u.searchParams.get("v")||(u.pathname.includes("/embed/")?u.pathname.split("/embed/")[1]:"");
      if(id&&/^[A-Za-z0-9_-]{11}$/.test(id))return{type:"youtube",id,thumb:"https://i.ytimg.com/vi/"+id+"/hqdefault.jpg"};
    }
    if(u.hostname.includes("tiktok.com")){const t=u.pathname.match(/video\\/(\\d+)/);if(t)return{type:"tiktok",id:t[1],thumb:""}}
    return null;
  };
  let slides=[],active=0,timer=null,paused=false,refreshTimer=null,loading=false,currentSchedule=null;
  const track=host.querySelector("[data-featured-track]"),dots=host.querySelector("[data-featured-dots]");
  const modal=()=>document.getElementById("thociFeaturedVideoModal");
  function closeModal(){const m=modal();if(m){m.remove();document.body.style.overflow="";}}
  async function play(item){
    const url=safeUrl(item.media_url),src=getSource(url);if(!src)return;
    closeModal();
    const m=document.createElement("div");m.id="thociFeaturedVideoModal";m.className="thoci-featured-modal";m.setAttribute("role","dialog");m.setAttribute("aria-modal","true");m.setAttribute("aria-label","Watch "+(item.title||"featured THOCI video"));
    let player="";
    if(src.type==="youtube"){const offset=item._scheduled&&!item._isLive?Math.max(0,Math.floor((Date.now()-new Date(item.starts_at).getTime())/1000)):0;player='<iframe title="'+esc(item.title)+'" src="https://www.youtube-nocookie.com/embed/'+src.id+'?autoplay=1&mute=1&start='+offset+'&rel=0&modestbranding=1&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';}
    else if(src.type==="youtube_playlist")player='<iframe title="'+esc(item.title)+'" src="https://www.youtube-nocookie.com/embed/videoseries?list='+encodeURIComponent(src.list)+'&autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
    else if(src.type==="tiktok")player='<iframe title="'+esc(item.title)+'" src="https://www.tiktok.com/player/v1/'+src.id+'?controls=1&description=1" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>';
    else player='<video id="thociHomeFeaturedPlayer" controls autoplay muted playsinline preload="metadata" src="'+esc(url)+'"></video>';
    m.innerHTML='<div class="thoci-featured-modal-box"><button class="thoci-featured-close" type="button" aria-label="Close video">×</button><div class="thoci-featured-player">'+player+'</div><div class="thoci-featured-modal-caption"><b>'+esc(item.title||"THOCI TV Featured Video")+'</b><span>'+esc(item.speaker||"The Heirs Of Christ International")+'</span></div></div>';
    document.body.appendChild(m);document.body.style.overflow="hidden";
    if(item._scheduled&&!item._isLive){const video=m.querySelector('#thociHomeFeaturedPlayer');if(video){const seek=()=>{if(Number.isFinite(video.duration)&&video.duration>0){const elapsed=Math.max(0,(Date.now()-new Date(item.starts_at).getTime())/1000);try{video.currentTime=elapsed%video.duration;}catch{}}};video.addEventListener('loadedmetadata',seek,{once:true});if(video.readyState>=1)seek();video.play().catch(()=>{});}}
    if(src.type==="hls"){
      const video=m.querySelector("#thociHomeFeaturedPlayer");
      if(video&&video.canPlayType("application/vnd.apple.mpegurl"))video.play().catch(()=>{});
      else if(video){
        try{const mod=await import("https://cdn.jsdelivr.net/npm/hls.js@1.5.20/+esm");if(mod.default?.isSupported()){const h=new mod.default({enableWorker:true});h.loadSource(url);h.attachMedia(video);h.on(mod.default.Events.MANIFEST_PARSED,()=>video.play().catch(()=>{}));video.dataset.hlsAttached="1";}}
        catch(e){video.insertAdjacentHTML("afterend",'<p style="color:white;padding:12px">This browser could not open the HLS stream. Open THOCI TV to continue watching.</p>');}
      }
    }
    m.addEventListener("click",e=>{if(e.target===m||e.target.closest(".thoci-featured-close"))closeModal();});
    document.addEventListener("keydown",function key(e){if(e.key==="Escape"){closeModal();document.removeEventListener("keydown",key);}});
  }
  function draw(){
    if(!slides.length){host.hidden=true;return;}
    host.hidden=false;
    track.innerHTML=slides.map((x,i)=>{
      const src=getSource(safeUrl(x.media_url)),thumb=src?.thumb;
      return '<article class="thoci-featured-slide'+(i===active?' active':'')+'" aria-hidden="'+(i===active?'false':'true')+'">'+
        (thumb?'<img class="thoci-featured-thumb" src="'+thumb+'" alt="" loading="'+(i===0?'eager':'lazy')+'">':'<div class="thoci-featured-placeholder" aria-hidden="true"><span>THOCI TV • '+esc(x.playlist_category||"PROGRAMME")+'</span><b>RAISING HEIRS<br>TAKING NATIONS</b></div>')+
        '<div class="thoci-featured-shade"></div><div class="thoci-featured-copy"><span class="thoci-featured-kicker">'+(x._scheduled?'🔴 THOCI TV • ON AIR NOW • '+esc(x._scheduleTime||'LIVE SCHEDULE'):'THOCI TV • 24/7 PLAYLIST • '+esc(x.playlist_category||"GENERAL"))+'</span><h3>'+esc(x.title||"Featured Ministry Video")+'</h3><p>'+esc(x.speaker||"The Heirs Of Christ International")+'</p><button class="thoci-featured-play" type="button" data-play="'+i+'"><span>▶</span> '+(x._scheduled?'Watch what is airing now':'Watch programme')+'</button></div>'+
        '<div class="thoci-featured-count">'+String(i+1).padStart(2,"0")+' / '+String(slides.length).padStart(2,"0")+'</div></article>';
    }).join("");
    dots.innerHTML=slides.map((x,i)=>'<button type="button" aria-label="Show programme '+(i+1)+'" aria-current="'+(i===active?'true':'false')+'" data-dot="'+i+'"></button>').join("");
  }
  function go(n){if(!slides.length)return;active=(n+slides.length)%slides.length;draw();restart();}
  function restart(){clearInterval(timer);if(currentSchedule||paused||slides.length<2||document.hidden)return;timer=setInterval(()=>go(active+1),7500);}
  host.addEventListener("click",e=>{
    const playBtn=e.target.closest("[data-play]");if(playBtn){paused=true;clearInterval(timer);play(slides[Number(playBtn.dataset.play)]);return;}
    const dot=e.target.closest("[data-dot]");if(dot){go(Number(dot.dataset.dot));return;}
    if(e.target.closest("[data-featured-prev]"))go(active-1);
    if(e.target.closest("[data-featured-next]"))go(active+1);
    if(e.target.closest("[data-featured-pause]")){paused=!paused;const b=host.querySelector("[data-featured-pause]");if(b)b.textContent=paused?"▶ Play slides":"Ⅱ Pause slides";restart();}
  });
  host.addEventListener("mouseenter",()=>clearInterval(timer));host.addEventListener("mouseleave",restart);
  host.addEventListener("focusin",()=>clearInterval(timer));host.addEventListener("focusout",restart);
  let touchX=0;host.addEventListener("touchstart",e=>{touchX=e.touches[0]?.clientX||0;clearInterval(timer);},{passive:true});
  host.addEventListener("touchend",e=>{const dx=(e.changedTouches[0]?.clientX||0)-touchX;if(Math.abs(dx)>45)go(active+(dx<0?1:-1));else restart();},{passive:true});
  async function load(){
    if(loading)return;loading=true;
    try{
      let rows=Array.isArray(window.thociVideos)?window.thociVideos.slice():[];
      if(!rows.length){
        const response=await fetch(API+"thoci_videos?select=id,title,speaker,media_url,created_at,published,playlist_category&published=eq.true&order=created_at.desc&limit=200",{headers:{apikey:KEY,Accept:"application/json"}});
        if(!response.ok)throw new Error("Could not load the published THOCI TV playlist ("+response.status+")");
        rows=await response.json();
      }
      rows=rows.filter(v=>v&&v.published!==false&&getSource(safeUrl(v.media_url)));
      const advert=rows.find(v=>/Apostle Professor Judah One Welcomes You/i.test(v.title||"")&&getSource(safeUrl(v.media_url)));
      const content=rows.filter(v=>!advert||v.id!==advert.id);
      const mainPlaylist=content.flatMap(v=>advert?[v,advert]:[v]);
      // Keep the homepage carousel in the same order as the 24/7 main TV channel.
      slides=mainPlaylist.slice(0,20);
      currentSchedule=null;
      // If a programme is currently scheduled, surface that exact programme first.
      try{
        const now=new Date().toISOString();
        const q=new URLSearchParams({select:"id,title,presenter,category,media_url,source_kind,starts_at,ends_at",published:"eq.true",status:"in.(scheduled,live)",starts_at:"lte."+now,ends_at:"gt."+now,order:"starts_at.desc",limit:"1"});
        const sr=await fetch(API+"thoci_broadcast_schedule?"+q.toString(),{headers:{apikey:KEY,Accept:"application/json"}});
        if(sr.ok){const current=(await sr.json())[0];if(current){
          let url=current.media_url;
          if(current.source_kind==="live"){const lr=await fetch(API+"thoci_settings?select=value&key=eq.live_stream",{headers:{apikey:KEY,Accept:"application/json"}});if(lr.ok){const settings=(await lr.json())[0]?.value;url=settings?.url||url;}}
          if(url&&getSource(safeUrl(url))){currentSchedule=current;slides=[{id:"scheduled-"+current.id,title:current.title,speaker:current.presenter||"THOCI TV",media_url:url,playlist_category:current.category||"NOW AIRING",_scheduled:true,starts_at:current.starts_at,_isLive:current.source_kind==="live",_scheduleTime:new Intl.DateTimeFormat('en-NG',{timeZone:'Africa/Lagos',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(current.starts_at))+' WAT'},...slides.filter(v=>v.media_url!==url)].slice(0,20);}else currentSchedule=null;
        }}
      }catch(e){console.debug("THOCI homepage schedule sync:",e);currentSchedule=null;}
      active=0;draw();restart();
    }catch(e){console.warn("THOCI homepage playlist sync:",e);host.hidden=true;}
    finally{loading=false;}
  }
  window.addEventListener("thoci:media-loaded",load);
  document.addEventListener("visibilitychange",()=>document.hidden?clearInterval(timer):restart());
  load();
  refreshTimer=setInterval(load,60000);
})();
