import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const enc=(v:Uint8Array|string)=>{const b=typeof v==="string"?new TextEncoder().encode(v):v;let s="";for(const x of b)s+=String.fromCharCode(x);return btoa(s).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_")};
async function livekitAdminToken(key:string,secret:string){
 const now=Math.floor(Date.now()/1000),head=enc(JSON.stringify({alg:"HS256",typ:"JWT"}));
 const body=enc(JSON.stringify({iss:key,sub:key,nbf:now-5,iat:now,exp:now+300,video:{roomRecord:true,roomAdmin:true,roomCreate:true}}));
 const input=head+"."+body,k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return input+"."+enc(new Uint8Array(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode(input))));
}
async function verifyAdmin(req:Request){
 const authorization=req.headers.get("Authorization")||"";
 if(!authorization.startsWith("Bearer "))return false;
 const base=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")||Deno.env.get("SUPABASE_PUBLISHABLE_KEY")||(()=>{try{return JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}").default}catch{return ""}})();
 if(!anon)return false;
 const headers={apikey:anon,Authorization:authorization,"Content-Type":"application/json"};
 const u=await fetch(base+"/auth/v1/user",{headers});if(!u.ok)return false;
 const r=await fetch(base+"/rest/v1/rpc/is_thoci_admin",{method:"POST",headers,body:"{}"});
 return r.ok&&(await r.json())===true;
}
async function lk(path:string,token:string,body:unknown){
 const base=(Deno.env.get("LIVEKIT_URL")||"").replace(/^wss:/,"https:").replace(/^ws:/,"http:").replace(/\/$/,"");
 const r=await fetch(base+"/twirp/livekit.Egress/"+path,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(data.msg||data.message||("LiveKit "+path+" failed ("+r.status+")"));
 return data;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed."},405);
 try{
  if(!await verifyAdmin(req))return json({error:"Sign in as an authorised THOCI TV administrator before managing recordings."},403);
  const key=Deno.env.get("LIVEKIT_API_KEY"),secret=Deno.env.get("LIVEKIT_API_SECRET");
  const s3Key=Deno.env.get("THOCI_RECORDING_S3_ACCESS_KEY"),s3Secret=Deno.env.get("THOCI_RECORDING_S3_SECRET");
  const region=Deno.env.get("THOCI_RECORDING_S3_REGION"),endpoint=Deno.env.get("THOCI_RECORDING_S3_ENDPOINT");
  const bucket=Deno.env.get("THOCI_RECORDING_BUCKET")||"thoci-media";
  if(!key||!secret)return json({error:"LiveKit recording credentials are missing."},503);
  if(!s3Key||!s3Secret||!region||!endpoint)return json({error:"Recording storage is not configured. Add the THOCI Supabase Storage S3 credentials and endpoint in Edge Function Secrets."},503);
  const body=await req.json(),action=body?.action;
  if(action==="start"&&Deno.env.get("THOCI_ENABLE_EGRESS_ON_FREE_PLAN")!=="true")return json({error:"Cloud recording is safely disabled. Verify the LiveKit free Build plan, free egress allowance and storage quota, then explicitly set THOCI_ENABLE_EGRESS_ON_FREE_PLAN=true in Supabase Edge Function Secrets."},403);
  const token=await livekitAdminToken(key,secret);
  if(action==="start"){
   const title=String(body.title||"THOCI TV Live Broadcast").trim().slice(0,120)||"THOCI TV Live Broadcast";
   const stamp=new Date().toISOString().replace(/[:.]/g,"-");
   const slug=title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,55)||"live-broadcast";
   const filepath="recordings/"+stamp+"-"+slug+".mp4";
   const result=await lk("StartRoomCompositeEgress",token,{
    room_name:"thoci-tv-main",layout:"speaker",
    file_outputs:[{filepath,file_type:"MP4"}],
    s3:{access_key:s3Key,secret:s3Secret,bucket,region,endpoint,force_path_style:true}
   });
   if(!result.egress_id)throw new Error("LiveKit did not return a recording ID.");
   return json({ok:true,egressId:result.egress_id,filepath,title,status:result.status||"EGRESS_STARTING"});
  }
  if(action==="stop"){
   const egressId=String(body.egressId||"");
   const filepath=String(body.filepath||"");
   const title=String(body.title||"THOCI TV Live Broadcast").trim().slice(0,120);
   if(!/^EG_/.test(egressId)||!filepath.startsWith("recordings/")||filepath.includes(".."))return json({error:"Invalid recording reference."},400);
   await lk("StopEgress",token,{egress_id:egressId});
   let info=null;
   for(let i=0;i<30;i++){
    await new Promise(resolve=>setTimeout(resolve,2000));
    const listed=await lk("ListEgress",token,{egress_id:egressId});
    info=listed.items?.[0]||listed.egress_infos?.[0]||null;
    const state=String(info?.status||"");
    if(state==="EGRESS_COMPLETE"||state==="EGRESS_FAILED"||state==="EGRESS_ABORTED")break;
   }
   if(!info||info.status!=="EGRESS_COMPLETE")return json({error:"The broadcast has ended, but the cloud recording has not completed successfully yet. Recording status: "+String(info?.status||"unknown")+". Please retry finalising it shortly.",egressStatus:info?.status||null},502);
   const publicUrl=(Deno.env.get("SUPABASE_URL")||"").replace(".supabase.co",".supabase.co")+"/storage/v1/object/public/"+bucket+"/"+filepath.split("/").map(encodeURIComponent).join("/");
   const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
   if(!service)return json({error:"Recording finished, but the library publisher is missing its service-role configuration. Contact the administrator."},503);
   const insert=await fetch(Deno.env.get("SUPABASE_URL")+"/rest/v1/thoci_videos",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({title,speaker:"Apostle Professor Judah One • THOCI TV Live Broadcast",media_url:publicUrl,published:true})});
   if(!insert.ok){const detail=await insert.text();throw new Error("Recording saved but could not be added to the video library: "+detail.slice(0,250));}
   const row=await insert.json();
   return json({ok:true,recordingUrl:publicUrl,video:row?.[0]||null,message:"Recording saved and automatically published to the THOCI TV video library and continuous playlist."});
  }
  return json({error:"Unknown recording action."},400);
 }catch(error){console.error("THOCI recording workflow error",error);return json({error:error instanceof Error?error.message:"Recording workflow failed."},500)}
});