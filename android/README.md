# THOCI TV Android wrapper

This is the Android Trusted Web Activity shell for the existing THOCI TV website.

- Website: https://thoci.aclclouds.online/
- Android application ID: org.thoci.tv
- Permanent signing alias: thoci-tv-release
- The signing keystore and passwords are supplied only through GitHub Actions secrets.

The release workflow creates a signed APK and Android App Bundle and publishes the matching Digital Asset Links fingerprint at /.well-known/assetlinks.json. The website host must serve that file publicly over HTTPS for the app to open in verified full-screen Trusted Web Activity mode.

Do not replace or regenerate the permanent keystore after publishing. Future app updates must use the same keystore and application ID.


The Android release workflow is triggered after this setup commit and can also be started manually from GitHub Actions.


Release signing uses the dedicated key-password secret when configured; if the key and keystore share a password, the keystore password is used as the fallback.

The workflow reads the key alias directly from the permanent keystore, so the alias is not hard-coded.
