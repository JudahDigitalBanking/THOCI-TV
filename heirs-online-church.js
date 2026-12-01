/* HEIRS ONLINE CHURCH — integrated THOCI TV fellowship */
(() => {
  const waitForDb = (n=0) => {
    if (window.db && window.db.auth) return boot();
    if (n < 80) return setTimeout(() => waitForDb(n+1), 250);
    console.warn("Heirs Online Church: Supabase client was not found.");
  };
  const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const $ = (root,sel) => root.querySelector(sel);
  let currentUser=null, currentProfile=null, activeGroup=null, channel=null, groups=[];
  function mount(){
    if(document.getElementById("heirsOnlineChurch")) return document.getElementById("heirsOnlineChurch");
    const nav=document.querySelector("#links");
    if(nav && !nav.querySelector('[href="#heirs-online-church"]')){
      const a=document.createElement("a"); a.href="#heirs-online-church"; a.textContent="Heirs Online Church"; nav.insertBefore(a,nav.querySelector("select"));
    }
    const main=document.querySelector("main") || document.body;
    const section=document.createElement("section");
    section.className="page"; section.id="heirs-online-church";
    section.innerHTML=`
      <div class="heirs-app" id="heirsOnlineChurch">
        <header class="heirs-hero"><div><div class="heirs-kicker">THE HEIRS OF CHRIST INTERNATIONAL</div><h1>HEIRS ONLINE CHURCH</h1><p>One Church. One Family. One Kingdom. Worldwide.</p></div><span class="heirs-globe">✦</span></header>
        <div class="heirs-shell">
          <div class="heirs-intro"><div><span class="heirs-label">GLOBAL CONGREGATION</span><h2>Worship • Fellowship • Prayer • Discipleship</h2><p>Connect with the Heirs family from wherever you are.</p></div><div id="heirsAccount" class="heirs-account"></div></div>
          <div id="heirsAuth" class="heirs-auth">
            <div class="heirs-auth-copy"><h3>Join your online church</h3><p>Create your secure member account or sign in to enter the fellowship, join groups and take part in church life.</p><ul><li>One account for your Heirs Online Church membership</li><li>Global fellowship groups and ministry departments</li><li>Prayer, Bible study and official announcements</li></ul></div>
            <form id="heirsAuthForm" class="heirs-form"><h3 id="heirsAuthTitle">Member sign in</h3><label id="heirsNameWrap" hidden>Full name<input name="name" autocomplete="name" maxlength="100"></label><label>Email address<input name="email" type="email" required autocomplete="email"></label><label>Password<input name="password" type="password" required minlength="8" autocomplete="current-password"></label><button class="heirs-primary" id="heirsAuthSubmit">Sign in</button><button type="button" class="heirs-link" id="heirsAuthToggle">New here? Create an account</button><p class="heirs-feedback" id="heirsAuthFeedback" role="status"></p></form>
          </div>
          <div id="heirsWorkspace" hidden>
            <div class="heirs-tabs"><button class="active" data-heirs-tab="fellowship">Fellowship</button><button data-heirs-tab="services">Church life</button><button data-heirs-tab="profile">My membership</button></div>
            <div id="heirsFellowship" class="heirs-fellowship">
              <aside class="heirs-groups"><div class="heirs-group-heading"><div><b>My fellowship</b><small>Church groups</small></div><button id="heirsRefreshGroups" title="Refresh groups">↻</button></div><div id="heirsGroupList"></div><p class="heirs-small">Join a public group to participate. Private ministry groups are managed by church leaders.</p></aside>
              <section class="heirs-chat"><div class="heirs-chat-head"><div><b id="heirsChatTitle">Choose a group</b><small id="heirsChatMeta">Your global church community</small></div><span class="heirs-secure">● MEMBER SPACE</span></div><div id="heirsMessages" class="heirs-messages"><div class="heirs-empty">Select a fellowship group to view its conversation.</div></div><form id="heirsMessageForm" class="heirs-compose"><input name="message" id="heirsMessageInput" placeholder="Write a message to your fellowship…" maxlength="4000" autocomplete="off" required><button class="heirs-primary" type="submit">Send</button></form><p class="heirs-small" id="heirsChatFeedback" aria-live="polite">Please communicate with kindness and respect.</p></section>
            </div>
            <div id="heirsServices" class="heirs-info-grid" hidden>
              <article><span>📺</span><h3>Worship together</h3><p>Watch THOCI TV broadcasts and join scheduled online services.</p><a href="#live">Open THOCI Live →</a></article>
              <article><span>🙏</span><h3>Prayer & intercession</h3><p>Join the Prayer & Intercession group and share prayer needs with the fellowship.</p><button data-open-group="prayer-and-intercession">Enter prayer group →</button></article>
              <article><span>📖</span><h3>Bible study</h3><p>Grow in Scripture through the Bible Study fellowship.</p><button data-open-group="bible-study">Enter Bible Study →</button></article>
              <article><span>🌍</span><h3>Global branches</h3><p>Connect with local and international Heirs fellowships as branches are established.</p><div id="heirsBranchList" class="heirs-small"></div></article>
              <article><span>📢</span><h3>Official announcements</h3><p>Receive ministry updates from authorized church leaders.</p><button data-open-group="heir-general-announcements">View announcements →</button></article>
              <article><span>🤝</span><h3>Departments</h3><p>Find your fellowship in the ministry departments.</p><div>Women • Men • Youth • Choir • Workers</div></article>
            </div>
            <div id="heirsProfile" class="heirs-profile" hidden><h3>My membership profile</h3><form id="heirsProfileForm" class="heirs-profile-form"><label>Full name<input name="display_name" required maxlength="100"></label><label>Country<input name="country" maxlength="80"></label><label>City<input name="city" maxlength="80"></label><label>Department<input name="department" maxlength="100" placeholder="e.g. Youth, Choir, Prayer"></label><label>Profile photo URL<input name="avatar_url" type="url" placeholder="https://…"></label><button class="heirs-primary">Save profile</button></form><div class="heirs-member-card"><small>HEIRS ONLINE CHURCH</small><b id="heirsMembershipNo">Membership number pending</b><span id="heirsMembershipRole">Member</span></div></div>
          </div>
          <div class="heirs-footnote">HEIRS ONLINE CHURCH is the global online congregation of The Heirs Of Christ International. Please protect your password and never share private information in public groups.</div>
        </div>
      </div>`;
    main.appendChild(section);
    return section;
  }
  async function boot(){
    const root=mount();
    document.addEventListener("click",e=>{
      const a=e.target.closest('a[href="#heirs-online-church"]');
      if(a){e.preventDefault(); if(typeof window.showPage==="function") window.showPage("heirs-online-church"); else {document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id==="heirs-online-church"));location.hash="heirs-online-church";} }
    });
    $("#heirsAuthToggle",root).addEventListener("click",()=>{
      const signup=$("#heirsNameWrap",root), isSignup=signup.hidden;
      signup.hidden=!isSignup; $("#heirsAuthTitle",root).textContent=isSignup?"Create your account":"Member sign in";
      $("#heirsAuthSubmit",root).textContent=isSignup?"Create account":"Sign in";
      $("#heirsAuthToggle",root).textContent=isSignup?"Already a member? Sign in":"New here? Create an account";
      $("#heirsAuthForm",root).dataset.mode=isSignup?"signup":"login";
      $("#heirsAuthForm",root).elements.password.autocomplete=isSignup?"new-password":"current-password";
    });
    $("#heirsAuthForm",root).addEventListener("submit",authSubmit);
    $("#heirsMessageForm",root).addEventListener("submit",sendMessage);
    $("#heirsRefreshGroups",root).addEventListener("click",loadGroups);
    $("#heirsProfileForm",root).addEventListener("submit",saveProfile);
    root.querySelectorAll("[data-heirs-tab]").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.heirsTab,root)));
    root.querySelectorAll("[data-open-group]").forEach(b=>b.addEventListener("click",async()=>{switchTab("fellowship",root);await openGroupBySlug(b.dataset.openGroup);}));
    const {data:{session}}=await window.db.auth.getSession();
    if(session) await enter(session.user);
    window.db.auth.onAuthStateChange((_event,session)=>{if(session) enter(session.user);else leave();});
  }
  async function authSubmit(e){
    e.preventDefault();const f=e.currentTarget,root=document.getElementById("heirsOnlineChurch"),feedback=$("#heirsAuthFeedback",root),btn=$("#heirsAuthSubmit",root);
    const email=f.elements.email.value.trim(),password=f.elements.password.value;btn.disabled=true;feedback.textContent="Please wait…";
    try{
      if(f.dataset.mode==="signup"){
        const name=f.elements.name.value.trim();if(!name)throw new Error("Please enter your full name.");
        const {data,error}=await window.db.auth.signUp({email,password,options:{data:{full_name:name}}});if(error)throw error;
        if(data.session) await enter(data.user); else feedback.textContent="Account created. Check your email for the confirmation link, then sign in.";
      }else{const {data,error}=await window.db.auth.signInWithPassword({email,password});if(error)throw error;await enter(data.user);}
    }catch(err){feedback.textContent=err.message||"Unable to sign in. Please try again.";}finally{btn.disabled=false;}
  }
  async function enter(user){
    currentUser=user;const root=document.getElementById("heirsOnlineChurch");if(!root)return;
    $("#heirsAuth",root).hidden=true;$("#heirsWorkspace",root).hidden=false;
    const {data,error}=await window.db.from("heirs_profiles").select("*").eq("user_id",user.id).maybeSingle();
    if(error){$("#heirsChatFeedback",root).textContent=error.message;return;}
    currentProfile=data;
    $("#heirsAccount",root).innerHTML='<span>Signed in as <b>'+esc(data?.display_name||user.email)+'</b></span><button id="heirsSignOut" class="heirs-link">Sign out</button>';
    $("#heirsSignOut",root).addEventListener("click",()=>window.db.auth.signOut());
    fillProfile(root);await loadGroups();await loadBranches();
    const general=groups.find(g=>g.slug==="heirs-general-assembly");if(general)await openGroup(general);
  }
  function leave(){currentUser=null;currentProfile=null;activeGroup=null;const root=document.getElementById("heirsOnlineChurch");if(!root)return;$("#heirsWorkspace",root).hidden=true;$("#heirsAuth",root).hidden=false;$("#heirsAccount",root).textContent="";}
  function fillProfile(root){const f=$("#heirsProfileForm",root);if(!f||!currentProfile)return;for(const k of ["display_name","country","city","department","avatar_url"])f.elements[k].value=currentProfile[k]||"";$("#heirsMembershipNo",root).textContent=currentProfile.membership_number||"Membership number pending";$("#heirsMembershipRole",root).textContent=(currentProfile.role||"member").replaceAll("_"," ");}
  async function loadGroups(){
    if(!currentUser)return;const root=document.getElementById("heirsOnlineChurch"),list=$("#heirsGroupList",root);
    const {data,error}=await window.db.from("heirs_groups").select("id,name,slug,description,group_type,visibility,is_announcement_only").eq("is_active",true).order("group_type").order("name");
    if(error){list.innerHTML='<p class="heirs-small">'+esc(error.message)+'</p>';return;}
    groups=data||[];const {data:mine}=await window.db.from("heirs_group_members").select("group_id").eq("user_id",currentUser.id);
    const joined=new Set((mine||[]).map(x=>x.group_id));
    list.innerHTML=groups.map(g=>'<div class="heirs-group-row"><button data-group-id="'+g.id+'" class="heirs-group-open '+(activeGroup?.id===g.id?'selected':'')+'"><b>'+esc(g.name)+'</b><small>'+esc(g.description||g.group_type)+'</small></button>'+(joined.has(g.id)?'<span class="heirs-joined">Joined</span>':g.visibility==="public"?'<button class="heirs-join" data-join="'+g.id+'">Join</button>':'<span class="heirs-private">Private</span>')+'</div>').join("");
    list.querySelectorAll("[data-group-id]").forEach(b=>b.addEventListener("click",()=>{const g=groups.find(x=>x.id===b.dataset.groupId);openGroup(g);}));
    list.querySelectorAll("[data-join]").forEach(b=>b.addEventListener("click",async()=>{const {error}=await window.db.from("heirs_group_members").insert({group_id:b.dataset.join,user_id:currentUser.id});if(error)alert(error.message);else{await loadGroups();const g=groups.find(x=>x.id===b.dataset.join);await openGroup(g);}}));
  }
  async function openGroupBySlug(slug){const g=groups.find(x=>x.slug===slug);if(!g)return;const {data:mine}=await window.db.from("heirs_group_members").select("group_id").eq("group_id",g.id).eq("user_id",currentUser.id).maybeSingle();if(!mine&&g.visibility==="public"){await window.db.from("heirs_group_members").insert({group_id:g.id,user_id:currentUser.id});await loadGroups();}await openGroup(g);}
  async function openGroup(g){
    if(!g||!currentUser)return;const root=document.getElementById("heirsOnlineChurch");
    const {data:membership}=await window.db.from("heirs_group_members").select("group_id").eq("group_id",g.id).eq("user_id",currentUser.id).maybeSingle();
    if(!membership){$("#heirsChatFeedback",root).textContent="Join this public group before viewing its messages.";return;}
    activeGroup=g;$("#heirsChatTitle",root).textContent=g.name;$("#heirsChatMeta",root).textContent=g.description||"Heirs Online Church fellowship";
    $("#heirsMessageInput",root).disabled=!!g.is_announcement_only;$("#heirsMessageForm",root).querySelector("button").disabled=!!g.is_announcement_only;
    $("#heirsChatFeedback",root).textContent=g.is_announcement_only?"Official announcements — posting is restricted to authorized leaders.":"Share encouragement, prayer and fellowship with kindness.";
    await loadMessages();if(channel)window.db.removeChannel(channel);
    channel=window.db.channel("heirs-group-"+g.id).on("postgres_changes",{event:"*",schema:"public",table:"heirs_messages",filter:"group_id=eq."+g.id},()=>loadMessages()).subscribe();
    await loadGroups();
  }
  async function loadMessages(){
    if(!activeGroup)return;const root=document.getElementById("heirsOnlineChurch"),box=$("#heirsMessages",root);
    const {data,error}=await window.db.from("heirs_messages").select("id,sender_id,message_type,body,created_at,edited_at,reply_to,heirs_profiles(display_name)").eq("group_id",activeGroup.id).is("deleted_at",null).order("created_at",{ascending:true}).limit(150);
    if(error){box.innerHTML='<div class="heirs-empty">'+esc(error.message)+'</div>';return;}
    const messages=data||[];const ids=messages.map(m=>m.id);let reactions=[];
    if(ids.length){const r=await window.db.from("heirs_message_reactions").select("message_id,user_id,emoji").in("message_id",ids);if(!r.error)reactions=r.data||[];}
    const emojis=["👍","❤️","🙏","🙌"];
    box.innerHTML=messages.map(m=>{
      const mine=reactions.filter(r=>r.message_id===m.id);
      const chips=emojis.map(e=>{const count=mine.filter(r=>r.emoji===e).length;const selected=mine.some(r=>r.emoji===e&&r.user_id===currentUser.id);return '<button class="heirs-reaction '+(selected?"selected":"")+'" data-react-msg="'+m.id+'" data-react-emoji="'+e+'" aria-label="React '+e+'">'+e+(count?" "+count:"")+'</button>';}).join("");
      return '<article class="heirs-message '+(m.sender_id===currentUser.id?'mine':'')+'"><b>'+esc(m.heirs_profiles?.display_name||"Heirs member")+'</b><p>'+esc(m.body||"")+'</p><time>'+new Date(m.created_at).toLocaleString()+(m.edited_at?" · edited":"")+'</time><div class="heirs-reactions">'+chips+'</div></article>';
    }).join("")||'<div class="heirs-empty">No messages yet. Start a kind and encouraging conversation.</div>';
    box.querySelectorAll("[data-react-msg]").forEach(btn=>btn.addEventListener("click",()=>toggleReaction(btn.dataset.reactMsg,btn.dataset.reactEmoji)));
    box.scrollTop=box.scrollHeight;
  }
  async function toggleReaction(messageId,emoji){
    const existing=await window.db.from("heirs_message_reactions").select("message_id").eq("message_id",messageId).eq("user_id",currentUser.id).eq("emoji",emoji).maybeSingle();
    if(existing.error){$("#heirsChatFeedback",document.getElementById("heirsOnlineChurch")).textContent=existing.error.message;return;}
    const result=existing.data?await window.db.from("heirs_message_reactions").delete().eq("message_id",messageId).eq("user_id",currentUser.id).eq("emoji",emoji):await window.db.from("heirs_message_reactions").insert({message_id:messageId,user_id:currentUser.id,emoji});
    if(result.error)$("#heirsChatFeedback",document.getElementById("heirsOnlineChurch")).textContent=result.error.message;else await loadMessages();
  }
  async function sendMessage(e){
    e.preventDefault();if(!activeGroup)return;const root=document.getElementById("heirsOnlineChurch"),input=$("#heirsMessageInput",root),body=input.value.trim();if(!body)return;
    const {error}=await window.db.from("heirs_messages").insert({group_id:activeGroup.id,sender_id:currentUser.id,message_type:"text",body});
    if(error){$("#heirsChatFeedback",root).textContent=error.message;return;}input.value="";await loadMessages();
  }
  async function saveProfile(e){
    e.preventDefault();const root=document.getElementById("heirsOnlineChurch"),f=e.currentTarget,values=Object.fromEntries(["display_name","country","city","department","avatar_url"].map(k=>[k,f.elements[k].value.trim()||null]));
    const {data,error}=await window.db.from("heirs_profiles").update({...values,updated_at:new Date().toISOString()}).eq("user_id",currentUser.id).select("*").single();
    $("#heirsChatFeedback",root).textContent=error?error.message:"Your membership profile has been updated.";if(!error){currentProfile=data;$("#heirsAccount",root).querySelector("b").textContent=data.display_name;fillProfile(root);}
  }
  async function loadBranches(){const root=document.getElementById("heirsOnlineChurch");const {data}=await window.db.from("heirs_branches").select("name,city,country").eq("is_active",true).order("country");$("#heirsBranchList",root).textContent=(data||[]).map(b=>b.name+" — "+[b.city,b.country].filter(Boolean).join(", ")).join(" • ")||"International branches will appear here as they are established.";}
  function switchTab(tab,root){root.querySelectorAll("[data-heirs-tab]").forEach(b=>b.classList.toggle("active",b.dataset.heirsTab===tab));$("#heirsFellowship",root).hidden=tab!=="fellowship";$("#heirsServices",root).hidden=tab!=="services";$("#heirsProfile",root).hidden=tab!=="profile";}
  waitForDb();
})();