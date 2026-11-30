/* THOCI-TV international content modules. Requires the existing Supabase client in window.db. */
(() => {
  const db = window.db || (typeof window.supabase !== "undefined" ? null : null);
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const labels = {
    ministry_history:"Ministry History", leadership:"Leadership", prophetic_teaching:"Prophetic Teachings",
    crusade:"International Crusades", humanitarian:"Humanitarian Foundation", blog:"Christian Blog",
    bookstore:"Christian Bookstore", broadcast:"Broadcast Archive"
  };
  const mount = {
    ministry_history:"historyContent", leadership:"leadershipContent", prophetic_teaching:"propheticContent",
    crusade:"crusadeContent", humanitarian:"humanitarianContent", blog:"blogContent",
    bookstore:"bookstoreContent", broadcast:"broadcastContent"
  };
  function card(x,type) {
    const image = x.image_url && /^https:\/\//i.test(x.image_url) ? '<img src="'+esc(x.image_url)+'" alt="" loading="lazy" style="width:100%;aspect-ratio:16/9;object-fit:cover">' : '<div class="thumb">'+(type==="bookstore"?"▤":"✦")+'</div>';
    const media = x.media_url && /^https:\/\//i.test(x.media_url) ? ( /\.(mp4|webm|mov)(?:$|[?#])/i.test(x.media_url) ? '<video controls playsinline preload="metadata" src="'+esc(x.media_url)+'" style="width:100%;max-height:230px"></video>' : '<a target="_blank" rel="noopener" href="'+esc(x.media_url)+'">Open media →</a>') : "";
    const pay = type==="bookstore" && x.external_payment_url && /^https:\/\//i.test(x.external_payment_url) ? '<a class="btn" target="_blank" rel="noopener" href="'+esc(x.external_payment_url)+'">Purchase / Pay securely</a>' : "";
    const meta = [x.country,x.location,x.event_date?new Date(x.event_date).toLocaleDateString():"",x.language].filter(Boolean).join(" • ");
    return '<article class="card">'+image+'<div class="card-body"><small>'+esc(labels[type])+'</small><h3>'+esc(x.title)+'</h3>'+(meta?'<p>'+esc(meta)+'</p>':'')+(x.summary?'<p>'+esc(x.summary)+'</p>':'')+(x.body?'<p style="white-space:pre-wrap">'+esc(x.body)+'</p>':'')+media+(x.price_ngn?'<p><b>₦'+Number(x.price_ngn).toLocaleString("en-NG")+'</b></p>':'')+pay+'</div></article>';
  }
  async function load() {
    if (!window.db) return;
    for (const [type,id] of Object.entries(mount)) {
      const target=$(id); if(!target) continue;
      const {data,error}=await window.db.from("thoci_content").select("*").eq("content_type",type).eq("published",true).eq("approved",true).order("created_at",{ascending:false}).limit(60);
      target.innerHTML=error?'<p class="empty">This section is being prepared. Please check again soon.</p>':(data||[]).length?(data||[]).map(x=>card(x,type)).join(""):'<p class="empty">THOCI will publish approved '+esc(labels[type].toLowerCase())+' updates here.</p>';
    }
  }
  document.addEventListener("DOMContentLoaded",load);
  window.addEventListener("thoci:media-loaded",load);
  window.thociInternationalReload=load;
  window.thociInternationalCard=card;
})();