import express from "express";
import cors from "cors";
import { createClient } from "@supabase/supabase-js";

const app = express();
app.use(express.json({ limit: "100kb" }));
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || "https://thoci-tv.onrender.com" }));

const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;
const PAYSTACK_KEY = process.env.PAYSTACK_SECRET_KEY;

app.get("/health", (_, res) => res.json({ ok: true, service: "thoci-office-api", configured: { supabase: !!db, paystack: !!PAYSTACK_KEY } }));

app.post("/api/counselling/initialize", async (req, res) => {
  try {
    const { name, contact, email, amount, message } = req.body || {};
    const naira = Number(amount);
    if (!name || !contact || !email || !Number.isSafeInteger(naira) || naira < 1 || naira > 100000000) {
      return res.status(400).json({ error: "Please provide your name, WhatsApp number, email and a valid amount in naira." });
    }
    if (!PAYSTACK_KEY) return res.status(503).json({ error: "Paystack is not configured. Please contact the Office." });
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: { Authorization: "Bearer " + PAYSTACK_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        amount: String(naira * 100),
        currency: "NGN",
        callback_url: "https://thoci-tv.onrender.com/#office",
        metadata: {
          purpose: "Voluntary contribution for private one-on-one pastoral counselling",
          name: String(name).slice(0, 120),
          contact: String(contact).slice(0, 80),
          counselling_message: String(message || "").slice(0, 1000)
        }
      })
    });
    const result = await response.json();
    if (!response.ok || !result?.status || !result?.data?.authorization_url) {
      console.error("Paystack initialization failed", result?.message || response.status);
      return res.status(502).json({ error: "Paystack could not start this payment. Please try again." });
    }
    res.json({ ok: true, authorization_url: result.data.authorization_url, reference: result.data.reference });
  } catch (err) {
    console.error("counselling payment initialization error", err);
    res.status(500).json({ error: "Could not start payment at this time. Please try again." });
  }
});

app.post("/api/counselling/verify", async (req, res) => {
  try {
    const { reference, name, contact, email, message } = req.body || {};
    if (!reference || String(reference).length < 5 || !name || !contact) return res.status(400).json({ error: "Please provide the payment reference, name and WhatsApp number." });
    if (!PAYSTACK_KEY || !db) return res.status(503).json({ error: "Payment verification service is not configured yet." });
    const verify = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), { headers: { Authorization: "Bearer " + PAYSTACK_KEY } });
    const result = await verify.json();
    const tx = result?.data;
    if (!verify.ok || !result.status || tx?.status !== "success" || !Number.isFinite(Number(tx?.amount)) || Number(tx.amount) < 1 || tx?.currency !== "NGN") return res.status(402).json({ error: "A successful NGN payment could not be verified. Please check the reference and try again." });
    const paidNaira = Number(tx.amount) / 100;
    const paidAt = tx.paid_at || tx.transaction_date || "";
    const savedMsg = "PRIVATE COUNSELLING REQUEST — PAYMENT VERIFIED\nVoluntary amount paid: NGN " + paidNaira.toLocaleString("en-NG") + "\nReference: " + reference + "\nPaid at: " + paidAt + "\nReason: " + (message || "Not provided");
    const { error } = await db.from("thoci_submissions").insert({ submission_type: "Prayer / counselling", name, contact, email: email || null, category: "Apostle Judah One Office — Paid Counselling (PAYMENT VERIFIED) — Voluntary contribution NGN " + paidNaira, message: savedMsg });
    if (error) throw error;
    res.json({ ok: true, message: "Payment verified. The Office will contact you to arrange your private session." });
  } catch (err) { console.error("payment verify error", err); res.status(500).json({ error: "Could not verify payment at this time. Please contact the Office." }); }
});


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
    const callback = "https://thoci-tv.onrender.com/?book_order=" + encodeURIComponent(orderId) + "#bookstore";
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

const port = process.env.PORT || 10000;
app.listen(port, "0.0.0.0", () => console.log("THOCI Office API listening on " + port));
