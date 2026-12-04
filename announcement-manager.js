/* THOCI TV scrolling announcement manager.
   Public visitors can read announcements; only verified THOCI administrators can change them. */
(function () {
  "use strict";
  const byId = id => document.getElementById(id);
  const escapeHtml = value => String(value || "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[ch]));

  function draw(items) {
    const bar = byId("thociAnnouncementBar");
    const track = byId("thociAnnouncementTrack");
    if (!bar || !track) return;
    const active = (Array.isArray(items) ? items : [])
      .filter(item => item && item.active && String(item.message || "").trim());
    if (!active.length) {
      bar.hidden = true;
      track.replaceChildren();
      return;
    }
    const combined = active.map(item => item.message.trim()).join("     •     ");
    const makeGroup = () => {
      const group = document.createElement("div");
      group.className = "thoci-announcement-group";
      const label = document.createElement("span");
      label.className = "thoci-announcement-text";
      label.textContent = combined;
      group.append(label);
      return group;
    };
    track.replaceChildren(makeGroup(), makeGroup());
    track.lastElementChild.setAttribute("aria-hidden", "true");
    bar.hidden = false;
  }

  async function readItems() {
    if (!window.db) return [];
    const { data, error } = await window.db.from("thoci_settings")
      .select("value").eq("key", "announcements").maybeSingle();
    if (error) {
      console.warn("THOCI announcement read failed:", error.message);
      throw error;
    }
    return Array.isArray(data && data.value) ? data.value : [];
  }

  async function verifiedAdmin() {
    if (!window.db) return false;
    const { data, error } = await window.db.rpc("is_thoci_admin");
    return !error && data === true;
  }

  async function refreshPublic() {
    try {
      draw(await readItems());
    } catch (error) {
      // Keep the last successfully displayed announcement during a temporary
      // network or database error instead of hiding the banner.
      console.warn("THOCI public announcement refresh deferred:", error.message);
    }
  }

  function showNotice(message) {
    const node = byId("announcementNotice");
    if (node) {
      node.textContent = message;
      node.classList.add("show");
    }
  }

  function resetEditor() {
    const form = byId("announcementForm");
    if (!form) return;
    form.reset();
    form.elements.id.value = "";
    form.elements.active.checked = true;
    byId("announcementSave").textContent = "Publish announcement";
    byId("announcementCancel").hidden = true;
  }

  async function refreshAdmin() {
    const list = byId("announcementAdminList");
    if (!list) return;
    if (!(await verifiedAdmin())) {
      list.textContent = "Sign in with an authorised THOCI TV administrator account to manage announcements.";
      return;
    }
    let items;
    try {
      items = await readItems();
    } catch (error) {
      list.textContent = "Announcements could not be loaded. Please try again.";
      return;
    }
    if (!items.length) {
      list.innerHTML = '<p class="muted">No announcements have been created yet.</p>';
      return;
    }
    list.innerHTML = items.map((item, index) =>
      '<article class="panel" style="margin:8px 0;padding:14px">' +
      '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><b>' +
      escapeHtml(item.message) + '</b><span class="pill">' +
      (item.active ? "Published" : "Inactive") + '</span></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      '<button class="btn ghost" type="button" data-ann-edit="' + index + '">Edit</button>' +
      '<button class="btn ghost" type="button" data-ann-toggle="' + index + '">' +
      (item.active ? "Deactivate" : "Activate") + '</button>' +
      '<button class="btn ghost" type="button" data-ann-delete="' + index + '">Delete</button>' +
      '</div></article>'
    ).join("");
  }

  async function saveItems(items) {
    if (!(await verifiedAdmin())) {
      throw new Error("Your administrator session is not authorised. Please sign in again.");
    }
    const { error } = await window.db.from("thoci_settings").upsert({
      key: "announcements",
      value: items,
      updated_at: new Date().toISOString()
    }, { onConflict: "key" });
    if (error) throw error;
    draw(items);
    await refreshAdmin();
  }

  function init() {
    const form = byId("announcementForm");
    if (!form) return;

    form.addEventListener("submit", async event => {
      event.preventDefault();
      const button = byId("announcementSave");
      button.disabled = true;
      try {
        const message = form.elements.message.value.trim();
        if (!message) throw new Error("Enter an announcement before publishing.");
        const items = await readItems();
        const id = form.elements.id.value || (window.crypto && crypto.randomUUID
          ? crypto.randomUUID() : "announcement-" + Date.now());
        const item = {
          id,
          message,
          active: form.elements.active.checked,
          updated_at: new Date().toISOString()
        };
        const index = items.findIndex(existing => existing.id === id);
        if (index >= 0) items[index] = item;
        else items.unshift(item);
        await saveItems(items);
        resetEditor();
        showNotice("Announcement saved. The public scrolling banner has been updated.");
      } catch (error) {
        showNotice(error.message || "Could not save the announcement. Please try again.");
      } finally {
        button.disabled = false;
      }
    });

    byId("announcementCancel").addEventListener("click", resetEditor);
    byId("announcementAdminList").addEventListener("click", async event => {
      const edit = event.target.closest("[data-ann-edit]");
      const toggle = event.target.closest("[data-ann-toggle]");
      const remove = event.target.closest("[data-ann-delete]");
      try {
        const items = await readItems();
        if (edit) {
          const item = items[Number(edit.dataset.annEdit)];
          if (!item) return;
          form.elements.id.value = item.id;
          form.elements.message.value = item.message;
          form.elements.active.checked = !!item.active;
          byId("announcementSave").textContent = "Save changes";
          byId("announcementCancel").hidden = false;
          form.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
        if (toggle) {
          const item = items[Number(toggle.dataset.annToggle)];
          if (!item) return;
          item.active = !item.active;
          item.updated_at = new Date().toISOString();
          await saveItems(items);
          showNotice("Announcement status updated.");
        } else if (remove) {
          const item = items[Number(remove.dataset.annDelete)];
          if (!item || !window.confirm("Delete this announcement?")) return;
          await saveItems(items.filter(existing => existing.id !== item.id));
          showNotice("Announcement deleted.");
        }
      } catch (error) {
        showNotice(error.message || "Could not update the announcement.");
      }
    });

    window.addEventListener("thoci-admin-ready", () => { void refreshAdmin(); });
    void refreshPublic();
    // Keep public TVs and browser tabs in sync when an administrator changes
    // an announcement, without touching or reloading any other page content.
    window.setInterval(refreshPublic, 30000);
    window.addEventListener("focus", refreshPublic);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) void refreshPublic();
    });
    if (location.hash === "#admin" && byId("adminPanel") &&
        !byId("adminPanel").classList.contains("hide")) void refreshAdmin();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
  window.addEventListener("storage", () => { void refreshPublic(); });
})();
