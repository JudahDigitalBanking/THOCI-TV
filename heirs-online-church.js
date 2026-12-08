/* HEIRS ONLINE CHURCH — integrated THOCI TV fellowship */
(() => {
  const showConnectionError = message => {
    const root=mount();
    const feedback=$("#heirsAuthFeedback",root);
    const submit=$("#heirsAuthSubmit",root);
    if(feedback) feedback.textContent=message;
    if(submit) submit.disabled=false;
  };
  const waitForDb = (n=0) => {
    if (window.db && window.db.auth) {
      boot().catch(err => {
        console.error("Heirs Online Church initialization failed:",err);
        showConnectionError("The church account service could not finish loading. Please refresh the page and try again.");
      });
      return;
    }
    if (n < 80) return setTimeout(() => waitForDb(n+1), 250);
    console.warn("Heirs Online Church: Supabase client was not found.");
    showConnectionError("The secure account connection is unavailable. Check your internet connection, then refresh THOCI TV.");
  };
  const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const $ = (sel,root=document) => root.querySelector(sel);
  let currentUser=null, currentProfile=null, activeGroup=null, channel=null, groups=[], activeConversation=null, dmChannel=null, mediaRecorder=null, recordedChunks=[], replyToMessageId=null, callChannel=null, incomingCallId=null;
  function mount(){
    if(document.getElementById("heirsOnlineChurch")) return document.getElementById("heirsOnlineChurch");
    const nav=document.querySelector("#links");
    if(nav && !nav.querySelector('[href="#heirs-online-church"]')){
      const a=document.createElement("a"); a.href="#heirs-online-church"; a.textContent="Heirs Online Church"; nav.insertBefore(a,nav.querySelector("select"));
    }
    const main=document.querySelector("#public") || document.querySelector("main") || document.body;
    const section=document.createElement("section");
    section.className="page"; section.id="heirs-online-church";
    section.innerHTML=`
      <div class="heirs-app" id="heirsOnlineChurch">
        <header class="heirs-hero"><div><div class="heirs-kicker">THE HEIRS OF CHRIST INTERNATIONAL</div><h1>HEIRS ONLINE CHURCH</h1><p>One Church. One Family. One Kingdom. Worldwide.</p></div><span class="heirs-globe">✦</span></header>
        <div class="heirs-shell">
          <div class="heirs-intro"><div><span class="heirs-label">GLOBAL CONGREGATION</span><h2>Worship • Fellowship • Prayer • Discipleship</h2><p>Connect with the Heirs family from wherever you are.</p><div class="heirs-free-membership" role="note"><strong>FREE FOR EVERY MEMBER</strong><span>Church membership, group and private chats, voice notes, media sharing, Global Online Church, prayer, fellowship, and audio/video calls are free. Only separately booked one-on-one consultation sessions may require payment. Any consultation fee must be displayed and accepted before booking.</span></div></div><div id="heirsAccount" class="heirs-account"></div></div>
          <div id="heirsAuth" class="heirs-auth">
            <div class="heirs-auth-copy"><h3>Join your online church</h3><p>Create your secure member account or sign in to enter the fellowship, join groups and take part in church life.</p><ul><li>One account for your Heirs Online Church membership</li><li>Global fellowship groups and ministry departments</li><li>Prayer, Bible study and official announcements</li></ul></div>
            <form id="heirsAuthForm" class="heirs-form"><h3 id="heirsAuthTitle">Member sign in</h3><label id="heirsNameWrap" hidden>Full name<input name="name" autocomplete="name" maxlength="100"></label><label>Email address<input name="email" type="email" required autocomplete="email"></label><label>Password<input name="password" type="password" required minlength="8" autocomplete="current-password"></label><button class="heirs-primary" id="heirsAuthSubmit">Sign in</button><button type="button" class="heirs-link" id="heirsAuthToggle">New here? Create an account</button><p class="heirs-feedback" id="heirsAuthFeedback" role="status"></p></form>
          </div>
          <div id="heirsWorkspace" hidden>
            <div class="heirs-tabs"><button class="active" data-heirs-tab="fellowship">Fellowship</button><button data-heirs-tab="messages">Private messages</button><button data-heirs-tab="members">Member directory</button><button data-heirs-tab="services">Church life</button><button data-heirs-tab="attendance">Attendance</button><button data-heirs-tab="admin" id="heirsAdminTab" hidden>Leadership</button><button data-heirs-tab="profile">My membership</button></div>
            <div id="heirsFellowship" class="heirs-fellowship group-list-only">
              <aside class="heirs-groups" id="heirsGroupsPanel"><div class="heirs-group-heading"><div><b>My fellowship</b><small>Church groups</small></div><button id="heirsRefreshGroups" title="Refresh groups">↻</button></div><form id="heirsCreateGroup" class="heirs-create-group" hidden><input name="name" placeholder="New group name" required maxlength="80"><input name="description" placeholder="Group purpose" maxlength="180"><select name="group_type"><option value="department">Department</option><option value="prayer">Prayer</option><option value="ministry">Ministry</option><option value="branch">Branch</option><option value="general">General</option></select><select name="visibility"><option value="public">Public</option><option value="private">Private</option><option value="invite_only">Invite only</option></select><button class="heirs-primary">Create group</button><small id="heirsCreateGroupFeedback"></small></form><section class="heirs-global-church-card"><div class="heirs-global-leader"><div class="heirs-global-leader-photo" id="heirsGlobalLeaderPhoto">✦</div><div><span class="heirs-global-kicker">WORLDWIDE CONGREGATION</span><h3>🌍 GLOBAL ONLINE CHURCH</h3><b id="heirsGlobalLeaderName">Apostle Professor Judah One</b><small>Heir General • Setman & General Overseer</small><p>Join the worldwide congregation for teaching, prayer, ministration and fellowship. This is separate from local and international branches.</p></div></div><button type="button" id="heirsOpenGlobalChurch" class="heirs-primary">Enter Global Online Church →</button></section><h3 class="heirs-groups-subtitle">Branches & Other Fellowship Groups</h3><div id="heirsGroupList"></div><p class="heirs-small">Join a public group to participate. Only authorized church leaders can create new groups.</p></aside>
              <section class="heirs-chat" id="heirsGroupRoom" hidden><div class="heirs-chat-head"><div class="heirs-room-title"><button type="button" id="heirsBackToGroups" class="heirs-back-groups">← All groups</button><b id="heirsChatTitle">Choose a group</b><small id="heirsChatMeta">Your global church community</small></div><span class="heirs-secure">● MEMBER SPACE</span><div class="heirs-call-actions"><button type="button" id="heirsGroupAudioCall">☎ Audio</button><button type="button" id="heirsGroupVideoCall">▣ Video</button></div></div><div id="heirsMessages" class="heirs-messages"><div class="heirs-empty">Select a fellowship group to view its conversation.</div></div><form id="heirsMessageForm" class="heirs-compose"><input name="message" id="heirsMessageInput" placeholder="Write a message to your fellowship…" maxlength="4000" autocomplete="off"><label class="heirs-file-label" title="Attach image, audio or document">＋<input id="heirsGroupFile" type="file" accept="image/jpeg,image/png,image/webp,audio/webm,audio/ogg,audio/mpeg,video/mp4,application/pdf" hidden></label><button class="heirs-primary" type="submit">Send</button></form><div class="heirs-tools"><button type="button" id="heirsRecordVoice">🎙 Record voice note</button><span id="heirsVoiceStatus" aria-live="polite"></span></div><p class="heirs-small" id="heirsChatFeedback" aria-live="polite">Please communicate with kindness and respect.</p></section>
            </div>
            <div id="heirsServices" class="heirs-info-grid" hidden>
              <article><span>📺</span><h3>Worship together</h3><p>Watch THOCI TV broadcasts and join scheduled online services.</p><a href="#live">Open THOCI Live →</a></article>
              <article><span>🙏</span><h3>Prayer & intercession</h3><p>Join the Prayer & Intercession group and share prayer needs with the fellowship.</p><button data-open-group="prayer-and-intercession">Enter prayer group →</button></article>
              <article><span>📖</span><h3>Bible study</h3><p>Grow in Scripture through the Bible Study fellowship.</p><button data-open-group="bible-study">Enter Bible Study →</button></article>
              <article><span>🌍</span><h3>Global branches</h3><p>Connect with local and international Heirs fellowships as branches are established.</p><div id="heirsBranchList" class="heirs-small"></div></article>
              <article><span>📢</span><h3>Official announcements</h3><p>Receive ministry updates from authorized church leaders.</p><button data-open-group="heir-general-announcements">View announcements →</button></article>
              <article><span>🤝</span><h3>Departments</h3><p>Find your fellowship in the ministry departments.</p><div>Women • Men • Youth • Choir • Workers</div></article>
            </div>
            
            <div id="heirsMembers" class="heirs-panel" hidden><div class="heirs-panel-head"><div><h3>Heirs member directory</h3><p>Find members and start a private conversation.</p></div><input id="heirsMemberSearch" type="search" placeholder="Search name, city, country or department"></div><div id="heirsMemberList" class="heirs-member-grid"></div></div>
            <div id="heirsPrivateMessages" class="heirs-panel" hidden><div class="heirs-panel-head"><div><h3>Private messages</h3><p>One-to-one member conversations.</p></div><button id="heirsRefreshDM" type="button">Refresh</button></div><div class="heirs-dm-layout"><aside id="heirsConversationList" class="heirs-conversation-list">Select a member from the directory to start a conversation.</aside><section class="heirs-dm-chat"><div class="heirs-dm-top"><div id="heirsDMTitle" class="heirs-chat-head">Choose a conversation</div><div class="heirs-call-actions"><button type="button" id="heirsDMAudioCall">☎ Audio</button><button type="button" id="heirsDMVideoCall">▣ Video</button></div></div><div id="heirsDMMessages" class="heirs-messages"></div><form id="heirsDMForm" class="heirs-compose"><input id="heirsDMInput" name="message" placeholder="Write a private message…" maxlength="4000" autocomplete="off"><label class="heirs-file-label" title="Attach a file">＋<input id="heirsDMFile" type="file" accept="image/jpeg,image/png,image/webp,audio/webm,audio/ogg,audio/mpeg,video/mp4,application/pdf" hidden></label><button class="heirs-primary" type="submit">Send</button></form><p id="heirsDMFeedback" class="heirs-small" aria-live="polite"></p></section></div></div>
            <div id="heirsAttendance" class="heirs-panel" hidden><div class="heirs-panel-head"><div><h3>Church attendance</h3><p>Check in to online services and fellowship events.</p></div></div><div id="heirsAttendanceList"></div><form id="heirsAttendanceCreate" class="heirs-inline-form" hidden><input name="title" placeholder="Service or event title" required><select name="event_type"><option value="service">Service</option><option value="prayer">Prayer meeting</option><option value="conference">Conference</option><option value="bible_study">Bible study</option></select><input name="starts_at" type="datetime-local" required><input name="location" placeholder="Location or Online"><input name="meeting_url" type="url" placeholder="Meeting link (optional)"><button class="heirs-primary">Create attendance event</button></form><p id="heirsAttendanceFeedback" class="heirs-small"></p></div>
            <div id="heirsAdmin" class="heirs-panel" hidden><div class="heirs-panel-head"><div><h3>Leadership & Appointments</h3><p>Appoint members to offices in the THOCI Apostolic–Episcopal Government.</p></div><button id="heirsAdminRefresh" type="button">Refresh</button></div><div id="heirsAdminStats" class="heirs-stats"></div><section id="heirsAppointmentManager" class="heirs-appointment-manager" hidden><h3>Appoint a leader</h3><p>Appointments are made by the Setman / General Overseer. Group creation access is granted separately for each appointment.</p><form id="heirsAppointmentForm" class="heirs-appointment-form"><label>Member account<select name="target_user" id="heirsAppointmentMember" required><option value="">Choose a registered member</option></select></label><label>Office / designation<input name="office_title" list="heirsOfficeSuggestions" placeholder="e.g. National Overseer" required maxlength="120"><datalist id="heirsOfficeSuggestions"><option value="Deputy General Overseer"><option value="International Apostolic Council Chair"><option value="International Episcopal Council Presiding Bishop"><option value="Continental Overseer"><option value="National Overseer"><option value="Regional Bishop"><option value="District Overseer"><option value="Area Superintendent"><option value="Branch Pastor"><option value="Assistant Pastor"><option value="International Administrative Secretary"><option value="Director of Finance"><option value="Director of Missions"><option value="Director of Pastoral Affairs"><option value="Director of Education"><option value="Director of Media & Communications"><option value="Director of Humanitarian Affairs"><option value="Director of Church Development"><option value="Apostle"><option value="Prophet"><option value="Evangelist"><option value="Pastor"><option value="Teacher"></datalist></label><label>Government level<select name="hierarchy_level"><option>International</option><option>Continental</option><option>National</option><option>Regional / State</option><option>District / Zonal</option><option>Area</option><option>Branch / Local Assembly</option><option>Department / Council</option></select></label><label>Jurisdiction / council / territory<input name="jurisdiction" maxlength="120" placeholder="e.g. Nigeria, West Africa, Episcopal Council"></label><label class="heirs-appointment-permission"><input type="checkbox" name="can_create_groups" value="true"> Allow this appointed leader to create fellowship groups</label><button class="heirs-primary" type="submit">Confirm appointment</button><p id="heirsAppointmentFeedback" class="heirs-feedback" role="status"></p></form><h3>Current appointments</h3><div id="heirsAppointmentsList"></div></section><div id="heirsAdminMembers"></div></div>
<div id="heirsProfile" class="heirs-profile" hidden><h3>My membership profile</h3><form id="heirsProfileForm" class="heirs-profile-form"><div class="heirs-profile-photo"><div id="heirsProfileAvatar" class="heirs-profile-avatar">✦</div><label>Profile picture<input id="heirsAvatarFile" name="avatar_file" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></label><small>Choose a clear photo (JPG, PNG, WEBP or GIF; maximum 5 MB).</small></div><label>Full name<input name="display_name" required maxlength="100"></label><label>Country<input name="country" maxlength="80"></label><label>City<input name="city" maxlength="80"></label><label>Department<input name="department" maxlength="100" placeholder="e.g. Youth, Choir, Prayer"></label><input name="avatar_url" type="hidden"><button class="heirs-primary" type="submit">Save profile</button><p id="heirsProfileFeedback" class="heirs-feedback" role="status"></p></form><div class="heirs-member-card"><small>HEIRS ONLINE CHURCH</small><b id="heirsMembershipNo">Membership number pending</b><span id="heirsMembershipRole">Member</span></div></div>
          </div>
          <div class="heirs-footnote"><strong>PAYMENT POLICY:</strong> Heirs Online Church membership and community features are free. This includes group chats, private member-to-member messages, voice notes, media sharing, prayer groups, church services, and audio/video fellowship calls. The only THOCI service that may be paid is a separately booked one-on-one consultation session. Its fee must be shown clearly and accepted before booking. Private messages between members are not paid consultations. Standard mobile-data charges from your network provider may still apply. HEIRS ONLINE CHURCH is the global online congregation of The Heirs Of Christ International. Please protect your password and never share private information in public groups.</div>
        </div>
      </div>`;
    main.appendChild(section);
    return section;
  }
  async function boot(){
    const root=mount();
    function showChurchPage(){
      const page=document.getElementById("heirs-online-church");
      const publicRoot=document.getElementById("public");
      if(publicRoot){publicRoot.classList.remove("hide");publicRoot.style.removeProperty("display");}
      document.getElementById("admin")?.classList.remove("active");
      document.querySelectorAll("#public .page").forEach(p=>p.classList.toggle("active",p.id==="heirs-online-church"));
      if(page){page.hidden=false;page.style.setProperty("display","block","important");}
      if(location.hash!=="#heirs-online-church")history.replaceState(null,"",location.pathname+location.search+"#heirs-online-church");
      window.scrollTo(0,0);
    }
    const authForm=$("#heirsAuthForm",root), authToggle=$("#heirsAuthToggle",root), nameWrap=$("#heirsNameWrap",root);
    authForm.dataset.mode="login";
    nameWrap.hidden=true; nameWrap.style.removeProperty("display");
    const toggleSignup=(force)=>{
      const isSignup=typeof force==="boolean"?force:authForm.dataset.mode!=="signup";
      authForm.dataset.mode=isSignup?"signup":"login";
      if(isSignup){nameWrap.hidden=false;nameWrap.style.setProperty("display","grid","important");}
      else{nameWrap.hidden=true;nameWrap.style.removeProperty("display");}
      authForm.elements.namedItem("name").required=isSignup;
      $("#heirsAuthTitle",root).textContent=isSignup?"Create your account":"Member sign in";
      $("#heirsAuthSubmit",root).textContent=isSignup?"Create account":"Sign in";
      authToggle.textContent=isSignup?"Already a member? Sign in":"JOIN HEIRS ONLINE CHURCH";
      authForm.elements.namedItem("password").autocomplete=isSignup?"new-password":"current-password";
      feedbackClear();
    };
    const feedbackClear=()=>{const m=$("#heirsAuthFeedback",root);if(m)m.textContent="";};
    // Register after the form controls exist. Capture clicks before the app's two
    // legacy hash routers, then explicitly activate the dynamically mounted page.
    document.addEventListener("click",e=>{
      const a=e.target.closest && e.target.closest('a[href="#heirs-online-church"]');
      if(!a)return;
      e.preventDefault();
      showChurchPage();
      toggleSignup(true);
      if(typeof window.thociNavigate==="function")window.thociNavigate();
      showChurchPage();
    },true);
    window.addEventListener("hashchange",()=>{
      if(location.hash==="#heirs-online-church"){
        showChurchPage();
        if(authForm.dataset.mode!=="signup")toggleSignup(true);
      }
    });
    if(location.hash==="#heirs-online-church"){
      showChurchPage();
      toggleSignup(true);
    }
    authToggle.type="button";
    authToggle.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();toggleSignup();});
    root.querySelectorAll("[data-heirs-signup]").forEach(b=>b.addEventListener("click",e=>{e.preventDefault();toggleSignup(true);showChurchPage();}));
    window.addEventListener("hashchange",()=>{if(location.hash==="#heirs-online-church")showChurchPage();});
    $("#heirsAuthForm",root).addEventListener("submit",authSubmit);
    $("#heirsMessageForm",root).addEventListener("submit",sendMessage);
    $("#heirsGroupFile",root).addEventListener("change",e=>sendGroupAttachment(e.target.files[0]));
    $("#heirsRecordVoice",root).addEventListener("click",toggleVoiceRecording);
    $("#heirsMemberSearch",root).addEventListener("input",loadMembers);
    $("#heirsRefreshDM",root).addEventListener("click",loadConversations);
    $("#heirsDMForm",root).addEventListener("submit",sendDirectMessage);
    $("#heirsDMFile",root).addEventListener("change",e=>sendDirectAttachment(e.target.files[0]));
    $("#heirsAttendanceCreate",root).addEventListener("submit",createAttendanceEvent);
    $("#heirsAdminRefresh",root).addEventListener("click",loadAdminDashboard);
    $("#heirsAppointmentForm",root).addEventListener("submit",appointLeader);
    $("#heirsRefreshGroups",root).addEventListener("click",loadGroups);
    $("#heirsCreateGroup",root).addEventListener("submit",createGroup);
    $("#heirsGroupAudioCall",root).addEventListener("click",()=>startHeirsCall("audio","group"));
    $("#heirsGroupVideoCall",root).addEventListener("click",()=>startHeirsCall("video","group"));
    $("#heirsDMAudioCall",root).addEventListener("click",()=>startHeirsCall("audio","direct"));
    $("#heirsDMVideoCall",root).addEventListener("click",()=>startHeirsCall("video","direct"));
    $("#heirsProfileForm",root).addEventListener("submit",saveProfile);
    $("#heirsAvatarFile",root).addEventListener("change",previewProfilePhoto);
    $("#heirsBackToGroups",root).addEventListener("click",showGroupList);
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
    fillProfile(root);$("#heirsCreateGroup",root).hidden=!["admin","general_overseer","pastor"].includes(data?.role);$("#heirsAdminTab",root).hidden=!["admin","general_overseer","pastor"].includes(data?.role);$("#heirsAttendanceCreate",root).hidden=!["admin","general_overseer","pastor"].includes(data?.role);await loadGroups();await loadBranches();await loadMembers();await loadConversations();await loadNotifications();await loadAttendance();if(["admin","general_overseer","pastor"].includes(data?.role))await loadAdminDashboard();subscribeToIncomingCalls();
    const globalChurch=groups.find(g=>g.slug==="global-online-church");const general=groups.find(g=>g.slug==="heirs-general-assembly");if(globalChurch)await openGroup(globalChurch);else if(general)await openGroup(general);
  }
  function leave(){if(dmChannel)window.db.removeChannel(dmChannel);if(channel)window.db.removeChannel(channel);if(callChannel)window.db.removeChannel(callChannel);callChannel=null;document.getElementById("heirsIncomingCall")?.remove();incomingCallId=null;currentUser=null;currentProfile=null;activeGroup=null;activeConversation=null;const root=document.getElementById("heirsOnlineChurch");if(!root)return;$("#heirsWorkspace",root).hidden=true;$("#heirsAuth",root).hidden=false;$("#heirsAccount",root).textContent="";}
  function fillProfile(root){const f=$("#heirsProfileForm",root);if(!f||!currentProfile)return;for(const k of ["display_name","country","city","department","avatar_url"])f.elements[k].value=currentProfile[k]||"";$("#heirsMembershipNo",root).textContent=currentProfile.membership_number||"Membership number pending";$("#heirsMembershipRole",root).textContent=(currentProfile.role||"member").replaceAll("_"," ");renderProfileAvatar(root,currentProfile.avatar_url);}
  async function resolveAvatar(path){if(!path)return "";if(/^https?:\/\//i.test(path))return path;const {data,error}=await window.db.storage.from("heirs-media").createSignedUrl(path,3600);return error?"":data?.signedUrl||"";}
  async function renderGlobalChurchLeader(root){const photo=$("#heirsGlobalLeaderPhoto",root),name=$("#heirsGlobalLeaderName",root);if(name)name.textContent=currentProfile?.display_name||"Apostle Professor Judah One";if(!photo)return;const url=await resolveAvatar(currentProfile?.avatar_url);photo.innerHTML=url?'<img src="'+esc(url)+'" alt="Apostle Judah One">':"✦";}
  async function renderProfileAvatar(root,path){const box=$("#heirsProfileAvatar",root);if(!box)return;if(!path){box.textContent="✦";return;}const url=await resolveAvatar(path);box.innerHTML=url?'<img src="'+esc(url)+'" alt="Your profile photo">':"✦";}
  function previewProfilePhoto(e){const file=e.target.files?.[0];if(!file)return;const root=document.getElementById("heirsOnlineChurch"),box=$("#heirsProfileAvatar",root);if(!file.type.startsWith("image/")||file.size>5*1024*1024){e.target.value="";$("#heirsProfileFeedback",root).textContent="Choose an image no larger than 5 MB.";return;}const url=URL.createObjectURL(file);box.innerHTML='<img src="'+url+'" alt="Profile photo preview">';$("#heirsProfileFeedback",root).textContent="Photo ready. Save your profile to upload it.";}
  function showGroupList(){const root=document.getElementById("heirsOnlineChurch"),layout=$("#heirsFellowship",root);layout.classList.remove("group-open");layout.classList.add("group-list-only");$("#heirsGroupsPanel",root).hidden=false;$("#heirsGroupRoom",root).hidden=true;if(channel){window.db.removeChannel(channel);channel=null;}activeGroup=null;loadGroups();}
  async function loadGroups(){
    if(!currentUser)return;const root=document.getElementById("heirsOnlineChurch"),list=$("#heirsGroupList",root);
    const {data,error}=await window.db.from("heirs_groups").select("id,name,slug,description,group_type,visibility,is_announcement_only").eq("is_active",true).order("group_type").order("name");
    if(error){list.innerHTML='<p class="heirs-small">'+esc(error.message)+'</p>';return;}
    groups=data||[];const {data:mine}=await window.db.from("heirs_group_members").select("group_id").eq("user_id",currentUser.id);
    const joined=new Set((mine||[]).map(x=>x.group_id));
    const globalGroup=groups.find(g=>g.slug==="global-online-church");
    await renderGlobalChurchLeader(root);
    const {data:appointments}=await window.db.from("heirs_leadership_appointments").select("id").eq("user_id",currentUser.id).eq("is_active",true).eq("can_create_groups",true).limit(1);
    const hasGroupAppointment=!!appointments?.length;
    $("#heirsCreateGroup",root).hidden=!(["admin","general_overseer","pastor"].includes(currentProfile?.role)||hasGroupAppointment);
    const globalButton=$("#heirsOpenGlobalChurch",root);
    if(globalButton){globalButton.onclick=async()=>{if(globalGroup){if(!joined.has(globalGroup.id)){const r=await window.db.from("heirs_group_members").insert({group_id:globalGroup.id,user_id:currentUser.id});if(r.error){$("#heirsCreateGroupFeedback",root).textContent=r.error.message;return;}}await openGroup(globalGroup);}};}
    const regularGroups=groups.filter(g=>g.slug!=="global-online-church");
    list.innerHTML=regularGroups.map(g=>'<div class="heirs-group-row"><button data-group-id="'+g.id+'" class="heirs-group-open '+(activeGroup?.id===g.id?'selected':'')+'"><b>'+esc(g.name)+'</b><small>'+esc(g.description||g.group_type)+'</small></button>'+(joined.has(g.id)?'<span class="heirs-joined">Joined</span>':g.visibility==="public"?'<button class="heirs-join" data-join="'+g.id+'">Join</button>':'<span class="heirs-private">Private</span>')+'</div>').join("");
    list.querySelectorAll("[data-group-id]").forEach(b=>b.addEventListener("click",()=>{const g=groups.find(x=>x.id===b.dataset.groupId);openGroup(g);}));
    list.querySelectorAll("[data-join]").forEach(b=>b.addEventListener("click",async()=>{const {error}=await window.db.from("heirs_group_members").insert({group_id:b.dataset.join,user_id:currentUser.id});if(error)alert(error.message);else{await loadGroups();const g=groups.find(x=>x.id===b.dataset.join);await openGroup(g);}}));
  }
  async function openGroupBySlug(slug){const g=groups.find(x=>x.slug===slug);if(!g)return;const {data:mine}=await window.db.from("heirs_group_members").select("group_id").eq("group_id",g.id).eq("user_id",currentUser.id).maybeSingle();if(!mine&&g.visibility==="public"){await window.db.from("heirs_group_members").insert({group_id:g.id,user_id:currentUser.id});await loadGroups();}await openGroup(g);}
  async function openGroup(g){
    if(!g||!currentUser)return;const root=document.getElementById("heirsOnlineChurch");
    const {data:membership}=await window.db.from("heirs_group_members").select("group_id").eq("group_id",g.id).eq("user_id",currentUser.id).maybeSingle();
    if(!membership){$("#heirsChatFeedback",root).textContent="Join this public group before viewing its messages.";return;}
    activeGroup=g;const layout=$("#heirsFellowship",root);layout.classList.remove("group-list-only");layout.classList.add("group-open");$("#heirsGroupsPanel",root).hidden=true;$("#heirsGroupRoom",root).hidden=false;$("#heirsChatTitle",root).textContent=g.name;$("#heirsChatMeta",root).textContent=g.description||"Heirs Online Church fellowship";
    $("#heirsMessageInput",root).disabled=!!g.is_announcement_only;$("#heirsMessageForm",root).querySelector("button").disabled=!!g.is_announcement_only;
    $("#heirsChatFeedback",root).textContent=g.is_announcement_only?"Official announcements — posting is restricted to authorized leaders.":"Share encouragement, prayer and fellowship with kindness.";
    await loadMessages();if(channel)window.db.removeChannel(channel);
    channel=window.db.channel("heirs-group-"+g.id).on("postgres_changes",{event:"*",schema:"public",table:"heirs_messages",filter:"group_id=eq."+g.id},()=>loadMessages()).subscribe();
    await loadGroups();
  }
  async function loadMessages(){
    if(!activeGroup)return;const root=document.getElementById("heirsOnlineChurch"),box=$("#heirsMessages",root);
    const {data,error}=await window.db.from("heirs_messages").select("id,sender_id,message_type,body,attachment_url,attachment_name,created_at,edited_at,reply_to,heirs_profiles!heirs_messages_sender_id_fkey(display_name)").eq("group_id",activeGroup.id).is("deleted_at",null).order("created_at",{ascending:true}).limit(150);
    if(error){box.innerHTML='<div class="heirs-empty">'+esc(error.message)+'</div>';return;}
    const messages=data||[];const ids=messages.map(m=>m.id);let reactions=[];
    if(ids.length){const r=await window.db.from("heirs_message_reactions").select("message_id,user_id,emoji").in("message_id",ids);if(!r.error)reactions=r.data||[];}
    const {data:readStates}=await window.db.from("heirs_group_read_states").select("user_id,last_read_at").eq("group_id",activeGroup.id);
    const emojis=["👍","❤️","🙏","🙌"];
    box.innerHTML=messages.map(m=>{
      const mine=reactions.filter(r=>r.message_id===m.id);
      const chips=emojis.map(e=>{const count=mine.filter(r=>r.emoji===e).length;const selected=mine.some(r=>r.emoji===e&&r.user_id===currentUser.id);return '<button class="heirs-reaction '+(selected?"selected":"")+'" data-react-msg="'+m.id+'" data-react-emoji="'+e+'" aria-label="React '+e+'">'+e+(count?" "+count:"")+'</button>';}).join("");
      const owner=m.sender_id===currentUser.id;const seenBy=(readStates||[]).filter(x=>x.user_id!==currentUser.id&&x.last_read_at&&new Date(x.last_read_at).getTime()>=new Date(m.created_at).getTime()).length;
      const actions='<div class="heirs-message-actions"><button type="button" data-reply-group="'+m.id+'">Reply</button>'+(owner?'<button type="button" data-edit-group="'+m.id+'">Edit</button><button type="button" data-delete-group="'+m.id+'">Delete</button>':'')+'</div>';
      return '<article class="heirs-message '+(owner?'mine':'')+'"><b>'+esc(m.heirs_profiles?.display_name||"Heirs member")+'</b>'+(m.reply_to?'<small class="heirs-reply-label">↪ Reply to an earlier message</small>':'')+'<p>'+esc(m.body||"")+'</p>'+(m.attachment_url?'<div class="heirs-media-attachment" data-group-media="'+esc(m.attachment_url)+'" data-media-type="'+esc(m.message_type)+'" data-media-name="'+esc(m.attachment_name||"Attachment")+'">Loading attachment…</div>':'')+'<time>'+new Date(m.created_at).toLocaleString()+(m.edited_at?" · edited":"")+'</time><div class="heirs-reactions">'+chips+'</div>'+(owner&&seenBy?'<small class="heirs-read-receipt">Seen by '+seenBy+'</small>':'')+actions+'</article>';
    }).join("")||'<div class="heirs-empty">No messages yet. Start a kind and encouraging conversation.</div>';
    box.querySelectorAll("[data-react-msg]").forEach(btn=>btn.addEventListener("click",()=>toggleReaction(btn.dataset.reactMsg,btn.dataset.reactEmoji)));
    box.querySelectorAll("[data-reply-group]").forEach(btn=>btn.addEventListener("click",()=>{replyToMessageId=btn.dataset.replyGroup;const input=$("#heirsMessageInput",root);input.placeholder="Replying to a message…";input.focus();$("#heirsChatFeedback",root).textContent="Reply selected. Send your response."; }));
    box.querySelectorAll("[data-edit-group]").forEach(btn=>btn.addEventListener("click",()=>editGroupMessage(btn.dataset.editGroup)));
    box.querySelectorAll("[data-delete-group]").forEach(btn=>btn.addEventListener("click",()=>deleteGroupMessage(btn.dataset.deleteGroup)));
    box.querySelectorAll("[data-group-media]").forEach(async el=>{const {data,error}=await window.db.storage.from("heirs-media").createSignedUrl(el.dataset.groupMedia,300);if(error){el.textContent="Attachment unavailable";return;}const url=esc(data.signedUrl),type=el.dataset.mediaType;if(type==="image")el.innerHTML='<a href="'+url+'" target="_blank" rel="noopener"><img class="heirs-chat-image" src="'+url+'" alt="'+esc(el.dataset.mediaName)+'"></a>';else if(type==="audio")el.innerHTML='<audio controls preload="none" src="'+url+'"></audio>';else if(type==="video")el.innerHTML='<video controls playsinline preload="metadata" src="'+url+'"></video>';else el.innerHTML='<a class="heirs-attachment" href="'+url+'" target="_blank" rel="noopener">📎 '+esc(el.dataset.mediaName)+'</a>';});
    box.querySelectorAll("[data-storage-path]").forEach(a=>a.addEventListener("click",async e=>{e.preventDefault();const {data,error}=await window.db.storage.from("heirs-media").createSignedUrl(a.dataset.storagePath,300);if(error)$("#heirsChatFeedback",root).textContent=error.message;else window.open(data.signedUrl,"_blank","noopener");}));
    await window.db.from("heirs_group_read_states").upsert({group_id:activeGroup.id,user_id:currentUser.id,last_read_at:new Date().toISOString()});
    box.scrollTop=box.scrollHeight;
  }
  async function toggleReaction(messageId,emoji){
    const existing=await window.db.from("heirs_message_reactions").select("message_id").eq("message_id",messageId).eq("user_id",currentUser.id).eq("emoji",emoji).maybeSingle();
    if(existing.error){$("#heirsChatFeedback",document.getElementById("heirsOnlineChurch")).textContent=existing.error.message;return;}
    const result=existing.data?await window.db.from("heirs_message_reactions").delete().eq("message_id",messageId).eq("user_id",currentUser.id).eq("emoji",emoji):await window.db.from("heirs_message_reactions").insert({message_id:messageId,user_id:currentUser.id,emoji});
    if(result.error)$("#heirsChatFeedback",document.getElementById("heirsOnlineChurch")).textContent=result.error.message;else await loadMessages();
  }

  async function editGroupMessage(id){
    const root=document.getElementById("heirsOnlineChurch");const {data,error}=await window.db.from("heirs_messages").select("body").eq("id",id).maybeSingle();if(error||!data){$("#heirsChatFeedback",root).textContent=error?.message||"Message not found.";return;}
    const body=prompt("Edit your message:",data.body||"");if(body===null)return;if(!body.trim()){alert("A message cannot be empty.");return;}
    const r=await window.db.from("heirs_messages").update({body:body.trim(),edited_at:new Date().toISOString()}).eq("id",id);$("#heirsChatFeedback",root).textContent=r.error?r.error.message:"Message updated.";if(!r.error)await loadMessages();
  }
  async function deleteGroupMessage(id){
    if(!confirm("Delete this message for everyone in the group?"))return;const root=document.getElementById("heirsOnlineChurch");
    const {error}=await window.db.from("heirs_messages").update({deleted_at:new Date().toISOString(),body:"This message was deleted."}).eq("id",id);
    $("#heirsChatFeedback",root).textContent=error?error.message:"Message deleted.";if(!error)await loadMessages();
  }
  async function sendMessage(e){
    e.preventDefault();if(!activeGroup)return;const root=document.getElementById("heirsOnlineChurch"),input=$("#heirsMessageInput",root),body=input.value.trim();if(!body)return;
    const payload={group_id:activeGroup.id,sender_id:currentUser.id,message_type:"text",body};if(replyToMessageId)payload.reply_to=replyToMessageId;
    const {error}=await window.db.from("heirs_messages").insert(payload);
    if(error){$("#heirsChatFeedback",root).textContent=error.message;return;}input.value="";input.placeholder="Write a message to your fellowship…";replyToMessageId=null;await loadMessages();
  }


  async function createGroup(e){
    e.preventDefault();
    const root=document.getElementById("heirsOnlineChurch");
    const {data:appointments}=await window.db.from("heirs_leadership_appointments").select("id").eq("user_id",currentUser.id).eq("is_active",true).eq("can_create_groups",true).limit(1);
    if(!["admin","general_overseer","pastor"].includes(currentProfile?.role)&&!appointments?.length){const feedback=$("#heirsCreateGroupFeedback",root);if(feedback)feedback.textContent="Only authorized church leaders with group-creation permission can create groups.";return;}
    const f=e.currentTarget,v=Object.fromEntries(new FormData(f).entries());
    const slug=v.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+Math.random().toString(36).slice(2,6);
    const {data,error}=await window.db.from("heirs_groups").insert({name:v.name.trim(),slug,description:v.description.trim(),group_type:v.group_type,visibility:v.visibility,created_by:currentUser.id}).select("*").single();
    $("#heirsCreateGroupFeedback",root).textContent=error?error.message:"Group created.";
    if(!error){await window.db.from("heirs_group_members").insert({group_id:data.id,user_id:currentUser.id,member_role:"admin"});f.reset();await loadGroups();await openGroup(data);}
  }


  function subscribeToIncomingCalls(){
    if(!currentUser||callChannel)return;
    callChannel=window.db.channel("heirs-incoming-calls-"+currentUser.id)
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"heirs_call_sessions"},payload=>showIncomingCall(payload.new))
      .subscribe();
    window.db.from("heirs_call_sessions").select("id,conversation_id,group_id,call_type,status,created_by,created_at")
      .in("status",["ringing","active"]).neq("created_by",currentUser.id)
      .order("created_at",{ascending:false}).limit(5)
      .then(({data,error})=>{if(!error)(data||[]).forEach(showIncomingCall);});
  }
  async function showIncomingCall(call){
    if(!currentUser||!call||call.created_by===currentUser.id||!["ringing","active"].includes(call.status)||incomingCallId)return;
    if(!call.group_id&&!call.conversation_id)return;
    incomingCallId=call.id;
    const {data:caller}=await window.db.from("heirs_profiles").select("display_name").eq("user_id",call.created_by).maybeSingle();
    if(!currentUser||incomingCallId!==call.id)return;
    document.getElementById("heirsIncomingCall")?.remove();
    const modal=document.createElement("div");modal.id="heirsIncomingCall";modal.className="heirs-call-modal";
    const label=call.call_type==="video"?"video":"audio";
    modal.innerHTML='<section role="dialog" aria-modal="true" aria-label="Incoming '+label+' call" style="height:auto;max-width:420px;margin:auto;padding:22px;gap:16px;justify-content:center"><div style="text-align:center"><div style="font-size:42px">☎</div><h2 style="margin:8px 0">Incoming '+label+' call</h2><p style="color:#dbe5f6">'+esc(caller?.display_name||"A Heirs member")+' is calling you.</p></div><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button type="button" id="heirsAcceptCall" style="background:#1f9d61;color:#fff;border:0;border-radius:10px;padding:13px 22px;font-weight:800">Answer</button><button type="button" id="heirsDeclineCall" style="background:#a83232;color:#fff;border:0;border-radius:10px;padding:13px 22px;font-weight:800">Decline</button></div></section>';
    document.body.appendChild(modal);
    const finish=()=>{modal.remove();if(incomingCallId===call.id)incomingCallId=null;};
    $("#heirsDeclineCall",modal).addEventListener("click",async()=>{
      const stamp=new Date().toISOString();
      await window.db.from("heirs_call_participants").upsert({call_id:call.id,user_id:currentUser.id,participant_status:"declined",left_at:stamp});
      if(call.conversation_id)await window.db.from("heirs_call_sessions").update({status:"declined",ended_at:stamp}).eq("id",call.id);
      finish();
    });
    $("#heirsAcceptCall",modal).addEventListener("click",async()=>{
      const button=$("#heirsAcceptCall",modal);button.disabled=true;button.textContent="Joining…";
      const stamp=new Date().toISOString();
      const {error}=await window.db.from("heirs_call_participants").upsert({call_id:call.id,user_id:currentUser.id,participant_status:"joined",joined_at:stamp});
      if(error){button.disabled=false;button.textContent="Answer";const p=modal.querySelector("p");if(p)p.textContent="Could not join this call: "+error.message;return;}
      finish();
      const room="THOCI-Heirs-"+call.id.replaceAll("-","");
      openCallModal("https://meet.jit.si/"+room,call.id,label==="video"?"video":"audio",room);
    });
  }
  async function startHeirsCall(kind,target){
    const root=document.getElementById("heirsOnlineChurch");
    const feedback=target==="group"?$("#heirsChatFeedback",root):$("#heirsDMFeedback",root);
    if(!currentUser){feedback.textContent="Please sign in before starting a call.";return;}
    if(target==="group"&&!activeGroup){feedback.textContent="Choose a group first.";return;}
    if(target==="direct"&&!activeConversation){feedback.textContent="Choose a private conversation first.";return;}
    const payload={call_type:kind==="video"?"video":"audio",created_by:currentUser.id,status:"ringing"};
    if(target==="group")payload.group_id=activeGroup.id;else payload.conversation_id=activeConversation;
    feedback.textContent="Opening call…";
    const {data,error}=await window.db.from("heirs_call_sessions").insert(payload).select("id").single();
    if(error){feedback.textContent="Call could not start: "+error.message;return;}
    const room="THOCI-Heirs-"+data.id.replaceAll("-","");
    const url="https://meet.jit.si/"+room;
    openCallModal(url,data.id,kind,room);
    feedback.textContent="Call opened. Sharing the invitation…";
    const body=(kind==="video"?"Video":"Audio")+" call started by "+(currentProfile?.display_name||"a Heirs member")+". Join the meeting: "+url;
    Promise.all([
      window.db.from("heirs_call_participants").upsert({call_id:data.id,user_id:currentUser.id,participant_status:"joined",joined_at:new Date().toISOString()}),
      target==="group"
        ?window.db.from("heirs_messages").insert({group_id:activeGroup.id,sender_id:currentUser.id,message_type:"text",body})
        :window.db.from("heirs_direct_messages").insert({conversation_id:activeConversation,sender_id:currentUser.id,body})
    ]).then(async([joined,posted])=>{
      if(joined.error)console.warn("Call participant registration:",joined.error);
      if(posted.error){feedback.textContent="Call is open, but its invitation could not be shared: "+posted.error.message;return;}
      if(target==="group")await loadMessages();else await loadDirectMessages();
      feedback.textContent="Call is ready. Members can join directly.";
    }).catch(error=>console.warn("Call setup background task:",error));
  }
  async function loadJitsiExternalApi(){
    if(window.JitsiMeetExternalAPI)return window.JitsiMeetExternalAPI;
    if(window.heirsJitsiApiPromise)return window.heirsJitsiApiPromise;
    ["https://meet.jit.si","https://8x8.vc"].forEach(origin=>{
      if(!document.querySelector('link[rel="preconnect"][href="'+origin+'"]')){
        const link=document.createElement("link");link.rel="preconnect";link.href=origin;link.crossOrigin="anonymous";document.head.appendChild(link);
      }
    });
    window.heirsJitsiApiPromise=new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="https://meet.jit.si/external_api.js";
      script.async=true;
      script.onload=()=>window.JitsiMeetExternalAPI?resolve(window.JitsiMeetExternalAPI):reject(new Error("Jitsi meeting service did not initialise."));
      script.onerror=()=>reject(new Error("Could not load the meeting service. Check your internet connection and try again."));
      document.head.appendChild(script);
    });
    try{return await window.heirsJitsiApiPromise;}catch(e){window.heirsJitsiApiPromise=null;throw e;}
  }
  function openCallModal(url,callId,kind,room){
    document.getElementById("heirsCallModal")?.remove();
    const modal=document.createElement("div");modal.id="heirsCallModal";modal.className="heirs-call-modal";
    modal.innerHTML='<section role="dialog" aria-modal="true" aria-label="'+(kind==="video"?"Video":"Audio")+' call"><header><b>HEIRS ONLINE CHURCH • '+(kind==="video"?"VIDEO CALL":"AUDIO CALL")+'</b><button type="button" id="heirsCloseCall" aria-label="Leave call">Leave call ✕</button></header><div id="heirsJitsiMount" class="heirs-jitsi-mount"><div class="heirs-call-loading">Connecting securely to the meeting…</div></div><footer class="heirs-call-footer"><span id="heirsCallStatus" aria-live="polite">Connecting…</span></footer></section>';
    document.body.appendChild(modal);
    let leaving=false,api=null;
    const close=async()=>{
      if(leaving)return;leaving=true;
      try{api?.dispose();}catch(_){}
      modal.remove();
      const stamp=new Date().toISOString();
      await window.db.from("heirs_call_participants").update({participant_status:"left",left_at:stamp}).eq("call_id",callId).eq("user_id",currentUser.id);
      const {data}=await window.db.from("heirs_call_participants").select("user_id").eq("call_id",callId).eq("participant_status","joined");
      if(!data?.length)await window.db.from("heirs_call_sessions").update({status:"ended",ended_at:stamp}).eq("id",callId);
    };
    $("#heirsCloseCall",modal).addEventListener("click",close);
    modal.addEventListener("click",e=>{if(e.target===modal)close();});
    loadJitsiExternalApi().then(JitsiMeetExternalAPI=>{
      if(leaving)return;
      const mount=$("#heirsJitsiMount",modal);
      api=new JitsiMeetExternalAPI("meet.jit.si",{
        roomName:room,
        parentNode:mount,
        width:"100%",
        height:"100%",
        userInfo:{displayName:currentProfile?.display_name||"Heirs member",email:currentUser?.email||""},
        configOverwrite:{
          prejoinPageEnabled:false,
          prejoinConfig:{enabled:false},
          startWithAudioMuted:false,
          startWithVideoMuted:kind!=="video",
          resolution:360,
          constraints:{video:{height:{ideal:360,max:480},width:{ideal:640,max:854}}},
          p2p:{enabled:true},
          startAudioOnly:kind==="audio",
          enableNoAudioDetection:false,
          enableNoisyMicDetection:false,
          enableWelcomePage:false,
          welcomePage:{disabled:true},
          lobby:{autoKnock:false},
          securityUi:{hideLobbyButton:true,disableLobbyPassword:true},
          disableDeepLinking:true,
          disableThirdPartyRequests:false,
          toolbarButtons:["microphone","camera","hangup","chat","tileview","participants-pane","raisehand","settings","fullscreen"]
        },
        interfaceConfigOverwrite:{
          APP_NAME:"Heirs Online Church",
          MOBILE_APP_PROMO:false,
          SHOW_JITSI_WATERMARK:false,
          SHOW_BRAND_WATERMARK:false,
          TOOLBAR_ALWAYS_VISIBLE:true
        }
      });
      const meetingFrame=api.getIFrame?.();
      if(meetingFrame){
        meetingFrame.setAttribute("allow","camera; microphone; autoplay; display-capture; fullscreen; clipboard-write; speaker-selection");
        meetingFrame.setAttribute("allowfullscreen","true");
        meetingFrame.setAttribute("referrerpolicy","strict-origin-when-cross-origin");
      }
      const openRoomToEveryone=()=>{try{api.executeCommand("toggleLobby",false);}catch(_){}};
      api.addEventListener("videoConferenceJoined",()=>{$("#heirsCallStatus",modal).textContent="Connected. Members can join directly—no host approval required.";window.db.from("heirs_call_sessions").update({status:"active"}).eq("id",callId).then(()=>{});openRoomToEveryone();});
      api.addEventListener("participantRoleChanged",event=>{if(event?.role==="moderator")openRoomToEveryone();});
      api.addEventListener("videoConferenceLeft",()=>{close();});
      api.addEventListener("readyToClose",()=>{close();});
      api.addEventListener("errorOccurred",event=>{
        console.warn("THOCI in-app meeting error:",event);
        showEmbeddedMeetingFallback("The meeting service reported a connection issue. Reconnecting inside THOCI TV…");
      });
    }).catch(error=>{
      console.warn("THOCI meeting embed API failed; loading embedded room:",error);
      showEmbeddedMeetingFallback("Loading the meeting directly inside THOCI TV…");
    });
    function showEmbeddedMeetingFallback(message){
      if(leaving||!modal.isConnected)return;
      try{api?.dispose();}catch(_){}
      api=null;
      const mount=$("#heirsJitsiMount",modal);
      if(!mount)return;
      mount.innerHTML="";
      const note=document.createElement("div");
      note.className="heirs-call-loading";
      note.textContent=message;
      const frame=document.createElement("iframe");
      frame.title="Heirs Online Church meeting";
      frame.src=url+"#config.prejoinPageEnabled=false&config.startWithAudioMuted=false&config.startWithVideoMuted="+(kind!=="video")+"&interfaceConfig.MOBILE_APP_PROMO=false";
      frame.allow="camera; microphone; autoplay; display-capture; fullscreen; clipboard-write; speaker-selection";
      frame.allowFullscreen=true;
      frame.referrerPolicy="strict-origin-when-cross-origin";
      frame.style.cssText="display:block;width:100%;height:100%;min-height:60vh;border:0;background:#080b12";
      frame.addEventListener("load",()=>{note.textContent="Meeting loaded inside THOCI TV. Allow camera and microphone if prompted.";});
      mount.append(note,frame);
      $("#heirsCallStatus",modal).textContent="Joining in the app…";
    }
  }
  async function loadMembers(){
    if(!currentUser)return;const root=document.getElementById("heirsOnlineChurch"),box=$("#heirsMemberList",root),q=$("#heirsMemberSearch",root).value.trim();
    let req=window.db.from("heirs_profiles").select("user_id,display_name,avatar_url,country,city,department,role").neq("user_id",currentUser.id).order("display_name").limit(100);
    if(q)req=req.or("display_name.ilike.%"+q+"%,country.ilike.%"+q+"%,city.ilike.%"+q+"%,department.ilike.%"+q+"%");
    const {data,error}=await req;if(error){box.textContent=error.message;return;}
    box.innerHTML=(data||[]).map(p=>'<article class="heirs-member-tile"><div class="heirs-avatar" data-member-avatar="'+p.user_id+'">✦</div><div><b>'+esc(p.display_name)+'</b><small>'+esc([p.department,p.city,p.country].filter(Boolean).join(" • ")||"Heirs member")+'</small><span>'+esc((p.role||"member").replaceAll("_"," "))+'</span></div><button data-message-member="'+p.user_id+'">Message</button></article>').join("")||'<p class="heirs-empty">No members found.</p>';
    (data||[]).forEach(async p=>{if(!p.avatar_url)return;const url=await resolveAvatar(p.avatar_url);const el=box.querySelector('[data-member-avatar="'+p.user_id+'"]');if(el&&url)el.innerHTML='<img src="'+esc(url)+'" alt="">';});
    box.querySelectorAll("[data-message-member]").forEach(b=>b.addEventListener("click",()=>startConversation(b.dataset.messageMember)));
  }
  async function startConversation(userId){
    const {data,error}=await window.db.rpc("heirs_start_conversation",{target_user:userId});
    if(error){$("#heirsDMFeedback",document.getElementById("heirsOnlineChurch")).textContent=error.message;return;}
    activeConversation=data;switchTab("messages",document.getElementById("heirsOnlineChurch"));await loadConversations();await openConversation(data);
  }
  async function loadConversations(){
    if(!currentUser)return;const root=document.getElementById("heirsOnlineChurch"),box=$("#heirsConversationList",root);
    const {data:members,error}=await window.db.from("heirs_conversation_members").select("conversation_id,last_read_at,heirs_conversations(last_message_at)").eq("user_id",currentUser.id).order("joined_at",{ascending:false});
    if(error){box.textContent=error.message;return;}
    const rows=members||[];if(!rows.length){box.innerHTML='<p class="heirs-empty">Your private conversations will appear here. Visit the member directory to start one.</p>';return;}
    const ids=rows.map(x=>x.conversation_id);
    const {data:others}=await window.db.from("heirs_conversation_members").select("conversation_id,user_id,heirs_profiles(display_name,avatar_url)").in("conversation_id",ids).neq("user_id",currentUser.id);
    box.innerHTML=rows.map(c=>{const other=(others||[]).find(o=>o.conversation_id===c.conversation_id);return '<button class="heirs-conversation '+(activeConversation===c.conversation_id?'selected':'')+'" data-conversation="'+c.conversation_id+'"><b>'+esc(other?.heirs_profiles?.display_name||"Heirs member")+'</b><small>'+new Date(c.heirs_conversations?.last_message_at||Date.now()).toLocaleString()+'</small></button>';}).join("");
    box.querySelectorAll("[data-conversation]").forEach(b=>b.addEventListener("click",()=>openConversation(b.dataset.conversation)));
  }
  async function openConversation(id){
    activeConversation=id;const root=document.getElementById("heirsOnlineChurch");
    const {data:members}=await window.db.from("heirs_conversation_members").select("user_id,heirs_profiles(display_name)").eq("conversation_id",id).neq("user_id",currentUser.id);
    $("#heirsDMTitle",root).textContent=members?.[0]?.heirs_profiles?.display_name||"Private conversation";
    await loadDirectMessages();
    if(dmChannel)window.db.removeChannel(dmChannel);
    dmChannel=window.db.channel("heirs-dm-"+id).on("postgres_changes",{event:"*",schema:"public",table:"heirs_direct_messages",filter:"conversation_id=eq."+id},loadDirectMessages).subscribe();
    await window.db.from("heirs_conversation_members").update({last_read_at:new Date().toISOString()}).eq("conversation_id",id).eq("user_id",currentUser.id);
    await loadConversations();
  }
  async function loadDirectMessages(){
    if(!activeConversation)return;const root=document.getElementById("heirsOnlineChurch"),box=$("#heirsDMMessages",root);
    const {data,error}=await window.db.from("heirs_direct_messages").select("id,sender_id,body,attachment_path,attachment_name,attachment_type,created_at").eq("conversation_id",activeConversation).is("deleted_at",null).order("created_at").limit(150);
    if(error){box.textContent=error.message;return;}
    const {data:participants}=await window.db.from("heirs_conversation_members").select("user_id,last_read_at").eq("conversation_id",activeConversation);
    const other=(participants||[]).find(p=>p.user_id!==currentUser.id),seenAt=other?.last_read_at?new Date(other.last_read_at).getTime():0;
    box.innerHTML=(data||[]).map(m=>{const owner=m.sender_id===currentUser.id;return '<article class="heirs-message '+(owner?'mine':'')+'"><p>'+esc(m.body||"")+'</p>'+(m.attachment_path?'<div class="heirs-media-attachment" data-dm-media="'+esc(m.attachment_path)+'" data-media-type="'+esc(m.attachment_type||"file")+'" data-media-name="'+esc(m.attachment_name||"Attachment")+'">Loading attachment…</div>':'')+'<time>'+new Date(m.created_at).toLocaleString()+(m.edited_at?" · edited":"")+'</time>'+(owner?'<div class="heirs-message-actions"><button type="button" data-edit-dm="'+m.id+'">Edit</button><button type="button" data-delete-dm="'+m.id+'">Delete</button></div>':'')+(owner&&seenAt>=new Date(m.created_at).getTime()?'<small class="heirs-read-receipt">Seen</small>':'')+'</article>';}).join("")||'<p class="heirs-empty">Start a private conversation.</p>';
    box.querySelectorAll("[data-dm-media]").forEach(async el=>{const {data,error}=await window.db.storage.from("heirs-media").createSignedUrl(el.dataset.dmMedia,300);if(error){el.textContent="Attachment unavailable";return;}const url=esc(data.signedUrl),type=el.dataset.mediaType;if(type.startsWith("image/"))el.innerHTML='<a href="'+url+'" target="_blank" rel="noopener"><img class="heirs-chat-image" src="'+url+'" alt="'+esc(el.dataset.mediaName)+'"></a>';else if(type.startsWith("audio/"))el.innerHTML='<audio controls preload="none" src="'+url+'"></audio>';else if(type.startsWith("video/"))el.innerHTML='<video controls playsinline preload="metadata" src="'+url+'"></video>';else el.innerHTML='<a class="heirs-attachment" href="'+url+'" target="_blank" rel="noopener">📎 '+esc(el.dataset.mediaName)+'</a>';});
    box.querySelectorAll("[data-edit-dm]").forEach(b=>b.addEventListener("click",()=>editDirectMessage(b.dataset.editDm)));
    box.querySelectorAll("[data-delete-dm]").forEach(b=>b.addEventListener("click",()=>deleteDirectMessage(b.dataset.deleteDm)));
    box.querySelectorAll("[data-storage-path]").forEach(a=>a.addEventListener("click",async e=>{e.preventDefault();const {data,error}=await window.db.storage.from("heirs-media").createSignedUrl(a.dataset.storagePath,300);if(error)$("#heirsDMFeedback",root).textContent=error.message;else window.open(data.signedUrl,"_blank","noopener");}));
    await window.db.from("heirs_conversation_members").update({last_read_at:new Date().toISOString()}).eq("conversation_id",activeConversation).eq("user_id",currentUser.id);
    box.scrollTop=box.scrollHeight;
  }

  async function editDirectMessage(id){
    const root=document.getElementById("heirsOnlineChurch");const {data,error}=await window.db.from("heirs_direct_messages").select("body").eq("id",id).maybeSingle();if(error||!data){$("#heirsDMFeedback",root).textContent=error?.message||"Message not found.";return;}
    const body=prompt("Edit your private message:",data.body||"");if(body===null)return;if(!body.trim()){alert("A message cannot be empty.");return;}
    const r=await window.db.from("heirs_direct_messages").update({body:body.trim(),edited_at:new Date().toISOString()}).eq("id",id);$("#heirsDMFeedback",root).textContent=r.error?r.error.message:"Message updated.";if(!r.error)await loadDirectMessages();
  }
  async function deleteDirectMessage(id){
    if(!confirm("Delete this private message?"))return;const root=document.getElementById("heirsOnlineChurch");
    const {error}=await window.db.from("heirs_direct_messages").update({deleted_at:new Date().toISOString(),body:"This message was deleted."}).eq("id",id);
    $("#heirsDMFeedback",root).textContent=error?error.message:"Message deleted.";if(!error)await loadDirectMessages();
  }
  async function compressHeirsImage(file){
    if(!file?.type?.startsWith("image/")||file.type==="image/gif"||file.size<180*1024)return file;
    try{
      const bitmap=await createImageBitmap(file);
      const maxSide=1600,scale=Math.min(1,maxSide/Math.max(bitmap.width,bitmap.height));
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const ctx=canvas.getContext("2d",{alpha:false});
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",0.68));
      if(!blob||blob.size>=file.size)return file;
      const base=file.name.replace(/\.[^.]+$/,"").replace(/[^a-zA-Z0-9._-]/g,"_");
      return new File([blob],base+".webp",{type:"image/webp",lastModified:Date.now()});
    }catch(_){return file;}
  }
  async function uploadHeirsFile(originalFile){
    if(!originalFile)return null;
    let file=await compressHeirsImage(originalFile);
    if(file.size>15*1024*1024)throw new Error("Files must be 15 MB or smaller.");
    const path=currentUser.id+"/"+crypto.randomUUID()+"-"+file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
    const {error}=await window.db.storage.from("heirs-media").upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;
    return path;
  }
  async function sendDirectMessage(e){
    e.preventDefault();if(!activeConversation)return;const root=document.getElementById("heirsOnlineChurch"),f=e.currentTarget,body=f.elements.message.value.trim();
    if(!body){$("#heirsDMFeedback",root).textContent="Write a message or attach a file.";return;}
    const {error}=await window.db.from("heirs_direct_messages").insert({conversation_id:activeConversation,sender_id:currentUser.id,body});
    if(error)$("#heirsDMFeedback",root).textContent=error.message;else{f.reset();$("#heirsDMFeedback",root).textContent="Message sent.";await loadDirectMessages();}
  }
  async function sendDirectAttachment(file){
    if(!file||!activeConversation)return;const root=document.getElementById("heirsOnlineChurch");try{const path=await uploadHeirsFile(file);const {error}=await window.db.from("heirs_direct_messages").insert({conversation_id:activeConversation,sender_id:currentUser.id,attachment_path:path,attachment_name:file.name,attachment_type:file.type});if(error)throw error;await loadDirectMessages();}catch(e){$("#heirsDMFeedback",root).textContent=e.message;}finally{$("#heirsDMFile",root).value="";}
  }
  async function sendGroupAttachment(file){
    if(!file||!activeGroup)return;const root=document.getElementById("heirsOnlineChurch");try{const path=await uploadHeirsFile(file);const type=file.type.startsWith("image/")?"image":file.type.startsWith("audio/")?"audio":file.type.startsWith("video/")?"video":"file";const {error}=await window.db.from("heirs_messages").insert({group_id:activeGroup.id,sender_id:currentUser.id,message_type:type,body:null,attachment_url:path,attachment_name:file.name});if(error)throw error;await loadMessages();}catch(e){$("#heirsChatFeedback",root).textContent=e.message;}finally{$("#heirsGroupFile",root).value="";}
  }
  async function toggleVoiceRecording(){
    const root=document.getElementById("heirsOnlineChurch"),btn=$("#heirsRecordVoice",root),status=$("#heirsVoiceStatus",root);
    if(!activeGroup||!currentUser){status.textContent="Open a fellowship group before recording.";return;}
    if(mediaRecorder&&mediaRecorder.state==="recording"){mediaRecorder.stop();btn.disabled=true;btn.textContent="Uploading voice note…";return;}
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){status.textContent="Voice recording is not supported by this browser. Please use Chrome or a current browser.";return;}
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
      recordedChunks=[];
      const supported=["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg;codecs=opus","audio/ogg"].find(t=>MediaRecorder.isTypeSupported?.(t));
      const recorderOptions={audioBitsPerSecond:window.THOCI_GLOBAL_DATA_SAVER===false?64000:24000};
       if(supported)recorderOptions.mimeType=supported;
       try{mediaRecorder=new MediaRecorder(stream,recorderOptions);}catch(_){mediaRecorder=supported?new MediaRecorder(stream,{mimeType:supported}):new MediaRecorder(stream);}
      const recorder=mediaRecorder;
      recorder.ondataavailable=e=>{if(e.data&&e.data.size)recordedChunks.push(e.data);};
      recorder.onerror=e=>{status.textContent="Recording error: "+(e.error?.message||"Please try again.");stream.getTracks().forEach(t=>t.stop());btn.disabled=false;btn.textContent="🎙 Record voice note";};
      recorder.onstop=async()=>{
        stream.getTracks().forEach(t=>t.stop());
        btn.disabled=true;btn.textContent="Uploading voice note…";status.textContent="Uploading voice note…";
        try{
          const type=recorder.mimeType||recordedChunks[0]?.type||"audio/webm";
          const ext=type.includes("mp4")?"m4a":type.includes("ogg")?"ogg":type.includes("mpeg")?"mp3":"webm";
          const blob=new Blob(recordedChunks,{type});
          if(!blob.size)throw new Error("No audio was recorded. Please record again.");
          const file=new File([blob],"voice-note."+ext,{type});
          const path=await uploadHeirsFile(file);
          const {error}=await window.db.from("heirs_messages").insert({group_id:activeGroup.id,sender_id:currentUser.id,message_type:"audio",attachment_url:path,attachment_name:"Voice note"});
          if(error)throw error;
          status.textContent="Voice note sent.";
          await loadMessages();
        }catch(e){status.textContent="Voice note could not be sent: "+(e.message||"Please try again.");}
        finally{btn.disabled=false;btn.textContent="🎙 Record voice note";mediaRecorder=null;recordedChunks=[];}
      };
      recorder.start(250);btn.textContent="■ Stop and send";status.textContent="Recording… Tap Stop and send when finished.";
    }catch(e){status.textContent="Microphone permission was not granted: "+(e.message||"Check browser permissions.");btn.disabled=false;btn.textContent="🎙 Record voice note";}
  }
  async function loadNotifications(){
    if(!currentUser)return;const {data}=await window.db.from("heirs_notifications").select("id,title,body,created_at,is_read").eq("user_id",currentUser.id).eq("is_read",false).order("created_at",{ascending:false}).limit(20);
    const root=document.getElementById("heirsOnlineChurch"),account=$("#heirsAccount",root);if(!account)return;
    const count=(data||[]).length;let badge=$("#heirsNotificationBadge",account);if(!badge){badge=document.createElement("button");badge.id="heirsNotificationBadge";badge.className="heirs-notification-badge";badge.title="Unread notifications";account.prepend(badge);}
    badge.textContent="🔔 "+count;badge.onclick=async()=>{const {data:all}=await window.db.from("heirs_notifications").select("id,title,body,created_at").eq("user_id",currentUser.id).order("created_at",{ascending:false}).limit(30);alert((all||[]).map(n=>new Date(n.created_at).toLocaleString()+" — "+n.title+"\n"+(n.body||"")).join("\n\n")||"No notifications.");await window.db.from("heirs_notifications").update({is_read:true}).eq("user_id",currentUser.id);await loadNotifications();};
    if(window.heirsNotificationChannel)window.db.removeChannel(window.heirsNotificationChannel);
    window.heirsNotificationChannel=window.db.channel("heirs-notifications-"+currentUser.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"heirs_notifications",filter:"user_id=eq."+currentUser.id},loadNotifications).subscribe();
  }
  async function loadAttendance(){
    if(!currentUser)return;const root=document.getElementById("heirsOnlineChurch"),box=$("#heirsAttendanceList",root);
    const {data,error}=await window.db.from("heirs_attendance_events").select("id,title,event_type,starts_at,ends_at,location,meeting_url,is_open").order("starts_at",{ascending:false}).limit(30);
    if(error){box.textContent=error.message;return;}
    const ids=(data||[]).map(e=>e.id);let mine=[];
    if(ids.length){const r=await window.db.from("heirs_attendance").select("event_id,checked_in_at").eq("user_id",currentUser.id).in("event_id",ids);mine=r.data||[];}
    box.innerHTML=(data||[]).map(ev=>{const checked=mine.find(x=>x.event_id===ev.id);return '<article class="heirs-event"><div><b>'+esc(ev.title)+'</b><small>'+esc(ev.event_type)+' • '+new Date(ev.starts_at).toLocaleString()+' • '+esc(ev.location||"Online")+'</small></div>'+(checked?'<span class="heirs-joined">Checked in</span>':ev.is_open?'<button data-checkin="'+ev.id+'">Check in</button>':'<span>Closed</span>')+(ev.meeting_url?'<a href="'+esc(ev.meeting_url)+'" target="_blank" rel="noopener">Join meeting</a>':'')+'</article>';}).join("")||'<p class="heirs-empty">No attendance events have been scheduled yet.</p>';
    box.querySelectorAll("[data-checkin]").forEach(b=>b.addEventListener("click",async()=>{const {error}=await window.db.from("heirs_attendance").insert({event_id:b.dataset.checkin,user_id:currentUser.id,attendance_method:"online"});$("#heirsAttendanceFeedback",root).textContent=error?error.message:"Your attendance has been recorded.";await loadAttendance();}));
  }
  async function createAttendanceEvent(e){
    e.preventDefault();const root=document.getElementById("heirsOnlineChurch"),f=e.currentTarget,v=Object.fromEntries(new FormData(f).entries());v.starts_at=new Date(v.starts_at).toISOString();v.created_by=currentUser.id;
    const {error}=await window.db.from("heirs_attendance_events").insert(v);$("#heirsAttendanceFeedback",root).textContent=error?error.message:"Attendance event created.";if(!error){f.reset();await loadAttendance();}
  }
  async function loadAdminDashboard(){
    if(!currentUser||!["admin","general_overseer","pastor"].includes(currentProfile?.role))return;const root=document.getElementById("heirsOnlineChurch");
    const [p,g,a]=await Promise.all([window.db.from("heirs_profiles").select("user_id,display_name,role,country,city,department,created_at").order("created_at",{ascending:false}).limit(300),window.db.from("heirs_groups").select("id,name,visibility,is_active"),window.db.from("heirs_attendance").select("event_id,user_id")]);
    if(p.error){$("#heirsAdminMembers",root).textContent=p.error.message;return;}
    $("#heirsAdminStats",root).innerHTML='<div><b>'+p.data.length+'</b><small>Members listed</small></div><div><b>'+(g.data||[]).length+'</b><small>Fellowship groups</small></div><div><b>'+(a.data||[]).length+'</b><small>Attendance records</small></div>';
    const appointmentManager=$("#heirsAppointmentManager",root),isSetman=currentProfile.role==="general_overseer";
    appointmentManager.hidden=!isSetman;
    if(isSetman){
      const memberSelect=$("#heirsAppointmentMember",root),keep=memberSelect.value;
      memberSelect.innerHTML='<option value="">Choose a registered member</option>'+(p.data||[]).filter(m=>m.user_id!==currentUser.id).map(m=>'<option value="'+m.user_id+'">'+esc(m.display_name)+' — '+esc(m.role.replaceAll("_"," "))+'</option>').join("");
      if(keep)memberSelect.value=keep;
      const {data:appointments}=await window.db.from("heirs_leadership_appointments").select("id,user_id,office_title,hierarchy_level,jurisdiction,can_create_groups,is_active,appointed_at").eq("is_active",true).order("appointed_at",{ascending:false});
      const appointmentMembers=new Map((p.data||[]).map(m=>[m.user_id,m.display_name]));
      $("#heirsAppointmentsList",root).innerHTML=(appointments||[]).map(a=>'<article class="heirs-appointment-row"><div><b>'+esc(a.office_title)+'</b><small>'+esc(appointmentMembers.get(a.user_id)||"Member")+' • '+esc(a.hierarchy_level)+(a.jurisdiction?' • '+esc(a.jurisdiction):'')+'</small><span class="heirs-appointment-badge">'+(a.can_create_groups?'Can create groups':'No group creation access')+'</span></div><button type="button" class="heirs-revoke-appointment" data-revoke-appointment="'+a.id+'">Revoke</button></article>').join("")||'<p class="heirs-small">No active appointments yet.</p>';
      $("#heirsAppointmentsList",root).querySelectorAll("[data-revoke-appointment]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("Revoke this leadership appointment?"))return;const {error}=await window.db.rpc("heirs_revoke_leadership_appointment",{appointment_id:b.dataset.revokeAppointment});$("#heirsAppointmentFeedback",root).textContent=error?"Unable to revoke appointment: "+error.message:"Appointment revoked.";await loadAdminDashboard();await loadGroups();}));
    }
    const canAssign=currentProfile.role==="admin"||currentProfile.role==="general_overseer";
    $("#heirsAdminMembers",root).innerHTML=(p.data||[]).map(m=>'<article class="heirs-admin-member"><div><b>'+esc(m.display_name)+'</b><small>'+esc([m.country,m.city,m.department].filter(Boolean).join(" • "))+'</small></div><select data-role-user="'+m.user_id+'" '+(!canAssign||m.user_id===currentUser.id?'disabled':'')+'>'+["member","moderator","pastor","branch_coordinator","admin"].map(r=>'<option value="'+r+'" '+(m.role===r?'selected':'')+'>'+r.replaceAll("_"," ")+'</option>').join("")+'</select></article>').join("");
    $("#heirsAdminMembers",root).querySelectorAll("[data-role-user]").forEach(s=>s.addEventListener("change",async()=>{const {error}=await window.db.rpc("heirs_set_member_role",{target_user:s.dataset.roleUser,new_role:s.value});$("#heirsAttendanceFeedback",root).textContent=error?error.message:"Member role updated.";await loadAdminDashboard();}));
  }
  async function appointLeader(e){
    e.preventDefault();const root=document.getElementById("heirsOnlineChurch"),form=e.currentTarget,feedback=$("#heirsAppointmentFeedback",root),btn=form.querySelector('button[type="submit"]');
    if(currentProfile?.role!=="general_overseer"){feedback.textContent="Only the Setman / General Overseer can appoint leaders.";return;}
    const values=Object.fromEntries(new FormData(form).entries());btn.disabled=true;feedback.textContent="Saving appointment…";
    const {error}=await window.db.rpc("heirs_appoint_leader",{target_user:values.target_user,office_title:values.office_title,hierarchy_level:values.hierarchy_level,jurisdiction:values.jurisdiction||null,can_create_groups:form.elements.can_create_groups.checked});
    feedback.textContent=error?"Appointment failed: "+error.message:"Appointment successfully recorded.";
    if(!error){form.reset();await loadAdminDashboard();}
    btn.disabled=false;
  }
  async function saveProfile(e){
    e.preventDefault();const root=document.getElementById("heirsOnlineChurch"),f=e.currentTarget,feedback=$("#heirsProfileFeedback",root),btn=f.querySelector('button[type="submit"]');btn.disabled=true;feedback.textContent="Saving your profile…";
    try{
      let avatarPath=f.elements.avatar_url.value.trim()||null;const file=$("#heirsAvatarFile",root).files?.[0];
      if(file){if(!file.type.startsWith("image/")||file.size>5*1024*1024)throw new Error("Choose an image no larger than 5 MB.");avatarPath=await uploadHeirsFile(file);}
      const values=Object.fromEntries(["display_name","country","city","department"].map(k=>[k,f.elements[k].value.trim()||null]));values.avatar_url=avatarPath;
      const {data,error}=await window.db.from("heirs_profiles").update({...values,updated_at:new Date().toISOString()}).eq("user_id",currentUser.id).select("*").single();if(error)throw error;
      currentProfile=data;$("#heirsAccount",root).querySelector("b").textContent=data.display_name;$("#heirsAvatarFile",root).value="";fillProfile(root);await renderGlobalChurchLeader(root);feedback.textContent="Your profile and photo have been saved.";await loadMembers();
    }catch(err){feedback.textContent=err.message||"Unable to save your profile.";}finally{btn.disabled=false;}
  }
  async function loadBranches(){const root=document.getElementById("heirsOnlineChurch");const {data}=await window.db.from("heirs_branches").select("name,city,country").eq("is_active",true).order("country");$("#heirsBranchList",root).textContent=(data||[]).map(b=>b.name+" — "+[b.city,b.country].filter(Boolean).join(", ")).join(" • ")||"International branches will appear here as they are established.";}
  function switchTab(tab,root){root.querySelectorAll("[data-heirs-tab]").forEach(b=>b.classList.toggle("active",b.dataset.heirsTab===tab));$("#heirsFellowship",root).hidden=tab!=="fellowship";$("#heirsServices",root).hidden=tab!=="services";$("#heirsProfile",root).hidden=tab!=="profile";$("#heirsPrivateMessages",root).hidden=tab!=="messages";$("#heirsMembers",root).hidden=tab!=="members";$("#heirsAttendance",root).hidden=tab!=="attendance";$("#heirsAdmin",root).hidden=tab!=="admin";if(tab==="members")loadMembers();if(tab==="messages")loadConversations();if(tab==="attendance")loadAttendance();if(tab==="admin")loadAdminDashboard();}
  // Mount the Online Church immediately, without waiting for Supabase/CDN.
  // This guarantees the JOIN destination exists when the legacy THOCI routers run.
  const earlyRoot=mount();
  const earlyForm=$("#heirsAuthForm",earlyRoot);
  const earlyName=$("#heirsNameWrap",earlyRoot);
  const earlyToggle=$("#heirsAuthToggle",earlyRoot);
  earlyForm?.addEventListener("submit",e=>{
    if(!window.db?.auth){
      e.preventDefault();
      const feedback=$("#heirsAuthFeedback",earlyRoot);
      if(feedback) feedback.textContent="The secure account connection is still loading. Please check your internet connection and refresh the page.";
    }
  },true);
  function earlyShowChurch(signup=true){
    const page=document.getElementById("heirs-online-church");
    const pub=document.getElementById("public");
    pub?.classList.remove("hide");
    document.getElementById("admin")?.classList.remove("active");
    document.querySelectorAll("#public .page").forEach(p=>p.classList.toggle("active",p===page));
    if(page){page.hidden=false;page.style.setProperty("display","block","important");}
    if(signup && earlyForm && earlyName && earlyToggle){
      earlyForm.dataset.mode="signup";
      earlyName.hidden=false;earlyName.style.setProperty("display","grid","important");
      earlyForm.elements.namedItem("name").required=true;
      $("#heirsAuthTitle",earlyRoot).textContent="Create your account";
      $("#heirsAuthSubmit",earlyRoot).textContent="Create account";
      earlyToggle.textContent="Already a member? Sign in";
      earlyForm.elements.namedItem("password").autocomplete="new-password";
    }
    if(location.hash!=="#heirs-online-church")history.replaceState(null,"",location.pathname+location.search+"#heirs-online-church");
    window.scrollTo(0,0);
  }
  window.thociOpenCitizenRegistration=()=>{
    earlyShowChurch(true);
    const focusForm=()=>{
      const form=document.getElementById("heirsAuthForm");
      if(form){
        const name=form.elements.namedItem("name");
        if(name){name.required=true;name.closest("label")?.style.setProperty("display","grid","important");}
        form.dataset.mode="signup";
        const title=document.getElementById("heirsAuthTitle");
        const submit=document.getElementById("heirsAuthSubmit");
        const toggle=document.getElementById("heirsAuthToggle");
        if(title)title.textContent="Become a THOCI Citizen";
        if(submit)submit.textContent="BECOME CITIZEN";
        if(toggle)toggle.textContent="Already a member? Sign in";
        form.scrollIntoView({behavior:"smooth",block:"center"});
        name?.focus({preventScroll:true});
        return true;
      }
      return false;
    };
    let tries=0;
    const retry=setInterval(()=>{if(focusForm()||++tries>=30)clearInterval(retry);},150);
  };
  document.addEventListener("click",e=>{
    const a=e.target.closest&&e.target.closest('a[href="#heirs-online-church"]');
    if(a){e.preventDefault();earlyShowChurch(true);}
  },true);
  if(location.hash==="#heirs-online-church")earlyShowChurch(true);
  waitForDb();
})();