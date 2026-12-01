(() => {
const $=id=>document.getElementById(id),T="thoci_tv_schedule",Z="Africa/Lagos";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const label=v=>new Date(v).toLocaleString("en-NG",{timeZone:Z,weekday:"short",day:"numeric",month:"short",hour:"numeric",minute:"2-digit",hour12:true})+" WAT";
const toInput=v=>{const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:Z,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(v)).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute;};
const fromInput=v=>new Date(v+":00+01:00").toISOString();
async function guide(){
const now=new Date(),{data,error}=await db.from(T).select("id,title,description,presenter,category,media_url,starts_at,ends_at").eq("is_published",true).gte("ends_at",now.toISOString()).lte("starts_at",new Date(Date.now()+14*86400000).toISOString()).order("starts_at").limit(100);
if(error){if($("thociTvNowNext"))$("thociTvNowNext").textContent="TV guide temporarily unavailable.";return;}
const rows=data||[],on=rows.find(x=>new Date(x.starts_at)<=now&&new Date(x.ends_at)>now),next=rows.find(x=>new Date(x.starts_at)>now);
if($("thociTvNowNext"))$("thociTvNowNext").innerHTML='<div class="grid"><article class="card"><div class="card-body"><small>NOW ON THOCI TV</small><h3>'+esc(on?.title||"No scheduled programme right now")+'</h3><p>'+esc(on?.presenter||"THOCI TV")+'</p><b>'+(on?label(on.starts_at)+" – "+label(on.ends_at):"Continuous channel playlist available")+'</b>'+(on?.media_url?'<p><a href="'+esc(on.media_url)+'" target="_blank" rel="noopener">Watch programme source →</a></p>':'')+'</div></article><article class="card"><div class="card-body"><small>COMING UP NEXT</small><h3>'+esc(next?.title||"More programmes coming soon")+'</h3><p>'+esc(next?.presenter||"THOCI TV")+'</p><b>'+(next?label(next.starts_at):"Check back soon")+'</b></div></article></div>';
if($("thociTvGuide"))$("thociTvGuide").innerHTML=rows.length?rows.map(x=>'<article class="card"><div class="card-body"><small>'+esc(x.category)+' • '+esc(label(x.starts_at))+'</small><h3>'+esc(x.title)+'</h3><p>'+esc(x.description||"")+'</p><b>'+esc(x.presenter||"THOCI TV")+'</b><p>Ends: '+esc(label(x.ends_at))+'</p></div></article>').join(""):'<p class="muted">No special broadcasts scheduled yet. The weekly ministry timetable remains above.</p>';
}
function msg(s){if($("thociTvScheduleNotice"))$("thociTvScheduleNotice").textContent=s;}
function clear(){const f=$("thociTvScheduleForm");if(!f)return;f.reset();f.elements.id.value="";f.elements.is_published.checked=true;$("thociTvScheduleSave").textContent="Save programme";}
async function adminList(){
if(typeof isAdmin==="undefined"||!isAdmin)return;const h=$("thociTvScheduleAdminList");if(!h)return;
const {data,error}=await db.from(T).select("*").order("starts_at").limit(200);
if(error){h.textContent="Could not load schedule: "+error.message;return;}
h.innerHTML=(data||[]).map(x=>'<div class="item"><b>'+esc(x.title)+'</b><br><small>'+esc(label(x.starts_at))+' – '+esc(label(x.ends_at))+' • '+(x.is_published?"Published":"Draft")+'</small><p><button data-tv-edit="'+x.id+'">Edit</button> <button data-tv-pub="'+x.id+'" data-state="'+x.is_published+'">'+(x.is_published?"Unpublish":"Publish")+'</button> <button data-tv-del="'+x.id+'">Delete</button></p></div>').join("")||"No programmes scheduled.";
}
window.thociTvScheduleAdminRefresh=adminList;
function init(){
guide();setInterval(guide,60000);window.addEventListener("hashchange",()=>{if(["#programmes","#live"].includes(location.hash))guide();});
const f=$("thociTvScheduleForm");
f?.addEventListener("submit",async e=>{
e.preventDefault();if(typeof isAdmin==="undefined"||!isAdmin){msg("Administrator access required.");return;}
const d=Object.fromEntries(new FormData(f)),start=fromInput(d.starts_at),end=fromInput(d.ends_at);if(new Date(end)<=new Date(start)){msg("End time must be after start time.");return;}
const row={title:d.title.trim(),presenter:d.presenter||"",category:d.category||"Ministry Programme",description:d.description||"",media_url:d.media_url?.trim()||null,starts_at:start,ends_at:end,is_published:f.elements.is_published.checked};
const b=$("thociTvScheduleSave");b.disabled=true;b.textContent="Saving…";
try{const r=d.id?await db.from(T).update(row).eq("id",d.id):await db.from(T).insert({...row,created_by:currentUser?.id});if(r.error)throw r.error;clear();msg("Programme saved.");await adminList();await guide();}catch(err){msg("Save failed: "+err.message);}finally{b.disabled=false;b.textContent="Save programme";}
});
$("thociTvScheduleCancel")?.addEventListener("click",clear);$("thociTvScheduleRefresh")?.addEventListener("click",adminList);
$("thociTvScheduleAdminList")?.addEventListener("click",async e=>{
const edit=e.target.closest("[data-tv-edit]"),pub=e.target.closest("[data-tv-pub]"),del=e.target.closest("[data-tv-del]");
if(edit){const {data,error}=await db.from(T).select("*").eq("id",edit.dataset.tvEdit).single();if(error){msg(error.message);return;}for(const k of ["id","title","presenter","category","description","media_url"])f.elements[k].value=data[k]||"";f.elements.starts_at.value=toInput(data.starts_at);f.elements.ends_at.value=toInput(data.ends_at);f.elements.is_published.checked=data.is_published;$("thociTvScheduleSave").textContent="Update programme";f.scrollIntoView({behavior:"smooth",block:"center"});}
else if(pub){const {error}=await db.from(T).update({is_published:pub.dataset.state!=="true"}).eq("id",pub.dataset.tvPub);if(error)msg(error.message);else{await adminList();await guide();}}
else if(del){if(!confirm("Delete this scheduled programme?"))return;const {error}=await db.from(T).delete().eq("id",del.dataset.tvDel);if(error)msg(error.message);else{msg("Programme deleted.");await adminList();await guide();}}
});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();