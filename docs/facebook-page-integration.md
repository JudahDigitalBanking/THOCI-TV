# THOCI TV Facebook Page integration

Target Page: **THOCI TV – The Heirs Of Christ International**  
Meta Page ID: `1428043007067334`  
Meta app: `THOCI TV` (App ID `1687867393058149`)

## What this adds
- Admin-only OAuth connection to the named Facebook Page.
- Encrypted Page access token storage (AES-256-GCM) in a table inaccessible to anon/authenticated clients.
- Connection status, disconnect, and a server-side Page feed publisher.
- No Facebook credentials or Page tokens in browser code.

## Required Supabase migration
Run `supabase/migrations/202612050001_thoci_facebook_page_connection.sql` against the THOCI-TV project.

## Deploy
Deploy `supabase/functions/thoci-facebook-page/index.ts` as Edge Function `thoci-facebook-page` with **JWT verification disabled at the gateway**. This is required because Meta's OAuth callback is a server-to-server browser redirect and does not carry a Supabase JWT. The function independently verifies the HMAC-signed, short-lived OAuth state on the callback, and validates the Supabase user session plus THOCI administrator role for every dashboard POST action. Do not remove these in-function checks.

## Edge Function secrets
Set these in Supabase Edge Function Secrets:
- `META_APP_ID=1687867393058149`
- `META_APP_SECRET` = App Secret from Meta Developer App Settings > Basic (never share it in chat)
- `META_PAGE_ID=1428043007067334`
- `META_REDIRECT_URI=https://jqvwvayrjmwphgpdnrbm.supabase.co/functions/v1/thoci-facebook-page`
- `META_OAUTH_STATE_SECRET` = random high-entropy secret (32+ characters)
- `META_TOKEN_ENCRYPTION_KEY` = base64url encoding of 32 random bytes

The Supabase project provides `SUPABASE_URL`, `SUPABASE_ANON_KEY` / publishable key and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions.

## Meta app configuration
In Meta Developers > THOCI TV > Facebook Login / Facebook Login for Business settings:
- Add the exact redirect URI above to Valid OAuth Redirect URIs.
- Ensure Web OAuth Login is enabled.
- Request `pages_show_list`, `pages_read_engagement`, and `pages_manage_posts`.
- The Page administrator must approve the consent screen and select the target Page.
- Meta App Review / Advanced Access may be required before people outside app roles can use this in Live mode.

## API actions
All dashboard POST calls require the signed-in THOCI admin Supabase access token:
- `{ action: "start" }` returns the Meta OAuth URL.
- `{ action: "status" }` returns the connected Page status (never the token).
- `{ action: "publish", message: "..." }` publishes a text post.
- `{ action: "disconnect" }` revokes the local connection record.

OAuth callback is handled by the same function GET endpoint. OAuth state is HMAC-signed, expires after ten minutes, and binds the flow to the initiating admin account.

## Important limits
This integration publishes text posts to the Page. It does not yet publish uploaded images/videos, auto-post every prophetic word, or mirror live video. Those should be added as separate tested workflows. Meta controls app review, permissions and publishing eligibility; do not promise automatic publishing until the app is approved and the owner has completed OAuth.
