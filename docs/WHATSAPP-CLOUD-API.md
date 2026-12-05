# THOCI TV WhatsApp Cloud API

The Supabase Edge Function `thoci-whatsapp-webhook` is the webhook endpoint for the Meta WhatsApp Business Platform.

## Webhook URL

`https://jqvwvayrjmwphgpdnrbm.supabase.co/functions/v1/thoci-whatsapp-webhook`

## Required Supabase Edge Function secrets

Set these in Supabase Dashboard → Edge Functions → Secrets. Do not put them in GitHub, website JavaScript, or chat.

- `WHATSAPP_VERIFY_TOKEN` — create a long random value; enter the same value in Meta's webhook verification form.
- `WHATSAPP_ACCESS_TOKEN` — the WhatsApp Cloud API access token from the Meta app.
- `WHATSAPP_PHONE_NUMBER_ID` — the numeric Phone Number ID shown in WhatsApp API Setup (not the public phone number).
- `META_APP_SECRET` — App Secret from Meta App Settings → Basic; used to verify webhook signatures.
- Optional `WHATSAPP_AUTO_REPLY` — set to `false` to disable automatic acknowledgements; defaults to enabled.

Never commit these values. Rotate any credential that has been exposed.

## Meta configuration

In the Meta Developer app, open WhatsApp → Configuration (or Webhooks), set the callback URL above and the exact same verify token, complete verification, then subscribe the WhatsApp Business Account to the `messages` field. The app must be in the appropriate live/approved state and the business number must be onboarded to Cloud API.

## Behaviour

- GET requests implement Meta's webhook challenge.
- POST requests verify `X-Hub-Signature-256` using the Meta App Secret.
- Inbound text messages receive a short acknowledgement through the Cloud API.
- Delivery/status events are acknowledged and not replied to.
- The function does not initiate unsolicited marketing messages.

## Free-tier note

The code uses the existing THOCI-TV Supabase project and does not create a new project or paid service. Meta/WhatsApp messaging eligibility, pricing, templates, and limits are controlled by Meta and can change; a free app setup does not guarantee every message category is free.
