/* THOCI TV homepage ministry photo mosaic — public, approved media only */
(() => {
 const host=document.getElementById("thociMotionPhotoWall");
 if(!host)return;
 const labels=["INTERNATIONAL CRUSADES","HUMANITARIAN OUTREACH","MINISTRY BROADCASTS","TAKING NATIONS","WORSHIP & FELLOWSHIP"];
 const hrefs=["#crusades","#humanitarian","#broadcast","#crusades","#about"];
 const fallback=["✦","♡","▶","🌍","🙏"];
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function draw(rows){
   const pics=(rows||[]).filter(x=>x.image_url).slice(0,5);
   host.innerHTML=labels.map((label,i)=>{
     const row=pics[i];
     const image=row?.image_url ? '<img src="'+esc(row.image_url)+'" alt="'+esc(row.title||label)+'" loading="lazy">' : '<div class="thoci-motion-placeholder">'+fallback[i]+'</div>';
     const caption=row?.title||label;
     const url=hrefs[i];
     return '<a class="'+(i===0?'thoci-motion-feature':'thoci-motion-tile')+'" href="'+url+'">'+image+'<span>'+esc(caption).toUpperCase()+'</span></a>';
   }).join("");
 }
 async function load(){
  try{
   if(!window.db)return;
   const {data,error}=await window.db.from("thoci_content").select("title,image_url,content_type,created_at,published,approved").eq("content_type","crusade").eq("published",true).eq("approved",true).not("image_url","is",null).order("created_at",{ascending:false}).limit(5);
   if(error)throw error;
   if(data?.length)draw(data);
  }catch(e){console.warn("THOCI homepage ministry gallery:",e.message||e);}
 }
 if(window.db)load();
 else window.addEventListener("load",load,{once:true});
})();
