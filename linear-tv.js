(()=>{"use strict";
const API="https://jqvwvayrjmwphgpdnrbm.supabase.co/rest/v1/thoci_videos";
const KEY="sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let channels=[],activeChannel=null,index=0,items=[];
function source(url){
 try{const u=new URL(url);if(/\.m4a$|\.mp3$|\.aac$|\.ogg$|\.wav$/i.test(u.pathname))return{kind:"audio",url};if(/\.mp4$|\.webm$|\.m4v$|\.mov$/i.test(u.pathname))return{kind:"video",url};if(u.hostname.includes("youtube.com")||u.hostname==="youtu.be"){let id=u.hostname==="youtu.be"?u.pathname.slice(1):u.searchParams.get("v");if(!id&&u.pathname.includes("/embed/"))id=u.pathname.split("/embed/")[1];return id?{kind:"youtube",id}:null}if(u.hostname.includes("tiktok.com")){const m=u.pathname.match(/video\/(\d+)/);return m?{kind:"tiktok",id:m[1]}:null}return null}catch{return null}
}
function status(msg,bad=false){const el=$("thociChannelStatus");if(el){el.textContent=msg;el.style.background=bad?"#fff0ef":"#eaf5ee";el.style.color=bad?"#9d2424":"#17643a"}}
const CURATED=[
 {id:"cc0-gospel-quiet",title:"Quiet Hallelujah Hour",speaker:"WSOS™ Team • CC0 1.0 • instrumental",media_url:"https://wsos.app/media/music/quiet-hallelujah-hour.m4a",playlist_category:"Free Gospel Music"},
 {id:"cc0-gospel-still",title:"Still Waters Worship",speaker:"WSOS™ Team • CC0 1.0 • instrumental",media_url:"https://wsos.app/media/music/still-waters-worship.m4a",playlist_category:"Free Gospel Music"},
 {id:"cc0-gospel-morning",title:"Morning Choir Rise",speaker:"WSOS™ Team • CC0 1.0 • instrumental",media_url:"https://wsos.app/media/music/morning-choir-rise.m4a",playlist_category:"Free Gospel Music"},
 {id:"cc0-gospel-joy",title:"Joy to the World (Gospel)",speaker:"WSOS™ Team • CC0 1.0 • instrumental",media_url:"https://wsos.app/media/music/joy-to-the-world-gospel.m4a",playlist_category:"Free Gospel Music"},
 {id:"jesusfilm-children",title:"The Story of Jesus for Children",speaker:"Jesus Film Project • 61 minutes • official free video",media_url:"https://www.jesusfilm.org/watch/api/download?downloadId=a25a4c46-c4b1-4cbf-85ab-c62424a0d2db&variantId=ecb19d0e-48bc-47fa-a5e1-86de470afa52&videoSlug=the-story-of-jesus-for-children&filename=02_The-Story-of-Jesus-for-Children_English_eng_360p.mp4",playlist_category:"Children's Bible Films"},
 {id:"bibleproject-genesis",title:"Genesis 1 — BibleProject",speaker:"BibleProject • official video • 7:43",media_url:"https://stream.mux.com/KIXyrg7FpKKo4u02SQIHkrcEHSSlfUb53GikjdU6wEMQ/high.mp4",playlist_category:"Bible Documentaries & Studies"},
 {id:"bibleproject-commandment",title:"The 10th Commandment — BibleProject",speaker:"BibleProject • official video • 3:01",media_url:"https://stream.mux.com/Ol2q2DZPm5SfBW02XSdULNbzxfEAzGQK4hDKckepQG7Y/high.mp4",playlist_category:"Bible Documentaries & Studies"}
];
function buildChannels(rows){
 const map=new Map();
 rows.concat(CURATED).forEach(v=>{const cat=(v.playlist_category||"THOCI General").trim();if(!map.has(cat))map.set(cat,[]);map.get(cat).push(v)});
 channels=[...map.entries()].map(([name,videos])=>({name,videos})).sort((a,b)=>a.name.localeCompare(b.name));
 const tabs=$("thociChannelTabs"),cards=$("thociChannelCards");
 tabs.innerHTML=channels.map((c,i)=>'<button type="button" class="btn '+(i===0?"blue":"ghost")+'" data-channel="'+i+'" style="white-space:nowrap">'+esc(c.name)+'</button>').join("");
 cards.innerHTML=channels.map((c,i)=>'<article class="card"><div class="thumb"><span>▶ THOCI TV</span></div><div class="card-body"><small>CHANNEL '+String(i+1).padStart(2,"0")+'</small><h3>'+esc(c.name)+'</h3><p>'+c.videos.length+' programmes in this playlist</p><button class="btn blue" type="button" data-channel="'+i+'">Watch channel →</button></div></article>').join("");
 tabs.querySelectorAll("[data-channel]").forEach(b=>b.addEventListener("click",()=>selectChannel(Number(b.dataset.channel))));
 cards.querySelectorAll("[data-channel]").forEach(b=>b.addEventListener("click",()=>{selectChannel(Number(b.dataset.channel));location.hash="#channels"}));
 if(channels.length)selectChannel(0);else status("No published videos are available yet. Upload and publish MP4 or supported YouTube/TikTok programmes in the THOCI TV dashboard.");
}
function paintQueue(){
 const q=$("thociChannelQueue");if(!q)return;
 q.innerHTML=items.map((v,i)=>'<div style="padding:10px 0;border-bottom:1px solid #e5e7eb;'+(i===index?"font-weight:900;color:#9a701c":"")+'"><button type="button" data-play-index="'+i+'" style="border:0;background:none;text-align:left;padding:0;color:inherit;width:100%"><small>'+(i===index?"▶ NOW PLAYING":i===index+1?"UP NEXT":"PROGRAMME "+(i+1))+'</small><br>'+esc(v.title)+'</button></div>').join("")||'<p class="empty">This channel has no programmes.</p>';
 q.querySelectorAll("[data-play-index]").forEach(b=>b.addEventListener("click",()=>play(Number(b.dataset.playIndex))));
}
function updateHeader(v){
 $("thociNowChannel").textContent=activeChannel?.name||"THOCI TV";
 $("thociNowTitle").textContent=v?.title||"No programme selected";
 $("thociNowPresenter").textContent=v?.speaker||"";
}
function play(i){
 if(!items.length)return;index=(i+items.length)%items.length;
 const v=items[index],s=source(v.media_url),box=$("thociLinearPlayer");if(!box)return;
 updateHeader(v);paintQueue();
 if(!s){box.innerHTML='<div style="padding:25px;text-align:center;color:white"><h3>Programme source unavailable</h3><p>This video URL is not a supported TV playback source.</p><button class="btn" id="thociSkipUnsupported">Next programme</button></div>'; $("thociSkipUnsupported").onclick=()=>play(index+1);return}
 if(s.kind==="audio"){
   box.innerHTML='<div style="height:100%;min-height:240px;display:grid;place-items:center;text-align:center;padding:28px;background:radial-gradient(circle,#214d8b,#071735);color:white"><div><div style="font-size:54px">♫</div><h2 style="font:30px Georgia;margin:12px 0">THOCI Gospel Music</h2><p>'+esc(v.title)+'</p><audio id="thociLinearAudio" controls autoplay style="width:min(100%,520px)" src="'+esc(s.url)+'"></audio><p style="font-size:12px;opacity:.8">Free CC0 instrumental • WSOS™</p></div></div>';
   const ado=$("thociLinearAudio");ado.addEventListener("ended",()=>play(index+1));ado.addEventListener("error",()=>status("This audio track could not be loaded. Moving to the next track.",true));ado.play().catch(()=>status("Tap Play to start the gospel music; your browser may block autoplay."));
 }else if(s.kind==="video"){
   box.innerHTML='<video id="thociLinearVideo" controls autoplay playsinline style="width:100%;height:100%;object-fit:contain;background:#000" src="'+esc(s.url)+'"></video>';
   const vdo=$("thociLinearVideo");vdo.muted=true;vdo.addEventListener("ended",()=>play(index+1));vdo.addEventListener("error",()=>status("A programme could not be played. Moving to the next item.",true));vdo.play().catch(()=>status("Tap Play on the programme player. Some browsers block autoplay until you interact."));
 }else if(s.kind==="youtube"){
   box.innerHTML='<iframe title="'+esc(v.title)+'" src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(s.id)+'?autoplay=1&mute=1&playsinline=1&rel=0" style="width:100%;height:100%;border:0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
   status("Playing YouTube programme. Use Next to continue to the next item; external embeds may not report their end time.");
 }else{
   box.innerHTML='<iframe title="'+esc(v.title)+'" src="https://www.tiktok.com/player/v1/'+encodeURIComponent(s.id)+'?autoplay=1" style="width:100%;height:100%;border:0" allow="autoplay; fullscreen" allowfullscreen></iframe>';
   status("Playing TikTok programme. Use Next to continue; TikTok controls playback within its player.");
 }
 status("Now playing: "+v.title);
}
function selectChannel(i){
 activeChannel=channels[i];if(!activeChannel)return;items=activeChannel.videos.slice();index=0;
 $("thociChannelTabs").querySelectorAll("[data-channel]").forEach((b,n)=>{b.classList.toggle("blue",n===i);b.classList.toggle("ghost",n!==i)});
 play(0);
}
$("thociChannelPrev")?.addEventListener("click",()=>play(index-1));
$("thociChannelNext")?.addEventListener("click",()=>play(index+1));
async function init(){
 try{
 const res=await fetch(API+"?select=id,title,speaker,media_url,created_at,published,playlist_category&published=eq.true&order=created_at.asc&limit=200",{headers:{apikey:KEY,Accept:"application/json"}});
 if(!res.ok)throw new Error("Playlist request failed ("+res.status+")");
 const rows=await res.json();
 const usable=rows.filter(v=>source(v.media_url));
 buildChannels(usable);
 status("Loaded "+(usable.length+CURATED.length)+" programmes including free CC0 gospel music, BibleProject studies and a children’s Bible film. Choose a channel and press Play if your device blocks autoplay.");
 }catch(e){console.error("THOCI linear TV:",e);status("TV channels could not load. Please refresh or contact the THOCI TV administrator.",true)}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
