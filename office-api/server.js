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

const port = process.env.PORT || 10000;
app.listen(port, "0.0.0.0", () => console.log("THOCI Office API listening on " + port));
