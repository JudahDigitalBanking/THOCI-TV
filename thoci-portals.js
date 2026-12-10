/* THOCI TV dedicated portal workflows: gallery uploads/moderation and Gospel Hymnbook. */
(() => {
  "use strict";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));
  const db = () => window.db;
  const isAdmin = () => window.isAdmin === true;
  const mediaBucket = "thoci-media";
  const byId = id => document.getElementById(id);
  const notice = (id, message, ok = false) => {
    const el = byId(id);
    if (!el) return;
    el.textContent = message;
    el.classList.add("show");
    el.style.color = ok ? "#17643a" : "#805514";
    el.style.background = ok ? "#eaf5ee" : "#fff4e5";
  };
  const safeName = name => String(name || "upload").normalize("NFKD")
    .replace(/[^a-zA-Z0-9._-]/g, "-").slice(-90);
  const uploadPublic = async (folder, file) => {
    if (!file) return null;
    const path = folder + "/" + crypto.randomUUID() + "-" + safeName(file.name);
    const result = await db().storage.from(mediaBucket).upload(path, file, {
      cacheControl: "3600", upsert: false, contentType: file.type
    });
    if (result.error) throw result.error;
    return {
      path,
      url: db().storage.from(mediaBucket).getPublicUrl(result.data.path).data.publicUrl
    };
  };
  const removePublicFile = async url => {
    const marker = "/storage/v1/object/public/" + mediaBucket + "/";
    const at = String(url || "").indexOf(marker);
    if (at < 0) return;
    const path = decodeURIComponent(String(url).slice(at + marker.length).split("?")[0]);
    const result = await db().storage.from(mediaBucket).remove([path]);
    if (result.error) console.warn("THOCI media cleanup failed", result.error);
  };

  async function loadGalleryAdmin() {
    const host = byId("crusadePhotoAdminList");
    if (!host || !isAdmin() || !db()) return;
    host.innerHTML = '<p class="empty">Loading gallery records…</p>';
    const { data, error } = await db().from("thoci_content")
      .select("id,title,summary,image_url,country,location,event_date,approved,published,created_at")
      .eq("content_type", "crusade").order("created_at", { ascending: false }).limit(300);
    if (error) {
      host.innerHTML = '<p class="empty">Could not load gallery records: ' + esc(error.message) + '</p>';
      return;
    }
    if (!data?.length) {
      host.innerHTML = '<p class="empty">No mission or crusade photographs have been uploaded yet.</p>';
      return;
    }
    host.innerHTML = data.map(row => '<article class="card" style="overflow:hidden">' +
      (row.image_url ? '<img src="' + esc(row.image_url) + '" alt="' + esc(row.title) + '" loading="lazy" style="width:100%;height:150px;object-fit:cover">' : '') +
      '<div class="card-body"><b>' + esc(row.title) + '</b>' +
      '<p class="muted" style="font-size:12px">' + esc([row.location,row.country].filter(Boolean).join(" • ")) +
      (row.event_date ? ' • ' + esc(new Date(row.event_date).toLocaleDateString()) : '') + '</p>' +
      '<p style="font-size:13px">' + esc(row.summary || "No caption supplied") + '</p>' +
      '<p class="muted" style="font-size:11px">Approval: ' + (row.approved ? "Approved" : "Pending") +
      ' • Publication: ' + (row.published ? "Published" : "Unpublished") + '</p>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
      '<button type="button" class="btn ghost" data-gallery-edit="' + row.id + '">Edit details</button>' +
      '<button type="button" class="btn ghost" data-gallery-approve="' + row.id + '" data-state="' + row.approved + '">' + (row.approved ? "Revoke approval" : "Approve") + '</button>' +
      '<button type="button" class="btn ghost" data-gallery-publish="' + row.id + '" data-state="' + row.published + '">' + (row.published ? "Unpublish" : "Publish") + '</button>' +
      '<button type="button" class="btn ghost" data-gallery-delete="' + row.id + '" style="color:#b42318">Delete</button>' +
      '</div></div></article>').join("");
  }

  async function loadHymnAdmin() {
    const host = byId("thociHymnAdminList") || byId("internationalContentAdmin");
    if (!host || !isAdmin() || !db()) return;
    host.innerHTML = '<p class="empty">Loading Gospel Hymns…</p>';
    const { data, error } = await db().from("thoci_content")
      .select("id,title,summary,body,image_url,media_url,language,approved,published,created_at")
      .eq("content_type", "hymn").order("created_at", { ascending: false }).limit(500);
    if (error) {
      host.innerHTML = '<p class="empty">Could not load hymns: ' + esc(error.message) + '</p>';
      return;
    }
    if (!data?.length) {
      host.innerHTML = '<p class="empty">Your Digital Hymnbook is ready. Add the first hymn using the form above.</p>';
      return;
    }
    host.innerHTML = data.map(row => '<article class="card" style="padding:16px;margin:10px 0">' +
      '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><b>' + esc(row.title) + '</b>' +
      '<p class="muted" style="font-size:12px">' + esc(row.language || "English") + ' • ' +
      (row.approved ? "Approved" : "Awaiting approval") + ' • ' + (row.published ? "Published" : "Draft") + '</p></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
      '<button type="button" class="btn ghost" data-hymn-edit="' + row.id + '">Edit</button>' +
      '<button type="button" class="btn ghost" data-hymn-approve="' + row.id + '" data-state="' + row.approved + '">' + (row.approved ? "Revoke approval" : "Approve") + '</button>' +
      '<button type="button" class="btn ghost" data-hymn-publish="' + row.id + '" data-state="' + row.published + '">' + (row.published ? "Unpublish" : "Publish") + '</button>' +
      '<button type="button" class="btn ghost" data-hymn-delete="' + row.id + '" style="color:#b42318">Delete</button></div></div>' +
      '<details style="margin-top:8px"><summary>Preview complete lyrics</summary><p style="white-space:pre-wrap;line-height:1.8">' + esc(row.body || "Lyrics not entered") + '</p></details>' +
      (row.media_url ? '<a href="' + esc(row.media_url) + '" target="_blank" rel="noopener">Open attached audio / PDF ↗</a>' : '') +
      '</article>').join("");
  }

  async function renderPublicHymns() {
    const host = byId("hymnContent");
    if (!host || !db()) return;
    host.innerHTML = '<p class="empty">Loading the THOCI Digital Hymnbook…</p>';
    const { data, error } = await db().from("thoci_content")
      .select("id,title,summary,body,image_url,media_url,language")
      .eq("content_type", "hymn").eq("approved", true).eq("published", true)
      .order("title", { ascending: true }).limit(500);
    if (error) {
      host.innerHTML = '<p class="empty">The hymnbook could not load right now. Please refresh shortly.</p>';
      console.warn("THOCI hymnbook load failed", error);
      return;
    }
    const search = byId("hymnSearch");
    const count = byId("hymnCount");
    const paint = () => {
      const term = (search?.value || "").trim().toLowerCase();
      const rows = (data || []).filter(row =>
        (row.title + " " + (row.summary || "") + " " + (row.body || "")).toLowerCase().includes(term));
      if (count) count.textContent = rows.length + " approved hymn" + (rows.length === 1 ? "" : "s");
      host.innerHTML = rows.map(row => {
        const media = row.media_url || "";
        const isAudio = /\.(mp3|m4a|aac|ogg|wav)(\?|$)/i.test(media);
        const isPdf = /\.pdf(\?|$)/i.test(media);
        return '<article class="card" style="grid-column:span 1">' +
          (row.image_url ? '<img src="' + esc(row.image_url) + '" alt="' + esc(row.title) + '" loading="lazy" style="width:100%;height:170px;object-fit:cover">' : '') +
          '<div class="card-body"><small>THE HEIRS GOSPEL HYMNS • ' + esc(row.language || "English") + '</small>' +
          '<h3>' + esc(row.title) + '</h3>' + (row.summary ? '<p>' + esc(row.summary) + '</p>' : '') +
          '<details style="margin-top:10px"><summary class="btn ghost" style="cursor:pointer">Read complete lyrics</summary>' +
          '<div style="white-space:pre-wrap;line-height:1.85;padding:12px 0">' + esc(row.body || "Lyrics are being prepared.") + '</div></details>' +
          (isAudio ? '<audio controls preload="none" src="' + esc(media) + '" style="width:100%;margin-top:12px"></audio>' :
            (isPdf ? '<a class="btn ghost" href="' + esc(media) + '" target="_blank" rel="noopener">Open hymn PDF ↗</a>' :
              (media ? '<a class="btn ghost" href="' + esc(media) + '" target="_blank" rel="noopener">Open hymn resource ↗</a>' : ''))) +
          '</div></article>';
      }).join("") || '<p class="empty">No approved hymns are published yet. Please check again soon.</p>';
    };
    if (search && !search.dataset.thociBound) {
      search.addEventListener("input", paint);
      search.dataset.thociBound = "1";
    }
    paint();
  }

  async function renderPublicCrusades() {
    const host = byId("crusadeContent");
    if (!host || !db()) return;
    const { data, error } = await db().from("thoci_content")
      .select("id,title,summary,image_url,country,location,event_date,created_at")
      .eq("content_type", "crusade").eq("approved", true).eq("published", true)
      .order("event_date", { ascending: false }).limit(300);
    if (error) {
      host.innerHTML = '<p class="empty">The mission gallery could not load at this time.</p>';
      console.warn("THOCI public gallery load failed", error);
      return;
    }
    const rows = data || [];
    host.innerHTML = rows.map(row => '<article class="card">' +
      (row.image_url ? '<img src="' + esc(row.image_url) + '" alt="' + esc(row.title) + '" loading="lazy" style="width:100%;height:220px;object-fit:cover">' : '') +
      '<div class="card-body"><small>' + esc([row.location,row.country].filter(Boolean).join(" • ")) + '</small>' +
      '<h3>' + esc(row.title) + '</h3>' + (row.event_date ? '<small>' + esc(new Date(row.event_date).toLocaleDateString()) + '</small>' : '') +
      (row.summary ? '<p>' + esc(row.summary) + '</p>' : '') + '</div></article>').join("") ||
      '<p class="empty">Mission, evangelism and crusade photographs will appear here after ministry approval and publication.</p>';
    const wall = byId("thociMotionPhotoWall");
    if (wall && rows.length) {
      wall.innerHTML = rows.slice(0,5).map((row,i) => '<a class="' + (i===0 ? "thoci-motion-feature" : "thoci-motion-tile") + '" href="#crusades" style="background-image:linear-gradient(0deg,#071b49b8,transparent),url(&quot;' + esc(row.image_url || "") + '&quot;);background-size:cover;background-position:center"><span>' + esc(row.title) + '</span></a>').join("");
    }
  }

  async function initAdminPortals() {
    if (!isAdmin() || !db()) return;
    const galleryForm = byId("crusadePhotoForm");
    const hymnForm = byId("internationalContentForm");
    if (galleryForm && !galleryForm.dataset.thociWorkflow) {
      galleryForm.dataset.thociWorkflow = "1";
      const files = byId("crusadePhotoFiles");
      files?.addEventListener("change", () => {
        const preview = byId("crusadePhotoPreview");
        if (!preview) return;
        preview.innerHTML = "";
        [...(files.files || [])].slice(0,20).forEach(file => {
          if (!file.type.startsWith("image/")) return;
          const url = URL.createObjectURL(file);
          const img = document.createElement("img");
          img.src = url; img.alt = file.name; img.style.cssText = "width:100%;height:100px;object-fit:cover;border-radius:9px";
          img.onload = () => URL.revokeObjectURL(url);
          preview.appendChild(img);
        });
      });
      galleryForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!isAdmin()) { notice("crusadePhotoNotice","Please sign in as an authorised THOCI administrator."); return; }
        const form = event.currentTarget;
        const chosen = [...(files?.files || [])];
        if (!chosen.length) { notice("crusadePhotoNotice","Choose at least one photograph."); return; }
        if (chosen.length > 20) { notice("crusadePhotoNotice","Upload no more than 20 photographs at a time."); return; }
        if (chosen.some(file => !["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 15*1024*1024)) {
          notice("crusadePhotoNotice","Each photo must be JPG, PNG or WebP and no larger than 15 MB."); return;
        }
        const button = byId("crusadePhotoUploadButton");
        button.disabled = true; button.textContent = "Uploading photographs…";
        const uploaded = []; const inserted = [];
        try {
          const values = new FormData(form);
          const title = String(values.get("title") || "").trim();
          const eventDate = values.get("event_date");
          const base = {
            content_type:"crusade", title,
            slug:"thoci-mission-" + crypto.randomUUID(),
            summary:String(values.get("summary") || "").trim() || null,
            country:String(values.get("country") || "").trim() || null,
            location:String(values.get("location") || "").trim() || null,
            event_date:eventDate ? new Date(eventDate + "T12:00:00").toISOString() : null,
            language:"English",
            approved:form.elements.approved.checked,
            published:form.elements.published.checked
          };
          for (let index=0; index<chosen.length; index++) {
            notice("crusadePhotoNotice","Uploading photograph " + (index+1) + " of " + chosen.length + "…");
            const asset = await uploadPublic("missions-outreach",chosen[index]);
            uploaded.push(asset);
            const {data,error} = await db().from("thoci_content").insert({
              ...base,
              slug:base.slug + "-" + (index+1),
              image_url:asset.url,
              title: title + (chosen.length > 1 ? " — Photo " + (index+1) : "")
            }).select("id").single();
            if (error) throw error;
            inserted.push(data.id);
          }
          form.reset();
          byId("crusadePhotoPreview").innerHTML = "";
          notice("crusadePhotoNotice",chosen.length + " photograph(s) uploaded successfully. They are " +
            (base.approved && base.published ? "now visible in the public missions gallery." : "saved for ministry review."),true);
          await loadGalleryAdmin();
          await renderPublicCrusades();
        } catch (error) {
          console.error("THOCI gallery upload failed",error);
          if (inserted.length) await db().from("thoci_content").delete().in("id",inserted);
          if (uploaded.length) await db().storage.from(mediaBucket).remove(uploaded.map(x=>x.path));
          notice("crusadePhotoNotice","Upload did not complete: " + (error.message || "Please try again."));
        } finally {
          button.disabled = false; button.textContent = "Upload mission & outreach photographs";
        }
      });
    }
    if (hymnForm && !hymnForm.dataset.thociWorkflow) {
      hymnForm.dataset.thociWorkflow = "1";
      const select = hymnForm.elements.content_type;
      if (select) { select.value = "hymn"; select.disabled = true; }
      const title = hymnForm.elements.title;
      if (title) title.placeholder = "Hymn title / hymn number";
      const body = hymnForm.elements.body;
      if (body) body.placeholder = "Enter the complete hymn lyrics here, including verses and chorus.";
      const summary = hymnForm.elements.summary;
      if (summary) summary.placeholder = "Short hymn description / Scripture inspiration (optional)";
      const resource = hymnForm.elements.resource_file;
      if (resource) {
        resource.accept = "audio/mpeg,audio/mp4,audio/aac,audio/ogg,audio/wav,application/pdf";
        const label = resource.closest("label");
        if (label) label.firstChild.textContent = "Upload authorised hymn audio or PDF (optional; max 500 MB) ";
      }
      const noticeHost = byId("internationalContentNotice");
      if (noticeHost) noticeHost.id = "thociHymnNotice";
      hymnForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!isAdmin()) { notice("thociHymnNotice","Please sign in as an authorised THOCI administrator."); return; }
        const form = event.currentTarget;
        const imageFile = form.elements.image_file?.files?.[0] || null;
        const resourceFile = resource?.files?.[0] || null;
        if (imageFile && (!["image/jpeg","image/png","image/webp"].includes(imageFile.type) || imageFile.size > 15*1024*1024)) {
          notice("thociHymnNotice","The hymn cover must be JPG, PNG or WebP and no larger than 15 MB."); return;
        }
        if (resourceFile && resourceFile.size > 500*1024*1024) {
          notice("thociHymnNotice","The hymn audio/PDF exceeds 500 MB."); return;
        }
        const button = form.querySelector('button[type="submit"]');
        button.disabled = true; button.textContent = "Saving hymn…";
        const uploaded = [];
        try {
          const values = new FormData(form);
          const imageAsset = imageFile ? await uploadPublic("hymns/covers",imageFile) : null;
          if (imageAsset) uploaded.push(imageAsset);
          const resourceAsset = resourceFile ? await uploadPublic("hymns/resources",resourceFile) : null;
          if (resourceAsset) uploaded.push(resourceAsset);
          const oldId = form.dataset.editingId || null;
          let oldMedia = null, oldImage = null;
          if (oldId) {
            const old = await db().from("thoci_content").select("media_url,image_url").eq("id",oldId).single();
            if (old.error) throw old.error;
            oldMedia = old.data.media_url; oldImage = old.data.image_url;
          }
          const row = {
            content_type:"hymn",
            title:String(values.get("title") || "").trim(),
            slug:"thoci-hymn-" + (oldId || crypto.randomUUID()),
            summary:String(values.get("summary") || "").trim() || null,
            body:String(values.get("body") || "").trim(),
            image_url:imageAsset?.url || (imageFile ? null : String(values.get("image_url") || "").trim() || oldImage || null),
            media_url:resourceAsset?.url || (resourceFile ? null : String(values.get("media_url") || "").trim() || oldMedia || null),
            language:String(values.get("language") || "English").trim() || "English",
            country:null, location:null,
            approved:form.elements.approved.checked,
            published:form.elements.published.checked,
            updated_at:new Date().toISOString()
          };
          if (!row.title || !row.body) throw new Error("Enter the hymn title and complete lyrics before saving.");
          const result = oldId
            ? await db().from("thoci_content").update(row).eq("id",oldId)
            : await db().from("thoci_content").insert(row);
          if (result.error) throw result.error;
          if (oldId) { if (imageAsset && oldImage) await removePublicFile(oldImage); if (resourceAsset && oldMedia) await removePublicFile(oldMedia); }
          form.reset(); delete form.dataset.editingId;
          if (select) { select.value="hymn"; select.disabled=true; }
          if (byId("thociHymnNotice")) byId("thociHymnNotice").id="internationalContentNotice";
          notice("internationalContentNotice","Hymn saved successfully. " + (row.approved && row.published ? "It is now available in the public Digital Hymnbook." : "It is saved for approval/publication."),true);
          await loadHymnAdmin(); await renderPublicHymns();
        } catch (error) {
          if (uploaded.length) await db().storage.from(mediaBucket).remove(uploaded.map(x=>x.path));
          notice("thociHymnNotice","Could not save hymn: " + (error.message || "Please try again."));
        } finally {
          button.disabled=false; button.textContent="Save ministry content";
        }
      });
    }
    await Promise.all([loadGalleryAdmin(),loadHymnAdmin()]);
  }

  document.addEventListener("click", async event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target || !isAdmin() || !db()) return;
    const galleryDelete = target.closest("[data-gallery-delete]");
    const hymnDelete = target.closest("[data-hymn-delete]");
    if (galleryDelete || hymnDelete) {
      const id = (galleryDelete || hymnDelete).dataset.galleryDelete || (galleryDelete || hymnDelete).dataset.hymnDelete;
      if (!confirm("Delete this item and its uploaded file permanently?")) return;
      const {data,error} = await db().from("thoci_content").select("image_url,media_url").eq("id",id).single();
      if (error) { alert("Could not load this item: " + error.message); return; }
      const del = await db().from("thoci_content").delete().eq("id",id);
      if (del.error) { alert("Delete failed: " + del.error.message); return; }
      await removePublicFile(data.image_url); await removePublicFile(data.media_url);
      await Promise.all([loadGalleryAdmin(),loadHymnAdmin(),renderPublicCrusades(),renderPublicHymns()]);
      return;
    }
    const moderation = [
      ["[data-gallery-approve]","approved","galleryApprove","gallery"],
      ["[data-gallery-publish]","published","galleryPublish","gallery"],
      ["[data-hymn-approve]","approved","hymnApprove","hymn"],
      ["[data-hymn-publish]","published","hymnPublish","hymn"]
    ];
    for (const [selector,field] of moderation) {
      const button = target.closest(selector);
      if (!button) continue;
      const id = button.dataset.galleryApprove || button.dataset.galleryPublish || button.dataset.hymnApprove || button.dataset.hymnPublish;
      const next = button.dataset.state !== "true";
      const {error} = await db().from("thoci_content").update({[field]:next}).eq("id",id);
      if (error) { alert("Could not update this record: " + error.message); return; }
      await Promise.all([loadGalleryAdmin(),loadHymnAdmin(),renderPublicCrusades(),renderPublicHymns()]);
      return;
    }
    const galleryEdit = target.closest("[data-gallery-edit]");
    if (galleryEdit) {
      const id = galleryEdit.dataset.galleryEdit;
      const {data,error} = await db().from("thoci_content").select("title,summary,country,location,event_date").eq("id",id).single();
      if (error) { alert("Could not open this gallery record: " + error.message); return; }
      const title = prompt("Event title:",data.title || ""); if (title === null) return;
      const country = prompt("Country:",data.country || ""); if (country === null) return;
      const location = prompt("City / venue:",data.location || ""); if (location === null) return;
      const caption = prompt("Photo caption / report:",data.summary || ""); if (caption === null) return;
      const {error:updateError} = await db().from("thoci_content").update({
        title:title.trim(),country:country.trim() || null,location:location.trim() || null,summary:caption.trim() || null
      }).eq("id",id);
      if (updateError) alert("Could not save gallery details: " + updateError.message);
      else await loadGalleryAdmin();
      return;
    }
    const hymnEdit = target.closest("[data-hymn-edit]");
    if (hymnEdit) {
      const id = hymnEdit.dataset.hymnEdit;
      const {data,error} = await db().from("thoci_content").select("*").eq("id",id).single();
      if (error) { alert("Could not load this hymn: " + error.message); return; }
      const form = byId("internationalContentForm");
      form.dataset.editingId = id;
      form.elements.content_type.value = "hymn";
      form.elements.title.value = data.title || "";
      form.elements.summary.value = data.summary || "";
      form.elements.body.value = data.body || "";
      form.elements.image_url.value = data.image_url || "";
      form.elements.media_url.value = data.media_url || "";
      form.elements.language.value = data.language || "English";
      form.elements.approved.checked = !!data.approved;
      form.elements.published.checked = !!data.published;
      byId("hymnPortal")?.scrollIntoView({behavior:"smooth",block:"start"});
      return;
    }
  });

  let publicReady = false;
  async function refreshPublic() {
    if (!db()) return;
    await Promise.all([renderPublicHymns(),renderPublicCrusades()]);
    publicReady = true;
  }
  function waitForAdmin() {
    if (isAdmin()) void initAdminPortals();
  }
  window.addEventListener("thoci-admin-ready", () => setTimeout(waitForAdmin, 250));
  window.addEventListener("thoci-portal-open", event => {
    if (!isAdmin() || !db()) return;
    if (event.detail === "gallery") void loadGalleryAdmin();
    if (event.detail === "hymns") void loadHymnAdmin();
    if (event.detail === "playlist") window.dispatchEvent(new Event("thoci-refresh-playlist-list"));
  });
  const adminPanel = byId("adminPanel");
  if (adminPanel && "MutationObserver" in window) {
    new MutationObserver(() => {
      if (isAdmin() && ((byId("crusadePhotoForm") && !byId("crusadePhotoForm").dataset.thociWorkflow) || (byId("internationalContentForm") && !byId("internationalContentForm").dataset.thociWorkflow))) void initAdminPortals();
    }).observe(adminPanel,{childList:true,subtree:true});
  }
  const boot = () => {
    if (db()) void refreshPublic();
    else setTimeout(boot,250);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",boot,{once:true});
  else boot();
  window.addEventListener("hashchange",()=>{if(!publicReady)void refreshPublic()});
})();
