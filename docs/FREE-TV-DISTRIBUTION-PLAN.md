# THOCI TV — free distribution and Smart TV readiness

Last reviewed: 5 December 2026

This plan prioritises routes that do not require a paid developer registration, subscription, or hosting upgrade. Store policies, country eligibility, and fees can change; check the official developer portal before accepting any agreement or starting a paid programme.

## 1. Distribution routes available now

| Platform | Free route | Current status |
|---|---|---|
| Android phones | Download the signed APK from the GitHub release | Built, signed, and published |
| Android TV / Google TV | Download and sideload the signed Android TV APK on compatible devices | Built, signed, and published; physical remote/device testing remains |
| Amazon Fire TV | Open the THOCI TV page in the Silk browser; compatible devices may support sideloading the Fire TV APK | APK built, signed, and published; not physically tested or Appstore-approved |
| Samsung Tizen TVs | Open https://thoci.aclclouds.online/tv.html in the TV web browser where supported | Browser route; no native Tizen package published |
| LG webOS TVs | Open https://thoci.aclclouds.online/tv.html in the TV web browser where supported | Browser route; no native webOS package published |
| Hisense VIDAA and other Smart TVs | Use the built-in browser where the model supports the THOCI TV site | Model-dependent browser route |
| Roku | Native developer-test ZIP for sideloading on a Roku device in Developer Mode | Roku SceneGraph/BrightScript source prepared; developer ZIP workflow added; physical device testing and Store approval pending |

## 2. Current Android downloads

The signed release is tagged `v1.0.0`.

- Android phone: https://github.com/JudahDigitalBanking/THOCI-TV/releases/download/v1.0.0/app-mobile-release.apk
- Android TV / Google TV: https://github.com/JudahDigitalBanking/THOCI-TV/releases/download/v1.0.0/app-androidTv-release.apk
- Fire TV: https://github.com/JudahDigitalBanking/THOCI-TV/releases/download/v1.0.0/app-fireTv-release.apk
- All release assets: https://github.com/JudahDigitalBanking/THOCI-TV/releases/tag/v1.0.0

Install APKs only on devices you own or are authorised to manage. Android may require the user to approve installation from the browser or file manager. Keep Play Protect enabled.

## 3. Store submission readiness — what can be prepared without paying

The following materials can be prepared in the repository without registering for a paid programme:

- App name and short/long descriptions.
- Feature list and platform compatibility notes.
- Privacy-policy and support-page links (the final public pages must be reviewed and approved by the ministry).
- Screenshots captured from real supported devices.
- App icon, TV banner, and promotional artwork.
- Release notes and version details.
- A checklist of permissions, data handling, content rights, and moderation disclosures.

Store accounts, identity checks, developer agreements, regional eligibility, review, and any platform-specific fees require the account holder's participation. Never send account passwords, one-time codes, signing passwords, or private signing keys in chat.

## 4. Platform-specific work still required

### Amazon Fire TV
- Test the Fire TV APK on a physical Fire TV device or obtain a trusted compatible test device.
- Confirm the launcher icon/banner, remote navigation, playback, Back behavior, and Custom Tabs/TWA availability.
- If the TWA cannot launch on a particular Fire OS model, direct viewers to the THOCI TV Silk-browser experience.
- Only after device testing, prepare and submit the listing through the official Amazon developer portal. Submission and approval are not complete yet.

### Roku TV
- A native SceneGraph/BrightScript developer channel has been added. It loads published direct MP4 and HLS programme URLs from the THOCI TV library and plays them with Roku's native Video node.
- The automated GitHub Actions workflow creates an unsigned developer ZIP for sideload testing. It is not an encrypted Roku publication package and is not a Roku Streaming Store listing.
- Physical Roku hardware is not currently confirmed for this project. First check whether Roku Cloud Emulator (RCE) is available in the Roku Developer Dashboard; if so, use a virtual device to sideload the ZIP and inspect logs. This is a useful preliminary test but does not replace physical-device testing. Physical sideloading requires a Roku device in Developer Mode and a Roku developer account.
- The native player intentionally does not attempt to play YouTube embeds or browser-only media sources; Roku has no general-purpose browser/WebView.

### Samsung Smart TV (Tizen)
- Keep the browser-based TV experience available as the no-cost route.
- The Tizen web-app source scaffold is ready, but Samsung requires a signed WGT before installation. Creating the required author/distributor certificate profile requires a Samsung Developers account and target TV DUID. Those inputs are not available yet, so no installable WGT has been produced.
- After certificate setup, build/sign the WGT, test on a physical Samsung TV, then complete Samsung Seller Office review. The Android APK is not a Tizen app.

### LG Smart TV (webOS)
- A developer-test IPK has been built with LG's official webOS CLI and published as a prerelease: https://github.com/JudahDigitalBanking/THOCI-TV/releases/download/webos-test-v1.0.0/org.thoci.tv.webos_1.0.0_all.ipk
- Install/testing requires a compatible LG TV configured with Developer Mode; that physical test has not yet been performed.
- The package is not an LG Content Store approval or public store listing. Keep browser viewing available as the no-cost route.

### Google Play
- Direct APK distribution remains the no-cost route.
- Google Play publication requires a Play developer account and compliance with current Play policies and registration requirements. Do not describe the app as Play Store-published until approved.

## 5. Release safety and quality gates

Before each public store submission:

1. Confirm the app opens on the target hardware and platform version.
2. Test live streams, on-demand videos, audio, captions where offered, navigation, and error states.
3. Confirm remote-control directional navigation and Back behavior on TV devices.
4. Verify the public privacy policy, support contact, data-safety declarations, and rights to all uploaded media.
5. Keep the permanent Android release keystore and alias unchanged. Future Android updates must use the same signing identity.
6. Distinguish clearly between a successful APK build, a device-tested app, a submitted listing, and an approved/published store app.

## 6. Official developer portals

- Amazon Appstore: https://developer.amazon.com/
- Samsung Developers / Smart TV: https://developer.samsung.com/smarttv/
- LG webOS TV Developer: https://webostv.developer.lge.com/
- Google Play Console: https://play.google.com/console/

## 7. Public TV viewing route

Viewers can open https://thoci.aclclouds.online/tv.html directly in a supported Smart TV browser. This remains the broadest immediate way to reach viewers while native platform submissions are being prepared.


## Latest native TV build result

- LG webOS developer-test package: successful GitHub Actions build and prerelease publication. Workflow: https://github.com/JudahDigitalBanking/THOCI-TV/actions/runs/47455143252
- Public IPK download: https://github.com/JudahDigitalBanking/THOCI-TV/releases/download/webos-test-v1.0.0/org.thoci.tv.webos_1.0.0_all.ipk
- Samsung Tizen: source is prepared; signed package is waiting for Samsung certificate profile and target-device DUID.


## Roku developer package

- Developer ZIP: https://github.com/JudahDigitalBanking/THOCI-TV/releases/download/roku-test-v1.0.0/thoci-tv-roku-developer.zip
- Workflow: https://github.com/JudahDigitalBanking/THOCI-TV/actions/workflows/roku-developer-build.yml
- Official Roku sideload instructions: https://developer.roku.com/dev/docs/developer-setup
- Official Roku Cloud Emulator guide: https://developer.roku.com/dev/docs/rce
- This package is a developer-test ZIP only. It is not a signed/encrypted store package, has not been installed on physical Roku hardware, and is not Roku Streaming Store approved.
