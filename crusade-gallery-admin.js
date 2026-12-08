/* THOCI TV — International Crusade Photo Gallery administrator */
(() => {
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const BUCKET = "thoci-media";
  const MAX_FILE = 15 * 1024 * 1024;
  const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
  const form = $("crusadePhotoForm");
  if (!form) return;
  const notice = (message, ok=false) => {
    const el = $("crusadePhotoNotice");
    if (!el) return;
    el.textContent = message;
    el.classList.add("show");
    el.style.background = ok ? "#eaf5ee" : "#fff4e5";
    el.style.color = ok ? "#17643a" : "#805514";
  };
  const requireAdmin = () => {
    if (!window.db) throw new Error("The THOCI database is not ready. Reload the app and try again.");
    if (!window.isAdmin) throw new Error("Please sign in to the THOCI TV administrator dashboard first.");
  };
  $("crusadePhotoFiles")?.addEventListener("change", e => {
    const files = [...(e.target.files || [])];
    const preview = $("crusadePhotoPreview");
    if (!preview) return;
    preview.innerHTML = files.map(file => {
      if (!ALLOWED.includes(file.type)) return '<div class="panel">Unsupported image: '+esc(file.name)+'</div>';
      const url = URL.createObjectURL(file);
      return '<div style="min-width:0"><img src="'+url+'" alt="'+esc(file.name)+'" style="width:100%;height:95px;object-fit:cover;border-radius:9px"><small class="muted" style="display:block;overflow-wrap:anywhere">'+esc(file.name)+'</small></div>';
    }).join("");
  });
  async function loadAdminList() {
    const host = $("crusadePhotoAdminList");
    if (!host || !window.isAdmin || !window.db) return;
    host.textContent = "Loading uploaded photographs…";
    const {data,error} = await window.db.from("thoci_content")
      .select("id,title,summary,image_url,country,location,event_date,published,approved,resource_path,created_at")
      .eq("content_type","crusade").not("image_url","is",null)
      .order("created_at",{ascending:false}).limit(100);
    if (error) { host.textContent = "Could not load the gallery: "+error.message; return; }
    host.innerHTML = (data || []).map(row =>
      '<article class="card" style="min-width:0"><img src="'+esc(row.image_url)+'" alt="'+esc(row.title)+'" loading="lazy" style="width:100%;height:135px;object-fit:cover"><div class="card-body" style="padding:11px"><b style="color:var(--navy);font-size:13px">'+esc(row.title)+'</b><p class="muted" style="margin:4px 0">'+esc([row.location,row.country].filter(Boolean).join(" • "))+'</p><small class="category-badge">'+(row.published && row.approved ? "PUBLISHED" : "DRAFT / REVIEW")+'</small><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:9px"><button class="text-btn" type="button" data-crusade-toggle="'+esc(row.id)+'" data-published="'+String(!!row.published)+'">'+(row.published ? "Unpublish" : "Publish")+'</button><button type="button" class="text-btn" style="color:#b33" data-crusade-delete="'+esc(row.id)+'" data-path="'+esc(row.resource_path||"")+'">Delete</button></div></div></article>'
    ).join("") || '<p class="empty">No crusade photographs uploaded yet.</p>';
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = $("crusadePhotoUploadButton");
    const files = [...($("crusadePhotoFiles")?.files || [])];
    let uploadedPaths = [];
    try {
      requireAdmin();
      if (!files.length) throw new Error("Choose at least one photograph.");
      if (files.length > 30) throw new Error("Upload up to 30 photographs at a time.");
      for (const file of files) {
        if (!ALLOWED.includes(file.type)) throw new Error(file.name+" is not a JPG, PNG or WebP image.");
        if (file.size > MAX_FILE) throw new Error(file.name+" exceeds the 15 MB limit.");
      }
      button.disabled = true;
      const data = new FormData(form);
      const title = String(data.get("title") || "").trim();
      if (!title) throw new Error("Enter the crusade name.");
      const country = String(data.get("country") || "").trim() || null;
      const location = String(data.get("location") || "").trim() || null;
      const summary = String(data.get("summary") || "").trim() || null;
      const eventDate = data.get("event_date") ? new Date(String(data.get("event_date"))+"T12:00:00Z").toISOString() : null;
      const approved = data.get("approved") === "on";
      const published = data.get("published") === "on";
      const rows = [];
      for (let i=0; i<files.length; i++) {
        const file = files[i];
        notice("Uploading photograph "+(i+1)+" of "+files.length+"…");
        const ext = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
        const path = "crusades/"+Date.now()+"-"+crypto.randomUUID()+"."+ext;
        const {data:upload,error:uploadError} = await window.db.storage.from(BUCKET).upload(path,file,{cacheControl:"31536000",upsert:false,contentType:file.type});
        if (uploadError) throw uploadError;
        uploadedPaths.push(upload.path || path);
        const publicUrl = window.db.storage.from(BUCKET).getPublicUrl(upload.path || path).data.publicUrl;
        rows.push({
          content_type:"crusade", title, slug:"crusade-photo-"+crypto.randomUUID(),
          summary, body:null, image_url:publicUrl, resource_path:upload.path || path,
          country, location, event_date:eventDate, language:"English",
          approved, published
        });
      }
      notice("Saving "+rows.length+" photograph record(s)…");
      const {error:insertError} = await window.db.from("thoci_content").insert(rows);
      if (insertError) throw insertError;
      form.reset();
      $("crusadePhotoPreview").innerHTML = "";
      notice("Successfully uploaded "+rows.length+" crusade photograph(s). "+(published && approved ? "They are now visible in the public International Crusades gallery." : "They are saved for review and are not yet public."),true);
      await loadAdminList();
    } catch (error) {
      if (uploadedPaths.length && window.db) {
        try { await window.db.storage.from(BUCKET).remove(uploadedPaths); } catch (_) {}
      }
      console.error("THOCI crusade photo upload:",error);
      notice("Upload could not be completed: "+(error.message || "Please try again."));
    } finally {
      if (button) button.disabled = false;
    }
  });
  document.addEventListener("click", async event => {
    const del = event.target.closest("[data-crusade-delete]");
    const toggle = event.target.closest("[data-crusade-toggle]");
    if (!del && !toggle) return;
    try {
      requireAdmin();
      if (del) {
        if (!confirm("Delete this crusade photograph from the public gallery?")) return;
        const {error} = await window.db.from("thoci_content").delete().eq("id",del.dataset.crusadeDelete);
        if (error) throw error;
        const path = del.dataset.path;
        if (path) {
          const removed = await window.db.storage.from(BUCKET).remove([path]);
          if (removed.error) console.warn("Photo record deleted; storage cleanup needs attention:",removed.error);
        }
        notice("Crusade photograph deleted.",true);
      } else {
        const next = toggle.dataset.published !== "true";
        const {error} = await window.db.from("thoci_content").update({published:next,approved:next}).eq("id",toggle.dataset.crusadeToggle);
        if (error) throw error;
        notice(next ? "Photograph published." : "Photograph unpublished.",true);
      }
      await loadAdminList();
    } catch (error) {
      notice("Could not update the gallery: "+(error.message || "Please try again."));
    }
  });
  const init = () => { if (window.isAdmin) void loadAdminList(); };
  window.addEventListener("thoci-admin-ready",init);
  if (window.isAdmin) init();
  window.thociRefreshCrusadePhotoAdmin = loadAdminList;
})();