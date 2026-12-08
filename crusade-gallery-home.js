/* THOCI TV homepage ministry photo carousel — swipe on phones, drag on desktop */
(() => {
 const host=document.getElementById("thociMotionPhotoWall");
 if(!host)return;
 const labels=["INTERNATIONAL CRUSADES","HUMANITARIAN OUTREACH","MINISTRY BROADCASTS","TAKING NATIONS","WORSHIP & FELLOWSHIP"];
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const style=document.createElement("style");
 style.textContent=`
 #thociMotionPhotoWall{display:flex!important;gap:14px;overflow-x:auto!important;overflow-y:hidden!important;scroll-snap-type:x mandatory;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;touch-action:pan-x;overscroll-behavior-x:contain;padding:4px 2px 16px;scrollbar-width:thin}
 #thociMotionPhotoWall>a{display:block!important;position:relative!important;flex:0 0 min(78vw,340px)!important;min-width:0!important;aspect-ratio:4/3!important;overflow:hidden!important;border-radius:16px!important;scroll-snap-align:start!important;background:#071b49!important}
 #thociMotionPhotoWall>a img{width:100%!important;height:100%!important;object-fit:cover!important;display:block!important;transition:transform .35s ease}
 #thociMotionPhotoWall>a:active img{transform:scale(1.025)}
 #thociMotionPhotoWall>a>span{position:absolute!important;left:0;right:0;bottom:0;padding:30px 14px 13px!important;color:#fff!important;font-weight:850!important;font-size:12px!important;letter-spacing:.08em!important;background:linear-gradient(transparent,#061638dd)!important}
 #thociMotionPhotoWall .thoci-motion-placeholder{height:100%;display:grid;place-items:center;color:#f0cd7b;font-size:38px}
 @media(min-width:800px){#thociMotionPhotoWall>a{flex-basis:300px!important}}
 `;
 document.head.appendChild(style);
 function draw(rows){
   const pics=(rows||[]).filter(x=>x.image_url);
   if(!pics.length)return;
   host.innerHTML=pics.map((row,i)=>{
     const label=labels[i%labels.length];
     return '<a class="thoci-motion-tile" href="#crusades"><img src="'+esc(row.image_url)+'" alt="'+esc(row.title||label)+'" loading="lazy" draggable="false"><span>'+esc(row.title||label).toUpperCase()+'</span></a>';
   }).join("");
   host.setAttribute("aria-label","Swipe through ministry and crusade photographs");
   host.setAttribute("role","region");
   // Prevent accidental image dragging from interrupting touch swipes.
   host.querySelectorAll("img").forEach(img=>img.addEventListener("dragstart",e=>e.preventDefault()));
 }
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