# THOCI-TV
THOCI TV – The Heirs Of Christ International Television. An independent global Christian digital television and ministry streaming platform featuring live broadcasts, sermons, teachings, Gospel music, prayer and counselling, testimonies, ministry events, and Heirs Online Church. Raising Heirs • Taking Nations.


## Brand assets
- `logo.svg` is the THOCI TV emblem used for the site icon and header/footer branding.

## Deployment
Hosted as a Render static site. The site uses Supabase Auth, Postgres Row Level Security, and the public `thoci-media` storage bucket for published media.

## Broadcast platform roadmap

The current public app now includes an adaptive HLS playback path for authorised `.m3u8` stream URLs. This is the player layer only: a continuous television service also needs a separate always-on playout/encoder, media origin, and CDN. The current viewer-side playlist remains available as a fallback and is not represented as an always-on broadcast.

See [broadcast/STREAMING-ARCHITECTURE.md](broadcast/STREAMING-ARCHITECTURE.md) for the production architecture and launch gates. No paid streaming provider or cloud resource is provisioned by this repository change.

## Free TV distribution

See [docs/FREE-TV-DISTRIBUTION-PLAN.md](docs/FREE-TV-DISTRIBUTION-PLAN.md) for current Android APK downloads, browser-based Smart TV access, platform limitations, and the remaining device-testing and store-submission steps. See [docs/STORE-LISTING-PACK.md](docs/STORE-LISTING-PACK.md) for reusable store descriptions, feature copy, search terms, platform status, and submission gates. A successful APK build does not mean a platform store has approved or published the app.
