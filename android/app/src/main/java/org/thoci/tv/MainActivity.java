package org.thoci.tv;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.content.Intent;

public final class MainActivity extends Activity {
    private static final String TV_URL = "https://thoci-tv.onrender.com";
    private WebView webView;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportMultipleWindows(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient());
        webView.addJavascriptInterface(new ThociBridge(), "ThociNativePlayer");
        root.addView(webView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        if (state == null) webView.loadUrl(TV_URL);
        else webView.restoreState(state);
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        if (webView != null) webView.saveState(out);
        super.onSaveInstanceState(out);
    }

    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    private final class ThociBridge {
        @JavascriptInterface public void prepare(String url, String title, String artist, double position) {
            if (!isAllowedMediaUrl(url)) return;
            Intent i = new Intent(MainActivity.this, ThociPlaybackService.class);
            i.setAction(ThociPlaybackService.ACTION_PREPARE);
            i.putExtra(ThociPlaybackService.EXTRA_URL, url);
            i.putExtra(ThociPlaybackService.EXTRA_TITLE, title);
            i.putExtra(ThociPlaybackService.EXTRA_ARTIST, artist);
            i.putExtra(ThociPlaybackService.EXTRA_POSITION, (long)Math.max(0, position * 1000));
            startServiceCompat(i);
        }
        @JavascriptInterface public void playBackground() {
            startServiceCompat(new Intent(MainActivity.this, ThociPlaybackService.class)
                .setAction(ThociPlaybackService.ACTION_PLAY));
        }
        @JavascriptInterface public void pauseBackground() {
            startServiceCompat(new Intent(MainActivity.this, ThociPlaybackService.class)
                .setAction(ThociPlaybackService.ACTION_PAUSE));
        }
        @JavascriptInterface public void stopBackground() {
            startServiceCompat(new Intent(MainActivity.this, ThociPlaybackService.class)
                .setAction(ThociPlaybackService.ACTION_STOP));
        }
        @JavascriptInterface public long getPosition() {
            return ThociPlaybackService.getPositionMs();
        }
        @JavascriptInterface public boolean isAvailable() { return true; }
    }

    private void startServiceCompat(Intent intent) {
        if (android.os.Build.VERSION.SDK_INT >= 26) startForegroundService(intent);
        else startService(intent);
    }

    private boolean isAllowedMediaUrl(String value) {
        if (value == null) return false;
        android.net.Uri uri = android.net.Uri.parse(value);
        String scheme = uri.getScheme();
        return ("https".equalsIgnoreCase(scheme) || "http".equalsIgnoreCase(scheme))
            && uri.getHost() != null;
    }

    @Override protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("ThociNativePlayer");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
