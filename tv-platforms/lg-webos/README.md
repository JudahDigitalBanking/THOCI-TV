# THOCI TV — LG webOS TV app

The webOS TV package source is maintained in this directory. The app opens the TV-optimised THOCI player at https://thoci.aclclouds.online/tv.html.

## Automated package build

The GitHub Actions workflow `.github/workflows/tv-platform-packages.yml` installs LG's current webOS CLI and packages this project as an `.ipk` file. Run it from Actions using **THOCI TV Smart TV Packages**, or update a file in this directory to trigger it. The generated `.ipk` is uploaded as the workflow artifact `thoci-tv-lg-webos-ipk` for 30 days.

The IPK is a developer/test package, not an LG Content Store approval. Install and test it on a compatible physical webOS TV using LG Developer Mode before any store submission. Confirm remote navigation, playback, Back behavior, and target model/version.

## Local build and test

1. Install the current LG webOS CLI as described in the official [CLI installation guide](https://webostv.developer.lge.com/develop/tools/cli-installation).
2. Package this directory: `ares-package tv-platforms/lg-webos`.
3. Install on a TV configured in Developer Mode: `ares-install -d <device-name> <generated-ipk>`.
4. Launch it: `ares-launch -d <device-name> org.thoci.tv.webos`.

Keep developer credentials and device keys private. Store submission requires LG Seller Lounge onboarding, listing materials, privacy/data declarations, compatibility checks and LG review. No store listing has been submitted or approved yet.

Official guide: [Build your first webOS TV app](https://webostv.developer.lge.com/develop/getting-started/build-your-first-web-app).
