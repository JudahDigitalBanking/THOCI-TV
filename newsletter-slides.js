/* THOCI-TV homepage carousel and newsletter modules. Uses the existing Supabase client and thoci-media bucket. */
(() => {
  const db = window.db;
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const safeHttps = value => { try { const u=new URL(String(value||"")); return u.protocol==="https:" ? u.href : ""; } catch { return ""; } };
  let slides=[], slideIndex=0, slideTimer=null, editingSlide=null, editingNewsletter=null, editingNewsletterWasPublished=false, adminReady=false;
  const msg=(id,text)=>{const el=$(id);if(el){el.textContent=text;el.classList.add("show");}};
  async function newsletterRequest(path,newsletterId){
    const {data}=await db.auth.getSession();
    const token=data?.session?.access_token;
    if(!token)throw new Error("Your administrator session has expired. Sign in again.");
    const response=await fetch("https://thoci-office-api.onrender.com/api/newsletter/"+path,{
      method:"POST",
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},
      body:JSON.stringify({newsletter_id:newsletterId})
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(result.error||"Newsletter email action could not be completed.");
    return result;
  }
  const sendNewsletterTest=id=>newsletterRequest("test-send",id);
  const sendNewsletterEmails=id=>newsletterRequest("send",id);
  const slideMarkup = s => {
    const image=s.image_url?safeHttps(s.image_url):"";
    const style=image?' style="background-image:linear-gradient(90deg,rgba(4,16,43,.88),rgba(4,16,43,.35)),url(&quot;'+esc(image)+'&quot;)"':'';
    return '<article class="hero-slide'+(slides.indexOf(s)===slideIndex?' active':'')+'"'+style+'><div class="hero-slide-copy"><div class="eyebrow">THE HEIRS OF CHRIST INTERNATIONAL • THOCI TV</div><h1>'+esc(s.title)+'</h1><p>'+esc(s.subtitle||"Raising Heirs • Taking Nations.")+'</p>'+(s.button_text&&s.button_url?'<a class="btn" href="'+esc(s.button_url)+'">'+esc(s.button_text)+' →</a>':'')+'</div></article>';
  };
  function paintSlide(){
    const photoRoot=$("thociPhotoCarousel"),photoTrack=photoRoot?.querySelector(".thoci-photo-track");
    const track=$("heroSlides"),current=slides[slideIndex];
    if(photoTrack&&slides.length){
      photoTrack.innerHTML=slides.map((s,i)=>{
        const image=s.image_url?safeHttps(s.image_url):"";
        return '<article class="thoci-photo-slide'+(i===slideIndex?' is-active':'')+'" aria-hidden="'+(i===slideIndex?'false':'true')+'">'+
          (image?'<img src="'+esc(image)+'" alt="'+esc(s.title)+'" loading="'+(i===slideIndex?'eager':'lazy')+'">':'')+
          '<div class="thoci-photo-copy"><div class="eyebrow">THE HEIRS OF CHRIST INTERNATIONAL • THOCI TV</div><h2>'+esc(s.title)+'</h2><p>'+esc(s.subtitle||"Raising Heirs • Taking Nations.")+'</p>'+
          (s.button_text&&s.button_url?'<div class="actions"><a class="btn home-gold-btn" href="'+esc(s.button_url)+'">'+esc(s.button_text)+' →</a></div>':'')+'</div></article>';
      }).join("");
      const dots=$("thociPhotoDots");
      if(dots)dots.innerHTML=slides.map((s,i)=>'<button type="button" aria-label="Show slide '+(i+1)+'" aria-current="'+(i===slideIndex?'true':'false')+'" data-slide-index="'+i+'"></button>').join("");
      const prev=$("thociPhotoPrev"),next=$("thociPhotoNext");
      if(prev&&!prev.dataset.dbSlidesBound){prev.dataset.dbSlidesBound="1";prev.addEventListener("click",()=>{slideIndex=(slideIndex-1+slides.length)%slides.length;paintSlide();});}
      if(next&&!next.dataset.dbSlidesBound){next.dataset.dbSlidesBound="1";next.addEventListener("click",()=>{slideIndex=(slideIndex+1)%slides.length;paintSlide();});}
    } else if(track&&slides.length){
      track.innerHTML=slides.map(slideMarkup).join("");
      const dots=$("heroDots"); if(dots)dots.innerHTML=slides.map((s,i)=>'<button type="button" class="hero-dot'+(i===slideIndex?' active':'')+'" aria-label="Show slide '+(i+1)+'" data-slide-index="'+i+'"></button>').join("");
    }
    if(!slides.length)return;
    if(slideTimer)clearTimeout(slideTimer);
    slideTimer=setTimeout(()=>{slideIndex=(slideIndex+1)%slides.length;paintSlide()},Math.max(3,Math.min(30,Number(current?.duration_seconds)||7))*1000);
  }
  const fallbackSlides=[{title:"2027: Our Year of Divine Visitation",subtitle:"A season of faith, prayer and expectation as we follow the leading of the Holy Spirit.",button_text:"Explore the Ministry",button_url:"#programmes",duration_seconds:8},{title:"The Heirs of Christ International",subtitle:"One family in Christ, committed to raising heirs and taking the Gospel to the nations.",button_text:"Discover THOCI",button_url:"#history",duration_seconds:8},{title:"Apostle Professor Judah One",subtitle:"Heir General • Founder, Setman & General Overseer. Teaching the Word and raising heirs of Christ.",button_text:"Meet Our Founder",button_url:"#history",duration_seconds:8},{title:"THOCI TV • 24/7 Television",subtitle:"Watch live broadcasts, biblical teachings, worship, testimonies and ministry programmes.",button_text:"Watch THOCI TV",button_url:"#live",duration_seconds:8},{title:"Heirs Online Church",subtitle:"Worship, fellowship and grow together with the Heirs family from wherever you are.",button_text:"Join Online Church",button_url:"./online-church.html",duration_seconds:8},{title:"Upcoming Programmes",subtitle:"Stay connected with weekly services, prayer gatherings, special broadcasts and ministry events.",button_text:"View Programme Guide",button_url:"#programmes",duration_seconds:8}];
  async function loadSlides(){
    try{
      if(!db)throw new Error("The media database client is not available.");
      const {data,error}=await db.from("thoci_homepage_slides").select("*").eq("is_active",true).order("sort_order",{ascending:true});
      if(error)throw error;
      slides=(data||[]).length?data:fallbackSlides;
    }catch(error){console.warn("THOCI homepage slides unavailable; using built-in slides.",error);slides=fallbackSlides}
    slideIndex=Math.min(slideIndex,Math.max(0,slides.length-1));paintSlide();
  }
  let homeTestimonies=[],homeTestimonyIndex=0,homeTestimonyTimer=null;
  const testimonyEsc=esc;
  function paintHomeTestimony(){
    const stage=$("thociHomeTestimonyStage");if(!stage)return;
    if(!homeTestimonies.length){stage.innerHTML='<div class="ths-empty">No testimonies have been approved for public display yet. Visit the Testimony Archive to learn how to share your story with THOCI.</div>';return;}
    const item=homeTestimonies[homeTestimonyIndex];
    const text=String(item.message||"").trim();
    stage.innerHTML='<article class="ths-stage"><div class="ths-quote">'+testimonyEsc(text)+'</div><div class="ths-meta"><div><div class="ths-person">'+testimonyEsc(item.name||"A THOCI family member")+(item.country?' • '+testimonyEsc(item.country):'')+'</div><div class="ths-category">'+testimonyEsc(item.category||"Personal testimony")+' • Ministry approved</div></div><span>THE HEIRS OF CHRIST INTERNATIONAL</span></div></article><div class="ths-controls"><button type="button" id="thsPrev" aria-label="Previous testimony">‹</button><div class="ths-dots">'+homeTestimonies.map((x,i)=>'<button type="button" data-ths-index="'+i+'" aria-label="Show testimony '+(i+1)+'" aria-current="'+(i===homeTestimonyIndex?'true':'false')+'"></button>').join("")+'</div><button type="button" id="thsNext" aria-label="Next testimony">›</button></div>';
    const prev=$("thsPrev"),next=$("thsNext");
    if(prev)prev.onclick=()=>{homeTestimonyIndex=(homeTestimonyIndex-1+homeTestimonies.length)%homeTestimonies.length;paintHomeTestimony();};
    if(next)next.onclick=()=>{homeTestimonyIndex=(homeTestimonyIndex+1)%homeTestimonies.length;paintHomeTestimony();};
    stage.querySelectorAll("[data-ths-index]").forEach(btn=>btn.addEventListener("click",()=>{homeTestimonyIndex=Number(btn.dataset.thsIndex);paintHomeTestimony();}));
    if(homeTestimonyTimer)clearTimeout(homeTestimonyTimer);
    if(homeTestimonies.length>1&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)homeTestimonyTimer=setTimeout(()=>{homeTestimonyIndex=(homeTestimonyIndex+1)%homeTestimonies.length;paintHomeTestimony();},8500);
  }
  async function loadHomeTestimonies(){
    const stage=$("thociHomeTestimonyStage");if(!stage)return;
    if(!db){stage.innerHTML='<div class="ths-empty">Testimonies are temporarily unavailable. Please try again later.</div>';return;}
    const {data,error}=await db.from("thoci_submissions").select("id,name,country,category,message,created_at").eq("submission_type","Testimony").eq("approved",true).eq("published",true).eq("publication_consent",true).eq("independent_personal_story",true).order("created_at",{ascending:false}).limit(30);
    if(error){console.warn("THOCI approved testimony showcase could not load:",error);stage.innerHTML='<div class="ths-empty">Approved testimonies could not load right now. Please visit the archive again shortly.</div>';return;}
    homeTestimonies=(data||[]).filter(x=>String(x.message||"").trim().length>0);
    homeTestimonyIndex=0;paintHomeTestimony();
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&homeTestimonyTimer){clearTimeout(homeTestimonyTimer);homeTestimonyTimer=null;}else if(!document.hidden&&homeTestimonies.length>1)paintHomeTestimony();});
  const publicNewsletterCard=n=>'<article class="card">'+(n.cover_image_url&&safeHttps(n.cover_image_url)?'<img src="'+esc(safeHttps(n.cover_image_url))+'" alt="" loading="lazy" style="width:100%;aspect-ratio:16/9;object-fit:cover">':'<div class="thumb gold">✉</div>')+'<div class="card-body"><small>THOCI NEWSLETTER</small><h3>'+esc(n.title)+'</h3><p>'+esc(n.summary||"News and ministry updates from The Heirs Of Christ International.")+'</p><button class="text-btn" type="button" data-read-newsletter="'+esc(n.id)+'">Read newsletter →</button><div class="newsletter-body hide" id="newsletter-body-'+esc(n.id)+'" style="white-space:pre-wrap;margin-top:12px">'+esc(n.body||"")+'</div></div></article>';
  async function loadNewsletters(){
    if(!db)return;
    const {data,error}=await db.from("thoci_newsletters").select("id,title,summary,body,cover_image_url,published_at").eq("status","published").not("published_at","is",null).order("published_at",{ascending:false}).limit(12);
    const target=$("newsletterArchive");if(target)target.innerHTML=error?'<p class="empty">Newsletter updates are temporarily unavailable.</p>':(data||[]).length?data.map(publicNewsletterCard).join(""):'<p class="empty">New THOCI newsletters will appear here when published.</p>';
  }
  const uploadImage=async(file,folder)=>{
    if(!file)return "";
    if(!file.type.startsWith("image/")||file.size>12*1024*1024)throw new Error("Choose an image under 12 MB.");
    const path=folder+"/"+crypto.randomUUID()+"-"+file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g,"-").slice(-90);
    const {data,error}=await db.storage.from("thoci-media").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});
    if(error)throw error;
    return db.storage.from("thoci-media").getPublicUrl(data.path).data.publicUrl;
  };
  async function checkAdmin(){
    if(!db)return false;
    const {data}=await db.auth.getSession();if(!data.session)return false;
    const {data:allowed,error}=await db.rpc("is_thoci_admin");
    return !error&&allowed===true;
  }
  function slideAdminRow(s){return '<div class="item"><span><b>'+esc(s.title)+'</b><br>Order '+s.sort_order+' • '+s.duration_seconds+' sec • '+(s.is_active?'Active':'Hidden')+'</span><span><button type="button" data-slide-edit="'+s.id+'">Edit</button> <button type="button" data-slide-delete="'+s.id+'">Delete</button></span></div>'}
  function newsletterAdminRow(n){return '<div class="item"><span><b>'+esc(n.title)+'</b><br>'+esc(n.status)+' • '+esc(n.created_at||"")+'</span><span><button type="button" data-news-edit="'+n.id+'">Edit</button> <button type="button" data-news-test="'+n.id+'">Send test preview</button> '+(n.status==="published"?'<button type="button" data-news-send="'+n.id+'">Send to subscribers</button> ':'')+'<button type="button" data-news-toggle="'+n.id+'" data-status="'+n.status+'">'+(n.status==="published"?"Unpublish":"Publish")+'</button> <button type="button" data-news-delete="'+n.id+'">Delete</button></span></div>'}
  async function renderAdmin(){
    if(!await checkAdmin())return;
    adminReady=true;
    const [sr,nr,subr]=await Promise.all([
      db.from("thoci_homepage_slides").select("*").order("sort_order"),
      db.from("thoci_newsletters").select("*").order("created_at",{ascending:false}).limit(100),
      db.from("thoci_newsletter_subscribers").select("*").order("subscribed_at",{ascending:false}).limit(500)
    ]);
    if($("slideAdminList"))$("slideAdminList").innerHTML=sr.error?'<p class="empty">Slides could not load: '+esc(sr.error.message)+'</p>':(sr.data||[]).map(slideAdminRow).join("")||'<p class="empty">No slides yet. Add the first one above.</p>';
    if($("newsletterAdminList"))$("newsletterAdminList").innerHTML=nr.error?'<p class="empty">Newsletters could not load: '+esc(nr.error.message)+'</p>':(nr.data||[]).map(newsletterAdminRow).join("")||'<p class="empty">No newsletters yet.</p>';
    if($("newsletterSubscriberList"))$("newsletterSubscriberList").innerHTML=subr.error?'<p class="empty">Subscribers could not load: '+esc(subr.error.message)+'</p>':(subr.data||[]).map(x=>'<div class="item"><span><b>'+esc(x.full_name)+'</b><br>'+esc(x.email)+' • '+esc(x.status)+'<br><small>'+esc(x.subscribed_at)+'</small></span></div>').join("")||'<p class="empty">No subscribers yet.</p>';
    if($("subscriberCount"))$("subscriberCount").textContent=String((subr.data||[]).length);
  }
  const slideForm=$("slideForm");
  if(slideForm)slideForm.addEventListener("submit",async e=>{
    e.preventDefault();if(!await checkAdmin())return;
    const f=slideForm.elements;const button=$("slideSaveButton");button.disabled=true;
    try{
      const image=await uploadImage(f.image.files[0],"homepage-slides")||f.image_url.value.trim()||null;
      const record={title:f.title.value.trim(),subtitle:f.subtitle.value.trim()||null,image_url:image,button_text:f.button_text.value.trim()||null,button_url:f.button_url.value.trim()||null,sort_order:Number(f.sort_order.value)||0,duration_seconds:Number(f.duration_seconds.value)||7,is_active:f.is_active.checked,updated_at:new Date().toISOString()};
      let result=editingSlide?await db.from("thoci_homepage_slides").update(record).eq("id",editingSlide):await db.from("thoci_homepage_slides").insert(record);
      if(result.error)throw result.error;
      slideForm.reset();f.duration_seconds.value="7";f.is_active.checked=true;editingSlide=null;button.textContent="Save slide";msg("slideNotice","Slide saved successfully.");await loadSlides();await renderAdmin();
    }catch(err){msg("slideNotice","Could not save slide: "+err.message)}finally{button.disabled=false}
  });
  const newsForm=$("newsletterEditorForm");
  if(newsForm)newsForm.addEventListener("submit",async e=>{
    e.preventDefault();if(!await checkAdmin())return;
    const f=newsForm.elements,button=$("newsletterSaveButton");button.disabled=true;
    try{
      const cover=await uploadImage(f.cover.files[0],"newsletter-covers")||f.cover_image_url.value.trim()||null;
      const status=f.publish.checked?"published":"draft";
      const record={title:f.title.value.trim(),summary:f.summary.value.trim()||null,body:f.body.value.trim()||null,cover_image_url:cover,attachment_url:f.attachment_url.value.trim()||null,status,published_at:status==="published"?new Date().toISOString():null,updated_at:new Date().toISOString()};
      const result=editingNewsletter
        ?await db.from("thoci_newsletters").update(record).eq("id",editingNewsletter).select("id").single()
        :await db.from("thoci_newsletters").insert(record).select("id").single();
      if(result.error)throw result.error;
      const savedId=result.data?.id||editingNewsletter;
      newsForm.reset();editingNewsletter=null;editingNewsletterWasPublished=false;button.textContent="Save newsletter";
      msg("newsletterEditorNotice",status==="published"?"Newsletter published on THOCI-TV.":"Newsletter saved as a draft.");
      if(status==="published")msg("newsletterEditorNotice","Newsletter published on THOCI-TV. No subscriber emails were sent. Use Send test preview first, then Send to subscribers when ready.");
      await loadNewsletters();await renderAdmin();
    }catch(err){msg("newsletterEditorNotice","Could not save newsletter: "+err.message)}finally{button.disabled=false}
  });
  const subscribeForm=$("newsletterSubscribeForm");
  if(subscribeForm)subscribeForm.addEventListener("submit",async e=>{
    e.preventDefault();const f=Object.fromEntries(new FormData(subscribeForm));
    const button=subscribeForm.querySelector("button");button.disabled=true;
    const {error}=await db.from("thoci_newsletter_subscribers").insert({full_name:f.full_name.trim(),email:f.email.trim().toLowerCase()});
    if(error){msg("newsletterSubscribeNotice",error.code==="23505"?"This email address is already subscribed.":"We could not complete your subscription. Please check the details and try again.");}
    else{subscribeForm.reset();msg("newsletterSubscribeNotice","Thank you for subscribing to THOCI News. Your email has been added.");}
    button.disabled=false;
  });
  document.addEventListener("click",async e=>{
    const dot=e.target.closest("[data-slide-index]");if(dot){slideIndex=Number(dot.dataset.slideIndex);paintSlide();return}
    if(e.target.closest("[data-slide-prev]")){slideIndex=(slideIndex-1+slides.length)%slides.length;paintSlide();return}
    if(e.target.closest("[data-slide-next]")){slideIndex=(slideIndex+1)%slides.length;paintSlide();return}
    const read=e.target.closest("[data-read-newsletter]");if(read){const el=$("newsletter-body-"+read.dataset.readNewsletter);if(el)el.classList.toggle("hide");return}
    if(!adminReady)return;
    const se=e.target.closest("[data-slide-edit]");if(se){
      const {data,error}=await db.from("thoci_homepage_slides").select("*").eq("id",se.dataset.slideEdit).single();if(error||!data)return alert(error?.message||"Slide not found.");
      editingSlide=data.id;const f=slideForm.elements;f.title.value=data.title;f.subtitle.value=data.subtitle||"";f.image_url.value=data.image_url||"";f.button_text.value=data.button_text||"";f.button_url.value=data.button_url||"";f.sort_order.value=data.sort_order;f.duration_seconds.value=data.duration_seconds;f.is_active.checked=data.is_active;$("slideSaveButton").textContent="Update slide";slideForm.scrollIntoView({behavior:"smooth"});return;
    }
    const sd=e.target.closest("[data-slide-delete]");if(sd){if(!confirm("Delete this homepage slide?"))return;const {error}=await db.from("thoci_homepage_slides").delete().eq("id",sd.dataset.slideDelete);if(error)alert(error.message);else{await loadSlides();await renderAdmin()}return}
    const ne=e.target.closest("[data-news-edit]");if(ne){
      const {data,error}=await db.from("thoci_newsletters").select("*").eq("id",ne.dataset.newsEdit).single();if(error||!data)return alert(error?.message||"Newsletter not found.");
      editingNewsletter=data.id;editingNewsletterWasPublished=data.status==="published";const f=newsForm.elements;f.title.value=data.title;f.summary.value=data.summary||"";f.body.value=data.body||"";f.cover_image_url.value=data.cover_image_url||"";f.attachment_url.value=data.attachment_url||"";f.publish.checked=data.status==="published";$("newsletterSaveButton").textContent="Update newsletter";newsForm.scrollIntoView({behavior:"smooth"});return;
    }
    const testNews=e.target.closest("[data-news-test]");if(testNews){if(!confirm("Send a preview of this newsletter only to theheirsofchristinternational@gmail.com? No subscribers will be emailed."))return;testNews.disabled=true;try{const result=await sendNewsletterTest(testNews.dataset.newsTest);msg("newsletterEditorNotice","Test preview accepted by Resend for "+result.recipient+". Check the inbox and spam folder. No subscribers were emailed.");}catch(err){msg("newsletterEditorNotice","Test preview failed: "+err.message)}finally{testNews.disabled=false}return}
    const sendNews=e.target.closest("[data-news-send]");if(sendNews){if(!confirm("Send this published newsletter to ALL active THOCI TV subscribers? This action will email the subscriber list."))return;sendNews.disabled=true;try{const result=await sendNewsletterEmails(sendNews.dataset.newsSend);msg("newsletterEditorNotice","Newsletter email run complete: "+result.sent+" sent, "+result.failed+" failed, "+result.skipped+" skipped.");}catch(err){msg("newsletterEditorNotice","Newsletter email delivery failed: "+err.message)}finally{sendNews.disabled=false;await renderAdmin()}return}
    const nt=e.target.closest("[data-news-toggle]");if(nt){const status=nt.dataset.status==="published"?"draft":"published";const {error}=await db.from("thoci_newsletters").update({status,published_at:status==="published"?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq("id",nt.dataset.newsToggle);if(error)alert(error.message);else{msg("newsletterEditorNotice",status==="published"?"Newsletter published on THOCI-TV. No subscriber emails were sent.":"Newsletter moved back to draft.");await loadNewsletters();await renderAdmin()}return}
    const nd=e.target.closest("[data-news-delete]");if(nd){if(!confirm("Delete this newsletter?"))return;const {error}=await db.from("thoci_newsletters").delete().eq("id",nd.dataset.newsDelete);if(error)alert(error.message);else await renderAdmin()}
  });
  function ensureProfessionalCarousel(){
    const home=$("home"),anchor=home?.querySelector(".home-hero");
    if(!home||!anchor||$("heroSlides"))return;
    const section=document.createElement("section");
    section.className="hero-carousel thoci-feature-carousel";
    section.setAttribute("aria-label","Featured THOCI ministry slides");
    section.innerHTML='<div class="hero-slides" id="heroSlides" aria-live="polite"></div><div class="hero-carousel-controls"><button class="hero-arrow" type="button" data-slide-prev aria-label="Previous slide">‹</button><div class="hero-dots" id="heroDots" aria-label="Choose featured slide"></div><button class="hero-arrow" type="button" data-slide-next aria-label="Next slide">›</button></div><div class="carousel-caption">THE HEIRS OF CHRIST INTERNATIONAL <span>•</span> RAISING HEIRS • TAKING NATIONS</div>';
    anchor.insertAdjacentElement("beforebegin",section);
    const style=document.createElement("style");
    style.textContent='.thoci-feature-carousel{min-height:clamp(360px,43vw,520px);border-bottom:4px solid #d8ad4b;background:#061638}.thoci-feature-carousel .hero-slides,.thoci-feature-carousel .hero-slide{min-height:clamp(360px,43vw,520px)}.thoci-feature-carousel .hero-slide{padding:clamp(38px,6vw,76px) max(22px,calc((100vw - 1150px)/2));background-color:#092653;background-image:linear-gradient(100deg,rgba(3,14,36,.94),rgba(5,25,59,.58) 62%,rgba(5,20,45,.25))!important;position:relative}.thoci-feature-carousel .hero-slide:after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at 83% 30%,#e9c66f22,transparent 32%)}.thoci-feature-carousel .hero-slide-copy{position:relative;z-index:1;max-width:760px}.thoci-feature-carousel .hero-slide .eyebrow{font-size:11px;letter-spacing:.2em}.thoci-feature-carousel .hero-slide h1{font-weight:600;letter-spacing:-.025em;text-wrap:balance;text-shadow:0 4px 24px #0008}.thoci-feature-carousel .hero-slide p{line-height:1.7}.thoci-feature-carousel .hero-slide .btn{display:inline-flex;align-items:center;min-height:46px;padding:12px 20px}.thoci-feature-carousel .hero-carousel-controls{bottom:35px;gap:13px}.thoci-feature-carousel .hero-arrow{width:42px;height:42px;cursor:pointer;transition:background .2s,border-color .2s}.thoci-feature-carousel .hero-arrow:hover{background:#d8ad4b;color:#071b49;border-color:#d8ad4b}.thoci-feature-carousel .hero-dot{cursor:pointer;transition:width .2s,background .2s}.thoci-feature-carousel .carousel-caption{position:absolute;bottom:12px;left:22px;right:22px;text-align:center;color:#ffffff9c;font-size:9px;letter-spacing:.16em;font-weight:800;pointer-events:none}.thoci-feature-carousel .carousel-caption span{color:#e9c66f;padding:0 6px}@media(max-width:600px){.thoci-feature-carousel,.thoci-feature-carousel .hero-slides,.thoci-feature-carousel .hero-slide{min-height:360px}.thoci-feature-carousel .hero-slide{padding:35px 18px 76px}.thoci-feature-carousel .hero-slide h1{font-size:clamp(31px,9vw,43px)}.thoci-feature-carousel .hero-slide p{font-size:15px}.thoci-feature-carousel .hero-carousel-controls{bottom:33px}.thoci-feature-carousel .carousel-caption{font-size:8px;letter-spacing:.1em}}@media(prefers-reduced-motion:reduce){.thoci-feature-carousel .hero-slide.active{animation:none}}';
    document.head.appendChild(style);
  }
  const init=async()=>{try{ensureProfessionalCarousel();await Promise.all([loadSlides(),loadNewsletters(),loadHomeTestimonies()]);await renderAdmin()}catch(error){console.error("THOCI TV media module startup failed",error);if(!slides.length){slides=fallbackSlides;paintSlide()}}};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
  window.addEventListener("hashchange",()=>{if(location.hash==="#admin")renderAdmin()});
  setInterval(()=>{if($("adminPanel")&&!$("adminPanel").classList.contains("hide"))renderAdmin()},15000);
})();