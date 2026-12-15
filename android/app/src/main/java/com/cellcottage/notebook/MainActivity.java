package com.cellcottage.notebook;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    static final String PREFS = "notebook";
    static final String KEY_SAVE = "save";
    static final String KEY_BACKUP = "backup";
    static final String KEY_DAILY_ON = "daily_on";
    static final String KEY_DAILY_H = "daily_h";
    static final String KEY_DAILY_M = "daily_m";

    /**
     * 用 WebViewAssetLoader 通过 https://appassets.androidplatform.net 提供 assets，
     * 不再使用 file://。这是 Android 官方推荐的本地 Web 内容加载方式：
     * file:// 页面加载同目录脚本在 targetSdk 30+ 的 WebView 上会被同源策略拦截，
     * 表现就是 HTML 打开了、但 js/nb/util.js 没执行，最终报 "NB is not defined"。
     */
    private static final String APP_URL =
            "https://appassets.androidplatform.net/assets/web/index.html";

    private WebView web;
    private WebViewAssetLoader assetLoader;
    private long lastBack = 0L;
    private ValueCallback<Uri[]> fileCb;
    private boolean errorShown = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Notify.ensureChannels(this);

        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web = new WebView(this);
        web.setBackgroundColor(0xFFF6F1E7);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        // 本地页面全部走 AssetLoader 的 https 虚拟域名，不需要放出 file:// 权限。
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setLoadsImagesAutomatically(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= 21) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        }
        WebView.setWebContentsDebuggingEnabled(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) return null;
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                errorShown = false;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    showLoadError(error == null ? "" : String.valueOf(error.getDescription()));
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb,
                                             FileChooserParams params) {
                fileCb = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.setType("*/*");
                i.addCategory(Intent.CATEGORY_OPENABLE);
                try {
                    startActivityForResult(Intent.createChooser(i, "选择备份文件"), 42);
                    return true;
                } catch (Exception e) {
                    fileCb = null;
                    toast("无法打开文件选择器：" + e.getMessage());
                    return false;
                }
            }
        });
        web.addJavascriptInterface(new Bridge(), "CCBridge");
        setContentView(web);

        /* Android 15（targetSdk 35）强制 edge-to-edge：把系统栏高度让出来，
           否则顶栏会钻到状态栏下面、底栏会压住导航条。 */
        if (Build.VERSION.SDK_INT >= 35) {
            web.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                @Override
                public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                    android.graphics.Insets bars = insets.getInsets(
                            WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                    v.setPadding(0, bars.top, 0, bars.bottom);
                    return insets;
                }
            });
            web.requestApplyInsets();
        }

        loadApp(false);
    }

    private void loadApp(boolean force) {
        if (force) {
            web.clearCache(true);
            web.clearHistory();
        }
        errorShown = false;
        web.loadUrl(APP_URL);
    }

    private void showLoadError(String detail) {
        if (errorShown) return;
        errorShown = true;
        String msg = detail == null || detail.isEmpty()
                ? "本地页面没有加载成功。可以点“重试”再试一次。"
                : detail + "\n\n可以点“重试”再试一次。";
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("手账打不开")
                        .setMessage(msg)
                        .setPositiveButton("重试", new android.content.DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(android.content.DialogInterface dialog, int which) {
                                loadApp(true);
                            }
                        })
                        .setNegativeButton("退出", new android.content.DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(android.content.DialogInterface dialog, int which) {
                                finish();
                            }
                        })
                        .show();
            }
        });
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript(
                "(function(){try{return (window.NB&&NB.handleBack)?NB.handleBack():'false'}catch(e){return 'false'}})()",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        if (value != null && value.contains("true")) return;
                        long now = System.currentTimeMillis();
                        if (now - lastBack < 1800) {
                            finish();
                        } else {
                            lastBack = now;
                            Toast.makeText(MainActivity.this, "再按一次退出", Toast.LENGTH_SHORT).show();
                        }
                    }
                });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }

    class Bridge {
        @JavascriptInterface
        public boolean isApp() { return true; }

        @JavascriptInterface
        public String load() {
            SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
            return p.getString(KEY_SAVE, null);
        }

        @JavascriptInterface
        public void save(String json) {
            if (json == null) return;
            getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(KEY_SAVE, json).apply();
        }

        @JavascriptInterface
        public String loadBackup() {
            SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
            return p.getString(KEY_BACKUP, null);
        }

        @JavascriptInterface
        public void saveBackup(String json) {
            if (json == null) return;
            getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(KEY_BACKUP, json).apply();
        }

        @JavascriptInterface
        public void setDailyReminder(boolean enabled, int hour, int minute) {
            SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
            p.edit().putBoolean(KEY_DAILY_ON, enabled)
                    .putInt(KEY_DAILY_H, Math.max(0, Math.min(23, hour)))
                    .putInt(KEY_DAILY_M, Math.max(0, Math.min(59, minute)))
                    .apply();
            if (enabled) AlarmScheduler.schedule(MainActivity.this, hour, minute);
            else AlarmScheduler.cancel(MainActivity.this);
        }

        @JavascriptInterface
        public void setReminderHint(String text) {
            Notify.postHint(MainActivity.this, text);
        }

        @JavascriptInterface
        public void requestNotificationPermission() {
            if (Build.VERSION.SDK_INT >= 33) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 41);
                    }
                });
            } else {
                toast("这台设备不需要单独授权");
            }
        }

        @JavascriptInterface
        public void share(String title, String text) {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_SUBJECT, title == null ? "细胞小屋" : title);
            i.putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
            startActivity(Intent.createChooser(i, "分享手账"));
        }

        @JavascriptInterface
        public void copy(String text) {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("细胞小屋", text == null ? "" : text));
            toast("已复制");
        }

        @JavascriptInterface
        public void vibrate(int ms) {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null) return;
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(Math.max(5, ms), 70));
            else v.vibrate(Math.max(5, ms));
        }

        @JavascriptInterface
        public String saveFile(String filename, String text, String mime) {
            try {
                if (filename == null || filename.trim().isEmpty()) filename = "cell-cottage-backup.json";
                filename = filename.replaceAll("[\\\\/:*?\"<>|\\r\\n]", "_");
                if (filename.startsWith(".")) filename = "_" + filename;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentResolver resolver = getContentResolver();
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.MediaColumns.DISPLAY_NAME, filename);
                    cv.put(MediaStore.MediaColumns.MIME_TYPE, mime == null ? "application/json" : mime);
                    cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/细胞小屋");
                    Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (uri == null) return "error";
                    OutputStream out = resolver.openOutputStream(uri);
                    if (out == null) return "error";
                    out.write(text.getBytes(StandardCharsets.UTF_8));
                    out.close();
                    toast("已保存到「下载/细胞小屋」");
                    return uri.toString();
                } else {
                    File dir = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "细胞小屋");
                    if (!dir.exists() && !dir.mkdirs()) return "error";
                    File f = new File(dir, filename);
                    FileOutputStream out = new FileOutputStream(f);
                    out.write(text.getBytes(StandardCharsets.UTF_8));
                    out.close();
                    toast("已保存：" + f.getAbsolutePath());
                    return f.getAbsolutePath();
                }
            } catch (Exception e) {
                toast("导出失败：" + e.getMessage());
                return "error";
            }
        }

        @JavascriptInterface
        public String appVersion() { return "4.2.0"; }
    }

    private void toast(String s) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() { Toast.makeText(MainActivity.this, s, Toast.LENGTH_SHORT).show(); }
        });
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        if (code == 41 && results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) {
            toast("通知已允许");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == 42) {
            Uri[] out = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                out = new Uri[]{data.getData()};
            }
            if (fileCb != null) { fileCb.onReceiveValue(out); fileCb = null; }
        }
    }
}
