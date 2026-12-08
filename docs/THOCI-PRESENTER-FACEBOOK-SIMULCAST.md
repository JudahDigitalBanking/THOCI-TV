# THOCI Radio — Presenter Facebook simulcast readiness

## Current state

The Radio presenter booking flow already supports:
- 30-minute, 60-minute and 120-minute paid bookings.
- Slot availability checks against the published Radio schedule and existing presenter bookings.
- Paystack payment initialization and server-side transaction verification.
- Private booking access tokens and recording download links after recording finalisation.
- An authenticated THOCI administrator view for managing bookings and recording URLs.

The existing `thoci-facebook-relay` Edge Function is a ministry-admin RTMP relay. It is not presenter-specific OAuth and must not be exposed as a presenter control.

## Safe implementation sequence

1. Create/configure a Meta Developer App owned by THOCI and add the Facebook Login product.
2. Configure the exact OAuth redirect URI after the production callback route is deployed:
   `https://thoci-office-api.onrender.com/api/facebook/presenter/callback`
3. Request and obtain Meta approval for the minimum permissions needed to list/manage the consenting user's Pages and create Page Live Videos. Expected permissions to review against the current Meta app use case include `pages_show_list`, `pages_read_engagement`, and `pages_manage_posts`. Meta may require additional review or business verification; confirm the current requirements in App Review before production use.
4. Add server-side secrets to the Render `thoci-office-api` service only:
   - `META_APP_ID`
   - `META_APP_SECRET`
   - `META_REDIRECT_URI` (the exact callback above)
   - `META_GRAPH_API_VERSION` (a currently supported Graph API version)
   Never place the app secret or Page access tokens in browser JavaScript, public GitHub files, or client-visible Supabase settings.
5. Implement OAuth state with short expiry and one-time use, bind the resulting connection to the authenticated presenter/booking owner, encrypt Page tokens at rest, and provide disconnect/revoke handling.
6. At a paid presenter's scheduled programme time, create a Page Live Video using that presenter's selected Page token, obtain its RTMPS ingest endpoint/key, and start a separate LiveKit Egress output for that booking. Do not reuse the ministry Page token or stream key.
7. Stop the presenter-specific egress at the booking end, persist the Facebook video/post reference and final status, and keep THOCI Radio's own stream and recording independent.
8. Add UI states for Not connected, Connected (Page name), Connecting, Live, Ended, and Needs attention. Include a clear consent notice that the presenter is authorising THOCI to publish a live video to the selected Page.
9. Test in Meta Development mode with app-role test users and a test Page before requesting Live-mode access. Test token expiry, revoked permissions, failed egress, schedule overruns, disconnects, and retry behaviour.

## Non-negotiable safeguards

- Never request or store a presenter's Facebook password.
- Never expose access tokens or RTMP stream keys to the browser.
- Never start a paid booking's Facebook simulcast before payment is verified.
- Never silently publish to the ministry's Page as a fallback.
- A failed Facebook destination must not interrupt the THOCI Radio broadcast or its recording.
- Do not enable automatic publishing in production until Meta has approved the required permissions and an end-to-end test has passed.

## Release gate

This feature is not production-ready until Meta App ID/secret are configured securely, the required permissions are approved for Live mode, the OAuth callback and token storage are deployed, and a real test Page broadcast has been started and stopped successfully.

## Official Meta references checked (December 2026)

- [Page Live Videos API](https://developers.facebook.com/docs/graph-api/reference/page/live_videos/) — creates a Page Live Video and returns RTMPS ingest URLs; Meta also documents the 60-day account and 100-follower eligibility thresholds.
- [User Accounts / managed Pages](https://developers.facebook.com/docs/graph-api/reference/user/accounts/) — lists Pages a person has a role on.
- [Page Videos API requirements](https://developers.facebook.com/docs/graph-api/reference/page/videos/) — confirms Page publishing requires a Page token and the relevant Page content task and permissions.

Use the exact currently supported Graph API version and verify permissions in the Meta App Dashboard before implementation; do not assume a permission is approved merely because it is listed in code.
