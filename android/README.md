# THOCI TV Android app (isolated upgrade)

This Android project is intentionally kept under `android/` and is built on the
`native-android-upgrade` branch first. It does not replace the existing Render
website/PWA, change Supabase, or modify any THOCI TV content records.

## Existing platform remains the source of truth

- Web app: https://thoci-tv.onrender.com
- Backend: existing Supabase project and existing tables/storage/authentication
- Programmes, playlists, schedules, accounts, and administration remain online
- The Android shell loads the existing live web app; it does not migrate or copy data

## Native playback layer

The Android app contains a WebView host and a Media3 playback service with a
MediaSession. The JavaScript bridge exposes `prepare`, `playBackground`,
`pauseBackground`, `stopBackground`, and `getPosition`.

The next integration step is to connect the existing linear TV player to this
bridge only for direct MP4, HLS, and audio URLs. YouTube and TikTok embeds stay
on their existing web player because their playback is controlled by those
platforms. The website/PWA remains unchanged until the Android build and
playback handoff have passed testing.

## Build

The GitHub Actions workflow builds a debug APK and publishes it as a short-lived
workflow artifact. This is a test build, not a signed production release.
A production release requires a protected signing key and a signed release
workflow. Never commit signing keys or passwords to this repository.

Build validation is run in GitHub Actions on this isolated branch; the production website remains on main until validation and device testing are complete.
