# THOCI TV — Samsung Tizen TV app source

This is the Samsung Tizen TV web-app project scaffold. It opens the existing TV-optimised THOCI player at https://thoci.aclclouds.online/tv.html.

## Build and signing requirements

Samsung requires every Tizen TV application to be signed with a valid certificate before it can be installed or run. A certificate profile includes an author certificate and distributor certificate(s). Samsung's certificate setup requires a Samsung Developers account and, for a device-specific distributor certificate, the target TV's Device ID (DUID).

Because the ministry has not yet supplied a Samsung certificate profile or a target TV DUID, this repository does not fabricate a signed `.wgt` package. Keep all certificate private keys and passwords out of GitHub source files and never paste them into chat.

## Build after certificate setup

1. Install Tizen Studio and the matching TV Extensions, Samsung Certificate Extension and TV Extensions Tools.
2. Create/import the Samsung certificate profile in Certificate Manager.
3. Open this project in Tizen Studio or use the Tizen CLI with that certificate profile active.
4. Build the web app: `tizen build-web -- tv-platforms/samsung-tizen`.
5. Package and sign it: `tizen package -t wgt -s <certificate-profile-name> -- <build-result-directory>`.
6. Install and test on the target Samsung TV or supported emulator. Confirm remote navigation, playback, Back behavior, and model/Tizen version.
7. Prepare screenshots, metadata, privacy/data declarations and submit through Samsung Seller Office for review.

The icon.png asset is the THOCI TV application icon. This source scaffold is not yet a signed installable `.wgt` or an approved Samsung Store app.

Official references:
- [Samsung Tizen TV web app guide](https://developer.samsung.com/smarttv/develop/tools/webapp/webapp-guide.html)
- [Samsung certificate creation](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/creating-certificates.html)
- [Tizen CLI packaging](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/command-line-interface.html)
