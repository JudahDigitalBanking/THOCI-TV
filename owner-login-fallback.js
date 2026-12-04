/* Independent recovery path for the THOCI TV Founder sign-in.
   It only activates if the primary page script failed before binding the form. */
(function(){
  "use strict";
  function attach(){
    const form=document.getElementById("loginForm");
    if(!form || typeof form.onsubmit==="function") return;
    const email=document.getElementById("adminEmail");
    const password=document.getElementById("adminPassword");
    const button=form.querySelector('button[type="submit"],button:not([type])');
    const errorBox=document.getElementById("loginError");
    const showError=(message)=>{if(errorBox)errorBox.textContent=message;};
    form.addEventListener("submit",async function(event){
      event.preventDefault();
      if(!email?.value.trim() || !password?.value){showError("Enter your administrator email and password.");return;}
      if(!window.supabase?.createClient){showError("The secure sign-in service did not load. Please refresh THOCI TV and try again.");return;}
      let client=window.db;
      if(!client){
        try{client=window.supabase.createClient("https://jqvwvayrjmwphgpdnrbm.supabase.co","sb_publishable_SH1gmg8dVbIFYZmiYeIDQA_ZLg8DnzP",{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:window.localStorage}});window.db=client;}
        catch(e){showError("The secure sign-in service could not start. Refresh the page and try again.");return;}
      }
      if(button){button.disabled=true;button.textContent="Signing in…";}
      showError("");
      try{
        const result=await Promise.race([
          client.auth.signInWithPassword({email:email.value.trim(),password:password.value}),
          new Promise((_,reject)=>setTimeout(()=>reject(new Error("Secure sign-in timed out. Check your connection and try again.")),15000))
        ]);
        if(result.error)throw result.error;
        const verified=await Promise.race([
          client.rpc("is_thoci_admin"),
          new Promise((_,reject)=>setTimeout(()=>reject(new Error("Administrator verification timed out. Please try again.")),15000))
        ]);
        if(verified.error)throw new Error("Sign-in succeeded, but administrator verification failed: "+verified.error.message);
        if(verified.data!==true){await client.auth.signOut();throw new Error("This account is not authorised as a THOCI TV administrator.");}
        const login=document.getElementById("adminLogin"),panel=document.getElementById("adminPanel"),status=document.getElementById("adminStatus");
        login?.classList.add("hide");panel?.classList.remove("hide");
        if(panel)panel.style.display="block";
        if(status)status.textContent="Owner verified. Reloading the dashboard controls…";
        /* Re-enter the normal page initialiser so the standard dashboard can attach. */
        location.replace(location.pathname+location.search+"#admin");
      }catch(err){console.error("THOCI TV fallback owner sign-in:",err);showError(err.message||"Sign-in could not be completed. Please try again.");}
      finally{if(button){button.disabled=false;button.textContent="Sign in securely";}}
    },true);
    console.warn("THOCI TV primary login handler was unavailable; independent sign-in recovery is active.");
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",attach,{once:true});else attach();
})();