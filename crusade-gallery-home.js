/* THOCI TV homepage missions and outreach photo carousel — automatic rotation with swipe/drag support */
(() => {
 const host=document.getElementById("thociMotionPhotoWall");
 if(!host)return;
 const labels=["INTERNATIONAL CRUSADES","HUMANITARIAN OUTREACH","MINISTRY BROADCASTS","TAKING NATIONS","WORSHIP & FELLOWSHIP"];
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const style=document.createElement("style");
 style.textContent=`
 #thociMotionPhotoWall{display:flex!important;gap:14px;overflow-x:auto!important;overflow-y:hidden!important;scroll-snap-type:x mandatory;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;touch-action:pan-x;overscroll-behavior-x:contain;padding:4px 2px 16px;scrollbar-width:thin}
 #thociMotionPhotoWall>.thoci-motion-tile{display:block!important;position:relative!important;flex:0 0 min(78vw,340px)!important;min-width:0!important;aspect-ratio:4/3!important;overflow:hidden!important;border-radius:16px!important;scroll-snap-align:start!important;background:#071b49!important}
 #thociMotionPhotoWall>.thoci-motion-tile img{width:100%!important;height:100%!important;object-fit:cover!important;display:block!important;transition:transform .45s ease}
 #thociMotionPhotoWall>.thoci-motion-tile:hover img{transform:scale(1.045)}
 #thociMotionPhotoWall>.thoci-motion-tile>span{position:absolute!important;left:0;right:0;bottom:0;padding:30px 14px 13px!important;color:#fff!important;font-weight:850!important;font-size:12px!important;letter-spacing:.08em!important;background:linear-gradient(transparent,#061638dd)!important}
 #thociMotionPhotoWall .thoci-motion-placeholder{height:100%;display:grid;place-items:center;color:#f0cd7b;font-size:38px}
 @media(min-width:800px){#thociMotionPhotoWall>.thoci-motion-tile{flex-basis:300px!important}}
 @media(prefers-reduced-motion:reduce){#thociMotionPhotoWall{scroll-behavior:auto!important}#thociMotionPhotoWall>.thoci-motion-tile img{transition:none!important}}
 `;
 document.head.appendChild(style);
 let autoTimer=null,paused=false;
 const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
 function draw(rows){
   const pics=(rows||[]).filter(x=>x.image_url);
   if(!pics.length)return;
   host.innerHTML=pics.map((row,i)=>{
     const label=labels[i%labels.length];
     return '<div class="thoci-motion-tile"><img src="'+esc(row.image_url)+'" alt="'+esc(row.title||label)+'" loading="'+(i<3?"eager":"lazy")+'" draggable="false"><span>'+esc(row.title||label).toUpperCase()+'</span></div>';
   }).join("");
   host.setAttribute("aria-label","Automatically rotating missions, outreach and crusade photographs. Swipe or use the keyboard to explore.");
   host.setAttribute("role","region");
   host.querySelectorAll("img").forEach(img=>img.addEventListener("dragstart",e=>e.preventDefault()));
   startAuto();
 }
 function stopAuto(){if(autoTimer){clearInterval(autoTimer);autoTimer=null;}}
 function startAuto(){
   stopAuto();
   if(paused||reduced.matches||document.hidden||host.children.length<2)return;
   autoTimer=setInterval(()=>{
     const cards=[...host.children];
     const current=Math.round(host.scrollLeft/(cards[0]?.offsetWidth+(parseFloat(getComputedStyle(host).gap)||14)));
     const next=current+1;
     if(next>=cards.length){host.scrollTo({left:0,behavior:"smooth"});}
     else { const hostRect=host.getBoundingClientRect(); const cardRect=cards[next].getBoundingClientRect(); const targetLeft=host.scrollLeft+(cardRect.left-hostRect.left); host.scrollTo({left:targetLeft,behavior:"smooth"}); }
   },5200);
 }
 function pause(){paused=true;stopAuto();}
 function resume(){paused=false;startAuto();}
 host.addEventListener("mouseenter",pause);host.addEventListener("mouseleave",resume);
 host.addEventListener("focusin",pause);host.addEventListener("focusout",resume);
 host.addEventListener("touchstart",pause,{passive:true});
 host.addEventListener("touchend",()=>{setTimeout(resume,1800);},{passive:true});
 host.addEventListener("pointerdown",pause);
 host.addEventListener("pointerup",()=>setTimeout(resume,1800));
 document.addEventListener("visibilitychange",()=>document.hidden?stopAuto():startAuto());
 reduced.addEventListener?.("change",startAuto);
 async function load(){
  try{
   if(!window.db)return;
   const {data,error}=await window.db.from("thoci_content").select("title,image_url,content_type,created_at,published,approved").eq("content_type","crusade").eq("published",true).eq("approved",true).not("image_url","is",null).order("created_at",{ascending:false}).limit(30);
   if(error)throw error;
   if(data?.length)draw(data);
  }catch(e){console.warn("THOCI homepage ministry gallery:",e.message||e);}
 }
 if(window.db)load();else window.addEventListener("load",load,{once:true});
})();