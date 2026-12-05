# THOCI TV for Roku

This is a native Roku SceneGraph/BrightScript channel starter for THOCI TV International.

## What it does

- Uses Roku's native television UI and remote controls.
- Loads published THOCI TV media from the existing public programme API.
- Displays direct MP4 and HLS (.m3u8) programme sources.
- Plays compatible streams with Roku's native Video node.
- Provides a Back action to return from playback to the programme list.

YouTube embeds, browser-only pages, TikTok embeds, and unsupported media URLs are intentionally excluded because Roku channels do not provide a general-purpose web browser or HTML WebView.

## Build artifact

The GitHub Actions workflow creates an unsigned developer ZIP for sideload testing. It is not a Roku Streaming Store package and has not been installed or tested on a physical Roku device.

## Test on a Roku device

A physical Roku TV or player is required:

1. Create a Roku account and enroll in the Roku Developer Program.
2. Enable Developer Mode on the Roku device. Using the remote, press Home three times, Up twice, then Right, Left, Right, Left, Right.
3. Record the device URL shown on screen, accept the developer tools agreement, and set a device password.
4. On a computer or phone on the same network, open the Roku device URL.
5. Sign in with username `rokudev` and the device password.
6. Upload the developer ZIP from the GitHub release and install it using the Development Application Installer.

The Roku device is not available to the project owner at this stage, so physical playback, remote focus and model compatibility remain unverified.

## Store publication

Store publication requires a Roku developer account, developer enrollment, app assets, metadata, screenshots, and Roku review. Do not describe this developer ZIP as a published Roku channel.

Official guides:
- https://developer.roku.com/dev/docs/developer-setup
- https://developer.roku.com/dev/docs/hello-world
- https://developer.roku.com/dev/docs/app-publishing
