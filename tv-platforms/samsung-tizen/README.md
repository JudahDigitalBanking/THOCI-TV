# THOCI TV — Samsung Tizen TV app source

This is the Samsung Tizen TV web-app project scaffold. It opens the existing TV-optimised THOCI player at https://thoci.aclclouds.online/tv.html.

## Build and test
1. Install Samsung Tizen Studio with the TV extensions and certificate tooling.
2. Open this directory as a Tizen TV Web application project.
3. Create a Samsung author/distributor certificate profile in Tizen Certificate Manager. Keep private keys and passwords out of Git.
4. Confirm the target TV model and minimum Tizen version, then validate the manifest against that model.
5. Build a signed .wgt package and test on a Samsung TV/emulator before submitting through Samsung Seller Office.

The icon.png asset is the THOCI TV application icon. Store submission additionally requires store screenshots, metadata, privacy/data declarations and Samsung review. This source scaffold is not yet a signed installable .wgt or an approved Samsung Store app.