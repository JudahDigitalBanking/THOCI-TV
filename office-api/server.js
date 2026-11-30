import express from "express";
import cors from "cors";
import { createClient } from "@supabase/supabase-js";

const app = express();
app.use(express.json({ limit: "100kb" }));
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || "https://thoci-tv.onrender.com" }));

const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;
const AI_KEY = process.env.OPENAI_API_KEY;
const PAYSTACK_KEY = process.env.PAYSTACK_SECRET_KEY;

app.get("/health", (_, res) => res.json({ ok: true, service: "thoci-office-api", configured: { supabase: !!db, ai: !!AI_KEY, paystack: !!PAYSTACK_KEY } }));

app.post("/api/dream", async (req, res) => {
  try {
    const { name, contact, dream } = req.body || {};
    if (!name || !contact || !dream || String(dream).length > 10000) return res.status(400).json({ error: "Please provide name, contact, and dream (maximum 10,000 characters)." });
    if (!db) return res.status(503).json({ error: "Dream submission service is not configured yet." });
    let interpretation = null;
    if (AI_KEY) {
      const ai = await fetch("https://api.openai.com/v1/responses", { method: "POST", headers: { "Authorization": "Bearer " + AI_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ model: process.env.AI_MODEL || "gpt-4.1-mini", input: [{ role: "system", content: "You are the disclosed digital ministry assistant for Apostle Judah One Office. Offer humble Bible-grounded dream reflection, relevant scripture references and 2-4 prayer points. Avoid certainty, predictions, claiming to be Apostle Judah One, or declaring guaranteed prophecy. Encourage discernment and pastoral support for serious matters." }, { role: "user", content: "Dream description: " + dream }] }) });
      const aiBody = await ai.json().catch(() => ({}));
      if (!ai.ok) {
        console.error("OpenAI API request failed", { status: ai.status, error: aiBody?.error?.message || aiBody?.message || "No error message returned" });
      } else {
        interpretation = aiBody.output?.map(x => x.content?.map(c => c.text || "").join("")).join("\n").trim() || null;
        if (!interpretation) console.error("OpenAI API returned no readable interpretation", { responseStatus: ai.status, responseId: aiBody.id || null });
      }
    }
    const savedMessage = "Dream: " + dream + (interpretation ? "\n\nAI Bible-grounded reflection (digital assistant):\n" + interpretation : "");
    const { error } = await db.from("thoci_submissions").insert({ submission_type: "Prayer / counselling", name, contact, category: "Free dream interpretation", message: savedMessage });
    if (error) throw error;
    res.json({ ok: true, interpretation, message: interpretation ? "Dream received and interpreted." : "Dream received. AI interpretation is not yet configured; the Office has received your submission." });
  } catch (err) { console.error("dream error", err); res.status(500).json({ error: "Dream request could not be completed. Please try again." }); }
});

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
