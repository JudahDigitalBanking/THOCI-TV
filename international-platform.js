/* THOCI-TV international ministry platform modules */
(() => {
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const labels = {
    ministry_history:"Ministry History", leadership:"Leadership", prophetic_teaching:"Prophetic Teachings",
    crusade:"International Crusades", humanitarian:"Humanitarian Foundation", blog:"Christian Blog",
    bookstore:"Christian Bookstore", broadcast:"Broadcast Archive", testimony:"Testimony Archive", hymn:"Gospel Hymns"
  };
  const mount = {
    ministry_history:"historyContent", leadership:"leadershipContent", prophetic_teaching:"propheticContent",
    crusade:"crusadeContent", humanitarian:"humanitarianContent", blog:"blogContent",
    bookstore:"bookstoreContent", broadcast:"broadcastContent", testimony:"testimonyContent", hymn:"hymnContent"
  };
  // Public and Founder leadership directories share this official THOCI hierarchy.
  const leadershipHierarchy = [
    {match:"apostle professor judah one", label:"Commander-in-Chief (CIC) • Presiding Apostle & General Overseer"},
    {match:"prophetess aduragbemi judah", label:"Deputy General Overseer & President"},
    {match:"reverend mother olufunke owobamirin", label:"International Executive Council • First Vice President"},
    {match:"pastor samuel olaniyi", label:"International Executive Council • Second Vice President"},
    {match:"elder olugboyega owobamirin", label:"International Patronage • Grand Patron"},
    {match:"pastor abidemi david", label:"International Departmental Leadership • Youth President"},
    {match:"pastor foluke odewole", label:"International Departmental Leadership • Children’s Ministry"},
    {match:"prophetess deborah durojaye", label:"International Departmental Leadership • Sunday School Director"},
    {match:"prophetess diane mack", label:"International Territorial Leadership • National Overseer, USA"}
  ];
  function leadershipIndex(x) {
    const name=String(x.title||"").toLowerCase();
    const index=leadershipHierarchy.findIndex(item=>name.includes(item.match));
    return index<0?999:index;
  }
  function card(x,type) {
    const rawImage=String(x.image_url||"").trim();
    const fallbackPath=String(x.resource_path||"").replace(/^\\/+/, "");
    const imageUrl=/^https:\/\//i.test(rawImage)?rawImage:(fallbackPath?"https://jqvwvayrjmwphgpdnrbm.supabase.co/storage/v1/object/public/thoci-media/"+fallbackPath.split("/").map(encodeURIComponent).join("/"):"");
    const image = imageUrl
      ? '<img src="'+esc(imageUrl)+'" alt="'+esc(x.title||"THOCI ministry photograph")+'" loading="lazy" decoding="async" onerror="this.replaceWith(Object.assign(document.createElement(\'div\'),{className:\'thumb\',textContent:\''+(type==="bookstore"?"▤":"✦")+'\'}))" style="width:100%;aspect-ratio:' + (type==="leadership"?"4/5":"16/9") + ';object-fit:cover">'
      : '<div class="thumb">'+(type==="bookstore"?"▤":"✦")+'</div>';
    const media = (type!=="leadership") && (type!=="bookstore" || !(Number(x.price_ngn)>0)) && x.media_url && /^https:\/\//i.test(x.media_url)
      ? (/\.(mp4|webm|mov)(?:$|[?#])/i.test(x.media_url)
        ? '<video controls playsinline preload="metadata" src="'+esc(x.media_url)+'" style="width:100%;max-height:230px">'+(x.subtitles_url && /^https:\/\//i.test(x.subtitles_url) ? '<track kind="subtitles" src="'+esc(x.subtitles_url)+'" srclang="'+esc(x.subtitle_language||"en")+'" label="'+esc(x.language||"English")+'" default>' : '')+'</video>'
        : (type==="hymn" && /\.(mp3|m4a|aac|ogg|wav)(?:$|[?#])/i.test(x.media_url)
          ? '<audio controls preload="none" src="'+esc(x.media_url)+'" style="width:100%"></audio><a target="_blank" rel="noopener noreferrer" download href="'+esc(x.media_url)+'">Download hymn →</a>'
          : '<a target="_blank" rel="noopener noreferrer" href="'+esc(x.media_url)+'">Open media →</a>'))
      : "";
    const pay = type==="bookstore" && Number(x.price_ngn)>0
      ? '<button class="btn" type="button" data-buy-book="'+esc(x.id)+'" data-title="'+esc(x.title)+'" data-amount="'+Number(x.price_ngn)+'">Buy securely with Paystack</button>'
      : (type==="bookstore" && x.external_payment_url && /^https:\/\//i.test(x.external_payment_url)
        ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="'+esc(x.external_payment_url)+'">Purchase / Pay securely</a>' : "");
    const meta=[x.country,x.location,x.event_date?new Date(x.event_date).toLocaleDateString():"",x.language].filter(Boolean).join(" • ");
    const hierarchy=type==="leadership"?leadershipHierarchy[leadershipIndex(x)]?.label:"";
    return '<article class="card">'+image+'<div class="card-body"><small>'+(hierarchy?esc(hierarchy):esc(labels[type]||type))+'</small><h3>'+esc(x.title)+'</h3>'+(meta?'<p>'+esc(meta)+'</p>':'')+(x.summary?'<p>'+esc(x.summary)+'</p>':'')+((type!=="leadership" || !/all creatures of our god and king|lift up your voice and with us sing|thou burning sun with golden beam/i.test(String(x.body||""))) && x.body?'<p style="white-space:pre-wrap">'+esc(x.body)+'</p>':'')+media+(Number(x.price_ngn)>0?'<p><b>₦'+Number(x.price_ngn).toLocaleString("en-NG")+'</b></p>':'')+pay+'</div></article>';
  }
  let hymnEntries=[];
  function hymnNumber(h){
    const match=String(h.title||"").match(/\d+/);
    return match?Number(match[0]):999999;
  }
  function renderHymns(){
    const target=$("hymnContent"),count=$("hymnCount"),query=($("hymnSearch")?.value||"").trim().toLowerCase();
    if(!target)return;
    const groups=new Map();
    hymnEntries.forEach(h=>{
      const n=hymnNumber(h),key=n===999999?String(h.title||h.id):String(n);
      if(!groups.has(key))groups.set(key,{number:n,title:h.title||("HYMN "+key),versions:[]});
      groups.get(key).versions.push(h);
    });
    const all=[...groups.values()].sort((a,b)=>a.number-b.number);
    const matches=all.filter(g=>{
      const text=[g.title,...g.versions.flatMap(v=>[v.language,v.summary,v.body])].join(" ").toLowerCase();
      return !query || text.includes(query) || (g.number!==999999 && String(g.number).includes(query.replace(/^0+(?=\d)/,"")));
    });
    if(count)count.textContent=matches.length+" of "+all.length+" hymns"+(query?" found":" available");
    target.innerHTML=matches.length?matches.map(g=>{
      const versions=g.versions.slice().sort((a,b)=>{
        const rank=v=>/yoruba/i.test(v.language||"")?0:/english/i.test(v.language||"")?1:2;
        return rank(a)-rank(b);
      });
      const panels=versions.map(v=>{
        const lang=esc(v.language||"Language not specified");
        const lyrics=esc(v.body||"").replace(/\r?\n/g,"<br>");
        return '<section style="border-top:1px solid #e5eaf1;padding-top:16px;margin-top:16px"><h4 style="font:600 18px Georgia;color:var(--navy);margin:0 0 10px">'+lang+'</h4><div style="font-size:17px;line-height:1.9;white-space:normal">'+lyrics+'</div>'+(v.media_url&&/^https:\/\//i.test(v.media_url)?'<audio controls preload="none" style="width:100%;margin-top:14px" src="'+esc(v.media_url)+'"></audio>':'')+'</section>';
      }).join("");
      return '<article class="card" style="overflow:hidden"><div class="card-body" style="padding:22px"><small style="letter-spacing:.08em;text-transform:uppercase;color:var(--muted)">THE HEIRS GOSPEL HYMNS</small><h3 style="font:26px Georgia;color:var(--navy);margin:12px 0">'+esc(g.title)+'</h3>'+panels+'</div></article>';
    }).join(""):'<div class="pane" style="padding:24px"><b>No matching hymn found.</b><p class="muted">Try another hymn number or title.</p></div>';
  }
  $("hymnSearch")?.addEventListener("input",renderHymns);

  // Load the official leadership directory independently so delays or failures
  // in other content categories cannot leave the public leadership page blank.
  async function loadLeadership() {
    const target=$("leadershipContent");
    if(!target) return;
    target.innerHTML='<p class="empty">Loading THOCI leadership…</p>';
    try {
      // Use the public Supabase REST endpoint directly. The public directory must
      // not depend on the Supabase JavaScript CDN/client being available.
      const endpoint="https://jqvwvayrjmwphgpdnrbm.supabase.co/rest/v1/thoci_content";
      const params=new URLSearchParams({
        select:"id,title,summary,body,image_url,country,location,event_date,language,approved,published,created_at",
        content_type:"eq.leadership",published:"eq.true",approved:"eq.true",
        order:"created_at.asc",limit:"200"
      });
      const response=await fetch(endpoint+"?"+params.toString(),{
        method:"GET",cache:"no-store",
        headers:{
          apikey:"sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP",
          Accept:"application/json"
        }
      });
      if(!response.ok) {
        const detail=await response.text();
        throw new Error("Directory request failed ("+response.status+"): "+detail.slice(0,240));
      }
      const data=await response.json();
      const leaders=(Array.isArray(data)?data:[]).sort((a,b)=>leadershipIndex(a)-leadershipIndex(b));
      target.innerHTML=leaders.length
        ? leaders.map(x=>card(x,"leadership")).join("")
        : '<p class="empty">No published leadership profiles were returned. Please contact the THOCI TV administrator.</p>';
    } catch(error) {
      console.error("THOCI leadership directory:",error);
      target.innerHTML='<p class="empty">Unable to load the leadership directory. Please check your connection and refresh.</p>';
    }
  }

  async function load() {
    if (!window.db) { await loadLeadership(); return; }
    await loadLeadership();
    const filter=$("contentLanguage")?.value || "";
    for (const [type,id] of Object.entries(mount)) {
      if(type==="leadership") continue;
      const target=$(id); if(!target) continue;
      const {data,error}=await window.db.from("thoci_content").select("*")
        .eq("content_type",type).eq("published",true).eq("approved",true)
        .order("created_at",{ascending:false}).limit(type==="hymn"?500:100);
      // Leadership is an official directory and must remain visible regardless of the language selected for articles and media.
      const chosen=(data||[]).filter(x=>type==="leadership" || !filter || type==="hymn" || (x.language||"English").toLowerCase()===filter.toLowerCase());
      if(type==="leadership")chosen.sort((a,b)=>leadershipIndex(a)-leadershipIndex(b));
      if(type==="hymn") {
        chosen.sort((a,b)=>Number((a.title||"").match(/\d+/)?.[0]||999999)-Number((b.title||"").match(/\d+/)?.[0]||999999));
        hymnEntries=chosen;
        renderHymns();
      } else {
        target.innerHTML=error
          ? '<p class="empty">This section is temporarily unavailable. Please check again soon.</p>'
          : chosen.length?chosen.map(x=>card(x,type)).join("")
          : '<p class="empty">THOCI will publish approved '+esc(labels[type].toLowerCase())+' updates here.</p>';
      }
      if(error && type==="hymn") target.innerHTML='<p class="empty">The hymnbook is temporarily unavailable. Please check again soon.</p>';
    }
  }
  async function loadTestimonyArchive() {
    const target=$("testimonyArchive"); if(!target || !window.db)return;
    const {data,error}=await window.db.from("thoci_submissions").select("id,name,message,created_at")
      .eq("submission_type","Testimony").eq("approved",true).eq("published",true)
      .order("created_at",{ascending:false}).limit(60);
    target.innerHTML=error?'<p class="empty">The testimony archive is temporarily unavailable.</p>':
      (data||[]).length?(data||[]).map(x=>'<article class="card"><div class="card-body"><small>Approved testimony</small><h3>'+esc(x.name||"Heirs family member")+'</h3><p style="white-space:pre-wrap">'+esc(x.message||"")+'</p></div></article>').join("")
      :'<p class="empty">Approved testimonies will appear here after ministry review.</p>';
  }
  window.thociInternationalReload=load;
  window.thociTestimonyReload=loadTestimonyArchive;
  $("contentLanguage")?.addEventListener("change",load);


  const leaderForm=$("leaderForm");
  async function renderLeadershipAdmin(){
    const target=$("leadershipAdminList");
    if(!target||!$("adminPanel")||$("adminPanel").classList.contains("hide"))return;
    const {data,error}=await window.db.from("thoci_content").select("id,title,summary,body,image_url,published,approved").eq("content_type","leadership").order("created_at",{ascending:true}).limit(200);
    const ordered=(data||[]).sort((a,b)=>leadershipIndex(a)-leadershipIndex(b));
    target.innerHTML=error?'<p class="empty">Leadership profiles could not be loaded.</p>':ordered.map(x=>
      '<div class="item" style="align-items:center"><span style="display:flex;gap:12px;align-items:center">'+
      (x.image_url?'<img src="'+esc(x.image_url)+'" alt="" style="width:54px;height:64px;object-fit:cover;border-radius:8px">':'<span style="width:54px;height:64px;border-radius:8px;background:#eef2f8;display:grid;place-items:center">✦</span>')+
      '<span><b>'+esc(x.title)+'</b><br>'+esc(x.summary||"")+'<br><small>'+(x.approved?"Approved":"Awaiting approval")+' • '+(x.published?"Published":"Unpublished")+'</small></span></span>'+
      '<span style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" data-leader-edit="'+esc(x.id)+'">Edit</button>'+
      '<button type="button" data-leader-approval="approve" data-id="'+esc(x.id)+'" '+(x.approved?'disabled':'')+'>Approve</button>'+
      '<button type="button" data-leader-approval="disapprove" data-id="'+esc(x.id)+'" '+(!x.approved?'disabled':'')+'>Disapprove</button></span></div>'
    ).join("")||'<p class="empty">No leaders added yet. Add the first leadership profile above.</p>';
  }
  function resetLeaderForm(){
    if(!leaderForm)return;
    leaderForm.reset();leaderForm.elements.leader_id.value="";leaderForm.elements.existing_image_url.value="";
    $("leaderFormHeading").textContent="Add a leader";$("leaderSaveButton").textContent="Add leader to THOCI";
    $("leaderCurrentPhoto").textContent="No existing photo selected.";$("leaderPhotoPreview").innerHTML="";
  }
  if(leaderForm)leaderForm.addEventListener("submit",async e=>{
    e.preventDefault();const f=Object.fromEntries(new FormData(leaderForm)),notice=$("leaderNotice"),button=$("leaderSaveButton");
    button.disabled=true;button.textContent="Saving leader…";
    try{
      const photo=await uploadContentAsset(leaderForm.elements.photo_file.files[0],"leadership",15*1024*1024);
      const record={content_type:"leadership",title:f.name.trim(),summary:f.position.trim(),body:f.responsibilities.trim(),
        image_url:photo?photo.url:(f.existing_image_url||null),language:"English",approved:leaderForm.elements.approved.checked,
        published:leaderForm.elements.published.checked,updated_at:new Date().toISOString()};
      if(!record.title||!record.summary||!record.body)throw new Error("Leader name, position and responsibilities are required.");
      const result=f.leader_id?await window.db.from("thoci_content").update(record).eq("id",f.leader_id):await window.db.from("thoci_content").insert(record);
      if(result.error)throw result.error;
      notice.textContent=f.leader_id?"Leadership profile updated successfully.":"Leader added successfully.";
      notice.classList.add("show");resetLeaderForm();await load();await renderLeadershipAdmin();
    }catch(err){notice.textContent="Could not save leader: "+(err.message||"Please try again.");notice.classList.add("show");}
    finally{button.disabled=false;button.textContent="Add leader to THOCI";}
  });
  $("leaderCancelEdit")?.addEventListener("click",resetLeaderForm);
  $("leaderPhotoFile")?.addEventListener("change",()=>{
    const file=$("leaderPhotoFile").files[0],preview=$("leaderPhotoPreview");
    if(!file){preview.innerHTML="";return;}
    if(!file.type.startsWith("image/")){alert("Please choose an image file.");$("leaderPhotoFile").value="";return;}
    const url=URL.createObjectURL(file);
    preview.innerHTML='<img src="'+url+'" alt="Selected leader photo preview" style="width:100px;height:120px;object-fit:cover;border-radius:10px">';
  });

  const partnerForm=$("partnerForm");
  if(partnerForm) partnerForm.addEventListener("submit",async e=>{
    e.preventDefault();const f=Object.fromEntries(new FormData(partnerForm)),notice=$("partnerNotice");
    const {error}=await window.db.from("thoci_partners").insert({name:f.name,email:f.email,contact:f.contact||null,country:f.country,partner_type:f.partner_type,message:f.message||null});
    if(error){notice.textContent="We could not receive this application yet. Please try again or email the ministry.";notice.classList.add("show");return;}
    partnerForm.reset();notice.textContent="Thank you. Your partnership application has been received for ministry review.";notice.classList.add("show");
  });

  const contentForm=$("internationalContentForm");
  async function renderContentAdmin(){
    const target=$("internationalContentAdmin");if(!target||!$("adminPanel")||$("adminPanel").classList.contains("hide"))return;
    const {data,error}=await window.db.from("thoci_content").select("*").order("created_at",{ascending:false}).limit(200);
    target.innerHTML=error?'<p class="empty">Content records could not be loaded.</p>':(data||[]).map(x=>
      '<div class="item"><span><b>'+esc(x.title)+'</b><br>'+esc(labels[x.content_type]||x.content_type)+' • '+esc(x.language||"English")+' • '+(x.published?"Published":"Draft")+' • '+(x.approved?"Approved":"Awaiting approval")+'</span><span><button type="button" data-content-edit="'+esc(x.id)+'">Edit</button> <button type="button" data-content-toggle="'+esc(x.id)+'" data-published="'+x.published+'">'+(x.published?"Unpublish":"Publish")+'</button> <button type="button" data-content-delete="'+esc(x.id)+'">Delete</button></span></div>'
    ).join("")||'<p class="empty">No international content has been added yet.</p>';
  }
  async function uploadContentAsset(file,folder,maxBytes,bucket="thoci-media"){
    if(!file)return null;
    if(file.size>maxBytes)throw new Error("The selected "+folder+" file is too large.");
    const clean=file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g,"-").slice(-100);
    const path=folder+"/"+crypto.randomUUID()+"-"+clean;
    const {data,error}=await window.db.storage.from(bucket).upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});
    if(error)throw error;
    const {data:publicData}=window.db.storage.from(bucket).getPublicUrl(data.path);
    return {url:publicData.publicUrl,path:data.path,bucket};
  }
  if(contentForm) contentForm.addEventListener("submit",async e=>{
    e.preventDefault();const f=Object.fromEntries(new FormData(contentForm)),notice=$("internationalContentNotice");
    const button=contentForm.querySelector('button[type="submit"]'),uploaded=[];
    button.disabled=true;button.textContent="Saving content…";notice.textContent="Preparing your content and uploads…";notice.classList.add("show");
    try{
      const image=await uploadContentAsset(contentForm.elements.image_file.files[0],"images",15*1024*1024);
      if(image)uploaded.push(image);
      const paidBook=f.content_type==="bookstore"&&Number(f.price_ngn)>0;
      const resource=await uploadContentAsset(contentForm.elements.resource_file.files[0],"resources",500*1024*1024,paidBook?"thoci-store":"thoci-media");
      if(resource)uploaded.push(resource);
      const record={content_type:f.content_type,title:f.title.trim(),summary:f.summary||null,body:f.body||null,
        image_url:image?.url||f.image_url||null,media_url:paidBook?null:(resource?.url||f.media_url||null),resource_path:paidBook?(resource?.path||null):null,subtitles_url:f.subtitles_url||null,
        subtitle_language:f.subtitle_language||"en",country:f.country||null,location:f.location||null,
        event_date:f.event_date?new Date(f.event_date).toISOString():null,language:f.language||"English",
        price_ngn:f.price_ngn?Number(f.price_ngn):null,external_payment_url:f.external_payment_url||null,
        approved:contentForm.elements.approved.checked,published:contentForm.elements.published.checked};
      const {error}=await window.db.from("thoci_content").insert(record);
      if(error)throw error;
      contentForm.reset();contentForm.elements.language.value="English";contentForm.elements.subtitle_language.value="en";
      contentForm.elements.approved.checked=true;contentForm.elements.published.checked=true;
      notice.textContent="Content saved successfully. Your uploads are stored in the THOCI media library.";notice.classList.add("show");
      await load();await loadTestimonyArchive();await renderContentAdmin();
    }catch(err){
      for(const bucket of [...new Set(uploaded.map(x=>x.bucket))])await window.db.storage.from(bucket).remove(uploaded.filter(x=>x.bucket===bucket).map(x=>x.path));
      notice.textContent="Could not save content: "+(err.message||"Please try again.");notice.classList.add("show");
    }finally{button.disabled=false;button.textContent="Save ministry content";}
  });

  async function renderPartners(){
    const target=$("partnerApplicationsAdmin");if(!target||!$("adminPanel")||$("adminPanel").classList.contains("hide"))return;
    const {data,error}=await window.db.from("thoci_partners").select("*").order("created_at",{ascending:false}).limit(200);
    target.innerHTML=error?'<p class="empty">Partnership applications could not be loaded.</p>':(data||[]).map(p=>
      '<div class="item"><span><b>'+esc(p.name)+'</b> • '+esc(p.partner_type)+'<br>'+esc(p.email)+' • '+esc(p.contact||"")+'<br>'+esc(p.country)+' • <b>'+esc(p.status)+'</b><br>'+esc(p.message||"")+'</span><span><button type="button" data-partner-status="approved" data-id="'+esc(p.id)+'">Approve</button> <button type="button" data-partner-status="declined" data-id="'+esc(p.id)+'">Decline</button></span></div>'
    ).join("")||'<p class="empty">No partnership applications yet.</p>';
  }
  async function renderBookOrders(){
    const target=$("bookstoreOrders");if(!target||!$("adminPanel")||$("adminPanel").classList.contains("hide"))return;
    const {data,error}=await window.db.from("thoci_book_orders").select("*").order("created_at",{ascending:false}).limit(200);
    target.innerHTML=error?'<p class="empty">Bookstore orders could not be loaded.</p>':(data||[]).map(o=>
      '<div class="item"><span><b>'+esc(o.item_title)+'</b> — ₦'+Number(o.amount_ngn).toLocaleString("en-NG")+'<br>'+esc(o.customer_name)+' • '+esc(o.customer_email)+'<br>Reference: '+esc(o.payment_reference||"Pending")+' • <b>'+esc(o.payment_status)+'</b><br><small>'+esc(o.created_at)+'</small></span></div>'
    ).join("")||'<p class="empty">No bookstore orders yet.</p>';
  }
  window.thociRenderBookOrders=renderBookOrders;
  window.thociRenderPartnerApplications=renderPartners;
  window.thociRenderLeadershipAdmin=renderLeadershipAdmin;
  setInterval(()=>{if($("adminPanel")&&!$("adminPanel").classList.contains("hide")){renderContentAdmin();renderPartners();renderBookOrders();renderLeadershipAdmin();}},5000);

  document.addEventListener("click",async e=>{

    const leaderApproval=e.target.closest("[data-leader-approval]");
    if(leaderApproval){
      const approved=leaderApproval.dataset.leaderApproval==="approve";
      const patch={approved,updated_at:new Date().toISOString()};
      if(!approved)patch.published=false;
      const {error}=await window.db.from("thoci_content").update(patch).eq("id",leaderApproval.dataset.id).eq("content_type","leadership");
      if(error){alert("Could not update leadership approval: "+error.message);return;}
      await load();await renderLeadershipAdmin();await renderContentAdmin();return;
    }
    const leaderEdit=e.target.closest("[data-leader-edit]");
    if(leaderEdit){
      const {data:x,error}=await window.db.from("thoci_content").select("*").eq("id",leaderEdit.dataset.leaderEdit).single();
      if(error||!x){alert("Could not load this leader profile.");return;}
      leaderForm.elements.leader_id.value=x.id;leaderForm.elements.name.value=x.title||"";
      leaderForm.elements.position.value=x.summary||"";leaderForm.elements.responsibilities.value=x.body||"";
      leaderForm.elements.existing_image_url.value=x.image_url||"";leaderForm.elements.published.checked=!!x.published;leaderForm.elements.approved.checked=!!x.approved;
      $("leaderFormHeading").textContent="Edit leadership profile";$("leaderSaveButton").textContent="Save leader changes";
      $("leaderCurrentPhoto").textContent=x.image_url?"Current photo is saved. Upload a new photo to replace it.":"No photo has been added yet.";
      $("leaderPhotoPreview").innerHTML=x.image_url?'<img src="'+esc(x.image_url)+'" alt="Current leader photo" style="width:100px;height:120px;object-fit:cover;border-radius:10px">':"";
      leaderForm.scrollIntoView({behavior:"smooth",block:"center"});return;
    }
    const toggle=e.target.closest("[data-content-toggle]");
    if(toggle){const {error}=await window.db.from("thoci_content").update({published:toggle.dataset.published!=="true",updated_at:new Date().toISOString()}).eq("id",toggle.dataset.contentToggle);if(error){alert("Could not update publication: "+error.message);return;}await load();await renderContentAdmin();return;}
    const edit=e.target.closest("[data-content-edit]");
    if(edit){const {data:x,error}=await window.db.from("thoci_content").select("*").eq("id",edit.dataset.contentEdit).single();if(error||!x){alert("Could not load this content.");return;}
      const title=prompt("Content title:",x.title||"");if(title===null)return;if(!title.trim())return alert("Title is required.");
      const summary=prompt("Short summary:",x.summary||"");if(summary===null)return;
      const body=prompt("Full content / article / profile:",x.body||"");if(body===null)return;
      const imageUrl=prompt("Image URL (leave blank to remove):",x.image_url||"");if(imageUrl===null)return;
      const mediaUrl=x.content_type==="bookstore"?null:prompt("Media URL (leave blank to remove):",x.media_url||"");if(x.content_type!=="bookstore"&&mediaUrl===null)return;
      const {error:updateError}=await window.db.from("thoci_content").update({title:title.trim(),summary:summary||null,body:body||null,image_url:imageUrl||null,media_url:mediaUrl||null,updated_at:new Date().toISOString()}).eq("id",x.id);
      if(updateError){alert("Could not save content: "+updateError.message);return;}await load();await renderContentAdmin();return;
    }
    const del=e.target.closest("[data-content-delete]");
    if(del){
      if(!confirm("Delete this content record and its uploaded media file?"))return;
      const {data:row}=await window.db.from("thoci_content").select("resource_path,image_url,media_url").eq("id",del.dataset.contentDelete).maybeSingle();
      if(row?.resource_path){const {error:fileError}=await window.db.storage.from("thoci-store").remove([row.resource_path]);if(fileError){alert("Could not remove the private bookstore file: "+fileError.message);return;}}
      for(const url of [row?.image_url,row?.media_url]){
        const match=String(url||"").match(/\/storage\/v1\/object\/public\/thoci-media\/(.+)$/);
        if(match){const path=decodeURIComponent(match[1].split("?")[0]);const {error:fileError}=await window.db.storage.from("thoci-media").remove([path]);if(fileError){alert("Could not remove an uploaded media file: "+fileError.message);return;}}
      }
      const {error}=await window.db.from("thoci_content").delete().eq("id",del.dataset.contentDelete);
      if(error){alert("Could not delete content: "+error.message);return;}
      await load();await loadTestimonyArchive();await renderContentAdmin();return;
    }
    const partner=e.target.closest("[data-partner-status]");
    if(partner){const {error}=await window.db.from("thoci_partners").update({status:partner.dataset.partnerStatus}).eq("id",partner.dataset.id);if(error){alert("Could not update partner application: "+error.message);return;}await renderPartners();return;}
  });

  const purchaseDialog=$("bookPurchaseDialog"),purchaseForm=$("bookPurchaseForm");
  document.addEventListener("click",e=>{
    const b=e.target.closest("[data-buy-book]");if(!b)return;
    if(!purchaseDialog||!purchaseForm){alert("Secure purchase form unavailable. Refresh the page.");return;}
    purchaseForm.elements.item_title.value=b.dataset.title;purchaseForm.elements.amount.value=b.dataset.amount;purchaseForm.elements.item_id.value=b.dataset.buyBook;
    const title=$("bookPurchaseTitle");if(title)title.textContent="Purchase: "+b.dataset.title;
    const amount=$("bookPurchaseAmount");if(amount)amount.textContent="₦"+Number(b.dataset.amount).toLocaleString("en-NG");
    const notice=$("bookPurchaseNotice");if(notice){notice.textContent="";notice.classList.remove("show");}
    if(purchaseDialog.showModal)purchaseDialog.showModal();else purchaseDialog.setAttribute("open","");
  });
  $("closeBookPurchase")?.addEventListener("click",()=>purchaseDialog?.close?.());
  if(purchaseForm)purchaseForm.addEventListener("submit",async e=>{
    e.preventDefault();const f=Object.fromEntries(new FormData(purchaseForm)),button=purchaseForm.querySelector('button[type="submit"]'),notice=$("bookPurchaseNotice");
    button.disabled=true;button.textContent="Connecting to Paystack…";
    try{const response=await fetch("https://thoci-office-api.onrender.com/api/bookstore/initialize",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:f.name,email:f.email,contact:f.contact,item_id:f.item_id})});
      const result=await response.json();if(!response.ok||!result.authorization_url)throw new Error(result.error||"Could not start secure payment.");location.href=result.authorization_url;
    }catch(err){notice.textContent=err.message||"Purchase could not be started.";notice.classList.add("show");button.disabled=false;button.textContent="Continue to Paystack";}
  });
  async function verifyBookCallback(){
    const params=new URLSearchParams(location.search),order=params.get("book_order"),reference=params.get("reference");if(!order||!reference)return;
    const notice=$("bookstorePurchaseResult")||$("bookPurchaseNotice");if(notice){notice.textContent="Verifying your Paystack payment…";notice.classList.add("show");}
    try{const response=await fetch("https://thoci-office-api.onrender.com/api/bookstore/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({order_id:order,reference})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"Payment verification failed.");if(notice){notice.textContent=result.message;notice.classList.add("show");if(result.download_url){const link=document.createElement("a");link.href=result.download_url;link.target="_blank";link.rel="noopener noreferrer";link.textContent=" Download your purchased resource";link.style.display="inline-block";link.style.marginTop="8px";link.style.fontWeight="800";notice.appendChild(document.createElement("br"));notice.appendChild(link);}}
    }catch(err){if(notice){notice.textContent=err.message||"Payment verification is pending. Contact the ministry with your receipt.";notice.classList.add("show");}}
    const url=new URL(location.href);url.searchParams.delete("book_order");url.searchParams.delete("reference");history.replaceState({},document.title,url.pathname+url.search+url.hash);
  }
  document.addEventListener("DOMContentLoaded",()=>{load();loadTestimonyArchive();verifyBookCallback();});
  if(document.readyState==="interactive"||document.readyState==="complete"){load();loadTestimonyArchive();verifyBookCallback();}
  window.thociInternationalCard=card;
})();