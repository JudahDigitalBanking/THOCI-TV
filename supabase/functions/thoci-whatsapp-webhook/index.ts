// THOCI TV WhatsApp Cloud API webhook.
// Secrets required in Supabase Edge Function settings:
// WHATSAPP_VERIFY_TOKEN, WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, META_APP_SECRET
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8" },
});

async function validMetaSignature(raw: string, signature: string, secret: string) {
  if (!signature.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  const hex = [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
  const supplied = signature.slice(7);
  if (hex.length !== supplied.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ supplied.charCodeAt(i);
  return diff === 0;
}

async function sendReply(to: string, text: string) {
  const token = Deno.env.get("WHATSAPP_ACCESS_TOKEN");
  const phoneId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
  if (!token || !phoneId) throw new Error("WhatsApp Cloud API credentials are not configured");
  const response = await fetch(`https://graph.facebook.com/v25.0/${phoneId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "text",
      text: { preview_url: false, body: text },
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error("WhatsApp send failed", response.status, detail);
    throw new Error("WhatsApp send failed");
  }
  return await response.json();
}

Deno.serve(async (req: Request) => {
  if (req.method === "GET") {
    const url = new URL(req.url);
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    const expected = Deno.env.get("WHATSAPP_VERIFY_TOKEN");
    if (!expected) return new Response("Webhook verification token is not configured", { status: 503 });
    if (mode === "subscribe" && token === expected && challenge) return new Response(challenge, { status: 200 });
    return new Response("Forbidden", { status: 403 });
  }

  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const appSecret = Deno.env.get("META_APP_SECRET");
  if (!appSecret) return json({ error: "Webhook signature secret is not configured" }, 503);

  const raw = await req.text();
  const signature = req.headers.get("x-hub-signature-256") ?? "";
  if (!(await validMetaSignature(raw, signature, appSecret))) return json({ error: "Invalid webhook signature" }, 401);

  let payload: any;
  try { payload = JSON.parse(raw); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (payload.object !== "whatsapp_business_account") return json({ received: true, ignored: true });

  const messages: any[] = [];
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const message of change.value?.messages ?? []) {
        messages.push({ from: message.from, type: message.type, text: message.text?.body ?? "" });
      }
    }
  }

  // Reply only to inbound text messages. This is a user-initiated conversation;
  // Meta's messaging rules and any applicable service-window limits still apply.
  const autoReply = Deno.env.get("WHATSAPP_AUTO_REPLY") !== "false";
  if (autoReply) {
    for (const message of messages) {
      if (!message.from || message.type !== "text") continue;
      try {
        await sendReply(
          message.from,
          "Thank you for contacting THOCI TV – The Heirs Of Christ International. We have received your message. Our ministry team will respond as soon as possible. Raising Heirs • Taking Nations.",
        );
      } catch (error) {
        console.error("Unable to send acknowledgement:", error);
      }
    }
  }

  console.log("THOCI WhatsApp webhook received", { entries: payload.entry?.length ?? 0, inboundTextMessages: messages.length });
  return json({ received: true });
});
