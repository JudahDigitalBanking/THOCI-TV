import express from "express";
import cors from "cors";
import { createClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";

const app = express();
app.use(express.json({ limit: "100kb", verify: (req, _res, buf) => { req.rawBody = Buffer.from(buf); } }));
const PUBLIC_SITE_URL = process.env.PUBLIC_SITE_URL || "https://thoci.aclclouds.online";
const allowedOrigins = new Set([
  "https://thoci-tv.onrender.com",
  PUBLIC_SITE_URL,
  ...(process.env.ALLOWED_ORIGIN || "").split(",").map(value => value.trim()).filter(Boolean)
]);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by THOCI Office API CORS policy."));
  }
}));

const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;
const PAYSTACK_KEY = process.env.PAYSTACK_SECRET_KEY;

app.get("/health", (_, res) => res.json({ ok: true, service: "thoci-office-api", configured: { supabase: !!db, paystack: !!PAYSTACK_KEY } }));

async function requireSessionUser(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token || !db) return null;
  const { data, error } = await db.auth.getUser(token);
  return error ? null : data.user;
}

const webpush = (await import("web-push")).default;
const PUSH_READY = !!(process.env.THOCI_VAPID_PUBLIC_KEY && process.env.THOCI_VAPID_PRIVATE_KEY && process.env.THOCI_VAPID_SUBJECT);
if (PUSH_READY) webpush.setVapidDetails(process.env.THOCI_VAPID_SUBJECT, process.env.THOCI_VAPID_PUBLIC_KEY, process.env.THOCI_VAPID_PRIVATE_KEY);

async function requireDreamAdmin(user) {
  if (!user?.email || !db) return false;
  const { data, error } = await db.from("thoci_admins").select("email").eq("email", user.email).eq("enabled", true).maybeSingle();
  return !error && !!data;
}

app.get("/api/dreams/push/public-key", (_req, res) => {
  if (!PUSH_READY) return res.status(503).json({ error: "Background notifications are not configured." });
  res.set("Cache-Control", "public, max-age=3600").json({ public_key: process.env.THOCI_VAPID_PUBLIC_KEY });
});

// Public audience subscriptions for THOCI TV live and premiere alerts.
app.post("/api/notifications/subscribe", async (req, res) => {
  try {
    if (!PUSH_READY || !db) return res.status(503).json({ error: "Broadcast notifications are not configured." });
    const sub = req.body?.subscription;
    if (!sub?.endpoint || !String(sub.endpoint).startsWith("https://") || !sub?.keys?.p256dh || !sub?.keys?.auth) {
      return res.status(400).json({ error: "A valid browser push subscription is required." });
    }
    const user = await requireSessionUser(req);
    const { error } = await db.from("thoci_broadcast_push_subscriptions").upsert({
      user_id: user?.id || null,
      endpoint: String(sub.endpoint).slice(0,2048),
      subscription: sub,
      updated_at: new Date().toISOString()
    }, { onConflict: "endpoint" });
    if (error) throw error;
    res.json({ ok: true, message: "THOCI broadcast alerts are enabled on this device." });
  } catch (err) {
    console.error("broadcast push subscription", err);
    res.status(500).json({ error: "Could not save this device for broadcast alerts." });
  }
});

async function notifyBroadcastAudience({ title, body, url = "/#live", tag = "thoci-broadcast" }) {
  if (!PUSH_READY || !db) return { sent: 0, failed: 0 };
  const { data: rows, error } = await db.from("thoci_broadcast_push_subscriptions").select("id,subscription");
  if (error) throw error;
  let sent = 0, failed = 0;
  await Promise.all((rows || []).map(async row => {
    try {
      await webpush.sendNotification(row.subscription, JSON.stringify({ title, body, url, tag }), { TTL: 3600, urgency: "high" });
      sent++;
    } catch (err) {
      failed++;
      if (err.statusCode === 404 || err.statusCode === 410) {
        await db.from("thoci_broadcast_push_subscriptions").delete().eq("id", row.id);
      } else console.error("broadcast push delivery failed", err.statusCode || "", err.message || err);
    }
  }));
  return { sent, failed };
}

// Restricted to enabled THOCI administrators; called by the broadcast/premiere controls.
app.post("/api/notifications/broadcast", async (req, res) => {
  try {
    const user = await requireSessionUser(req);
    if (!user || !await requireDreamAdmin(user)) return res.status(403).json({ error: "Only an authorised THOCI administrator can send broadcast alerts." });
    const kind = req.body?.kind === "premiere" ? "premiere" : "live";
    const title = String(req.body?.title || (kind === "premiere" ? "THOCI TV Premiere" : "THOCI TV is LIVE")).slice(0,120);
    const body = String(req.body?.body || (kind === "premiere" ? "A new programme is premiering on THOCI TV. Join us now." : "THOCI TV is broadcasting live now. Tap to watch.")).slice(0,240);
    const result = await notifyBroadcastAudience({ title, body, url: "/#live", tag: "thoci-" + kind + "-" + Math.floor(Date.now()/60000) });
    res.json({ ok: true, ...result });
  } catch (err) {
    console.error("broadcast notification error", err);
    res.status(500).json({ error: "Could not send THOCI broadcast notifications." });
  }
});

app.post("/api/dreams/push/subscribe", async (req, res) => {
  try {
    const user = await requireSessionUser(req);
    if (!user) return res.status(401).json({ error: "Please sign in." });
    if (!await requireDreamAdmin(user)) return res.status(403).json({ error: "Only an authorised THOCI administrator can enable dream alerts." });
    if (!PUSH_READY) return res.status(503).json({ error: "Background notifications are not configured." });
    const sub = req.body?.subscription;
    if (!sub?.endpoint || !String(sub.endpoint).startsWith("https://") || !sub?.keys?.p256dh || !sub?.keys?.auth) {
      return res.status(400).json({ error: "A valid browser push subscription is required." });
    }
    const { error } = await db.from("thoci_dream_push_subscriptions").upsert({
      user_id: user.id, user_email: user.email, endpoint: String(sub.endpoint).slice(0,2048),
      subscription: sub, updated_at: new Date().toISOString()
    }, { onConflict: "endpoint" });
    if (error) throw error;
    res.json({ ok: true, message: "Background dream notifications are enabled on this device." });
  } catch (err) {
    console.error("dream push subscription", err);
    res.status(500).json({ error: "Could not save this device for notifications." });
  }
});

async function notifyDreamAdmins(dreamId) {
  if (!PUSH_READY || !db) return;
  const [{ data: dream }, { data: subscriptions, error }] = await Promise.all([
    db.from("thoci_dream_offerings").select("member_name,request_type").eq("id", dreamId).maybeSingle(),
    db.from("thoci_dream_push_subscriptions").select("id,subscription")
  ]);
  if (error || !subscriptions?.length) return;
  const personal = dream?.request_type === "personal_prophecy";
  const payload = JSON.stringify({
    title: personal ? "New THOCI Personal Prophecy Request" : "New THOCI Dream Submission",
    body: (dream?.member_name || "A member") + (personal ? " submitted a personal prophecy request." : " submitted a dream for interpretation."),
    url: "/dream-centre.html#adminArea",
    tag: "thoci-dream-" + dreamId
  });
  await Promise.all(subscriptions.map(async row => {
    try {
      await webpush.sendNotification(row.subscription, payload, { TTL: 86400, urgency: "high" });
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) {
        await db.from("thoci_dream_push_subscriptions").delete().eq("id", row.id);
      } else {
        console.error("dream push delivery failed", err.statusCode || "", err.message || err);
      }
    }
  }));
}

app.post("/api/bookstore/initialize", async (req, res) => {
  let orderId = null;
  try {
    const { name, email, contact, item_id } = req.body || {};
    if (!name || !email || !item_id) {
      return res.status(400).json({ error: "Please provide your name, email and a valid bookstore item." });
    }
    if (!PAYSTACK_KEY || !db) return res.status(503).json({ error: "The bookstore payment service is not configured." });
    // Price and title are loaded from the published catalogue; never trust a browser-supplied price.
    const { data: item, error: itemError } = await db.from("thoci_content")
      .select("id,title,price_ngn,content_type,published,approved,resource_path")
      .eq("id", item_id).single();
    const naira = Number(item?.price_ngn);
    const amountKobo = Math.round(naira * 100);
    if (itemError || !item || item.content_type !== "bookstore" || !item.published || !item.approved ||
        !Number.isSafeInteger(amountKobo) || amountKobo < 100 || amountKobo > 10000000000) {
      return res.status(400).json({ error: "This bookstore item is unavailable or has an invalid price." });
    }
    const { data: order, error: orderError } = await db.from("thoci_book_orders").insert({
      customer_name: String(name).slice(0,120),
      customer_email: String(email).slice(0,254),
      customer_contact: String(contact || "").slice(0,80) || null,
      item_id: item.id,
      item_title: item.title,
      amount_ngn: naira,
      payment_status: "pending"
    }).select("id").single();
    if (orderError || !order?.id) throw orderError || new Error("Could not create order record.");
    orderId = order.id;
    const callback = PUBLIC_SITE_URL + "/?book_order=" + encodeURIComponent(orderId) + "#bookstore";
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: { Authorization: "Bearer " + PAYSTACK_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: String(email),
        amount: String(amountKobo),
        currency: "NGN",
        callback_url: callback,
        metadata: {
          order_id: orderId,
          purpose: "THOCI Christian Bookstore purchase",
          item_title: item.title,
          customer_name: String(name).slice(0,120)
        }
      })
    });
    const result = await response.json();
    if (!response.ok || !result?.status || !result?.data?.authorization_url || !result?.data?.reference) {
      await db.from("thoci_book_orders").update({ payment_status: "failed" }).eq("id", orderId);
      return res.status(502).json({ error: "Paystack could not start this purchase. Please try again." });
    }
    const { error: refError } = await db.from("thoci_book_orders")
      .update({ payment_reference: result.data.reference }).eq("id", orderId);
    if (refError) throw refError;
    return res.json({ ok: true, order_id: orderId, authorization_url: result.data.authorization_url });
  } catch (err) {
    if (orderId && db) await db.from("thoci_book_orders").update({ payment_status: "failed" }).eq("id", orderId);
    console.error("bookstore initialization error", err);
    return res.status(500).json({ error: "Could not start this purchase. Please try again." });
  }
});

app.post("/api/bookstore/verify", async (req, res) => {
  try {
    const { reference, order_id } = req.body || {};
    if (!reference || String(reference).length < 5 || !order_id) {
      return res.status(400).json({ error: "A Paystack reference and order ID are required." });
    }
    if (!PAYSTACK_KEY || !db) return res.status(503).json({ error: "The bookstore verification service is not configured." });
    const { data: order, error: orderError } = await db.from("thoci_book_orders")
      .select("id,item_id,amount_ngn,payment_status,payment_reference,item_title").eq("id", order_id).single();
    if (orderError || !order) return res.status(404).json({ error: "The bookstore order could not be found." });
    if (order.payment_status === "paid" && order.payment_reference === reference) {
      let downloadUrl = null;
      if (order.item_id) {
        const { data: item } = await db.from("thoci_content").select("resource_path,content_type,published,approved").eq("id", order.item_id).maybeSingle();
        if (item?.content_type === "bookstore" && item.published && item.approved && item.resource_path) {
          const { data: signed } = await db.storage.from("thoci-store").createSignedUrl(item.resource_path, 3600);
          downloadUrl = signed?.signedUrl || null;
        }
      }
      return res.json({ ok: true, message: "Your payment is already verified. Thank you for your purchase.", download_url: downloadUrl });
    }
    if (order.payment_reference && order.payment_reference !== reference) {
      return res.status(400).json({ error: "This payment reference does not match the order." });
    }
    const verify = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), {
      headers: { Authorization: "Bearer " + PAYSTACK_KEY }
    });
    const result = await verify.json();
    const tx = result?.data;
    const meta = typeof tx?.metadata === "string" ? (() => { try { return JSON.parse(tx.metadata); } catch { return {}; } })() : (tx?.metadata || {});
    if (!verify.ok || !result?.status || tx?.status !== "success" || tx?.currency !== "NGN" ||
        Number(tx?.amount) !== Math.round(Number(order.amount_ngn) * 100) ||
        String(tx?.reference || "") !== String(reference) || String(meta?.order_id || "") !== String(order_id)) {
      return res.status(402).json({ error: "A successful payment matching this exact bookstore order could not be verified." });
    }
    const { error: updateError } = await db.from("thoci_book_orders")
      .update({ payment_status: "paid", payment_reference: String(reference) }).eq("id", order_id);
    if (updateError) throw updateError;
    let downloadUrl = null;
    if (order.item_id) {
      const { data: item, error: itemError } = await db.from("thoci_content")
        .select("resource_path,content_type,published,approved").eq("id", order.item_id).maybeSingle();
      if (itemError) throw itemError;
      if (item?.content_type === "bookstore" && item.published && item.approved && item.resource_path) {
        const { data: signed, error: signError } = await db.storage.from("thoci-store").createSignedUrl(item.resource_path, 3600);
        if (signError) throw signError;
        downloadUrl = signed?.signedUrl || null;
      }
    }
    return res.json({
      ok: true,
      message: "Payment verified. Thank you for purchasing from the THOCI Christian Bookstore.",
      download_url: downloadUrl
    });
  } catch (err) {
    console.error("bookstore verification error", err);
    return res.status(500).json({ error: "Could not verify this purchase at this time." });
  }
});


app.post("/api/international-visitors/register", async (req,res)=>{try{
 if(!db)return res.status(503).json({error:"Visitor registration is temporarily unavailable."});
 const v=req.body||{};const full_name=String(v.full_name||"").trim(),email=String(v.email||"").trim().toLowerCase(),country=String(v.country||"").trim(),phone=String(v.phone||"").trim(),visit_type=String(v.visit_type||"").trim();
 if(full_name.length<2||full_name.length>120||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!country||country.length>100||!phone||phone.length>40||!["Online International Visit","Face-to-Face Visit in Ile-Ife, Nigeria"].includes(visit_type))return res.status(400).json({error:"Please complete your name, valid email, country, phone number and visit type."});
 const {data,error}=await db.from("thoci_international_visitors").insert({full_name,email,country,phone,visit_type,preferred_date:String(v.preferred_date||"").slice(0,100)||null,message:String(v.message||"").slice(0,1500)||null}).select("id,created_at").single();
 if(error)throw error;
 let confirmationEmailSent=false;if(RESEND_API_KEY&&RESEND_FROM_EMAIL){try{const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:RESEND_FROM_EMAIL,to:[email],subject:"THOCI International Visitors Programme — Registration received",html:"<div style='font:16px/1.6 Arial,sans-serif;max-width:600px;margin:auto;color:#17233b'><h1 style='color:#071b49'>THOCI International Visitors Programme</h1><p>Dear "+escapeHtml(full_name)+",</p><p>Thank you for registering for: <b>"+escapeHtml(visit_type)+"</b>.</p><p>Your registration reference is:</p><p style='font-size:18px;font-weight:bold'>"+escapeHtml(data.id)+"</p><p>Please keep this reference. You can check your registration status on the International Visitors page at https://thoci.aclclouds.online/#ivp using this reference and your email address.</p><p>Our team will contact you with next steps. For assistance, WhatsApp +2348101589945.</p><p>The Heirs Of Christ International<br>Raising Heirs • Taking Nations</p></div>",text:"Thank you for registering for "+visit_type+". Your reference is "+data.id+". Keep this reference to check your status at https://thoci.aclclouds.online/#ivp. THOCI will contact you with next steps. WhatsApp +2348101589945."})});const m=await mail.json();confirmationEmailSent=mail.ok&&!!m.id;if(!confirmationEmailSent)console.error("visitor confirmation email failed",m.message||mail.status);}catch(mailError){console.error("visitor confirmation email error",mailError.message);}}res.status(201).json({ok:true,reference:data.id,confirmation_email_sent:confirmationEmailSent,message:"Your visitor registration has been received. THOCI will contact you with the next steps."});
 }catch(err){console.error("international visitor registration",err);res.status(500).json({error:"We could not save your registration. Please try again or contact THOCI on WhatsApp."});}});
app.get("/api/international-visitors/status",async(req,res)=>{try{if(!db)return res.status(503).json({error:"Service unavailable."});const id=String(req.query.reference||"").trim(),email=String(req.query.email||"").trim().toLowerCase();if(!/^[0-9a-f-]{36}$/i.test(id)||!email)return res.status(400).json({error:"Enter the reference and registration email."});const {data,error}=await db.from("thoci_international_visitors").select("id,email,visit_type,status,scheduled_at,meeting_url,created_at").eq("id",id).eq("email",email).maybeSingle();if(error)throw error;if(!data)return res.status(404).json({error:"No matching registration was found. Check the reference and email."});res.json({ok:true,visitor:{...data,meeting_url:data.status==="confirmed"?data.meeting_url:null,scheduled_at:data.status==="confirmed"?data.scheduled_at:null,public_message:data.status==="confirmed"?"Your visit is confirmed. Please follow the schedule and meeting details shown.":"THOCI will contact you with next steps."}});}catch(e){console.error("visitor status lookup",e);res.status(500).json({error:"Could not check the registration right now."});}});
app.get("/api/international-visitors/admin",async(req,res)=>{try{if(!(await requireThociAdmin(req)))return res.status(403).json({error:"Administrator access required."});const {data,error}=await db.from("thoci_international_visitors").select("*").order("created_at",{ascending:false}).limit(500);if(error)throw error;res.json({ok:true,visitors:data});}catch(err){console.error("visitor admin list",err);res.status(500).json({error:"Could not load visitor registrations."});}});
app.patch("/api/international-visitors/admin/:id",async(req,res)=>{try{if(!(await requireThociAdmin(req)))return res.status(403).json({error:"Administrator access required."});if(!/^[0-9a-f-]{36}$/i.test(req.params.id))return res.status(400).json({error:"Invalid registration ID."});const v=req.body||{},allowed=["new","contacted","confirmed","completed","cancelled"];const status=String(v.status||"");if(!allowed.includes(status))return res.status(400).json({error:"Invalid visitor status."});const parsedSchedule=v.scheduled_at?new Date(v.scheduled_at):null;if(parsedSchedule&&Number.isNaN(parsedSchedule.getTime()))return res.status(400).json({error:"Enter a valid visit date and time."});const scheduled_at=parsedSchedule?parsedSchedule.toISOString():null,meeting_url=String(v.meeting_url||"").trim();if(meeting_url&&!/^https:\/\//i.test(meeting_url))return res.status(400).json({error:"Meeting links must use HTTPS."});const changes={status,scheduled_at,meeting_url:meeting_url||null,admin_notes:String(v.admin_notes||"").slice(0,2000),updated_at:new Date().toISOString()};const {data,error}=await db.from("thoci_international_visitors").update(changes).eq("id",req.params.id).select("*").single();if(error)throw error;let emailSent=false;if(v.notify&&RESEND_API_KEY&&RESEND_FROM_EMAIL){const schedule=scheduled_at?"<p><b>Scheduled:</b> "+escapeHtml(new Date(scheduled_at).toLocaleString("en-NG",{timeZone:"Africa/Lagos"}))+" (West Africa Time)</p>":"";const meeting=meeting_url?"<p><a href='"+escapeHtml(meeting_url)+"'>Join your THOCI online visit</a></p>":"";const body="<div style='font:16px/1.6 Arial,sans-serif;max-width:600px;margin:auto;color:#17233b'><h1 style='color:#071b49'>THOCI International Visitors Programme</h1><p>Dear "+escapeHtml(data.full_name)+",</p><p>Your visitor registration has been updated.</p><p><b>Status:</b> "+escapeHtml(status)+"</p>"+schedule+meeting+"<p>For assistance, contact THOCI on WhatsApp +2348101589945.</p><p>The Heirs Of Christ International<br>Raising Heirs • Taking Nations</p></div>";const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:RESEND_FROM_EMAIL,to:[data.email],subject:"THOCI Visit Update — "+status.toUpperCase(),html:body,text:"Dear "+data.full_name+", your THOCI visitor registration status is "+status+"."+ (scheduled_at?" Scheduled: "+new Date(scheduled_at).toLocaleString("en-NG",{timeZone:"Africa/Lagos"})+".":"")+(meeting_url?" Meeting link: "+meeting_url:"")+" Contact +2348101589945 for assistance."})});const result=await sent.json();if(!sent.ok||!result.id)throw new Error("Saved the registration, but visitor email could not be sent: "+(result.message||sent.status));emailSent=true;}res.json({ok:true,visitor:data,email_sent:emailSent});}catch(e){console.error("visitor admin update",e);res.status(500).json({error:e.message||"Could not update visitor registration."});}});
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL;
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));

async function requireThociAdmin(req) {
  const auth = String(req.headers.authorization || "");
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token || !db || !SUPABASE_PUBLISHABLE_KEY) return false;
  const { data: userData, error: userError } = await db.auth.getUser(token);
  if (userError || !userData?.user) return false;
  const scoped = createClient(supabaseUrl, SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: allowed, error } = await scoped.rpc("is_thoci_admin");
  return !error && allowed === true;
}

app.get("/api/newsletter/unsubscribe", async (req, res) => {
  const token = String(req.query.token || "").trim();
  if (!token || token.length > 100 || !db) return res.status(400).send("This unsubscribe link is invalid.");
  res.status(200).type("html").send("<!doctype html><html><meta name='viewport' content='width=device-width'><title>THOCI TV Newsletter</title><body style='font:16px Arial,sans-serif;max-width:620px;margin:60px auto;padding:24px;color:#17233b'><h1 style='color:#071b49'>THOCI TV</h1><p>Confirm that you want to stop receiving THOCI TV newsletter emails.</p><form method='post' action='/api/newsletter/unsubscribe?token=" + encodeURIComponent(token) + "'><button style='background:#071b49;color:#fff;border:0;border-radius:8px;padding:12px 18px'>Unsubscribe</button></form><p><a href='" + PUBLIC_SITE_URL + "'>Return to THOCI TV</a></p></body></html>");
});

app.post("/api/newsletter/unsubscribe", async (req, res) => {
  try {
    const token = String(req.query.token || "").trim();
    if (!token || token.length > 100 || !db) return res.status(400).send("This unsubscribe link is invalid.");
    const { data, error } = await db.from("thoci_newsletter_subscribers")
      .update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() })
      .eq("unsubscribe_token", token).eq("status", "active").select("id");
    if (error) throw error;
    const message = data?.length ? "You have been unsubscribed from THOCI TV newsletter emails." : "This email address is already unsubscribed, or the link is no longer valid.";
    res.status(200).type("html").send("<!doctype html><html><meta name='viewport' content='width=device-width'><title>THOCI TV Newsletter</title><body style='font:16px Arial,sans-serif;max-width:620px;margin:60px auto;padding:24px;color:#17233b'><h1 style='color:#071b49'>THOCI TV</h1><p>" + escapeHtml(message) + "</p><p><a href='" + PUBLIC_SITE_URL + "'>Return to THOCI TV</a></p></body></html>");
  } catch (err) {
    console.error("newsletter unsubscribe error", err);
    res.status(500).send("We could not process your request. Please contact the THOCI Office.");
  }
});


app.post("/api/newsletter/test", async (req, res) => {
  try {
    if (!(await requireThociAdmin(req))) {
      return res.status(403).json({ error: "Only an authorised THOCI administrator can send a test email." });
    }
    if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) {
      return res.status(503).json({ error: "Email delivery is not configured. Check the Resend settings in Render." });
    }
    // This endpoint intentionally has a fixed recipient and cannot be used to email subscribers or arbitrary addresses.
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + RESEND_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: RESEND_FROM_EMAIL,
        to: ["theheirsofchristinternational@gmail.com"],
        subject: "THOCI TV — Email delivery test",
        html: '<div style="font-family:Arial,sans-serif;line-height:1.6;color:#17233b;max-width:600px;margin:auto;padding:24px"><div style="background:#071b49;color:#fff;padding:20px;border-radius:12px"><h1 style="margin:0;color:#fff">THOCI TV</h1><p style="margin:6px 0 0;color:#e7edf8">Raising Heirs • Taking Nations</p></div><h2 style="color:#071b49">Email delivery is working</h2><p>This is a test message from the THOCI TV administration system.</p><p>Your verified Resend sending domain and THOCI Office email service have successfully sent this message.</p><p style="color:#68748a;font-size:13px">The Heirs Of Christ International • THOCI TV</p></div>',
        text: "THOCI TV — Email delivery test\n\nEmail delivery is working. This test message confirms that the THOCI TV administration system can send email through Resend.\n\nThe Heirs Of Christ International • THOCI TV"
      })
    });
    const result = await response.json();
    if (!response.ok || !result?.id) {
      console.error("Resend test email failed", result?.message || response.status);
      return res.status(502).json({ error: result?.message || "Resend could not send the test email." });
    }
    return res.json({ ok: true, message: "Test email sent to the THOCI contact inbox.", recipient: "theheirsofchristinternational@gmail.com", id: result.id });
  } catch (err) {
    console.error("newsletter test email error", err);
    return res.status(500).json({ error: "Could not send the test email. Please check the Office API logs." });
  }
});

app.post("/api/newsletter/test-send", async (req, res) => {
  try {
    if (!(await requireThociAdmin(req))) return res.status(403).json({ error: "Only an authorised THOCI administrator can send a newsletter test." });
    if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) return res.status(503).json({ error: "Email delivery is not configured." });
    if (!db) return res.status(503).json({ error: "Newsletter database is unavailable." });
    const newsletterId = String(req.body?.newsletter_id || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(newsletterId)) return res.status(400).json({ error: "A valid newsletter ID is required." });
    const { data: newsletter, error } = await db.from("thoci_newsletters")
      .select("id,title,summary,body,cover_image_url,attachment_url,status").eq("id", newsletterId).single();
    if (error || !newsletter) return res.status(404).json({ error: "Newsletter not found." });
    const plainBody = String(newsletter.body || "").slice(0, 50000);
    const cover = /^https:\/\//i.test(newsletter.cover_image_url || "") ? '<img src="' + escapeHtml(newsletter.cover_image_url) + '" alt="" style="width:100%;max-width:560px;height:auto;border-radius:12px;margin:12px 0">' : "";
    const attachment = /^https:\/\//i.test(newsletter.attachment_url || "") ? '<p><a href="' + escapeHtml(newsletter.attachment_url) + '">View or download the newsletter attachment</a></p>' : "";
    const html = '<div style="font-family:Arial,sans-serif;line-height:1.65;color:#17233b;max-width:620px;margin:auto;padding:24px"><div style="background:#071b49;color:#fff;padding:22px;border-radius:12px"><div style="font-size:12px;letter-spacing:2px;color:#f0cd7b">THE HEIRS OF CHRIST INTERNATIONAL</div><h1 style="margin:8px 0;color:#fff">THOCI TV Newsletter</h1><div style="color:#e7edf8">Raising Heirs • Taking Nations</div></div><p>Hello THOCI Office,</p><h2 style="color:#071b49">' + escapeHtml(newsletter.title) + '</h2><p style="color:#68748a">' + escapeHtml(newsletter.summary || "") + '</p>' + cover + '<div>' + escapeHtml(plainBody).replace(/\r?\n/g, "<br>") + '</div>' + attachment + '<hr style="border:0;border-top:1px solid #e6e9ef;margin:28px 0"><p style="font-size:12px;color:#68748a">This is a private newsletter preview sent only to the THOCI contact inbox. No subscribers were emailed.</p><p style="font-size:12px;color:#68748a">The Heirs Of Christ International • THOCI TV</p></div>';
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + RESEND_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: RESEND_FROM_EMAIL,
        to: ["theheirsofchristinternational@gmail.com"],
        subject: "[TEST PREVIEW] THOCI TV Newsletter: " + String(newsletter.title || "Untitled").slice(0, 180),
        html,
        text: "THOCI TV NEWSLETTER TEST PREVIEW\n\n" + newsletter.title + "\n\n" + (newsletter.summary || "") + "\n\n" + plainBody + "\n\nThis preview was sent only to the THOCI contact inbox. No subscribers were emailed."
      })
    });
    const result = await response.json();
    if (!response.ok || !result?.id) {
      console.error("Resend newsletter test failed", result?.message || response.status);
      return res.status(502).json({ error: result?.message || "Resend could not send the newsletter test." });
    }
    return res.json({ ok: true, recipient: "theheirsofchristinternational@gmail.com", id: result.id, message: "Newsletter preview accepted by Resend for the THOCI contact inbox. No subscribers were emailed." });
  } catch (err) {
    console.error("newsletter test-send error", err);
    return res.status(500).json({ error: "Could not send the newsletter preview. Please check the Office API logs." });
  }
});

app.post("/api/newsletter/send", async (req, res) => {
  try {
    if (!(await requireThociAdmin(req))) return res.status(403).json({ error: "Only an authorised THOCI administrator can send newsletters." });
    if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) return res.status(503).json({ error: "Email delivery is not configured yet. Add the Resend API key and verified sender address in Render." });
    if (!db) return res.status(503).json({ error: "Newsletter database is unavailable." });
    const newsletterId = String(req.body?.newsletter_id || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(newsletterId)) return res.status(400).json({ error: "A valid newsletter ID is required." });
    const { data: newsletter, error: newsletterError } = await db.from("thoci_newsletters")
      .select("id,title,summary,body,cover_image_url,attachment_url,status,published_at").eq("id", newsletterId).single();
    if (newsletterError || !newsletter || newsletter.status !== "published" || !newsletter.published_at) return res.status(409).json({ error: "Publish this newsletter before sending it." });
    const { data: subscribers, error: subscriberError } = await db.from("thoci_newsletter_subscribers")
      .select("id,full_name,email,unsubscribe_token").eq("status", "active").limit(5000);
    if (subscriberError) throw subscriberError;
    if (!subscribers?.length) return res.json({ ok: true, sent: 0, skipped: 0, failed: 0, message: "Newsletter published. There are currently no active subscribers to email." });
    const deliveryRows = subscribers.map(s => ({ newsletter_id: newsletter.id, subscriber_id: s.id, recipient_email: s.email, status: "pending" }));
    const { error: insertError } = await db.from("thoci_newsletter_deliveries")
      .upsert(deliveryRows, { onConflict: "newsletter_id,subscriber_id", ignoreDuplicates: true });
    if (insertError) throw insertError;
    // Failed and interrupted pending sends can be retried. Claiming pending rows
    // with one conditional UPDATE prevents two admins from sending the same row.
    const { error: retryError } = await db.from("thoci_newsletter_deliveries")
      .update({ status: "pending", error_message: null, updated_at: new Date().toISOString() })
      .eq("newsletter_id", newsletter.id).eq("status", "failed");
    if (retryError) throw retryError;
    const { data: queued, error: claimError } = await db.from("thoci_newsletter_deliveries")
      .update({ status: "sending", updated_at: new Date().toISOString() })
      .eq("newsletter_id", newsletter.id).eq("status", "pending")
      .select("id,subscriber_id,recipient_email");
    if (claimError) throw claimError;
    if (!queued?.length) return res.json({ ok: true, sent: 0, skipped: subscribers.length, failed: 0, message: "This newsletter has already been sent to all currently active subscribers." });
    const byId = new Map(subscribers.map(s => [s.id, s]));
    let sent = 0, failed = 0;
    const plainBody = String(newsletter.body || "").slice(0, 50000);
    const htmlBody = escapeHtml(plainBody).replace(/\r?\n/g, "<br>");
    for (const delivery of queued) {
      const subscriber = byId.get(delivery.subscriber_id);
      const unsubscribeUrl = PUBLIC_SITE_URL + "/api/newsletter/unsubscribe?token=" + encodeURIComponent(subscriber?.unsubscribe_token || "");
      const cover = /^https:\/\//i.test(newsletter.cover_image_url || "") ? '<img src="' + escapeHtml(newsletter.cover_image_url) + '" alt="" style="width:100%;max-width:560px;height:auto;border-radius:12px;margin:12px 0">' : "";
      const attachment = /^https:\/\//i.test(newsletter.attachment_url || "") ? '<p><a href="' + escapeHtml(newsletter.attachment_url) + '">View or download the newsletter attachment</a></p>' : "";
      const html = '<div style="font-family:Arial,sans-serif;line-height:1.65;color:#17233b;max-width:620px;margin:auto;padding:24px"><div style="background:#071b49;color:#fff;padding:22px;border-radius:12px"><div style="font-size:12px;letter-spacing:2px;color:#f0cd7b">THE HEIRS OF CHRIST INTERNATIONAL</div><h1 style="margin:8px 0;color:#fff">THOCI TV Newsletter</h1><div style="color:#e7edf8">Raising Heirs • Taking Nations</div></div><p>Hello ' + escapeHtml(subscriber?.full_name || "Heir") + ',</p><h2 style="color:#071b49">' + escapeHtml(newsletter.title) + '</h2><p style="color:#68748a">' + escapeHtml(newsletter.summary || "") + '</p>' + cover + '<div>' + htmlBody + '</div>' + attachment + '<hr style="border:0;border-top:1px solid #e6e9ef;margin:28px 0"><p style="font-size:12px;color:#68748a">You received this email because you subscribed to THOCI TV ministry updates. <a href="' + unsubscribeUrl + '">Unsubscribe</a>.</p><p style="font-size:12px;color:#68748a">The Heirs Of Christ International • THOCI TV</p></div>';
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST", headers: { Authorization: "Bearer " + RESEND_API_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ from: RESEND_FROM_EMAIL, to: [delivery.recipient_email], subject: "THOCI TV Newsletter: " + newsletter.title, html,
            text: "Hello " + (subscriber?.full_name || "Heir") + ",\n\n" + newsletter.title + "\n\n" + (newsletter.summary || "") + "\n\n" + plainBody + "\n\nUnsubscribe: " + unsubscribeUrl,
            headers: { "List-Unsubscribe": "<" + unsubscribeUrl + ">", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } })
        });
        const result = await response.json();
        if (!response.ok || !result?.id) throw new Error(result?.message || "Resend rejected the email.");
        const { error: updateError } = await db.from("thoci_newsletter_deliveries").update({ status: "sent", provider_message_id: result.id, sent_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", delivery.id);
        if (updateError) throw updateError;
        sent++;
      } catch (err) {
        failed++;
        await db.from("thoci_newsletter_deliveries").update({ status: "failed", error_message: String(err.message || err).slice(0, 500), updated_at: new Date().toISOString() }).eq("id", delivery.id);
      }
    }
    res.json({ ok: true, sent, skipped: subscribers.length - queued.length, failed, message: "Newsletter email run completed." });
  } catch (err) {
    console.error("newsletter send error", err);
    res.status(500).json({ error: "Newsletter email delivery failed. Please check the Office API logs." });
  }
});



const THOCI_AD_PACKAGES = {
  basic_7_day: { title: "Basic Advert — 7 Days", amount: 10000, days: 7 },
  standard_30_day: { title: "Standard Advert — 30 Days", amount: 25000, days: 30 },
  premium_30_day: { title: "Premium Advert — 30 Days", amount: 50000, days: 30 },
  video_30_day: { title: "Video Commercial — 30 Days", amount: 75000, days: 30 },
  programme_sponsorship: { title: "Programme Sponsorship — Quote Required", amount: 1, days: 30 }
};
const adEmailValid = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ""));
const safeHttpsUrl = value => !value || /^https:\/\//i.test(String(value));
app.get("/api/advertising/packages", (_,res) => res.json({ok:true,packages:Object.entries(THOCI_AD_PACKAGES).map(([code,p])=>({code,...p,quote_required:code==="programme_sponsorship"}))}));
app.post("/api/advertising/apply", async (req,res) => {
  try {
    if(!db || !PAYSTACK_KEY) return res.status(503).json({error:"Advertising application and secure payment are temporarily unavailable. Please contact THOCI TV."});
    const v=req.body||{}, pkg=THOCI_AD_PACKAGES[String(v.package_code||"")];
    const name=String(v.advertiser_name||"").trim(), email=String(v.advertiser_email||"").trim().toLowerCase();
    const phone=String(v.advertiser_phone||"").trim(), business=String(v.business_name||"").trim();
    const creative=String(v.creative_type||"image"), headline=String(v.headline||"").trim(), description=String(v.description||"").trim();
    const creativeUrl=String(v.creative_url||"").trim(), destination=String(v.destination_url||"").trim();
    if(!pkg || name.length<2 || name.length>120 || !adEmailValid(email) || email.length>254 || phone.length<7 || phone.length>40 ||
      !["image","video","text"].includes(creative) || headline.length<3 || headline.length>140 ||
      description.length>2000 || !safeHttpsUrl(creativeUrl) || !safeHttpsUrl(destination) ||
      (creative!=="text" && !creativeUrl)) return res.status(400).json({error:"Please complete the required fields and use secure HTTPS links for your advert media and destination."});
    if(pkg.amount===1) return res.status(400).json({error:"Programme sponsorship is arranged by quotation. Please contact THOCI TV."});
    const {data:campaign,error}=await db.from("thoci_advertising_campaigns").insert({
      advertiser_name:name,advertiser_email:email,advertiser_phone:phone,business_name:business||null,
      package_code:v.package_code,package_title:pkg.title,amount_ngn:pkg.amount,creative_type:creative,
      creative_url:creativeUrl||null,headline,description,destination_url:destination||null,
      payment_status:"pending_verification",status:"awaiting_payment"
    }).select("id,amount_ngn,package_title").single();
    if(error) throw error;
    const callback=PUBLIC_SITE_URL+"/advertise.html?campaign="+encodeURIComponent(campaign.id);
    const response=await fetch("https://api.paystack.co/transaction/initialize",{method:"POST",
      headers:{Authorization:"Bearer "+PAYSTACK_KEY,"Content-Type":"application/json"},
      body:JSON.stringify({email,amount:String(pkg.amount*100),currency:"NGN",callback_url:callback,
        metadata:{campaign_id:campaign.id,purpose:"THOCI TV advertising campaign",package_code:v.package_code,business_name:business||name}})});
    const result=await response.json();
    if(!response.ok||!result?.status||!result?.data?.authorization_url||!result?.data?.reference){
      await db.from("thoci_advertising_campaigns").update({payment_status:"failed"}).eq("id",campaign.id);
      return res.status(502).json({error:"Paystack could not start payment. Your application is saved; please retry or contact THOCI TV."});
    }
    const {error:updateError}=await db.from("thoci_advertising_campaigns").update({payment_reference:result.data.reference}).eq("id",campaign.id);
    if(updateError) throw updateError;
    return res.status(201).json({ok:true,campaign_id:campaign.id,authorization_url:result.data.authorization_url,reference:result.data.reference,amount_ngn:pkg.amount});
  } catch(e){console.error("advertising application",e);res.status(500).json({error:"We could not process this advert application. Please try again."});}
});
app.post("/api/advertising/verify",async(req,res)=>{
  try{
    if(!db||!PAYSTACK_KEY)return res.status(503).json({error:"Payment verification is unavailable."});
    const id=String(req.body?.campaign_id||""),reference=String(req.body?.reference||"");
    if(!/^[0-9a-f-]{36}$/i.test(id)||reference.length<5)return res.status(400).json({error:"A valid campaign and Paystack reference are required."});
    const {data:campaign,error}=await db.from("thoci_advertising_campaigns").select("id,amount_ngn,payment_status,payment_reference,advertiser_email").eq("id",id).single();
    if(error||!campaign)return res.status(404).json({error:"Advertising application not found."});
    if(campaign.payment_status==="paid"&&campaign.payment_reference===reference)return res.json({ok:true,status:"pending_review",message:"Payment is already verified. Your advert is awaiting THOCI approval."});
    if(campaign.payment_reference!==reference)return res.status(400).json({error:"This payment reference does not match the advertising application."});
    const vr=await fetch("https://api.paystack.co/transaction/verify/"+encodeURIComponent(reference),{headers:{Authorization:"Bearer "+PAYSTACK_KEY}});
    const result=await vr.json(),tx=result?.data,meta=typeof tx?.metadata==="string"?(()=>{try{return JSON.parse(tx.metadata)}catch{return {}}})():(tx?.metadata||{});
    if(!vr.ok||!result?.status||tx?.status!=="success"||tx?.currency!=="NGN"||
      Number(tx?.amount)!==Math.round(Number(campaign.amount_ngn)*100)||String(tx?.reference||"")!==reference||
      String(meta?.campaign_id||"")!==id||String(tx?.customer?.email||"").toLowerCase()!==campaign.advertiser_email){
      return res.status(402).json({error:"A successful payment matching this exact advert, amount, currency and email could not be verified."});
    }
    const {error:updateError}=await db.from("thoci_advertising_campaigns").update({payment_status:"paid",paid_at:tx.paid_at||new Date().toISOString(),status:"pending_review"}).eq("id",id).eq("payment_status","pending_verification");
    if(updateError)throw updateError;
    return res.json({ok:true,status:"pending_review",message:"Payment verified. Your advert is now awaiting THOCI moderation and approval."});
  }catch(e){console.error("advertising verification",e);res.status(500).json({error:"Could not verify this advert payment."});}
});
app.get("/api/advertising/status/:id",async(req,res)=>{
  try{
    if(!db)return res.status(503).json({error:"Service unavailable."});
    const id=String(req.params.id||"");
    if(!/^[0-9a-f-]{36}$/i.test(id))return res.status(400).json({error:"Invalid campaign reference."});
    const {data,error}=await db.from("thoci_advertising_campaigns").select("id,package_title,payment_status,status,starts_at,ends_at,created_at").eq("id",id).single();
    if(error||!data)return res.status(404).json({error:"Campaign not found."});
    res.json({ok:true,campaign:data});
  }catch(e){res.status(500).json({error:"Could not load campaign status."});}
});
app.get("/api/advertising/active",async(_,res)=>{
  try{
    if(!db)return res.status(503).json({error:"Advertising is unavailable."});
    const now=new Date().toISOString();
    const {data,error}=await db.from("thoci_advertising_campaigns").select("id,headline,description,creative_type,creative_url,destination_url,package_title")
      .eq("status","approved").eq("payment_status","paid").lte("starts_at",now).gt("ends_at",now).limit(12);
    if(error)throw error;
    res.json({ok:true,ads:data||[]});
  }catch(e){console.error("active adverts",e);res.status(500).json({error:"Could not load adverts."});}
});
app.post("/api/advertising/track/:id/:event",async(req,res)=>{
  try{
    if(!db)return res.status(503).json({error:"Unavailable."});
    const id=String(req.params.id||""),event=req.params.event;
    if(!/^[0-9a-f-]{36}$/i.test(id)||!["impression","click"].includes(event))return res.status(400).json({error:"Invalid tracking event."});
    const col=event==="impression"?"impression_count":"click_count";
    const {data,error}=await db.from("thoci_advertising_campaigns").select("id,"+col+",status,ends_at").eq("id",id).eq("status","approved").single();
    if(error||!data||!data.ends_at||new Date(data.ends_at)<=new Date())return res.status(404).json({error:"Advert is not active."});
    const {error:updateError}=await db.from("thoci_advertising_campaigns").update({[col]:Number(data[col]||0)+1}).eq("id",id).eq("status","approved");
    if(updateError)throw updateError;
    res.json({ok:true});
  }catch(e){res.status(500).json({error:"Could not record advert statistic."});}
});
app.get("/api/advertising/admin",async(req,res)=>{
  try{
    if(!(await requireThociAdmin(req)))return res.status(403).json({error:"Authorised THOCI administrator access required."});
    const {data,error}=await db.from("thoci_advertising_campaigns").select("*").order("created_at",{ascending:false}).limit(500);
    if(error)throw error;res.json({ok:true,campaigns:data||[]});
  }catch(e){console.error("advertising admin list",e);res.status(500).json({error:"Could not load advertising applications."});}
});
app.patch("/api/advertising/admin/:id",async(req,res)=>{
  try{
    if(!(await requireThociAdmin(req)))return res.status(403).json({error:"Authorised THOCI administrator access required."});
    const id=String(req.params.id||""),status=String(req.body?.status||"");
    if(!/^[0-9a-f-]{36}$/i.test(id)||!["approved","rejected","suspended"].includes(status))return res.status(400).json({error:"Invalid campaign or moderation action."});
    const {data:existing,error:readError}=await db.from("thoci_advertising_campaigns").select("id,payment_status,package_code").eq("id",id).single();
    if(readError||!existing)return res.status(404).json({error:"Campaign not found."});
    if(status==="approved"&&existing.payment_status!=="paid")return res.status(409).json({error:"Only verified paid campaigns can be approved."});
    const start=new Date(),days=THOCI_AD_PACKAGES[existing.package_code]?.days||30;
    const changes={status,admin_notes:String(req.body?.admin_notes||"").slice(0,2000),updated_at:new Date().toISOString()};
    if(status==="approved"){changes.starts_at=start.toISOString();changes.ends_at=new Date(start.getTime()+days*86400000).toISOString();}
    const {data,error}=await db.from("thoci_advertising_campaigns").update(changes).eq("id",id).select("id,status,starts_at,ends_at").single();
    if(error)throw error;res.json({ok:true,campaign:data});
  }catch(e){console.error("advertising moderation",e);res.status(500).json({error:"Could not update advert moderation status."});}
});


const RADIO_PRESENTER_PRICES = { 30: 2000, 60: 5000, 120: 10000 };
const RADIO_TZ = "Africa/Lagos";
const radioTokenHash = async value => {
  const bytes = new TextEncoder().encode(String(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
};
const radioDayKey = date => new Intl.DateTimeFormat("en-CA", { timeZone: RADIO_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const radioParts = date => {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: RADIO_TZ, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = t => p.find(x => x.type === t)?.value;
  return { day: ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(get("weekday")), minute: Number(get("hour")) * 60 + Number(get("minute")) };
};
function radioLocalDateTime(dayOffset, minute) {
  const now = new Date(), localToday = radioDayKey(now);
  const [y,m,d] = localToday.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + dayOffset));
  const day = date.toISOString().slice(0,10);
  const hh = String(Math.floor(minute / 60)).padStart(2,"0"), mm = String(minute % 60).padStart(2,"0");
  return new Date(day + "T" + hh + ":" + mm + ":00+01:00");
}
async function radioAvailability(duration, days = 30) {
  const { data: weekly, error: weeklyError } = await db.from("thoci_radio_schedule")
    .select("day_of_week,start_time,end_time").eq("is_active", true).eq("schedule_kind", "weekly");
  if (weeklyError) throw weeklyError;
  const { data: dated, error: datedError } = await db.from("thoci_radio_schedule")
    .select("starts_at,ends_at").eq("is_active", true).eq("schedule_kind", "broadcast")
    .gte("ends_at", new Date().toISOString()).limit(1000);
  if (datedError) throw datedError;
  const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  await db.from("thoci_radio_presenter_bookings").update({ status: "cancelled", payment_status: "failed", updated_at: new Date().toISOString() })
    .eq("status", "pending_payment").lt("created_at", cutoff);
  const { data: bookings, error: bookingError } = await db.from("thoci_radio_presenter_bookings")
    .select("starts_at,ends_at,status").in("status", ["pending_payment","scheduled","live"]).gte("ends_at", new Date().toISOString()).limit(1000);
  if (bookingError) throw bookingError;
  const overlap = (a,b,c,d) => a < d && c < b;
  const slots = [];
  for (let offset = 1; offset <= days; offset++) {
    const noon = radioLocalDateTime(offset, 720), weekday = radioParts(noon).day;
    for (let minute = 360; minute < 1320; minute += 30) {
      if (minute + duration > 1320) continue;
      const start = radioLocalDateTime(offset, minute), end = radioLocalDateTime(offset, minute + duration);
      const startMinute = minute, endMinute = minute + duration;
      const weeklyBusy = (weekly || []).some(row => {
        if (Number(row.day_of_week) !== weekday) return false;
        const toMin = value => { const [h,m] = String(value).slice(0,5).split(":").map(Number); return h*60+m; };
        return overlap(startMinute,endMinute,toMin(row.start_time),toMin(row.end_time));
      });
      const datedBusy = (dated || []).some(row => overlap(start.getTime(),end.getTime(),new Date(row.starts_at).getTime(),new Date(row.ends_at).getTime()));
      const bookingBusy = (bookings || []).some(row => overlap(start.getTime(),end.getTime(),new Date(row.starts_at).getTime(),new Date(row.ends_at).getTime()));
      if (!weeklyBusy && !datedBusy && !bookingBusy && start > new Date()) {
        slots.push({ starts_at: start.toISOString(), ends_at: end.toISOString(), label: start.toLocaleString("en-NG", { timeZone: RADIO_TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " WAT" });
      }
    }
  }
  return slots.slice(0, 120);
}
app.get("/api/radio-presenters/availability", async (req,res) => {
  try {
    if (!db) return res.status(503).json({ error: "Radio booking is temporarily unavailable." });
    const duration = Number(req.query.duration || 30);
    if (!RADIO_PRESENTER_PRICES[duration]) return res.status(400).json({ error: "Choose 30, 60 or 120 minutes." });
    const slots = await radioAvailability(duration, 30);
    res.json({ ok: true, duration_minutes: duration, amount_ngn: RADIO_PRESENTER_PRICES[duration], slots,
      message: slots.length ? "Available broadcast slots are shown in Nigeria time (WAT)." : "There are currently no open slots in the published schedule. Please refresh later or contact the THOCI Radio desk." });
  } catch (e) { console.error("radio availability",e); res.status(500).json({ error: "Could not check the Radio schedule." }); }
});
app.post("/api/radio-presenters/initialize", async (req,res) => {
  let bookingId = null;
  try {
    if (!db || !PAYSTACK_KEY) return res.status(503).json({ error: "Radio presenter payments are not configured." });
    const b = req.body || {};
    const name = String(b.name || "").trim(), email = String(b.email || "").trim().toLowerCase();
    const phone = String(b.phone || "").trim(), title = String(b.title || "").trim(), description = String(b.description || "").trim();
    const duration = Number(b.duration_minutes), start = new Date(b.starts_at);
    if (name.length < 2 || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
        phone.length < 7 || phone.length > 40 || title.length < 2 || title.length > 160 || description.length > 2000 ||
        !RADIO_PRESENTER_PRICES[duration] || !Number.isFinite(start.getTime()) || start <= new Date()) {
      return res.status(400).json({ error: "Please complete all presenter details and choose a valid available slot." });
    }
    const slots = await radioAvailability(duration, 30);
    const chosen = slots.find(s => new Date(s.starts_at).getTime() === start.getTime());
    if (!chosen) return res.status(409).json({ error: "That time is no longer available. Refresh the available slots and choose another time." });
    const accessToken = crypto.randomUUID() + crypto.randomUUID();
    const { data: booking, error: insertError } = await db.from("thoci_radio_presenter_bookings").insert({
      access_token_hash: await radioTokenHash(accessToken), presenter_name: name, presenter_email: email,
      presenter_phone: phone, programme_title: title, programme_description: description,
      duration_minutes: duration, amount_ngn: RADIO_PRESENTER_PRICES[duration],
      starts_at: chosen.starts_at, ends_at: chosen.ends_at, status: "pending_payment", payment_status: "pending",
      livekit_room: "thoci-radio-live"
    }).select("id,amount_ngn").single();
    if (insertError) {
      if (insertError.code === "23P01") return res.status(409).json({ error: "Another presenter has just reserved that time. Please choose a different slot." });
      throw insertError;
    }
    bookingId = booking.id;
    const callback = "https://thoci-tv.onrender.com/radio-presenter.html?booking=" + encodeURIComponent(bookingId) + "&access=" + encodeURIComponent(accessToken);
    const pay = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST", headers: { Authorization: "Bearer " + PAYSTACK_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email, amount: String(booking.amount_ngn * 100), currency: "NGN", callback_url: callback,
        metadata: { purpose: "THOCI Radio Presenter Booking", booking_id: bookingId, duration_minutes: duration, programme_title: title } })
    });
    const result = await pay.json();
    if (!pay.ok || !result?.status || !result?.data?.authorization_url || !result?.data?.reference) throw new Error("Paystack could not initialize the booking payment.");
    const { error: refError } = await db.from("thoci_radio_presenter_bookings").update({ payment_reference: result.data.reference, updated_at: new Date().toISOString() }).eq("id", bookingId);
    if (refError) throw refError;
    res.json({ ok: true, booking_id: bookingId, access_token: accessToken, authorization_url: result.data.authorization_url, reference: result.data.reference });
  } catch (e) {
    if (bookingId && db) await db.from("thoci_radio_presenter_bookings").update({ status: "payment_failed", payment_status: "failed" }).eq("id", bookingId);
    console.error("radio presenter initialize",e); res.status(500).json({ error: "Could not start the booking payment. Please try again." });
  }
});
app.post("/api/radio-presenters/verify", async (req,res) => {
  try {
    if (!db || !PAYSTACK_KEY) return res.status(503).json({ error: "Payment verification is unavailable." });
    const id = String(req.body?.booking_id || ""), access = String(req.body?.access_token || ""), reference = String(req.body?.reference || "");
    if (!/^[0-9a-f-]{36}$/i.test(id) || access.length < 30 || reference.length < 5) return res.status(400).json({ error: "Invalid booking verification details." });
    const { data: booking, error } = await db.from("thoci_radio_presenter_bookings").select("*").eq("id",id).eq("access_token_hash",await radioTokenHash(access)).single();
    if (error || !booking) return res.status(404).json({ error: "Booking not found." });
    if (booking.payment_status === "paid" && booking.payment_reference === reference) return res.json({ ok:true, message:"Payment already verified. Your Radio slot is scheduled." });
    if (booking.payment_reference !== reference) return res.status(400).json({ error: "Payment reference does not match this booking." });
    const verify = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), { headers: { Authorization: "Bearer " + PAYSTACK_KEY } });
    const result = await verify.json(), tx = result?.data;
    const meta = typeof tx?.metadata === "string" ? (()=>{try{return JSON.parse(tx.metadata)}catch{return {}}})() : (tx?.metadata || {});
    if (!verify.ok || !result?.status || tx?.status !== "success" || tx?.currency !== "NGN" ||
        Number(tx?.amount) !== booking.amount_ngn * 100 || String(tx?.reference || "") !== reference ||
        String(meta?.booking_id || "") !== id || String(tx?.customer?.email || "").toLowerCase() !== booking.presenter_email) {
      return res.status(402).json({ error: "A successful payment matching this exact booking could not be verified." });
    }
    const { error: updateError } = await db.from("thoci_radio_presenter_bookings").update({ payment_status:"paid", status:"scheduled", updated_at:new Date().toISOString() }).eq("id",id);
    if (updateError) throw updateError;
    const starts = new Date(booking.starts_at), ends = new Date(booking.ends_at);
    const weekday = radioParts(starts).day;
    const { error: scheduleError } = await db.from("thoci_radio_schedule").insert({
      schedule_kind:"broadcast", day_of_week:weekday, title:booking.programme_title, description:booking.programme_description,
      presenter:booking.presenter_name, starts_at:booking.starts_at, ends_at:booking.ends_at,
      is_active:true, media_url:null
    });
    if (scheduleError) {
      await db.from("thoci_radio_presenter_bookings").update({ status:"pending_payment", payment_status:"pending" }).eq("id",id);
      throw scheduleError;
    }
    res.json({ ok:true, message:"Payment verified. Your presenter programme has been added to the THOCI Radio schedule.", booking:{ id, title:booking.programme_title, starts_at:booking.starts_at, ends_at:booking.ends_at, duration_minutes:booking.duration_minutes, amount_ngn:booking.amount_ngn } });
  } catch (e) { console.error("radio presenter verify",e); res.status(500).json({ error:"Could not verify or schedule this booking. Please contact the THOCI Radio desk." }); }
});
app.post("/api/radio-presenters/status", async (req,res) => {
  try {
    if (!db) return res.status(503).json({ error:"Service unavailable." });
    const id=String(req.body?.booking_id||""), access=String(req.body?.access_token||"");
    if (!/^[0-9a-f-]{36}$/i.test(id)||access.length<30) return res.status(400).json({error:"Invalid booking access."});
    const {data,error}=await db.from("thoci_radio_presenter_bookings").select("id,presenter_name,presenter_email,programme_title,duration_minutes,amount_ngn,starts_at,ends_at,status,payment_status,recording_url,recording_status,created_at").eq("id",id).eq("access_token_hash",await radioTokenHash(access)).single();
    if(error||!data)return res.status(404).json({error:"Booking not found."});
    res.json({ok:true,booking:data});
  } catch(e){res.status(500).json({error:"Could not load booking."});}
});
app.get("/api/radio-presenters/admin", async (req,res) => {
  try {
    if (!(await requireThociAdmin(req))) return res.status(403).json({error:"Authorised THOCI administrator access required."});
    const {data,error}=await db.from("thoci_radio_presenter_bookings").select("*").order("starts_at",{ascending:false}).limit(500);
    if(error)throw error;res.json({ok:true,bookings:data||[]});
  } catch(e){console.error("radio presenter admin",e);res.status(500).json({error:"Could not load presenter bookings."});}
});
app.patch("/api/radio-presenters/admin/:id", async (req,res) => {
  try {
    if (!(await requireThociAdmin(req))) return res.status(403).json({error:"Authorised THOCI administrator access required."});
    const id=String(req.params.id||""), status=String(req.body?.status||"");
    if(!/^[0-9a-f-]{36}$/i.test(id)||!["scheduled","cancelled","completed"].includes(status))return res.status(400).json({error:"Invalid booking action."});
    const patch={status,updated_at:new Date().toISOString()};
    if(typeof req.body?.recording_url==="string" && req.body.recording_url.startsWith("https://")){patch.recording_url=req.body.recording_url;patch.recording_status="ready";}
    const {data,error}=await db.from("thoci_radio_presenter_bookings").update(patch).eq("id",id).select("id,status,recording_url,recording_status").single();
    if(error)throw error;res.json({ok:true,booking:data});
  } catch(e){console.error("radio presenter admin update",e);res.status(500).json({error:"Could not update booking."});}
});

const TV_PRESENTER_PRICES = { 30: 2000, 60: 5000, 120: 10000 };
const TV_TZ = "Africa/Lagos";
const tvTokenHash = async value => {
  const bytes = new TextEncoder().encode(String(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
};
const tvDayKey = date => new Intl.DateTimeFormat("en-CA", { timeZone: TV_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const tvParts = date => {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: TV_TZ, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = t => p.find(x => x.type === t)?.value;
  return { day: ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(get("weekday")), minute: Number(get("hour")) * 60 + Number(get("minute")) };
};
function tvLocalDateTime(dayOffset, minute) {
  const now = new Date(), localToday = tvDayKey(now);
  const [y,m,d] = localToday.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + dayOffset));
  const day = date.toISOString().slice(0,10);
  const hh = String(Math.floor(minute / 60)).padStart(2,"0"), mm = String(minute % 60).padStart(2,"0");
  return new Date(day + "T" + hh + ":" + mm + ":00+01:00");
}
async function tvAvailability(duration, days = 30) {
  const now = new Date();
  const horizon = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
  const { data: dated, error: datedError } = await db.from("thoci_broadcast_schedule")
    .select("starts_at,ends_at").eq("published", true).in("status", ["scheduled","live"])
    .gte("ends_at", now.toISOString()).lte("starts_at", horizon)
    .order("starts_at", { ascending: true }).limit(2000);
  if (datedError) throw datedError;
  const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  await db.from("thoci_tv_presenter_bookings").update({ status: "cancelled", payment_status: "failed", updated_at: new Date().toISOString() })
    .eq("status", "pending_payment").lt("created_at", cutoff);
  const { data: bookings, error: bookingError } = await db.from("thoci_tv_presenter_bookings")
    .select("starts_at,ends_at,status").in("status", ["pending_payment","scheduled","live"]).gte("ends_at", now.toISOString()).limit(1000);
  if (bookingError) throw bookingError;
  const overlap = (a,b,c,d) => a < d && c < b;
  const slots = [];
  for (let offset = 1; offset <= days; offset++) {
    for (let minute = 360; minute < 1320; minute += 30) {
      if (minute + duration > 1320) continue;
      const start = tvLocalDateTime(offset, minute), end = tvLocalDateTime(offset, minute + duration);
      const busy = (dated || []).some(row => overlap(start.getTime(),end.getTime(),new Date(row.starts_at).getTime(),new Date(row.ends_at).getTime())) ||
        (bookings || []).some(row => overlap(start.getTime(),end.getTime(),new Date(row.starts_at).getTime(),new Date(row.ends_at).getTime()));
      if (!busy && start > now) slots.push({ starts_at:start.toISOString(), ends_at:end.toISOString(),
        label:start.toLocaleString("en-NG",{timeZone:TV_TZ,weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})+" WAT" });
    }
  }
  return slots.slice(0,120);
}
app.get("/api/tv-presenters/availability", async (req,res) => {
  try {
    if (!db) return res.status(503).json({ error: "TV booking is temporarily unavailable." });
    const duration = Number(req.query.duration || 30);
    if (!TV_PRESENTER_PRICES[duration]) return res.status(400).json({ error: "Choose 30, 60 or 120 minutes." });
    const slots = await tvAvailability(duration, 30);
    res.json({ ok: true, duration_minutes: duration, amount_ngn: TV_PRESENTER_PRICES[duration], slots,
      message: slots.length ? "Available broadcast slots are shown in Nigeria time (WAT)." : "There are currently no open slots in the published schedule. Please refresh later or contact the THOCI TV desk." });
  } catch (e) { console.error("tv availability",e); res.status(500).json({ error: "Could not check the TV schedule." }); }
});
app.post("/api/tv-presenters/initialize", async (req,res) => {
  let bookingId = null;
  try {
    if (!db || !PAYSTACK_KEY) return res.status(503).json({ error: "TV presenter payments are not configured." });
    const b = req.body || {};
    const name = String(b.name || "").trim(), email = String(b.email || "").trim().toLowerCase();
    const phone = String(b.phone || "").trim(), title = String(b.title || "").trim(), description = String(b.description || "").trim();
    const duration = Number(b.duration_minutes), start = new Date(b.starts_at);
    if (name.length < 2 || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
        phone.length < 7 || phone.length > 40 || title.length < 2 || title.length > 160 || description.length > 2000 ||
        !TV_PRESENTER_PRICES[duration] || !Number.isFinite(start.getTime()) || start <= new Date()) {
      return res.status(400).json({ error: "Please complete all presenter details and choose a valid available slot." });
    }
    const slots = await tvAvailability(duration, 30);
    const chosen = slots.find(s => new Date(s.starts_at).getTime() === start.getTime());
    if (!chosen) return res.status(409).json({ error: "That time is no longer available. Refresh the available slots and choose another time." });
    const accessToken = crypto.randomUUID() + crypto.randomUUID();
    const { data: booking, error: insertError } = await db.from("thoci_tv_presenter_bookings").insert({
      access_token_hash: await tvTokenHash(accessToken), presenter_name: name, presenter_email: email,
      presenter_phone: phone, programme_title: title, programme_description: description,
      duration_minutes: duration, amount_ngn: TV_PRESENTER_PRICES[duration],
      starts_at: chosen.starts_at, ends_at: chosen.ends_at, status: "pending_payment", payment_status: "pending",
      livekit_room: "thoci-tv-main"
    }).select("id,amount_ngn").single();
    if (insertError) {
      if (insertError.code === "23P01") return res.status(409).json({ error: "Another presenter has just reserved that time. Please choose a different slot." });
      throw insertError;
    }
    bookingId = booking.id;
    const callback = "https://thoci-tv.onrender.com/tv-presenter.html?booking=" + encodeURIComponent(bookingId) + "&access=" + encodeURIComponent(accessToken);
    const pay = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST", headers: { Authorization: "Bearer " + PAYSTACK_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email, amount: String(booking.amount_ngn * 100), currency: "NGN", callback_url: callback,
        metadata: { purpose: "THOCI TV Presenter Booking", booking_id: bookingId, duration_minutes: duration, programme_title: title } })
    });
    const result = await pay.json();
    if (!pay.ok || !result?.status || !result?.data?.authorization_url || !result?.data?.reference) throw new Error("Paystack could not initialize the booking payment.");
    const { error: refError } = await db.from("thoci_tv_presenter_bookings").update({ payment_reference: result.data.reference, updated_at: new Date().toISOString() }).eq("id", bookingId);
    if (refError) throw refError;
    res.json({ ok: true, booking_id: bookingId, access_token: accessToken, authorization_url: result.data.authorization_url, reference: result.data.reference });
  } catch (e) {
    if (bookingId && db) await db.from("thoci_tv_presenter_bookings").update({ status: "payment_failed", payment_status: "failed" }).eq("id", bookingId);
    console.error("tv presenter initialize",e); res.status(500).json({ error: "Could not start the booking payment. Please try again." });
  }
});
app.post("/api/tv-presenters/verify", async (req,res) => {
  try {
    if (!db || !PAYSTACK_KEY) return res.status(503).json({ error: "Payment verification is unavailable." });
    const id = String(req.body?.booking_id || ""), access = String(req.body?.access_token || ""), reference = String(req.body?.reference || "");
    if (!/^[0-9a-f-]{36}$/i.test(id) || access.length < 30 || reference.length < 5) return res.status(400).json({ error: "Invalid booking verification details." });
    const { data: booking, error } = await db.from("thoci_tv_presenter_bookings").select("*").eq("id",id).eq("access_token_hash",await tvTokenHash(access)).single();
    if (error || !booking) return res.status(404).json({ error: "Booking not found." });
    if (booking.payment_status === "paid" && booking.payment_reference === reference) return res.json({ ok:true, message:"Payment already verified. Your TV slot is scheduled." });
    if (booking.payment_reference !== reference) return res.status(400).json({ error: "Payment reference does not match this booking." });
    const verify = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), { headers: { Authorization: "Bearer " + PAYSTACK_KEY } });
    const result = await verify.json(), tx = result?.data;
    const meta = typeof tx?.metadata === "string" ? (()=>{try{return JSON.parse(tx.metadata)}catch{return {}}})() : (tx?.metadata || {});
    if (!verify.ok || !result?.status || tx?.status !== "success" || tx?.currency !== "NGN" ||
        Number(tx?.amount) !== booking.amount_ngn * 100 || String(tx?.reference || "") !== reference ||
        String(meta?.booking_id || "") !== id || String(tx?.customer?.email || "").toLowerCase() !== booking.presenter_email) {
      return res.status(402).json({ error: "A successful payment matching this exact booking could not be verified." });
    }
    const { error: updateError } = await db.from("thoci_tv_presenter_bookings").update({ payment_status:"paid", status:"scheduled", updated_at:new Date().toISOString() }).eq("id",id);
    if (updateError) throw updateError;
    const starts = new Date(booking.starts_at), ends = new Date(booking.ends_at);
    const weekday = tvParts(starts).day;
    const { error: scheduleError } = await db.from("thoci_broadcast_schedule").insert({
      title:booking.programme_title, description:booking.programme_description,
      presenter:booking.presenter_name, starts_at:booking.starts_at, ends_at:booking.ends_at,
      category:"Paid TV Presenter Programme", source_kind:"live", published:true, status:"scheduled", media_url:null
    });
    if (scheduleError) {
      await db.from("thoci_tv_presenter_bookings").update({ status:"pending_payment", payment_status:"pending" }).eq("id",id);
      throw scheduleError;
    }
    res.json({ ok:true, message:"Payment verified. Your presenter programme has been added to the THOCI TV schedule.", booking:{ id, title:booking.programme_title, starts_at:booking.starts_at, ends_at:booking.ends_at, duration_minutes:booking.duration_minutes, amount_ngn:booking.amount_ngn } });
  } catch (e) { console.error("tv presenter verify",e); res.status(500).json({ error:"Could not verify or schedule this booking. Please contact the THOCI TV desk." }); }
});
app.post("/api/tv-presenters/status", async (req,res) => {
  try {
    if (!db) return res.status(503).json({ error:"Service unavailable." });
    const id=String(req.body?.booking_id||""), access=String(req.body?.access_token||"");
    if (!/^[0-9a-f-]{36}$/i.test(id)||access.length<30) return res.status(400).json({error:"Invalid booking access."});
    const {data,error}=await db.from("thoci_tv_presenter_bookings").select("id,presenter_name,presenter_email,programme_title,duration_minutes,amount_ngn,starts_at,ends_at,status,payment_status,recording_url,recording_status,created_at").eq("id",id).eq("access_token_hash",await tvTokenHash(access)).single();
    if(error||!data)return res.status(404).json({error:"Booking not found."});
    res.json({ok:true,booking:data});
  } catch(e){res.status(500).json({error:"Could not load booking."});}
});
app.get("/api/tv-presenters/admin", async (req,res) => {
  try {
    if (!(await requireThociAdmin(req))) return res.status(403).json({error:"Authorised THOCI administrator access required."});
    const {data,error}=await db.from("thoci_tv_presenter_bookings").select("*").order("starts_at",{ascending:false}).limit(500);
    if(error)throw error;res.json({ok:true,bookings:data||[]});
  } catch(e){console.error("tv presenter admin",e);res.status(500).json({error:"Could not load presenter bookings."});}
});
app.patch("/api/tv-presenters/admin/:id", async (req,res) => {
  try {
    if (!(await requireThociAdmin(req))) return res.status(403).json({error:"Authorised THOCI administrator access required."});
    const id=String(req.params.id||""), status=String(req.body?.status||"");
    if(!/^[0-9a-f-]{36}$/i.test(id)||!["scheduled","cancelled","completed"].includes(status))return res.status(400).json({error:"Invalid booking action."});
    const patch={status,updated_at:new Date().toISOString()};
    if(typeof req.body?.recording_url==="string" && req.body.recording_url.startsWith("https://")){patch.recording_url=req.body.recording_url;patch.recording_status="ready";}
    const {data,error}=await db.from("thoci_tv_presenter_bookings").update(patch).eq("id",id).select("id,status,recording_url,recording_status").single();
    if(error)throw error;res.json({ok:true,booking:data});
  } catch(e){console.error("tv presenter admin update",e);res.status(500).json({error:"Could not update booking."});}
});



app.post("/api/dreams/initialize", async (req, res) => {
  try {
    const user = await requireSessionUser(req);
    if (!user) return res.status(401).json({ error: "Please sign in before making an offering." });
    const amount = Number(req.body?.amount_ngn);
    const requestType = req.body?.request_type === "personal_prophecy" ? "personal_prophecy" : "dream";
    const contact = String(req.body?.contact || "").trim();
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100000000 || contact.length < 7 || contact.length > 50) {
      return res.status(400).json({ error: "Enter a valid offering amount and WhatsApp/phone number." });
    }
    if (!PAYSTACK_KEY || !db) return res.status(503).json({ error: "The secure payment service is not configured. Please contact the THOCI Office." });
    const email = String(user.email || "").trim();
    if (!email) return res.status(400).json({ error: "Your account needs a verified email address before payment." });
    const memberName = String(user.user_metadata?.full_name || user.user_metadata?.name || email.split("@")[0]).slice(0,120);
    const { data: dream, error: insertError } = await db.from("thoci_dream_offerings").insert({
      user_id: user.id, member_name: memberName, member_email: email, member_contact: contact,
      amount_ngn: amount, request_type: requestType, payment_status: "pending", status: "awaiting_payment"
    }).select("id").single();
    if (insertError || !dream?.id) throw insertError || new Error("Could not create your dream request.");
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST", headers: { Authorization: "Bearer " + PAYSTACK_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        email, amount: String(amount * 100), currency: "NGN",
        callback_url: "https://thoci-tv.onrender.com/dream-centre.html?payment=return&dream_id=" + encodeURIComponent(dream.id),
        metadata: { purpose: requestType === "personal_prophecy" ? "THOCI personal prophecy request" : "THOCI dream interpretation request", request_type: requestType, dream_id: dream.id, user_id: user.id, amount_ngn: amount }
      })
    });
    const result = await response.json();
    if (!response.ok || !result?.status || !result?.data?.authorization_url || !result?.data?.reference) {
      await db.from("thoci_dream_offerings").update({ payment_status: "failed" }).eq("id", dream.id);
      return res.status(502).json({ error: "Paystack could not start this payment. Please try again." });
    }
    const { error: updateError } = await db.from("thoci_dream_offerings").update({ payment_reference: result.data.reference, updated_at: new Date().toISOString() }).eq("id", dream.id).eq("user_id", user.id);
    if (updateError) throw updateError;
    res.json({ ok: true, authorization_url: result.data.authorization_url, reference: result.data.reference });
  } catch (err) { console.error("dream offering initialize", err); res.status(500).json({ error: "Could not start your offering payment. Please try again." }); }
});

app.post("/api/dreams/verify", async (req, res) => {
  try {
    const user = await requireSessionUser(req);
    if (!user) return res.status(401).json({ error: "Please sign in again to verify your offering." });
    const { dream_id, reference } = req.body || {};
    if (!dream_id || !reference || !PAYSTACK_KEY || !db) return res.status(400).json({ error: "Missing payment details." });
    const { data: dream, error } = await db.from("thoci_dream_offerings").select("*").eq("id", dream_id).eq("user_id", user.id).single();
    if (error || !dream) return res.status(404).json({ error: "Your dream request could not be found." });
    if (dream.payment_status === "paid" && dream.payment_reference === reference) return res.json({ ok: true, message: "Offering already verified. You can submit your private request." });
    if (dream.payment_reference !== reference) return res.status(400).json({ error: "This payment reference does not match your offering." });
    const verify = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), { headers: { Authorization: "Bearer " + PAYSTACK_KEY } });
    const result = await verify.json(), tx = result?.data;
    if (!verify.ok || !result.status || tx?.status !== "success" || Number(tx?.amount) !== dream.amount_ngn * 100 || tx?.currency !== "NGN" || tx?.metadata?.dream_id !== dream.id || tx?.metadata?.user_id !== user.id) {
      return res.status(402).json({ error: "Paystack could not verify the exact offering for this dream request." });
    }
    const { error: updateError } = await db.from("thoci_dream_offerings").update({ payment_status: "paid", status: "awaiting_dream", paid_at: tx.paid_at || new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", dream.id).eq("user_id", user.id);
    if (updateError) throw updateError;
    res.json({ ok: true, message: "Offering verified successfully. Your private request form is now available." });
  } catch (err) { console.error("dream offering verify", err); res.status(500).json({ error: "Could not verify your offering. Please try again." }); }
});

app.post("/api/dreams/submit", async (req, res) => {
  try {
    const user = await requireSessionUser(req);
    if (!user) return res.status(401).json({ error: "Please sign in to submit your dream." });
    const dreamId = req.body?.dream_id, dreamText = String(req.body?.dream_text || "").trim();
    if (!dreamId || dreamText.length < 10 || dreamText.length > 10000) return res.status(400).json({ error: "Please enter at least 10 characters (maximum 10,000)." });
    const { data: dream, error } = await db.from("thoci_dream_offerings").select("id,payment_status,status").eq("id", dreamId).eq("user_id", user.id).single();
    if (error || !dream) return res.status(404).json({ error: "Dream request not found." });
    if (dream.payment_status !== "paid" || dream.status !== "awaiting_dream") return res.status(403).json({ error: "A verified offering is required before this request can be submitted." });
    const { error: updateError } = await db.from("thoci_dream_offerings").update({ dream_text: dreamText, status: "submitted", submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", dreamId).eq("user_id", user.id);
    if (updateError) throw updateError;
    await notifyDreamAdmins(dreamId);
    res.json({ ok: true, message: "Your request has been submitted privately to the THOCI Office." });
  } catch (err) { console.error("dream submission", err); res.status(500).json({ error: "Could not submit your dream at this time." }); }
});

app.post("/api/dreams/respond", async (req, res) => {
  try {
    const user = await requireSessionUser(req);
    if (!user) return res.status(401).json({ error: "Please sign in." });
    const { data: admin } = await db.from("thoci_admins").select("email,enabled").eq("email", user.email || "").eq("enabled", true).maybeSingle();
    if (!admin) return res.status(403).json({ error: "Only an authorised THOCI administrator can respond to submitted requests." });
    const dreamId = req.body?.dream_id, interpretation = String(req.body?.interpretation || "").trim();
    if (!dreamId || interpretation.length < 10 || interpretation.length > 10000) return res.status(400).json({ error: "Enter an interpretation of at least 10 characters (maximum 10,000)." });
    const { data: target, error: findError } = await db.from("thoci_dream_offerings").select("id,payment_status,status").eq("id", dreamId).single();
    if (findError || !target || target.payment_status !== "paid" || !["submitted","responded"].includes(target.status)) return res.status(404).json({ error: "A paid and submitted request could not be found." });
    const { error } = await db.from("thoci_dream_offerings").update({ interpretation, status: "responded", responded_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", dreamId);
    if (error) throw error;
    res.json({ ok: true });
  } catch (err) { console.error("dream interpretation response", err); res.status(500).json({ error: "Could not save the private interpretation." }); }
});



/**
 * Paystack sends charge.success independently of the customer's browser callback.
 * This endpoint verifies the signature, re-verifies the transaction with Paystack,
 * and idempotently reconciles the matching THOCI order/booking.
 */
function safeSignatureEqual(expectedHex, suppliedHex) {
  if (!/^[a-f0-9]{128}$/i.test(String(suppliedHex || ""))) return false;
  const expected = Buffer.from(expectedHex, "hex");
  const supplied = Buffer.from(String(suppliedHex), "hex");
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

function validPaystackWebhook(req) {
  const raw = req.rawBody;
  if (!raw || !Buffer.isBuffer(raw)) return false;

  // Current Paystack signing-secret format (when PAYSTACK_WEBHOOK_SECRET is configured).
  const modern = String(req.headers["paystack-signature"] || "");
  const webhookSecret = process.env.PAYSTACK_WEBHOOK_SECRET;
  if (modern && webhookSecret) {
    const parts = modern.split(",");
    const timestampPart = parts.find(part => part.trim().startsWith("t="));
    const timestamp = Number(timestampPart?.trim().slice(2));
    if (Number.isFinite(timestamp) && Math.abs(Date.now() / 1000 - timestamp) <= 300) {
      const signed = parts.filter(part => part.trim().startsWith("v1="));
      const expected = createHmac("sha512", webhookSecret).update(String(timestamp) + "." ).update(raw).digest("hex");
      if (signed.some(part => {
        const value = part.trim().slice(3);
        const signature = value.includes(":") ? value.slice(value.indexOf(":") + 1) : value;
        return safeSignatureEqual(expected, signature);
      })) return true;
    }
  }

  // Legacy signature remains supported while Paystack sends X-Paystack-Signature.
  const legacy = String(req.headers["x-paystack-signature"] || "");
  if (PAYSTACK_KEY && legacy) {
    const expected = createHmac("sha512", PAYSTACK_KEY).update(raw).digest("hex");
    if (safeSignatureEqual(expected, legacy)) return true;
  }
  return false;
}

function paystackMetadata(value) {
  if (typeof value === "string") {
    try { return JSON.parse(value); } catch { return {}; }
  }
  return value && typeof value === "object" ? value : {};
}

async function fetchVerifiedPaystackTransaction(reference) {
  const response = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), {
    headers: { Authorization: "Bearer " + PAYSTACK_KEY }
  });
  const result = await response.json();
  if (!response.ok || !result?.status || result?.data?.status !== "success" ||
      result?.data?.currency !== "NGN" || String(result?.data?.reference || "") !== String(reference)) {
    throw new Error("Paystack transaction verification did not confirm a successful NGN payment.");
  }
  return result.data;
}

app.post("/api/paystack/webhook", async (req, res) => {
  const raw = req.rawBody;
  if (!raw || !Buffer.isBuffer(raw)) return res.status(400).json({ error: "Missing raw webhook body." });

  // Authenticate at the central boundary before forwarding any payment event.
  if (!validPaystackWebhook(req)) return res.status(401).json({ error: "Invalid Paystack webhook signature." });

  // Central fan-out: downstream applications verify the original Paystack
  // signature independently before touching their own isolated databases.
  const targets = [
    "https://heirs-international-university-n7gr.onrender.com/api/payments/webhook",
    "https://judah-one-business-manager-v778.onrender.com/api/billing/webhook",
    "https://ouqcgyqeiznwrpvwztin.supabase.co/functions/v1/business-subscriptions/webhook",
    "https://ouqcgyqeiznwrpvwztin.supabase.co/functions/v1/telecom-api/paystack-webhook"
  ];
  const forwardHeaders = { "Content-Type": "application/json" };
  const legacySignature = String(req.headers["x-paystack-signature"] || "");
  const modernSignature = String(req.headers["paystack-signature"] || "");
  if (legacySignature) forwardHeaders["x-paystack-signature"] = legacySignature;
  if (modernSignature) forwardHeaders["paystack-signature"] = modernSignature;

  const deliveries = await Promise.all(targets.map(async (url) => {
    try {
      const response = await fetch(url, {
        method: "POST", headers: forwardHeaders, body: raw,
        signal: AbortSignal.timeout(4500)
      });
      return { url, ok: response.ok, status: response.status };
    } catch (error) {
      console.error("Paystack downstream delivery failed", url, error?.message || error);
      return { url, ok: false, status: 0 };
    }
  }));
  const failedDeliveries = deliveries.filter(item => !item.ok);
  if (failedDeliveries.length) {
    console.error("Paystack central fan-out incomplete", failedDeliveries);
    return res.status(503).json({ error: "One or more payment applications have not acknowledged the event." });
  }

  const event = req.body || {};
  if (event.event !== "charge.success") return res.sendStatus(200);
  const incoming = event.data || {};
  const meta = paystackMetadata(incoming.metadata);
  const isThociPayment = !!(meta.booking_id || meta.order_id || meta.campaign_id || meta.dream_id ||
    String(meta.purpose || "").toUpperCase().startsWith("THOCI"));
  if (!isThociPayment) return res.sendStatus(200);

  // THOCI's own database and Paystack credentials are required only for THOCI
  // references; the other applications have already received the signed event.
  if (!PAYSTACK_KEY || !db) return res.status(503).json({ error: "THOCI payment reconciliation is not configured." });
  if (!validPaystackWebhook(req)) return res.status(401).json({ error: "Invalid Paystack webhook signature." });

  try {
    const incoming = req.body?.data || {};
    const reference = String(incoming.reference || "");
    if (reference.length < 5) return res.status(400).json({ error: "Missing transaction reference." });

    // Never trust the webhook payload alone: verify the reference directly with Paystack.
    const tx = await fetchVerifiedPaystackTransaction(reference);
    const meta = paystackMetadata(tx.metadata);
    const amountKobo = Number(tx.amount);
    const paidAt = tx.paid_at || tx.transaction_date || new Date().toISOString();
    const email = String(tx.customer?.email || "").trim().toLowerCase();

    if (!Number.isSafeInteger(amountKobo) || amountKobo < 100 || !email) {
      return res.status(400).json({ error: "Invalid verified payment details." });
    }

    const matchPayment = (record, expectedEmail) =>
      record && record.payment_reference === reference &&
      amountKobo === Math.round(Number(record.amount_ngn) * 100) &&
      email === String(expectedEmail || "").trim().toLowerCase();

    // Bookstore orders
    if (meta.order_id && meta.purpose === "THOCI Christian Bookstore purchase") {
      const { data: order, error } = await db.from("thoci_book_orders")
        .select("id,amount_ngn,payment_reference,payment_status,customer_email")
        .eq("id", String(meta.order_id)).maybeSingle();
      if (error) throw error;
      if (!matchPayment(order, order?.customer_email)) return res.status(200).json({ ok: true, ignored: "order_mismatch" });
      if (order.payment_status !== "paid") {
        const { error: updateError } = await db.from("thoci_book_orders")
          .update({ payment_status: "paid" }).eq("id", order.id).eq("payment_reference", reference);
        if (updateError) throw updateError;
      }
      return res.sendStatus(200);
    }

    // Paid advertising applications remain pending moderation until approved by THOCI.
    if (meta.campaign_id && meta.purpose === "THOCI TV advertising campaign") {
      const { data: campaign, error } = await db.from("thoci_advertising_campaigns")
        .select("id,amount_ngn,payment_reference,payment_status,advertiser_email")
        .eq("id", String(meta.campaign_id)).maybeSingle();
      if (error) throw error;
      if (!matchPayment(campaign, campaign?.advertiser_email)) return res.status(200).json({ ok: true, ignored: "campaign_mismatch" });
      if (campaign.payment_status !== "paid") {
        const { error: updateError } = await db.from("thoci_advertising_campaigns")
          .update({ payment_status: "paid", paid_at: paidAt, status: "pending_review", updated_at: new Date().toISOString() })
          .eq("id", campaign.id).eq("payment_reference", reference);
        if (updateError) throw updateError;
      }
      return res.sendStatus(200);
    }

    // Dream / personal-prophecy offerings
    if (meta.dream_id && (meta.request_type === "dream" || meta.request_type === "personal_prophecy")) {
      const { data: dream, error } = await db.from("thoci_dream_offerings")
        .select("id,amount_ngn,payment_reference,payment_status,member_email,user_id,status")
        .eq("id", String(meta.dream_id)).maybeSingle();
      if (error) throw error;
      if (!matchPayment(dream, dream?.member_email) || String(meta.user_id || "") !== String(dream?.user_id || "")) {
        return res.status(200).json({ ok: true, ignored: "offering_mismatch" });
      }
      if (dream.payment_status !== "paid") {
        const { error: updateError } = await db.from("thoci_dream_offerings")
          .update({ payment_status: "paid", status: "awaiting_dream", paid_at: paidAt, updated_at: new Date().toISOString() })
          .eq("id", dream.id).eq("payment_reference", reference);
        if (updateError) throw updateError;
      }
      return res.sendStatus(200);
    }

    // Paid Radio presenter bookings
    if (meta.booking_id && meta.purpose === "THOCI Radio Presenter Booking") {
      const { data: booking, error } = await db.from("thoci_radio_presenter_bookings")
        .select("id,amount_ngn,payment_reference,payment_status,presenter_email,presenter_name,programme_title,programme_description,starts_at,ends_at,status")
        .eq("id", String(meta.booking_id)).maybeSingle();
      if (error) throw error;
      if (!matchPayment(booking, booking?.presenter_email)) return res.status(200).json({ ok: true, ignored: "radio_booking_mismatch" });
      if (booking.payment_status !== "paid") {
        const { error: updateError } = await db.from("thoci_radio_presenter_bookings")
          .update({ payment_status: "paid", status: "scheduled", updated_at: new Date().toISOString() })
          .eq("id", booking.id).eq("payment_reference", reference);
        if (updateError) throw updateError;
      }
      const { data: existing, error: findError } = await db.from("thoci_radio_schedule")
        .select("id").eq("title", booking.programme_title).eq("starts_at", booking.starts_at).limit(1);
      if (findError) throw findError;
      if (!existing?.length) {
        const weekday = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", weekday: "short" }).format(new Date(booking.starts_at));
        const dayOfWeek = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(weekday);
        const { error: scheduleError } = await db.from("thoci_radio_schedule").insert({
          schedule_kind: "broadcast", day_of_week: dayOfWeek, title: booking.programme_title,
          description: booking.programme_description, presenter: booking.presenter_name,
          starts_at: booking.starts_at, ends_at: booking.ends_at, is_active: true, media_url: null
        });
        if (scheduleError) throw scheduleError;
      }
      return res.sendStatus(200);
    }

    // Paid TV presenter bookings
    if (meta.booking_id && meta.purpose === "THOCI TV Presenter Booking") {
      const { data: booking, error } = await db.from("thoci_tv_presenter_bookings")
        .select("id,amount_ngn,payment_reference,payment_status,presenter_email,presenter_name,programme_title,programme_description,starts_at,ends_at,status")
        .eq("id", String(meta.booking_id)).maybeSingle();
      if (error) throw error;
      if (!matchPayment(booking, booking?.presenter_email)) return res.status(200).json({ ok: true, ignored: "tv_booking_mismatch" });
      if (booking.payment_status !== "paid") {
        const { error: updateError } = await db.from("thoci_tv_presenter_bookings")
          .update({ payment_status: "paid", status: "scheduled", updated_at: new Date().toISOString() })
          .eq("id", booking.id).eq("payment_reference", reference);
        if (updateError) throw updateError;
      }
      const { data: existing, error: findError } = await db.from("thoci_broadcast_schedule")
        .select("id").eq("title", booking.programme_title).eq("starts_at", booking.starts_at).limit(1);
      if (findError) throw findError;
      if (!existing?.length) {
        const { error: scheduleError } = await db.from("thoci_broadcast_schedule").insert({
          title: booking.programme_title, description: booking.programme_description,
          presenter: booking.presenter_name, starts_at: booking.starts_at, ends_at: booking.ends_at,
          category: "Paid TV Presenter Programme", source_kind: "live", published: true,
          status: "scheduled", media_url: null
        });
        if (scheduleError) throw scheduleError;
      }
      return res.sendStatus(200);
    }

    // Unknown payment metadata is safely acknowledged and never credited to a THOCI record.
    return res.status(200).json({ ok: true, ignored: "unrecognised_payment_metadata" });
  } catch (error) {
    console.error("Paystack webhook processing failed", error?.message || error);
    // Non-2xx makes Paystack retry the event after a transient failure.
    return res.status(500).json({ error: "Payment notification could not be reconciled yet." });
  }
});

const port = process.env.PORT || 10000;
app.listen(port, "0.0.0.0", () => console.log("THOCI Office API listening on " + port));
