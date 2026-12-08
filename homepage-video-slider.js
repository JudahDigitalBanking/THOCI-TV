/* THOCI TV featured video carousel — populated only from published video library records. */
(() => {
  const host=document.getElementById("thociFeaturedVideos");
  if(!host)return;
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const safeUrl=value=>{try{const u=new URL(String(value||""),location.href);return u.protocol==="https:"?u.href:""}catch{return""}};
  const getSource=url=>{
    const y=url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
    if(y)return{type:"youtube",id:y[1],thumb:"https://i.ytimg.com/vi/"+y[1]+"/hqdefault.jpg"};
    const t=url.match(/tiktok\.com\/(?:@[^/]+\/video\/|player\/v1\/)([0-9]+)/i);
    if(t)return{type:"tiktok",id:t[1],thumb:""};
    if(/\.(mp4|m4v|webm|mov)(?:$|[?#])/i.test(url))return{type:"file",thumb:""};
    return null;
  };
  let slides=[],active=0,timer=null,paused=false;
  const track=host.querySelector("[data-featured-track]");
  const dots=host.querySelector("[data-featured-dots]");
  const modal=()=>document.getElementById("thociFeaturedVideoModal");
  function closeModal(){const m=modal();if(m){m.remove();document.body.style.overflow="";}}
  function play(item){
    const url=safeUrl(item.media_url),src=getSource(url);if(!src)return;
    closeModal();
    const m=document.createElement("div");m.id="thociFeaturedVideoModal";m.className="thoci-featured-modal";m.setAttribute("role","dialog");m.setAttribute("aria-modal","true");m.setAttribute("aria-label","Watch "+(item.title||"featured THOCI video"));
    let player="";
    if(src.type==="youtube")player='<iframe title="'+esc(item.title)+'" src="https://www.youtube-nocookie.com/embed/'+src.id+'?autoplay=1&rel=0&modestbranding=1&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
    else if(src.type==="tiktok")player='<iframe title="'+esc(item.title)+'" src="https://www.tiktok.com/player/v1/'+src.id+'?controls=1&description=1" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>';
    else player='<video controls autoplay playsinline preload="metadata" src="'+esc(url)+'"></video>';
    m.innerHTML='<div class="thoci-featured-modal-box"><button class="thoci-featured-close" type="button" aria-label="Close video">×</button><div class="thoci-featured-player">'+player+'</div><div class="thoci-featured-modal-caption"><b>'+esc(item.title||"THOCI TV Featured Video")+'</b><span>'+esc(item.speaker||"The Heirs Of Christ International")+'</span></div></div>';
    document.body.appendChild(m);document.body.style.overflow="hidden";
    m.addEventListener("click",e=>{if(e.target===m||e.target.closest(".thoci-featured-close"))closeModal();});
    document.addEventListener("keydown",function key(e){if(e.key==="Escape"){closeModal();document.removeEventListener("keydown",key);}});
  }
  function draw(){
    if(!slides.length){host.hidden=true;return;}
    host.hidden=false;
    track.innerHTML=slides.map((x,i)=>{
      const src=getSource(safeUrl(x.media_url));
      const thumb=src?.thumb;
      return '<article class="thoci-featured-slide'+(i===active?' active':'')+'" aria-hidden="'+(i===active?'false':'true')+'">'+
        (thumb?'<img class="thoci-featured-thumb" src="'+thumb+'" alt="" loading="'+(i===0?'eager':'lazy')+'">':'<div class="thoci-featured-placeholder" aria-hidden="true"><span>THOCI TV</span><b>RAISING HEIRS<br>TAKING NATIONS</b></div>')+
        '<div class="thoci-featured-shade"></div><div class="thoci-featured-copy"><span class="thoci-featured-kicker">FEATURED ON THOCI TV • '+esc(x.playlist_category||"VIDEO MESSAGE")+'</span><h3>'+esc(x.title||"Featured Ministry Video")+'</h3><p>'+esc(x.speaker||"The Heirs Of Christ International")+'</p><button class="thoci-featured-play" type="button" data-play="'+i+'"><span>▶</span> Watch video</button></div>'+
        '<div class="thoci-featured-count">'+String(i+1).padStart(2,"0")+' / '+String(slides.length).padStart(2,"0")+'</div></article>';
    }).join("");
    dots.innerHTML=slides.map((x,i)=>'<button type="button" aria-label="Show featured video '+(i+1)+'" aria-current="'+(i===active?'true':'false')+'" data-dot="'+i+'"></button>').join("");
  }
  function go(n){if(!slides.length)return;active=(n+slides.length)%slides.length;draw();restart();}
  function restart(){clearInterval(timer);if(!paused&&slides.length>1)timer=setInterval(()=>go(active+1),7500);}
  host.addEventListener("click",e=>{
    const playBtn=e.target.closest("[data-play]");if(playBtn){paused=true;clearInterval(timer);play(slides[Number(playBtn.dataset.play)]);return;}
    const dot=e.target.closest("[data-dot]");if(dot){go(Number(dot.dataset.dot));return;}
    if(e.target.closest("[data-featured-prev]"))go(active-1);
    if(e.target.closest("[data-featured-next]"))go(active+1);
    if(e.target.closest("[data-featured-pause]")){paused=!paused;const b=host.querySelector("[data-featured-pause]");if(b)b.textContent=paused?"▶ Play slides":"Ⅱ Pause slides";restart();}
  });
  host.addEventListener("mouseenter",()=>{clearInterval(timer);});
  host.addEventListener("mouseleave",()=>restart());
  host.addEventListener("focusin",()=>clearInterval(timer));
  host.addEventListener("focusout",()=>restart());
  let touchX=0;
  host.addEventListener("touchstart",e=>{touchX=e.touches[0]?.clientX||0;clearInterval(timer);},{passive:true});
  host.addEventListener("touchend",e=>{const dx=(e.changedTouches[0]?.clientX||0)-touchX;if(Math.abs(dx)>45)go(active+(dx<0?1:-1));else restart();},{passive:true});
  function load(){
    const rows=Array.isArray(window.thociVideos)?window.thociVideos:[];
    slides=rows.filter(x=>x&&x.published!==false&&getSource(safeUrl(x.media_url))).slice(0,10);
    active=0;draw();restart();
  }
  window.addEventListener("thoci:media-loaded",load);
  if(Array.isArray(window.thociVideos)&&window.thociVideos.length)load();
  else {
    // The database session may finish before this deferred script is evaluated.
    // Poll briefly as a fallback so the carousel never misses the first media-loaded event.
    let checks=0;const wait=setInterval(()=>{checks++;if(Array.isArray(window.thociVideos)&&window.thociVideos.length){clearInterval(wait);load();}else if(checks>=20){clearInterval(wait);host.hidden=true;}},600);
  }
})();