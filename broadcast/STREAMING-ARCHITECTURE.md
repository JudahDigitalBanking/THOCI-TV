# THOCI TV — free phone broadcast and 24/7 channel status

## What is implemented in the app
- THOCI TV website with published video/audio catalogue, a viewer-side continuous playlist, programme guide and administrator scheduling.
- Android/iPhone phone-camera live studio using LiveKit WebRTC. An authorised THOCI administrator can publish camera and microphone to the THOCI live room while the browser stays open.
- Public live viewer can join the same THOCI room from the THOCI TV live page.
- LiveKit recording workflow can save a live programme to Supabase Storage and publish it into the THOCI video catalogue when the required LiveKit and S3-compatible storage credentials are configured.
- Social simulcast relay supports sending the same LiveKit room to Facebook and YouTube RTMPS outputs when the respective server URLs and stream keys are configured as Supabase Edge Function Secrets.
- The phone-studio shortcut scrolls to the integrated live studio. No second, misleading camera recorder is presented.

## How phone live broadcasting works
1. Sign in to THOCI TV with an authorised administrator account.
2. Open Admin → Broadcast Control Room → Phone Live Studio.
3. Enter the programme title and tap **START LIVE**.
4. Allow camera and microphone permissions. Keep the page open and the phone powered.
5. Viewers open THOCI TV → Live and tap **Join live broadcast**.
6. Tap **END BROADCAST** when finished. If cloud recording is configured, the recording is finalised and published to the video library.

The live studio requires these Supabase Edge Function Secrets:
- `LIVEKIT_URL`
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`

These are server-side secrets; never place them in public JavaScript or send them in chat.

## Facebook and YouTube simulcast
The `thoci-facebook-relay` Edge Function now supports both destinations in one LiveKit egress session. Configure the following Supabase Edge Function Secrets only after generating the stream keys inside THOCI's own official social accounts:
- `FACEBOOK_RTMPS_URL`
- `FACEBOOK_STREAM_KEY`
- `YOUTUBE_RTMPS_URL`
- `YOUTUBE_STREAM_KEY`

At least one complete destination pair is required for social simulcast. Keys must be kept private and should be rotated if exposed. Social platform account eligibility, live-streaming permissions and stream-key restrictions still apply. For no-surprise billing protection, both social egress and cloud recording are blocked unless the owner explicitly sets `THOCI_ENABLE_EGRESS_ON_FREE_PLAN=true` after verifying the account is on LiveKit's free Build plan and understands its hard caps. The flag is not set by this code change.

## Recording storage
The recording function additionally requires:
- `THOCI_RECORDING_S3_ACCESS_KEY`
- `THOCI_RECORDING_S3_SECRET`
- `THOCI_RECORDING_S3_REGION`
- `THOCI_RECORDING_S3_ENDPOINT`
- Optional `THOCI_RECORDING_BUCKET` (defaults to `thoci-media`)
- `SUPABASE_SERVICE_ROLE_KEY`

Recording storage is not assumed to be free or unlimited. Do not configure a paid storage service without the owner's approval.

## What is not a true 24/7 broadcast
The channel playlist in the browser is a viewer-side playlist. It loops while the viewer's browser/device is active, but it is not a channel playout engine. A phone LiveKit broadcast also ends when the broadcaster disconnects or the phone/browser stops.

A true 24/7 channel needs a separate continuously running scheduler/encoder, video origin and delivery bandwidth. The existing Render static website cannot run this workload. The current free Render web service also cannot be treated as an always-on broadcast encoder. No free, unlimited, reliable 24/7 video-origin/CDN service is provisioned. This project therefore does not claim that THOCI TV is transmitting 24 hours a day when no one is watching.

## Content and rights
Only publish THOCI-owned, public-domain, or properly licensed sermons, worship music, films and programmes. Publicly viewable links do not automatically grant rebroadcast rights. The existing video catalogue may embed third-party players; that is not the same as rebroadcasting those works as a THOCI channel.

## Free-only operating boundary
The app changes and open-source integration code do not require a new paid subscription. LiveKit Cloud's free Build plan has hard usage caps; once its included allowance is exhausted, new requests fail rather than converting automatically to overage charges. Paid plans can incur metered overages. Verify the actual project plan and usage in the LiveKit dashboard before enabling egress. The owner must explicitly enable `THOCI_ENABLE_EGRESS_ON_FREE_PLAN=true` only after confirming the free plan; this code does not set that flag. Supabase Storage and any separately provisioned service also have their own limits. No paid service or new paid resource has been activated by these changes.

## TikTok LIVE external RTMP readiness

The secure social relay also recognises a TikTok destination when the account is granted TikTok's external streaming permission and the owner configures these Supabase Edge Function Secrets:
- `TIKTOK_RTMP_URL` — TikTok-provided RTMP/RTMPS server URL
- `TIKTOK_STREAM_KEY` — TikTok-provided stream key

The relay never exposes these values to the browser. Its authenticated status response reports whether TikTok credentials are configured, and a start request includes TikTok alongside any configured Facebook/YouTube destinations. TikTok eligibility is controlled by TikTok; this code cannot grant RTMP access or generate a stream key. Do not configure placeholder credentials. The existing `THOCI_ENABLE_EGRESS_ON_FREE_PLAN=true` owner gate still applies before any social egress can start, and must not be enabled until the LiveKit plan and usage caps have been checked.
