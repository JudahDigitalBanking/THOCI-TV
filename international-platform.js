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
  window.thociInternationalReload=load;\n
  const partnerForm = $("partnerForm");
  if (partnerForm) partnerForm.addEventListener("submit", async e => {
    e.preventDefault();
    const f=Object.fromEntries(new FormData(partnerForm));
    const notice=$("partnerNotice");
    const {error}=await window.db.from("thoci_partners").insert({name:f.name,email:f.email,contact:f.contact||null,country:f.country,partner_type:f.partner_type,message:f.message||null});
    if(error){notice.textContent="We could not receive this application yet. Please try again or email the ministry.";notice.classList.add("show");return;}
    partnerForm.reset();notice.textContent="Thank you. Your partnership application has been received for ministry review.";notice.classList.add("show");
  });
  const contentForm=$("internationalContentForm");
  async function renderContentAdmin(){
    const target=$("internationalContentAdmin"); if(!target || !$("adminPanel") || $("adminPanel").classList.contains("hide"))return;
    const {data,error}=await window.db.from("thoci_content").select("*").order("created_at",{ascending:false}).limit(150);
    target.innerHTML=error?'<p class="empty">Content records are unavailable. Apply the international platform database migration and refresh.</p>':(data||[]).map(x=>'<div class="item"><span><b>'+esc(x.title)+'</b><br>'+esc(labels[x.content_type]||x.content_type)+' • '+(x.published?'Published':'Draft')+' • '+(x.approved?'Approved':'Awaiting approval')+'</span><span><button type="button" data-content-toggle="'+esc(x.id)+'" data-published="'+x.published+'">'+(x.published?'Unpublish':'Publish')+'</button> <button type="button" data-content-delete="'+esc(x.id)+'">Delete</button></span></div>').join("")||'<p class="empty">No international content has been added yet.</p>';
  }
  if(contentForm) contentForm.addEventListener("submit",async e=>{
    e.preventDefault();const f=Object.fromEntries(new FormData(contentForm));
    const record={content_type:f.content_type,title:f.title.trim(),summary:f.summary||null,body:f.body||null,image_url:f.image_url||null,media_url:f.media_url||null,country:f.country||null,location:f.location||null,event_date:f.event_date?new Date(f.event_date).toISOString():null,language:f.language||"English",price_ngn:f.price_ngn?Number(f.price_ngn):null,external_payment_url:f.external_payment_url||null,approved:contentForm.elements.approved.checked,published:contentForm.elements.published.checked};
    const notice=$("internationalContentNotice");
    const {error}=await window.db.from("thoci_content").insert(record);
    if(error){notice.textContent="Could not save content. Check that the international platform migration has been applied. "+error.message;notice.classList.add("show");return;}
    contentForm.reset();contentForm.elements.language.value="English";contentForm.elements.approved.checked=true;contentForm.elements.published.checked=true;
    notice.textContent="Content saved. Published and approved items will appear in their public section.";notice.classList.add("show");
    await load();await renderContentAdmin();
  });
  document.addEventListener("click",async e=>{
    const toggle=e.target.closest("[data-content-toggle]");
    if(toggle){const {error}=await window.db.from("thoci_content").update({published:toggle.dataset.published!=="true",updated_at:new Date().toISOString()}).eq("id",toggle.dataset.contentToggle);if(error){alert("Could not update publication: "+error.message);return;}await load();await renderContentAdmin();return;}
    const del=e.target.closest("[data-content-delete]");
    if(del){if(!confirm("Delete this content record?"))return;const {error}=await window.db.from("thoci_content").delete().eq("id",del.dataset.contentDelete);if(error){alert("Could not delete content: "+error.message);return;}await load();await renderContentAdmin();}
  });
  setInterval(()=>{if($("adminPanel")&&!$("adminPanel").classList.contains("hide"))renderContentAdmin();},2500);

  window.thociInternationalCard=card;
})();