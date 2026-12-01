# THOCI TV — GOtv-style broadcast foundation

## What is in place
- The existing THOCI TV app and its member, media, ministry and administration features remain in place.
- `media-library.js` recognises HLS `.m3u8` stream URLs in the continuous-channel playlist.
- HLS playback uses native browser support where available and hls.js elsewhere.
- The player enables adaptive rendition selection and attempts recovery from recoverable network/media errors.
- The existing curated playlist remains as a fallback.

## What this does not yet provide
The app is not yet a true 24/7 television broadcast. A browser playlist only plays while a viewer's device and page remain active. It cannot keep a channel on air when nobody is watching, and it cannot guarantee uninterrupted playback.

## Production architecture for THOCI TV 1
1. **Ingest:** authorised live camera/studio feed via RTMP or SRT.
2. **Playout:** a continuously running, supervised scheduler that mixes live input, pre-recorded sermons, worship, ministry adverts and programme continuity.
3. **Encoding:** FFmpeg or a managed encoder creates multiple H.264/AAC renditions (for example 1080p, 720p, 480p and 360p) with aligned GOP/keyframes.
4. **Packaging:** HLS master playlist and short media segments, with an optional low-latency profile if the provider supports it.
5. **Origin and CDN:** durable media origin plus CDN delivery; never use the static website host as the video-segment origin.
6. **Player:** this app's HLS playback path; add programme metadata/EPG and reconnect/health status.
7. **Operations:** stream heartbeat, encoder restart policy, schedule monitoring, stream health alerts and a manual emergency slate.

## Launch sequence
- Phase 1: connect one verified THOCI TV 1 HLS master-playlist URL and test on Android, iPhone/Safari and desktop.
- Phase 2: operate a single 24/7 playout channel using THOCI-owned or licensed content.
- Phase 3: add the electronic programme guide, catch-up/VOD and additional THOCI channels only after the first channel is stable.

## Required before going on air
- A streaming-provider account or a separately hosted ingest/encoder/origin/CDN stack.
- A verified stream URL ending in `.m3u8` (typically a master playlist).
- Confirmation that THOCI has the rights to every programme, music track and film broadcast.
- A budget/usage limit for video processing, storage and bandwidth.

## Cost and reliability
The app can remain free to viewers. Professional always-on playout, encoding and CDN bandwidth are not guaranteed to be free. Costs depend heavily on audience size, video quality, viewing hours and provider. Do not enable paid resources or incur usage charges without the owner's explicit approval. Adaptive bitrate streaming reduces buffering but cannot eliminate problems caused by weak mobile networks or device limitations.

## Stream configuration
When the production HLS endpoint is ready, add it as a published video item in the existing THOCI media catalogue using its HTTPS master-playlist URL. The player detects `.m3u8` and opens the adaptive HLS playback path. Do not put provider secrets or signed credentials in public JavaScript; use short-lived playback tokens or provider access controls where required.
