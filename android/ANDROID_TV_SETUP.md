# THOCI TV for Android TV / Google TV

This build is a separate television app package (`org.thoci.tv.androidtv`) and does not replace the phone app (`org.thoci.tv`). It uses the same permanent release signing key and opens the dedicated television experience at `https://thoci.aclclouds.online/tv.html`.

The Android TV build advertises the Leanback launcher, does not require a touchscreen, and supplies a branded home-screen banner. The website TV interface should support directional remote navigation, OK/select, and Back; verify those controls on physical Android TV hardware before public rollout.

The signed Android TV APK is published as `thoci-tv-androidtv.apk` on the THOCI TV GitHub release. Install it on an Android TV device or compatible Android TV box; the phone APK remains a separate download.
