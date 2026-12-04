package org.thoci.tv;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.view.ViewGroup;
import android.widget.FrameLayout;

public final class MainActivity extends Activity {
    private static final String TV_URL = "https://thoci-tv.onrender.com";
    private static final int FILE_CHOOSER_REQUEST = 4101;
    private static final int WEB_PERMISSION_REQUEST = 4102;
    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private PermissionRequest pendingWebPermission;
    private volatile boolean webMediaPlaying = false;
    private volatile String lastMediaUrl = null;
    private volatile String lastMediaTitle = "THOCI TV";
    private volatile String lastMediaArtist = "The Heirs Of Christ International";
    private volatile long lastMediaPositionMs = 0L;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        requestNotificationPermissionIfNeeded();
        FrameLayout root = new FrameLayout(this);
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportMultipleWindows(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        webView.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false; // Preserve embedded YouTube and other media frames.
                Uri uri = request.getUrl();
                if ("https".equalsIgnoreCase(uri.getScheme()) &&
                    "thoci-tv.onrender.com".equalsIgnoreCase(uri.getHost())) return false;
                // Keep the JavaScript media bridge confined to the trusted THOCI TV origin.
                try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) {}
                return true;
            }
        });
        webView.setWebChromeClient(new ThociWebChromeClient());
        webView.addJavascriptInterface(new ThociBridge(), "ThociNativePlayer");
        root.addView(webView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        if (state == null) webView.loadUrl(TV_URL);
        else webView.restoreState(state);
    }

    private void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 4103);
        }
    }

    private final class ThociWebChromeClient extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                FileChooserParams params) {
            if (filePathCallback != null) filePathCallback.onReceiveValue(null);
            filePathCallback = callback;
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            try {
                startActivityForResult(Intent.createChooser(intent, "Select THOCI TV media or file"),
                    FILE_CHOOSER_REQUEST);
                return true;
            } catch (Exception e) {
                filePathCallback = null;
                return false;
            }
        }

        @Override public void onPermissionRequest(PermissionRequest request) {
            runOnUiThread(() -> {
                java.util.ArrayList<String> needed = new java.util.ArrayList<>();
                for (String resource : request.getResources()) {
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource) &&
                        checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED)
                        needed.add(Manifest.permission.CAMERA);
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource) &&
                        checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED)
                        needed.add(Manifest.permission.RECORD_AUDIO);
                }
                if (needed.isEmpty()) request.grant(request.getResources());
                else {
                    pendingWebPermission = request;
                    requestPermissions(needed.toArray(new String[0]), WEB_PERMISSION_REQUEST);
                }
            });
        }

        @Override public void onPermissionRequestCanceled(PermissionRequest request) {
            if (pendingWebPermission == request) pendingWebPermission = null;
        }
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == WEB_PERMISSION_REQUEST && pendingWebPermission != null) {
            boolean granted = results.length > 0;
            for (int result : results) granted &= result == PackageManager.PERMISSION_GRANTED;
            if (granted) pendingWebPermission.grant(pendingWebPermission.getResources());
            else pendingWebPermission.deny();
            pendingWebPermission = null;
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != FILE_CHOOSER_REQUEST || filePathCallback == null) return;
        Uri[] results = null;
        if (resultCode == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int count = data.getClipData().getItemCount();
                results = new Uri[count];
                for (int i = 0; i < count; i++) results[i] = data.getClipData().getItemAt(i).getUri();
            } else if (data.getData() != null) results = new Uri[]{data.getData()};
        }
        filePathCallback.onReceiveValue(results);
        filePathCallback = null;
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        if (webView != null) webView.saveState(out);
        super.onSaveInstanceState(out);
    }

    @Override protected void onPause() {
        // Start the native media foreground service while this Activity is still
        // foregrounded. Waiting for WebView visibilitychange can be too late on Android.
        if (webMediaPlaying && lastMediaUrl != null) {
            try {
                Intent handoff = createHandoffIntent(lastMediaUrl, lastMediaTitle, lastMediaArtist, lastMediaPositionMs);
                if (Build.VERSION.SDK_INT >= 26) startForegroundService(handoff);
                else startService(handoff);
            } catch (Exception ignored) {}
        }
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.resumeTimers();
            Runnable resumeBridge = () -> webView.evaluateJavascript(
                "if(window.thociNativeOnResume)window.thociNativeOnResume();", null);
            webView.postDelayed(resumeBridge, 150);
            webView.postDelayed(resumeBridge, 650);
            webView.postDelayed(resumeBridge, 1500);
            webView.postDelayed(resumeBridge, 3000);
        }
    }

    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    private final class ThociBridge {
        @JavascriptInterface public void setWebMediaPlaying(boolean playing) { webMediaPlaying = playing; }
        @JavascriptInterface public void prepare(String url, String title, String artist, double position) {
            if (!isAllowedMediaUrl(url)) return;
            lastMediaUrl = url;
            lastMediaTitle = title == null ? "THOCI TV" : title;
            lastMediaArtist = artist == null ? "The Heirs Of Christ International" : artist;
            lastMediaPositionMs = (long)Math.max(0, position * 1000);
            Intent i = new Intent(MainActivity.this, ThociPlaybackService.class);
            i.setAction(ThociPlaybackService.ACTION_PREPARE);
            i.putExtra(ThociPlaybackService.EXTRA_URL, url);
            i.putExtra(ThociPlaybackService.EXTRA_TITLE, title);
            i.putExtra(ThociPlaybackService.EXTRA_ARTIST, artist);
            i.putExtra(ThociPlaybackService.EXTRA_POSITION, lastMediaPositionMs);
            // PREPARE is called while the TV screen is visible. Start as a normal
            // service; the media session promotes itself when playback begins.
            startService(i);
        }
        @JavascriptInterface public void handoff(String url, String title, String artist, double position) {
            if (!isAllowedMediaUrl(url)) return;
            lastMediaUrl = url;
            lastMediaTitle = title == null ? "THOCI TV" : title;
            lastMediaArtist = artist == null ? "The Heirs Of Christ International" : artist;
            lastMediaPositionMs = (long)Math.max(0, position * 1000);
            Intent i = createHandoffIntent(lastMediaUrl, lastMediaTitle, lastMediaArtist, lastMediaPositionMs);
            startServiceCompat(i);
        }
        @JavascriptInterface public void playBackground() {
            startServiceCompat(new Intent(MainActivity.this, ThociPlaybackService.class)
                .setAction(ThociPlaybackService.ACTION_PLAY));
        }
        @JavascriptInterface public void pauseBackground() {
            startService(new Intent(MainActivity.this, ThociPlaybackService.class)
                .setAction(ThociPlaybackService.ACTION_PAUSE));
        }
        @JavascriptInterface public void stopBackground() {
            startService(new Intent(MainActivity.this, ThociPlaybackService.class)
                .setAction(ThociPlaybackService.ACTION_STOP));
        }
        @JavascriptInterface public long getPosition() {
            return ThociPlaybackService.getPositionMs();
        }
        @JavascriptInterface public boolean isAvailable() { return true; }
    }

    private Intent createHandoffIntent(String url, String title, String artist, long positionMs) {
        return new Intent(this, ThociPlaybackService.class)
            .setAction(ThociPlaybackService.ACTION_HANDOFF)
            .putExtra(ThociPlaybackService.EXTRA_URL, url)
            .putExtra(ThociPlaybackService.EXTRA_TITLE, title)
            .putExtra(ThociPlaybackService.EXTRA_ARTIST, artist)
            .putExtra(ThociPlaybackService.EXTRA_POSITION, Math.max(0L, positionMs));
    }

    private void startServiceCompat(Intent intent) {
        if (Build.VERSION.SDK_INT >= 26) startForegroundService(intent);
        else startService(intent);
    }

    private boolean isAllowedMediaUrl(String value) {
        if (value == null) return false;
        Uri uri = Uri.parse(value);
        String scheme = uri.getScheme();
        return ("https".equalsIgnoreCase(scheme) || "http".equalsIgnoreCase(scheme))
            && uri.getHost() != null;
    }

    @Override protected void onDestroy() {
        if (filePathCallback != null) filePathCallback.onReceiveValue(null);
        if (pendingWebPermission != null) pendingWebPermission.deny();
        if (webView != null) {
            webView.removeJavascriptInterface("ThociNativePlayer");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
