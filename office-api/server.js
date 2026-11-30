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

app.post("/api/counselling/verify", async (req, res) => {
  try {
    const { reference, name, contact, email, message } = req.body || {};
    if (!reference || String(reference).length < 5 || !name || !contact) return res.status(400).json({ error: "Please provide the payment reference, name and WhatsApp number." });
    if (!PAYSTACK_KEY || !db) return res.status(503).json({ error: "Payment verification service is not configured yet." });
    const verify = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), { headers: { Authorization: "Bearer " + PAYSTACK_KEY } });
    const result = await verify.json();
    const tx = result?.data;
    if (!verify.ok || !result.status || tx?.status !== "success" || Number(tx?.amount) !== 500000 || tx?.currency !== "NGN") return res.status(402).json({ error: "Payment not verified for ₦5,000. Check the reference and payment amount." });
    const paidAt = tx.paid_at || tx.transaction_date || "";
    const savedMsg = "PAID COUNSELLING REQUEST\nVerified payment: NGN 5000\nReference: " + reference + "\nPaid at: " + paidAt + "\nReason: " + (message || "Not provided");
    const { error } = await db.from("thoci_submissions").insert({ submission_type: "Apostle Judah One Office — Paid Counselling (PAYMENT VERIFIED)", name, contact, email: email || null, category: "₦5,000 private counselling — verified", message: savedMsg });
    if (error) throw error;
    res.json({ ok: true, message: "Payment verified. The Office will contact you to arrange your private session." });
  } catch (err) { console.error("payment verify error", err); res.status(500).json({ error: "Could not verify payment at this time. Please contact the Office." }); }
});

const port = process.env.PORT || 10000;
app.listen(port, "0.0.0.0", () => console.log("THOCI Office API listening on " + port));
