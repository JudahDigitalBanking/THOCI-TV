import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json = (body: unknown, status=200) => new Response(JSON.stringify(body), {status, headers:{...cors,"Content-Type":"application/json"}});
const b64url = (v: Uint8Array|string) => { const b=typeof v==="string"?new TextEncoder().encode(v):v; let s=""; for(const x of b)s+=String.fromCharCode(x); return btoa(s).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_"); };

async function adminToken(key:string, secret:string) {
  const now=Math.floor(Date.now()/1000), h=b64url(JSON.stringify({alg:"HS256",typ:"JWT"}));
  const p=b64url(JSON.stringify({iss:key,sub:key,nbf:now-5,iat:now,exp:now+300,video:{roomAdmin:true,roomCreate:true}}));
  const input=h+"."+p, cryptoKey=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return input+"."+b64url(new Uint8Array(await crypto.subtle.sign("HMAC",cryptoKey,new TextEncoder().encode(input))));
}
async function isAdmin(req:Request) {
  const auth=req.headers.get("Authorization")||"";
  if(!auth.startsWith("Bearer ")) return false;
  const base=Deno.env.get("SUPABASE_URL")!;
  const anon=Deno.env.get("SUPABASE_ANON_KEY")||Deno.env.get("SUPABASE_PUBLISHABLE_KEY")||"";
  if(!anon) return false;
  const headers={apikey:anon,Authorization:auth,"Content-Type":"application/json"};
  const user=await fetch(base+"/auth/v1/user",{headers});
  if(!user.ok)return false;
  const check=await fetch(base+"/rest/v1/rpc/is_thoci_admin",{method:"POST",headers,body:"{}"});
  return check.ok&&(await check.json())===true;
}
async function egress(path:string, token:string, body:unknown) {
  const base=(Deno.env.get("LIVEKIT_URL")||"").replace(/^wss:/,"https:").replace(/^ws:/,"http:").replace(/\/$/,"");
  if(!base)throw new Error("LiveKit URL is not configured.");
  const response=await fetch(base+"/twirp/livekit.Egress/"+path,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.msg||result.message||("LiveKit egress request failed ("+response.status+")."));
  return result;
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(req.method!=="POST")return json({error:"Method not allowed."},405);
  try {
    if(!await isAdmin(req))return json({error:"An authorised THOCI TV administrator must be signed in."},403);
    const key=Deno.env.get("LIVEKIT_API_KEY"), secret=Deno.env.get("LIVEKIT_API_SECRET");
    if(!key||!secret)return json({error:"LiveKit credentials are not configured."},503);
    const action=(await req.json())?.action, token=await adminToken(key,secret);
    if(action==="start") {
      const server=Deno.env.get("FACEBOOK_RTMPS_URL")||"";
      const streamKey=Deno.env.get("FACEBOOK_STREAM_KEY")||"";
      if(!server||!streamKey)return json({error:"Facebook Live is not connected yet. Add FACEBOOK_RTMPS_URL and FACEBOOK_STREAM_KEY to Supabase Edge Function Secrets."},503);
      if(!server.startsWith("rtmps://")||server.includes("?"))return json({error:"Facebook RTMPS server URL is invalid."},503);
      const target=server.replace(/\/$/,"")+"/"+streamKey.replace(/^\//,"");
      const result=await egress("StartRoomCompositeEgress",token,{room_name:"thoci-tv-main",layout:"speaker",stream_outputs:[target]});
      if(!result.egress_id)return json({error:"LiveKit did not return a Facebook stream ID."},502);
      return json({ok:true,egressId:result.egress_id,status:result.status||"EGRESS_STARTING"});
    }
    if(action==="stop") {
      const id=String((await req.clone().json().catch(()=>({})))?.egressId||"");
      if(!/^EG_/.test(id))return json({error:"Invalid Facebook stream reference."},400);
      await egress("StopEgress",token,{egress_id:id});
      return json({ok:true,message:"Facebook relay stop requested."});
    }
    return json({error:"Unknown action."},400);
  } catch(error) {
    console.error("THOCI Facebook relay error",error);
    return json({error:error instanceof Error?error.message:"Facebook relay failed."},500);
  }
});