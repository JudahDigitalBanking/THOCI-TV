import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const PAGE_ID = Deno.env.get("META_PAGE_ID") || "1428043007067334";
const APP_ID = Deno.env.get("META_APP_ID") || "1687867393058149";
const GRAPH = "https://graph.facebook.com/v25.0";
const cors = {
  "Access-Control-Allow-Origin": "https://thoci.aclclouds.online",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const redirect = (url: string) => new Response(null, { status: 302, headers: { Location: url } });

function b64url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function fromB64url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(normalized + "=".repeat((4 - normalized.length % 4) % 4)), c => c.charCodeAt(0));
}
async function hmac(value: string) {
  const secret = Deno.env.get("META_OAUTH_STATE_SECRET");
  if (!secret) throw new Error("META_OAUTH_STATE_SECRET is not configured.");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value))));
}
async function signState(userId: string) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ uid: userId, exp: Date.now() + 10 * 60 * 1000, nonce: crypto.randomUUID() })));
  return payload + "." + await hmac(payload);
}
async function verifyState(state: string) {
  const [payload, signature] = state.split(".");
  if (!payload || !signature || signature !== await hmac(payload)) throw new Error("Invalid Facebook authorisation state.");
  const value = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
  if (!value.uid || !value.exp || value.exp < Date.now()) throw new Error("Facebook authorisation expired. Please connect again.");
  return value.uid as string;
}
async function adminUser(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const base = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const headers = { apikey: anon, Authorization: auth, "Content-Type": "application/json" };
  const response = await fetch(base + "/auth/v1/user", { headers });
  if (!response.ok) return null;
  const user = await response.json();
  const role = await fetch(base + "/rest/v1/rpc/is_thoci_admin", { method: "POST", headers, body: "{}" });
  if (!role.ok || await role.json() !== true) return null;
  return user.id as string;
}
function serviceHeaders() {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!key) throw new Error("Supabase service role key is not available to this function.");
  return { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" };
}
async function encryptToken(token: string) {
  const raw = Deno.env.get("META_TOKEN_ENCRYPTION_KEY") || "";
  const keyBytes = fromB64url(raw);
  if (keyBytes.length !== 32) throw new Error("META_TOKEN_ENCRYPTION_KEY must be a base64url-encoded 32-byte key.");
  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(token));
  return { token_ciphertext: b64url(new Uint8Array(cipher)), token_iv: b64url(iv) };
}
async function decryptToken(ciphertext: string, ivValue: string) {
  const keyBytes = fromB64url(Deno.env.get("META_TOKEN_ENCRYPTION_KEY") || "");
  if (keyBytes.length !== 32) throw new Error("META_TOKEN_ENCRYPTION_KEY is not configured correctly.");
  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"]);
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64url(ivValue) }, key, fromB64url(ciphertext));
  return new TextDecoder().decode(clear);
}
async function graph(path: string, init?: RequestInit) {
  const response = await fetch(GRAPH + path, init);
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) throw new Error(data.error?.message || "Meta Graph API request failed (" + response.status + ").");
  return data;
}
async function getConnection() {
  const response = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/thoci_facebook_page_connection?select=page_id,page_name,token_ciphertext,token_iv,connected_at&limit=1", { headers: serviceHeaders() });
  if (!response.ok) throw new Error("Could not read Facebook connection state.");
  const rows = await response.json();
  return rows[0] || null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  const redirectUri = Deno.env.get("META_REDIRECT_URI") || (url.origin + url.pathname);

  // Meta redirects here after the owner approves the requested Page permissions.
  if (req.method === "GET" && url.searchParams.has("code")) {
    const dashboard = "https://thoci.aclclouds.online/#admin";
    try {
      const code = url.searchParams.get("code")!;
      const uid = await verifyState(url.searchParams.get("state") || "");
      const appSecret = Deno.env.get("META_APP_SECRET");
      if (!appSecret) throw new Error("META_APP_SECRET has not been configured in Supabase.");
      const short = await graph("/oauth/access_token?client_id=" + APP_ID + "&client_secret=" + encodeURIComponent(appSecret) + "&redirect_uri=" + encodeURIComponent(redirectUri) + "&code=" + encodeURIComponent(code));
      const long = await graph("/oauth/access_token?grant_type=fb_exchange_token&client_id=" + APP_ID + "&client_secret=" + encodeURIComponent(appSecret) + "&fb_exchange_token=" + encodeURIComponent(short.access_token));
      const pages = await graph("/me/accounts?fields=id,name,access_token,tasks&limit=100", { headers: { Authorization: "Bearer " + long.access_token } });
      const page = (pages.data || []).find((p: any) => String(p.id) === PAGE_ID && (p.tasks || []).some((t: string) => ["CREATE_CONTENT", "MANAGE"].includes(t)));
      if (!page?.access_token) throw new Error("The approved Facebook account did not return Page publishing access for THOCI TV – The Heirs Of Christ International. Check Page access and approve the requested permissions.");
      const encrypted = await encryptToken(page.access_token);
      const saved = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/thoci_facebook_page_connection?on_conflict=page_id", {
        method: "POST",
        headers: { ...serviceHeaders(), Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ page_id: PAGE_ID, page_name: page.name, connected_by: uid, ...encrypted, connected_at: new Date().toISOString() }),
      });
      if (!saved.ok) throw new Error("Facebook was authorised, but THOCI could not save the protected connection record.");
      return redirect(dashboard + "?facebook=connected");
    } catch (error) {
      console.error("THOCI Facebook OAuth callback:", error);
      return redirect(dashboard + "?facebook=error");
    }
  }

  if (req.method !== "POST") return json({ error: "Use POST for dashboard actions." }, 405);
  const uid = await adminUser(req);
  if (!uid) return json({ error: "Only an authenticated THOCI TV administrator can manage the Facebook Page connection." }, 403);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }

  try {
    if (body.action === "start") {
      const state = await signState(uid);
      const loginConfigId = Deno.env.get("META_LOGIN_CONFIG_ID") || "1479093510862015";
      const params = new URLSearchParams({
        client_id: APP_ID, redirect_uri: redirectUri, response_type: "code",
        state, config_id: loginConfigId, override_default_response_type: "true",
      });
      return json({ ok: true, url: "https://www.facebook.com/v25.0/dialog/oauth?" + params.toString() });
    }
    if (body.action === "status") {
      const row = await getConnection();
      return json({ connected: !!row, pageId: row?.page_id || PAGE_ID, pageName: row?.page_name || "THOCI TV – The Heirs Of Christ International", connectedAt: row?.connected_at || null });
    }
    if (body.action === "disconnect") {
      const response = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/thoci_facebook_page_connection?page_id=eq." + encodeURIComponent(PAGE_ID), { method: "DELETE", headers: serviceHeaders() });
      if (!response.ok) throw new Error("Could not disconnect the Facebook Page.");
      return json({ ok: true, connected: false });
    }
    if (body.action === "publish") {
      const message = String(body.message || "").trim();
      if (!message || message.length > 63206) return json({ error: "Enter a Facebook post (maximum 63,206 characters)." }, 400);
      const row = await getConnection();
      if (!row) return json({ error: "Connect the THOCI TV Facebook Page first." }, 409);
      const token = await decryptToken(row.token_ciphertext, row.token_iv);
      const posted = await graph("/" + PAGE_ID + "/feed", {
        method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      return json({ ok: true, postId: posted.id, pageName: row.page_name });
    }
    return json({ error: "Unknown action." }, 400);
  } catch (error) {
    console.error("THOCI Facebook Page integration:", error);
    return json({ error: error instanceof Error ? error.message : "Facebook Page integration failed." }, 500);
  }
});
