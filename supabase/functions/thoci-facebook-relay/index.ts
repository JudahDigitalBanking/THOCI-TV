import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const b64url=(v:Uint8Array|string)=>{const b=typeof v==="string"?new TextEncoder().encode(v):v;let s="";for(const x of b)s+=String.fromCharCode(x);return btoa(s).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");};

async function adminToken(key:string,secret:string){
 const now=Math.floor(Date.now()/1000),h=b64url(JSON.stringify({alg:"HS256",typ:"JWT"}));
 const p=b64url(JSON.stringify({iss:key,sub:key,nbf:now-5,iat:now,exp:now+300,video:{roomAdmin:true,roomCreate:true}}));
 const input=h+"."+p,k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return input+"."+b64url(new Uint8Array(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode(input))));
}
async function isAdmin(req:Request){
 const auth=req.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))return false;
 const base=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")||Deno.env.get("SUPABASE_PUBLISHABLE_KEY")||"";
 if(!anon)return false;
 const headers={apikey:anon,Authorization:auth,"Content-Type":"application/json"};
 const user=await fetch(base+"/auth/v1/user",{headers});if(!user.ok)return false;
 const check=await fetch(base+"/rest/v1/rpc/is_thoci_admin",{method:"POST",headers,body:"{}"});
 return check.ok&&(await check.json())===true;
}
async function egress(path:string,token:string,body:unknown){
 const base=(Deno.env.get("LIVEKIT_URL")||"").replace(/^wss:/,"https:").replace(/^ws:/,"http:").replace(/\/$/,"");
 if(!base)throw new Error("LiveKit URL is not configured.");
 const response=await fetch(base+"/twirp/livekit.Egress/"+path,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body)});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(result.msg||result.message||("LiveKit egress request failed ("+response.status+")."));
 return result;
}
function destinations(){
 const list:{name:string,url:string,key:string}[]=[];
 const fbUrl=Deno.env.get("FACEBOOK_RTMPS_URL")||"",fbKey=Deno.env.get("FACEBOOK_STREAM_KEY")||"";
 const ytUrl=Deno.env.get("YOUTUBE_RTMPS_URL")||"",ytKey=Deno.env.get("YOUTUBE_STREAM_KEY")||"";
 const ttUrl=Deno.env.get("TIKTOK_RTMP_URL")||"",ttKey=Deno.env.get("TIKTOK_STREAM_KEY")||"";
 if(fbUrl.startsWith("rtmps://")&&fbKey&&!fbUrl.includes("?"))list.push({name:"Facebook",url:fbUrl,key:fbKey});
 if(ytUrl.startsWith("rtmps://")&&ytKey&&!ytUrl.includes("?"))list.push({name:"YouTube",url:ytUrl,key:ytKey});
 if((ttUrl.startsWith("rtmp://")||ttUrl.startsWith("rtmps://"))&&ttKey&&!ttUrl.includes("?"))list.push({name:"TikTok",url:ttUrl,key:ttKey});
 return list;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed."},405);
 try{
  if(!await isAdmin(req))return json({error:"An authorised THOCI TV administrator must be signed in."},403);
  const key=Deno.env.get("LIVEKIT_API_KEY"),secret=Deno.env.get("LIVEKIT_API_SECRET");
  if(!key||!secret)return json({error:"The live streaming service is not connected. The LiveKit credentials must be configured by the project owner."},503);
  const payload=await req.json(),action=payload?.action,targets=destinations();
  if(action==="status")return json({ok:true,livekitConfigured:true,destinations:targets.map(x=>x.name),facebookConfigured:targets.some(x=>x.name==="Facebook"),youtubeConfigured:targets.some(x=>x.name==="YouTube"),tiktokConfigured:targets.some(x=>x.name==="TikTok")});
  const token=await adminToken(key,secret);
  if(action==="start"){
   if(Deno.env.get("THOCI_ENABLE_EGRESS_ON_FREE_PLAN")!=="true")return json({error:"Social simulcast is safely disabled. The owner must first verify the LiveKit free Build plan and its usage caps, then explicitly set THOCI_ENABLE_EGRESS_ON_FREE_PLAN=true in Supabase Edge Function Secrets."},403);
   if(!targets.length)return json({error:"THOCI TV phone live can work without social simulcast, but no external RTMP destination is connected. Add the destination URL and stream key as Supabase Edge Function Secrets."},503);
   const outputs=targets.map(x=>x.url.replace(/\/$/,"")+"/"+x.key.replace(/^\//,""));
   const result=await egress("StartRoomCompositeEgress",token,{room_name:"thoci-tv-main",layout:"speaker",stream_outputs:outputs});
   if(!result.egress_id)return json({error:"LiveKit did not return a social broadcast reference."},502);
   return json({ok:true,egressId:result.egress_id,destinations:targets.map(x=>x.name),status:result.status||"EGRESS_STARTING"});
  }
  if(action==="stop"){
   const id=String(payload?.egressId||"");
   if(!/^EG_/.test(id))return json({error:"Invalid social broadcast reference."},400);
   await egress("StopEgress",token,{egress_id:id});
   return json({ok:true,message:"Social simulcast stop requested."});
  }
  return json({error:"Unknown action."},400);
 }catch(error){console.error("THOCI social relay error",error);return json({error:error instanceof Error?error.message:"Social simulcast failed."},500);}
});
