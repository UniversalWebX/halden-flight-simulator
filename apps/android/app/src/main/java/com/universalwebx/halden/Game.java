package com.universalwebx.halden;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONArray;

/** The whole app: one full-screen view that runs the game from the files inside the app. */
public class Game extends Activity {
  static final String HOST = "game.halden.invalid", HOME = "https://" + HOST + "/index.html";
  static final Map<String, String> TYPES = new HashMap<>();
  static {
    TYPES.put("html", "text/html"); TYPES.put("js", "text/javascript"); TYPES.put("css", "text/css"); TYPES.put("json", "application/json"); TYPES.put("svg", "image/svg+xml");
    TYPES.put("png", "image/png"); TYPES.put("jpg", "image/jpeg"); TYPES.put("webp", "image/webp"); TYPES.put("woff2", "font/woff2");
  }
  WebView web;
  PermissionRequest asked;
  SpeechRecognizer ears;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    open();
  }

  void open() {
    web = new WebView(this);
    web.setBackgroundColor(0xff0b0d11);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); s.setSupportZoom(false);
    web.addJavascriptInterface(new Ears(), "HaldenEars"); // only our own page is ever opened here: see shouldOverrideUrlLoading
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl(); if (!HOST.equals(u.getHost())) return null;
        String p = u.getPath() == null ? "" : u.getPath(), type = TYPES.get(p.substring(p.lastIndexOf('.') + 1)); Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-cache");
        try { return new WebResourceResponse(type == null ? "application/octet-stream" : type, type != null && !type.startsWith("image/p") && !type.startsWith("font") ? "utf-8" : null, 200, "OK", h, getAssets().open("game" + p)); }
        catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0])); }
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (HOST.equals(r.getUrl().getHost())) return false;
        if ("https".equals(r.getUrl().getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception e) { }
        return true;
      }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { v.destroy(); if (d.didCrash()) finish(); else open(); return true; } // the phone took the memory back: start again; the game keeps the flight
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onPermissionRequest(PermissionRequest r) {
        if (!HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
        for (String k : r.getResources()) if (!PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(k)) { r.deny(); return; }
        if (mic()) r.grant(r.getResources()); else { if (asked != null) asked.deny(); asked = r; requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, 1); }
      }
    });
    setContentView(web); bare(); web.loadUrl(HOME);
  }

  boolean mic() { return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED; }

  @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
    boolean ok = r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED;
    if (asked != null) { if (ok) asked.grant(asked.getResources()); else asked.deny(); asked = null; }
    if (code == 2) { tell("error", ok ? "\"aborted\"" : "\"not-allowed\""); tell("end", "0"); }
  }

  void bare() { web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION); }
  @Override public void onWindowFocusChanged(boolean on) { super.onWindowFocusChanged(on); if (on) bare(); }
  @Override protected void onPause() { super.onPause(); web.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); bare(); }
  @Override protected void onDestroy() { if (ears != null) ears.destroy(); web.destroy(); super.onDestroy(); }
  /** Back pauses or closes what is open. In the menu it leaves the game. */
  @Override public void onBackPressed() { web.evaluateJavascript("window.haldenBack ? haldenBack() : false", v -> { if (!"true".equals(v)) moveTaskToBack(true); }); }

  void tell(String what, String json) { runOnUiThread(() -> web.evaluateJavascript("window.haldenHeard && haldenHeard('" + what + "'," + json + ")", null)); }

  /** The phone's own speech recognition, for talking to ATC. */
  class Ears {
    @JavascriptInterface public boolean ready() { return SpeechRecognizer.isRecognitionAvailable(Game.this); }
    @JavascriptInterface public void start() { runOnUiThread(() -> {
      if (!mic()) { requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, 2); return; }
      if (ears != null) ears.destroy();
      ears = SpeechRecognizer.createSpeechRecognizer(Game.this); ears.setRecognitionListener(new RecognitionListener() {
        void say(Bundle r, boolean last) { ArrayList<String> L = r.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); if (L != null && !L.isEmpty()) tell(last ? "final" : "part", new JSONArray(L).toString()); }
        public void onReadyForSpeech(Bundle p) { tell("start", "0"); }
        public void onPartialResults(Bundle r) { say(r, false); }
        public void onResults(Bundle r) { say(r, true); tell("end", "0"); }
        public void onError(int e) { tell("error", e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "\"no-speech\"" : e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "\"not-allowed\"" : e == SpeechRecognizer.ERROR_AUDIO ? "\"audio-capture\"" : e == SpeechRecognizer.ERROR_NETWORK || e == SpeechRecognizer.ERROR_NETWORK_TIMEOUT || e == SpeechRecognizer.ERROR_SERVER ? "\"network\"" : "\"aborted\""); tell("end", "0"); }
        public void onBeginningOfSpeech() { } public void onRmsChanged(float v) { } public void onBufferReceived(byte[] b) { } public void onEndOfSpeech() { } public void onEvent(int t, Bundle p) { }
      });
      ears.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-CA").putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true).putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 8));
    }); }
    @JavascriptInterface public void stop() { runOnUiThread(() -> { if (ears != null) ears.stopListening(); }); }
    @JavascriptInterface public void abort() { runOnUiThread(() -> { if (ears != null) ears.cancel(); tell("end", "0"); }); }
  }
}
