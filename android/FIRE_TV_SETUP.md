# THOCI TV Android and Fire TV apps

This project packages the THOCI TV website as Android Trusted Web Activity apps.

- Phone package: `org.thoci.tv`
- Android TV package: `org.thoci.tv.androidtv`
- Amazon Fire TV package: `org.thoci.tv.firetv`
- TV landing page: https://thoci.aclclouds.online/tv.html
- Permanent signing alias: `thoci-tv-release`

The GitHub Actions release workflow builds signed APKs and AABs for phone, Android TV and Fire TV using the existing permanent signing key. Do not regenerate or replace that key.

Fire TV runs Fire OS, an Android-derived operating system. The Fire TV build is a compatibility build for testing and sideloading; it is not yet certified or published in the Amazon Appstore. Test it on a physical Fire TV device before claiming device compatibility. The Trusted Web Activity requires a compatible Custom Tabs provider on the device; if it is unavailable, use the THOCI TV web page in the Silk browser.

The workflow publishes Digital Asset Links fingerprints for all three package IDs. The website host must serve `/.well-known/assetlinks.json` over HTTPS.
