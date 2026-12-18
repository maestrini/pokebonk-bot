package com.pokebonk.bot

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.Executors

/**
 * Zero-maintenance Android WebView wrapper for PokéBonk Auto-Bot.
 * - Loads bundled assets/pokebonk-bot.js (or cached GitHub update) synchronously BEFORE loading pokebonk.com.
 * - Injects the bot via chunked @JavascriptInterface (zero Binder IPC size limit, zero Service Worker interference).
 * - Disables Service Worker registration on index.html so shouldInterceptRequest ALWAYS patches all 13 desktop hooks into PokéBonk JS assets.
 * - Refreshes src/01-core.js..08-bootstrap.js live from GitHub `main` in the background and hot-reloads if newer.
 * - Includes a tiny native Mobile View (📱) / Desktop View (🖥️) + Bot Panel (🤖) toggle pill.
 */
class MainActivity : AppCompatActivity() {

    companion object {
        private const val TAG = "PokeBonkBot"
        private const val PREFS = "pb_android_prefs"
        private const val KEY_MOBILE_VIEW = "mobile_view"
        private const val KEY_DESKTOP_WIDTH = "desktop_viewport_width"
        private const val KEY_ASKED_BAT_OPT = "asked_battery_opt"
        private const val DEFAULT_DESKTOP_WIDTH = 1280
        private const val MIN_DESKTOP_WIDTH = 800
        private const val MAX_DESKTOP_WIDTH = 2200
        private const val STEP_DESKTOP_WIDTH = 120
        private const val GAME_URL = "https://pokebonk.com/"
        private const val DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        private const val CHUNK_SIZE = 65536
        private const val RELEASE_API = "https://api.github.com/repos/maestrini/pokebonk-bot/releases/tags/android-latest"
        private const val RAW_BASE = "https://raw.githubusercontent.com/maestrini/pokebonk-bot/main/src/"
        private val SRC_PARTS = listOf(
            "01-core.js",
            "02-combat.js",
            "03-modals.js",
            "04-bot-ui.js",
            "05-league-analyzer.js",
            "06-dust-lab-builds.js",
            "07-planner-ui.js",
            "08-bootstrap.js"
        )
    }

    private lateinit var webView: WebView
    private lateinit var defaultMobileUa: String
    private lateinit var viewToggleBtn: TextView
    private lateinit var scaleDownBtn: TextView
    private lateinit var scaleUpBtn: TextView
    private lateinit var updateBtn: TextView
    @Volatile private var desktopViewportWidth: Int = DEFAULT_DESKTOP_WIDTH
    @Volatile private var botUiHidden: Boolean = false
    private val ioPool = Executors.newCachedThreadPool()
    private lateinit var botCacheFile: File
    @Volatile private var botBundle: String = ""
    @Volatile private var botChunks: List<String> = emptyList()
    @Volatile private var pendingApkUrl: String? = null
    @Volatile private var apkDownloading: Boolean = false
    @Volatile private var lastUpdateCheckAt: Long = 0L
    @Volatile private var bgKeepAliveActive: Boolean = false
    @Volatile private var activityInForeground: Boolean = true
    @Volatile private var lowBatteryStopEnabled: Boolean = true
    private var lastBgNotifStatus: String = ""
    private var lastBgNotifMuted: Boolean = false
    private var lowBatTriggered: Boolean = false
    private val screenReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            when (intent?.action) {
                Intent.ACTION_SCREEN_OFF -> {
                    if (bgKeepAliveActive && ::webView.isInitialized) {
                        runCatching {
                            webView.onResume()
                            webView.resumeTimers()
                            webView.evaluateJavascript("window.__pbScreenOrBg=true;", null)
                        }
                    }
                }
                Intent.ACTION_SCREEN_ON -> {
                    if (activityInForeground && ::webView.isInitialized) {
                        runCatching {
                            webView.evaluateJavascript("window.__pbScreenOrBg=false;", null)
                        }
                    }
                }
            }
        }
    }
    private val batteryReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent == null) return
            val level = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
            val scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, 100).coerceAtLeast(1)
            if (level < 0) return
            val pct = (level * 100) / scale
            val status = intent.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
            val plugged = intent.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0)
            val charging = plugged != 0 || status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL
            if (charging || pct >= 20) {
                lowBatTriggered = false
                return
            }
            if (lowBatteryStopEnabled && bgKeepAliveActive && pct in 1..14 && !lowBatTriggered) {
                lowBatTriggered = true
                bgKeepAliveActive = false
                lastBgNotifStatus = ""
                stopKeepAliveService()
                runOnUiThread {
                    webView.evaluateJavascript(
                        "(function(){var b=window.__pbBot;if(b&&b.cfg){try{var btn=document.getElementById('pb-stop-ap');if(btn&&btn.style.display!=='none'){btn.click();}else{b.cfg.autoPlan=null;b.cfg.autoRestart=false;if(b.state&&b.state.syncBotUI)b.state.syncBotUI();}}catch(e){}try{if(b.log)b.log('🔋 Low battery (" + pct + "%, unplugged) — stopped Auto-Run');}catch(e){}}})();",
                        null
                    )
                    showLowBatteryNotice(pct)
                }
            }
        }
    }
    private var notifPermAsked: Boolean = false
    private val notifPermLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ -> }
    private var pendingCameraWebReq: PermissionRequest? = null
    private val cameraPermLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val req = pendingCameraWebReq
        pendingCameraWebReq = null
        if (req != null) {
            if (granted) req.grant(req.resources) else req.deny()
        }
    }
    private var pendingExportJson: String? = null
    private var pendingExportName: String = "pokebonk-bot-backup.json"
    private val exportDocLauncher = registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        val json = pendingExportJson
        val fname = pendingExportName
        pendingExportJson = null
        if (uri != null && json != null) {
            ioPool.execute {
                val ok = runCatching {
                    contentResolver.openOutputStream(uri)?.use { out ->
                        out.write(json.toByteArray(Charsets.UTF_8))
                        out.flush()
                    } ?: throw IllegalStateException("Could not open output stream")
                }.isSuccess
                runOnUiThread {
                    Toast.makeText(
                        this,
                        if (ok) "💾 Saved $fname" else "Export failed",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }
    }
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private val fileChooserLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val cb = fileChooserCallback
        fileChooserCallback = null
        if (cb != null) {
            val uris = if (res.resultCode == RESULT_OK) {
                val data = res.data
                val single = data?.data
                if (single != null) arrayOf(single) else null
            } else null
            cb.onReceiveValue(uris)
        }
    }
    private var mobileView: Boolean = true
    private var pageLoaded = false
    private var lastBackAt = 0L

    inner class AndroidBotBridge {
        @JavascriptInterface
        fun getChunkCount(): Int = botChunks.size

        @JavascriptInterface
        fun getChunk(index: Int): String = botChunks.getOrNull(index) ?: ""

        @JavascriptInterface
        fun isMobileView(): Boolean = mobileView

        @JavascriptInterface
        fun setBackgroundState(active: Boolean, status: String?) {
            updateKeepAliveService(active, status ?: "", lastBgNotifMuted)
        }

        @JavascriptInterface
        fun setBackgroundStateWithMute(active: Boolean, status: String?, muted: Boolean) {
            updateKeepAliveService(active, status ?: "", muted)
        }

        @JavascriptInterface
        fun setLowBatteryStop(enabled: Boolean) {
            lowBatteryStopEnabled = enabled
        }

        @JavascriptInterface
        fun setInRun(inRun: Boolean) {
            runOnUiThread {
                if (::viewToggleBtn.isInitialized) {
                    viewToggleBtn.visibility = if (inRun) View.GONE else View.VISIBLE
                }
            }
        }

        @JavascriptInterface
        fun exportJsonFile(filename: String?, jsonContent: String?) {
            if (jsonContent.isNullOrEmpty()) return
            val cleanName = filename?.takeIf { it.isNotBlank() } ?: "pokebonk-bot-backup.json"
            runOnUiThread {
                pendingExportJson = jsonContent
                pendingExportName = cleanName
                runCatching { exportDocLauncher.launch(cleanName) }
                    .onFailure {
                        pendingExportJson = null
                        Toast.makeText(this@MainActivity, "Export dialog failed: ${it.message}", Toast.LENGTH_LONG).show()
                    }
            }
        }

        @JavascriptInterface
        fun checkUpdatesIfDue() {
            val now = System.currentTimeMillis()
            if (now - lastUpdateCheckAt < 15L * 60L * 1000L) return
            lastUpdateCheckAt = now
            if (::botCacheFile.isInitialized) {
                fetchLatestBotAsync(botCacheFile)
            }
            if (pendingApkUrl == null) {
                checkApkUpdateAsync()
            }
        }

        @JavascriptInterface
        fun onBotStatus(ok: Boolean, msg: String) {
            Log.i(TAG, "Bot status ok=$ok msg=$msg")
            if (!ok) {
                runOnUiThread {
                    Toast.makeText(this@MainActivity, "Bot error: $msg", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        hideSystemUI()

        val prefs = getSharedPreferences(PREFS, MODE_PRIVATE)
        mobileView = prefs.getBoolean(KEY_MOBILE_VIEW, true)
        desktopViewportWidth = prefs.getInt(KEY_DESKTOP_WIDTH, DEFAULT_DESKTOP_WIDTH)
            .coerceIn(MIN_DESKTOP_WIDTH, MAX_DESKTOP_WIDTH)

        // 1) Synchronously load cached or APK-bundled bot BEFORE WebView loads pokebonk.com
        botCacheFile = File(filesDir, "pokebonk-bot-cache.js")
        setBotBundle(loadInitialBotBundle(botCacheFile))

        val root = FrameLayout(this)
        webView = object : WebView(this) {
            override fun onWindowVisibilityChanged(visibility: Int) {
                // Keep Chromium WebView ticking at full speed in background even when muted (ONLY while Auto-Run is active!)
                if (bgKeepAliveActive && visibility != View.VISIBLE) {
                    super.onWindowVisibilityChanged(View.VISIBLE)
                    return
                }
                super.onWindowVisibilityChanged(visibility)
            }
        }
        root.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        // Tiny native overlay pill (bottom-left): Mobile/Desktop View toggle + Bot Panel toggle (50% transparent)
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            alpha = 0.5f
            val bg = GradientDrawable().apply {
                setColor(Color.argb(195, 16, 20, 30))
                cornerRadius = dp(18).toFloat()
                setStroke(dp(1), Color.argb(110, 110, 168, 255))
            }
            background = bg
            setPadding(dp(4), dp(3), dp(4), dp(3))
        }
        fun syncScaleButtons() {
            val vis = if (mobileView || botUiHidden) View.GONE else View.VISIBLE
            scaleDownBtn.visibility = vis
            scaleUpBtn.visibility = vis
        }
        fun applyDesktopScale(newWidth: Int) {
            val clamped = newWidth.coerceIn(MIN_DESKTOP_WIDTH, MAX_DESKTOP_WIDTH)
            desktopViewportWidth = clamped
            prefs.edit().putInt(KEY_DESKTOP_WIDTH, clamped).apply()
            val pct = Math.round((DEFAULT_DESKTOP_WIDTH.toFloat() / clamped.toFloat()) * 100f)
            webView.evaluateJavascript(
                "(function(){if(window.__pbSetDesktopWidth)window.__pbSetDesktopWidth($clamped);})();",
                null
            )
            Toast.makeText(this, "Desktop Scale: $pct%", Toast.LENGTH_SHORT).show()
        }
        viewToggleBtn = makePillBtn(if (mobileView) "📱" else "🖥️") {
            mobileView = !mobileView
            prefs.edit().putBoolean(KEY_MOBILE_VIEW, mobileView).apply()
            viewToggleBtn.text = if (mobileView) "📱" else "🖥️"
            syncScaleButtons()
            applyViewMode()
            Toast.makeText(
                this,
                if (mobileView) "Mobile View enabled" else "Desktop View enabled",
                Toast.LENGTH_SHORT
            ).show()
            webView.loadUrl(targetGameUrl())
        }
        val botToggleBtn = makePillBtn("🤖") {
            botUiHidden = !botUiHidden
            syncScaleButtons()
            val hideJs = if (botUiHidden) "true" else "false"
            webView.evaluateJavascript(
                "(function(){var el=document.getElementById('pb-bot');if(!el){if(window.__pbRunAndroidLoader)window.__pbRunAndroidLoader(false);return;}el.style.display=$hideJs?'none':'';})();",
                null
            )
        }
        scaleDownBtn = makePillBtn("−") {
            applyDesktopScale(desktopViewportWidth + STEP_DESKTOP_WIDTH)
        }.apply {
            textSize = 15f
            setTextColor(Color.rgb(220, 232, 255))
        }
        scaleUpBtn = makePillBtn("+") {
            applyDesktopScale(desktopViewportWidth - STEP_DESKTOP_WIDTH)
        }.apply {
            textSize = 15f
            setTextColor(Color.rgb(220, 232, 255))
        }
        syncScaleButtons()
        updateBtn = makePillBtn("⬆️ Update") {
            val url = pendingApkUrl ?: return@makePillBtn
            if (apkDownloading) return@makePillBtn
            downloadAndInstallApk(url)
        }.apply {
            visibility = View.GONE
            setTextColor(Color.rgb(104, 240, 140))
            textSize = 12f
        }
        bar.addView(viewToggleBtn)
        bar.addView(botToggleBtn)
        bar.addView(scaleDownBtn)
        bar.addView(scaleUpBtn)
        bar.addView(updateBtn)
        val barLp = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM or Gravity.START
        ).apply {
            setMargins(dp(10), 0, 0, dp(10))
        }
        root.addView(bar, barLp)
        setContentView(root)

        val cm = CookieManager.getInstance()
        cm.setAcceptCookie(true)
        cm.setAcceptThirdPartyCookies(webView, true)

        defaultMobileUa = webView.settings.userAgentString
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
            builtInZoomControls = false
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            cacheMode = WebSettings.LOAD_DEFAULT
        }
        applyViewMode()
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        webView.addJavascriptInterface(AndroidBotBridge(), "__pbAndroid")

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileChooserCallback?.onReceiveValue(null)
                fileChooserCallback = filePathCallback
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                    putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/json", "text/plain", "application/octet-stream"))
                }
                return try {
                    fileChooserLauncher.launch(intent)
                    true
                } catch (t: Throwable) {
                    fileChooserCallback?.onReceiveValue(null)
                    fileChooserCallback = null
                    false
                }
            }

            override fun onPermissionRequest(request: PermissionRequest?) {
                if (request == null) return
                val wantsCam = request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)
                if (!wantsCam) { request.deny(); return }
                runOnUiThread {
                    if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(request.resources)
                    } else {
                        pendingCameraWebReq?.deny()
                        pendingCameraWebReq = request
                        cameraPermLauncher.launch(Manifest.permission.CAMERA)
                    }
                }
            }

            override fun onConsoleMessage(msg: ConsoleMessage?): Boolean {
                if (msg != null && msg.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                    Log.e(TAG, "JS Error: ${msg.message()} (${msg.sourceId()}:${msg.lineNumber()})")
                }
                return super.onConsoleMessage(msg)
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val uri = request?.url ?: return null
                if (request.method != "GET") return null
                val host = uri.host ?: return null
                val path = uri.path ?: return null
                if (!host.endsWith("pokebonk.com")) return null

                // 1) Intercept main HTML document to disable Service Worker (so /assets/*.js hooks ALWAYS fire!)
                if ((path == "/" || path == "/index.html") && request.isForMainFrame) {
                    return runCatching { interceptMainHtml(uri.toString()) }
                        .onFailure { Log.w(TAG, "Main HTML intercept failed: ${it.message}") }
                        .getOrNull()
                }

                // 2) Intercept PokéBonk JS asset bundles to inject all 13 desktop hooks cleanly in memory
                if (path.startsWith("/assets/") && path.endsWith(".js")) {
                    return runCatching { interceptAndPatchJs(uri.toString()) }
                        .onFailure { Log.w(TAG, "Hook intercept failed for $path: ${it.message}") }
                        .getOrNull()
                }
                return null
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                if (url != null && url.contains("pokebonk.com")) {
                    pageLoaded = true
                    triggerBotInjection(forceReload = false)
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val now = System.currentTimeMillis()
                if (now - lastBackAt < 1800) {
                    finish()
                } else {
                    lastBackAt = now
                    Toast.makeText(this@MainActivity, "Press Back again to exit PokéBonk Bot", Toast.LENGTH_SHORT).show()
                }
            }
        })

        // 2) Refresh latest bot from GitHub `main` in background (hot-reloads automatically if newer!)
        lastUpdateCheckAt = System.currentTimeMillis()
        fetchLatestBotAsync(botCacheFile)
        // 2b) Check if a newer Android APK release is available on GitHub Releases (reveals button only, never auto-clicks)
        checkApkUpdateAsync()
        // 2c) Register low-battery safety monitor (<15% unplugged auto-stops background Auto-Run) + screen lock receiver
        runCatching { registerReceiver(batteryReceiver, IntentFilter(Intent.ACTION_BATTERY_CHANGED)) }
        runCatching {
            val sf = IntentFilter().apply {
                addAction(Intent.ACTION_SCREEN_OFF)
                addAction(Intent.ACTION_SCREEN_ON)
            }
            registerReceiver(screenReceiver, sf)
        }
        // 2d) Wire persistent notification action buttons (Mute/Unmute, Stop Auto-Run, Close App)
        KeepAliveService.onControlAction = { action ->
            runOnUiThread {
                when (action) {
                    KeepAliveService.ACTION_TOGGLE_MUTE -> {
                        webView.evaluateJavascript(
                            "(function(){var b=window.__pbBot;if(b&&b.state&&b.state.setUserMute){b.state.setUserMute(!b.cfg.userMuted);if(b.state.syncBotUI)b.state.syncBotUI();}})();",
                            null
                        )
                    }
                    KeepAliveService.ACTION_STOP_AUTORUN -> {
                        bgKeepAliveActive = false
                        lastBgNotifStatus = ""
                        webView.evaluateJavascript(
                            "(function(){var b=window.__pbBot;if(b&&b.cfg){try{var btn=document.getElementById('pb-stop-ap');if(btn&&btn.style.display!=='none'){btn.click();return;}}catch(e){}b.cfg.autoPlan=null;b.cfg.autoRestart=false;if(b.state&&b.state.syncBotUI)b.state.syncBotUI();}})();",
                            null
                        )
                    }
                    KeepAliveService.ACTION_CLOSE_APP -> {
                        bgKeepAliveActive = false
                        finishAffinity()
                    }
                }
            }
        }

        // 3) Launch PokéBonk with explicit ?touch=1 (Mobile) or ?touch=0 (Desktop)
        webView.loadUrl(targetGameUrl())
    }

    private fun targetGameUrl(): String = if (mobileView) "${GAME_URL}?touch=1" else "${GAME_URL}?touch=0"

    private fun applyViewMode() {
        webView.settings.apply {
            userAgentString = if (mobileView) defaultMobileUa else DESKTOP_UA
            useWideViewPort = true
            loadWithOverviewMode = true
            // Disable browser pinch/double-tap zoom (Desktop Mode uses dedicated -/+ scale buttons instead)
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
        }
    }

    private fun makePillBtn(label: String, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            textSize = 14f
            setTextColor(Color.WHITE)
            setPadding(dp(8), dp(4), dp(8), dp(4))
            setOnClickListener { onClick() }
        }
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            hideSystemUI()
        } else if (bgKeepAliveActive && ::webView.isInitialized) {
            // Notification shade, incoming call, or split-screen focus loss: keep Auto-Run ticking!
            runCatching {
                webView.onResume()
                webView.resumeTimers()
            }
        }
    }

    override fun onPause() {
        activityInForeground = false
        super.onPause()
        // When background Auto-Run is active, keep WebView JS timers and rendering ticking (even when muted or screen-locked)!
        if (bgKeepAliveActive) {
            runCatching {
                webView.onResume()
                webView.resumeTimers()
                webView.evaluateJavascript("window.__pbScreenOrBg=true;", null)
            }
        }
    }

    override fun onStop() {
        activityInForeground = false
        super.onStop()
        if (bgKeepAliveActive) {
            runCatching {
                webView.onResume()
                webView.resumeTimers()
                webView.evaluateJavascript("window.__pbScreenOrBg=true;", null)
            }
            webView.postDelayed({
                if (bgKeepAliveActive) {
                    runCatching {
                        webView.onResume()
                        webView.resumeTimers()
                        webView.evaluateJavascript("window.__pbScreenOrBg=true;", null)
                    }
                }
            }, 150L)
        }
    }

    override fun onResume() {
        activityInForeground = true
        super.onResume()
        runCatching {
            webView.onResume()
            webView.resumeTimers()
            webView.evaluateJavascript("window.__pbScreenOrBg=false;", null)
        }
    }

    override fun onDestroy() {
        runCatching { unregisterReceiver(batteryReceiver) }
        runCatching { unregisterReceiver(screenReceiver) }
        KeepAliveService.onControlAction = null
        stopKeepAliveService()
        ioPool.shutdownNow()
        webView.destroy()
        super.onDestroy()
    }

    private fun showLowBatteryNotice(pct: Int) {
        try {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val openIntent = Intent(this, MainActivity::class.java).apply {
                action = Intent.ACTION_MAIN
                addCategory(Intent.CATEGORY_LAUNCHER)
                addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
            val pendingOpen = PendingIntent.getActivity(this, 201, openIntent, piFlags)
            val n = NotificationCompat.Builder(this, KeepAliveService.CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_pokebonk)
                .setColor(Color.rgb(230, 57, 70))
                .setContentTitle("🔋 PokéBonk Auto-Run Stopped")
                .setContentText("Battery dropped to $pct% (unplugged). WakeLock released to protect battery.")
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setContentIntent(pendingOpen)
                .build()
            nm.notify(4202, n)
        } catch (_: Throwable) {}
    }

    private fun updateKeepAliveService(active: Boolean, status: String, muted: Boolean) {
        bgKeepAliveActive = active
        if (!active) {
            lastBgNotifStatus = ""
            stopKeepAliveService()
            return
        }
        val cleanStatus = status.ifBlank { "Auto-Run active · Tap to return" }
        if (cleanStatus == lastBgNotifStatus && muted == lastBgNotifMuted) return
        lastBgNotifStatus = cleanStatus
        lastBgNotifMuted = muted
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            !notifPermAsked &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            notifPermAsked = true
            runOnUiThread { notifPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }
        }
        maybeRequestBatteryWhitelist()
        val svcIntent = Intent(this, KeepAliveService::class.java).apply {
            action = KeepAliveService.ACTION_START
            putExtra(KeepAliveService.EXTRA_STATUS, cleanStatus)
            putExtra(KeepAliveService.EXTRA_MUTED, muted)
        }
        runCatching { ContextCompat.startForegroundService(this, svcIntent) }
            .onFailure { Log.w(TAG, "KeepAliveService start failed: ${it.message}") }
    }

    @SuppressLint("BatteryLife")
    private fun maybeRequestBatteryWhitelist() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M || !bgKeepAliveActive) return
        val prefs = getSharedPreferences(PREFS, MODE_PRIVATE)
        if (prefs.getBoolean(KEY_ASKED_BAT_OPT, false)) return
        val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return
        if (pm.isIgnoringBatteryOptimizations(packageName)) {
            prefs.edit().putBoolean(KEY_ASKED_BAT_OPT, true).apply()
            return
        }
        prefs.edit().putBoolean(KEY_ASKED_BAT_OPT, true).apply()
        runOnUiThread {
            runCatching {
                val i = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                    data = Uri.parse("package:$packageName")
                }
                startActivity(i)
            }
        }
    }

    private fun stopKeepAliveService() {
        val svcIntent = Intent(this, KeepAliveService::class.java).apply {
            action = KeepAliveService.ACTION_STOP
        }
        runCatching { stopService(svcIntent) }
        if (!activityInForeground && ::webView.isInitialized) {
            runOnUiThread {
                runCatching {
                    if (!bgKeepAliveActive && !activityInForeground) {
                        webView.dispatchWindowVisibilityChanged(View.GONE)
                        webView.onPause()
                    }
                }
            }
        }
    }

    private fun setBotBundle(src: String) {
        botBundle = src
        botChunks = if (src.isEmpty()) emptyList() else src.chunked(CHUNK_SIZE)
    }

    private fun loadInitialBotBundle(cacheFile: File): String {
        val bundled = runCatching {
            assets.open("pokebonk-bot.js").bufferedReader(Charsets.UTF_8).use { it.readText() }
        }.getOrDefault("")
        val cached = if (cacheFile.exists()) {
            runCatching { cacheFile.readText(Charsets.UTF_8) }.getOrDefault("")
        } else ""
        return when {
            cached.length > 10_000 -> cached
            bundled.length > 10_000 -> bundled
            else -> ""
        }
    }

    private fun hideSystemUI() {
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                or View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        )
    }

    private fun fetchLatestBotAsync(cacheFile: File) {
        ioPool.execute {
            try {
                val sb = StringBuilder(750_000)
                val bust = "?v=${System.currentTimeMillis() / 1000}"
                for (part in SRC_PARTS) {
                    val text = httpGetText(RAW_BASE + part + bust, 15_000)
                    if (text.isBlank()) throw IllegalStateException("Empty module: $part")
                    sb.append(text).append('\n')
                }
                val assembled = sb.toString()
                val changed = assembled != botBundle
                setBotBundle(assembled)
                runCatching { cacheFile.writeText(assembled, Charsets.UTF_8) }
                if (changed && pageLoaded) {
                    runOnUiThread { triggerBotInjection(forceReload = true) }
                }
            } catch (t: Throwable) {
                Log.w(TAG, "GitHub live update skipped: ${t.message}")
            }
        }
    }

    private fun checkApkUpdateAsync() {
        ioPool.execute {
            try {
                val conn = (URL(RELEASE_API).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 12_000
                    readTimeout = 12_000
                    useCaches = false
                    setRequestProperty("Accept", "application/vnd.github+json")
                    setRequestProperty("User-Agent", "PokeBonkBot-Android/${BuildConfig.VERSION_NAME}")
                }
                val body = try {
                    if (conn.responseCode !in 200..299) return@execute
                    conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                } finally {
                    conn.disconnect()
                }
                val rel = JSONObject(body)
                val assets = rel.optJSONArray("assets") ?: return@execute
                var dlUrl: String? = null
                var updatedAt = ""
                for (i in 0 until assets.length()) {
                    val a = assets.getJSONObject(i)
                    if (a.optString("name").endsWith(".apk", ignoreCase = true)) {
                        dlUrl = a.optString("browser_download_url", "").takeIf { it.isNotBlank() }
                        updatedAt = a.optString("updated_at", "")
                        break
                    }
                }
                if (dlUrl == null || updatedAt.isBlank()) return@execute
                val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).apply {
                    timeZone = TimeZone.getTimeZone("UTC")
                }
                val remoteEpoch = (fmt.parse(updatedAt)?.time ?: 0L) / 1000L
                if (remoteEpoch > BuildConfig.APK_BUILD_EPOCH + 180L) {
                    pendingApkUrl = dlUrl
                    runOnUiThread {
                        updateBtn.visibility = View.VISIBLE
                        Toast.makeText(this, "⬆️ PokéBonk Bot app update available — tap ⬆️ Update", Toast.LENGTH_LONG).show()
                    }
                }
            } catch (t: Throwable) {
                Log.w(TAG, "APK update check skipped: ${t.message}")
            }
        }
    }

    private fun downloadAndInstallApk(downloadUrl: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !packageManager.canRequestPackageInstalls()) {
            Toast.makeText(this, "Allow 'Install unknown apps' for PokéBonk Bot, then tap ⬆️ Update again", Toast.LENGTH_LONG).show()
            runCatching {
                startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
            }
            return
        }
        apkDownloading = true
        updateBtn.text = "⏳…"
        Toast.makeText(this, "Downloading latest PokéBonk Bot APK…", Toast.LENGTH_SHORT).show()
        ioPool.execute {
            try {
                val dir = File(cacheDir, "updates").apply { mkdirs() }
                val outFile = File(dir, "PokeBonk-Bot-Android.apk")
                val conn = (URL(downloadUrl).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    instanceFollowRedirects = true
                    connectTimeout = 20_000
                    readTimeout = 60_000
                    useCaches = false
                    setRequestProperty("User-Agent", "PokeBonkBot-Android/${BuildConfig.VERSION_NAME}")
                }
                try {
                    if (conn.responseCode !in 200..299) throw IllegalStateException("HTTP ${conn.responseCode}")
                    conn.inputStream.use { inp ->
                        FileOutputStream(outFile).use { out ->
                            inp.copyTo(out)
                        }
                    }
                } finally {
                    conn.disconnect()
                }
                val apkUri = FileProvider.getUriForFile(this, "$packageName.fileprovider", outFile)
                val installIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(apkUri, "application/vnd.android.package-archive")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                runOnUiThread {
                    apkDownloading = false
                    updateBtn.text = "⬆️ Update"
                    startActivity(installIntent)
                }
            } catch (t: Throwable) {
                Log.e(TAG, "APK download/install failed: ${t.message}")
                runOnUiThread {
                    apkDownloading = false
                    updateBtn.text = "⬆️ Update"
                    Toast.makeText(this, "Update failed: ${t.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun buildLoaderJs(forceReload: Boolean): String {
        val flag = if (forceReload) "true" else "false"
        return """
            (function(){
              window.__pbRunAndroidLoader = function(force){
                try {
                  if (!window.__pbAndroid) return;
                  if (window.__pbBot && !force) return;
                  var n = window.__pbAndroid.getChunkCount();
                  if (!n) return;
                  var parts = [];
                  for (var i = 0; i < n; i++) parts.push(window.__pbAndroid.getChunk(i));
                  var css = document.getElementById('pb-android-css');
                  if (!css) {
                    css = document.createElement('style');
                    css.id = 'pb-android-css';
                    css.textContent = '@media (pointer:coarse),(max-width:960px){#pb-bot{max-width:min(264px,calc(100vw - 16px));max-height:calc(100dvh - 16px);-webkit-overflow-scrolling:touch}#pb-league{max-width:calc(100vw - 16px)!important;max-height:calc(100dvh - 16px)!important;-webkit-overflow-scrolling:touch}}';
                    (document.head || document.documentElement).appendChild(css);
                  }
                  if (force) window.__pbReload = true;
                  var s = document.createElement('script');
                  s.textContent = parts.join('');
                  (document.head || document.documentElement).appendChild(s);
                  s.remove();
                  window.__pbAndroid.onBotStatus(!!window.__pbBot, window.__pbBot ? 'ok' : 'no __pbBot');
                } catch (e) {
                  try { window.__pbAndroid.onBotStatus(false, String(e && e.message || e)); } catch (_) {}
                }
              };
              window.__pbRunAndroidLoader($flag);
            })();
        """.trimIndent()
    }

    private fun triggerBotInjection(forceReload: Boolean) {
        if (botChunks.isEmpty()) return
        webView.evaluateJavascript(buildLoaderJs(forceReload), null)
    }

    private fun interceptMainHtml(urlStr: String): WebResourceResponse {
        var html = httpGetText(urlStr, 15_000)
        // In Desktop View, rewrite viewport to configured desktop width (default 1280px) so PokéBonk renders its full desktop layout
        val vpWidth = desktopViewportWidth.coerceIn(MIN_DESKTOP_WIDTH, MAX_DESKTOP_WIDTH)
        if (!mobileView) {
            val desktopVp = """<meta name="viewport" content="width=$vpWidth, user-scalable=no">"""
            val vpRe = Regex("""<meta[^>]+name\s*=\s*["']viewport["'][^>]*>""", RegexOption.IGNORE_CASE)
            html = if (vpRe.containsMatchIn(html)) {
                vpRe.replaceFirst(html, desktopVp)
            } else {
                html.replaceFirst(Regex("<head>", RegexOption.IGNORE_CASE), "<head>\n$desktopVp")
            }
        }
        // Unregister any cached Service Worker and prevent future SW registration so WebViewClient.shouldInterceptRequest ALWAYS patches PokéBonk JS assets!
        // In Desktop View, also spoof matchMedia(pointer:coarse) & maxTouchPoints=0 so PokéBonk switches out of mobile touch layout.
        val desktopSpoof = if (!mobileView) """
                try {
                  localStorage.setItem('pokebonk.touch', 'off');
                  window.__pbDesktopVpWidth = $vpWidth;
                  Object.defineProperty(navigator, 'maxTouchPoints', { get: function(){ return 0; }, configurable: true });
                  var origMM = window.matchMedia.bind(window);
                  var fakeMql = function(q, m) {
                    return { matches: m, media: String(q || ''), onchange: null, addListener: function(){}, removeListener: function(){}, addEventListener: function(){}, removeEventListener: function(){}, dispatchEvent: function(){ return false; } };
                  };
                  window.matchMedia = function(q) {
                    var ql = String(q || '').toLowerCase();
                    if (ql.indexOf('pointer: coarse') >= 0 || ql.indexOf('pointer:coarse') >= 0 || ql.indexOf('hover: none') >= 0 || ql.indexOf('hover:none') >= 0) {
                      return fakeMql(q, false);
                    }
                    if (ql.indexOf('pointer: fine') >= 0 || ql.indexOf('pointer:fine') >= 0 || ql.indexOf('hover: hover') >= 0 || ql.indexOf('hover:hover') >= 0) {
                      return fakeMql(q, true);
                    }
                    return origMM(q);
                  };
                  // Completely lock meta[name="viewport"] from byte 0 so PokéBonk can NEVER switch scale during loading
                  // (intercepts setAttribute, HTMLMetaElement.prototype.content setter, and newly appended viewport metas).
                  var origSetAttr = Element.prototype.setAttribute;
                  var metaDesc = Object.getOwnPropertyDescriptor(HTMLMetaElement.prototype, 'content');
                  var desiredVp = function() { return 'width=' + (window.__pbDesktopVpWidth || $vpWidth) + ', user-scalable=no'; };
                  var isVpMeta = function(el) { return el && el.tagName === 'META' && String(el.getAttribute('name') || '').toLowerCase() === 'viewport'; };
                  Element.prototype.setAttribute = function(k, v) {
                    if (isVpMeta(this) && String(k).toLowerCase() === 'content') {
                      return origSetAttr.call(this, k, desiredVp());
                    }
                    return origSetAttr.call(this, k, v);
                  };
                  if (metaDesc && metaDesc.set) {
                    Object.defineProperty(HTMLMetaElement.prototype, 'content', {
                      get: metaDesc.get,
                      set: function(v) { return metaDesc.set.call(this, isVpMeta(this) ? desiredVp() : v); },
                      configurable: true
                    });
                  }
                  var wrapInsert = function(proto, fnName) {
                    var orig = proto && proto[fnName];
                    if (!orig) return;
                    proto[fnName] = function(node) {
                      if (isVpMeta(node)) { origSetAttr.call(node, 'content', desiredVp()); }
                      return orig.apply(this, arguments);
                    };
                  };
                  wrapInsert(Node.prototype, 'appendChild');
                  wrapInsert(Node.prototype, 'insertBefore');
                  window.__pbSetDesktopWidth = function(w) {
                    var nw = Math.max($MIN_DESKTOP_WIDTH, Math.min($MAX_DESKTOP_WIDTH, Math.round(Number(w) || $DEFAULT_DESKTOP_WIDTH)));
                    window.__pbDesktopVpWidth = nw;
                    var vps = document.querySelectorAll('meta[name="viewport"]');
                    if (!vps.length) {
                      var vp = document.createElement('meta');
                      vp.setAttribute('name', 'viewport');
                      (document.head || document.documentElement).appendChild(vp);
                      vps = [vp];
                    }
                    for (var i = 0; i < vps.length; i++) origSetAttr.call(vps[i], 'content', desiredVp());
                    try { window.dispatchEvent(new Event('resize')); } catch (e) {}
                  };
                  document.documentElement.style.touchAction = 'manipulation';
                } catch (e) {}
        """.trimIndent() else """
                try { localStorage.setItem('pokebonk.touch', 'on'); } catch (e) {}
        """.trimIndent()
        val swDisableScript = """
            <script>
            (function(){
              try {
                if ('serviceWorker' in navigator) {
                  navigator.serviceWorker.getRegistrations().then(function(rs){ rs.forEach(function(r){ r.unregister(); }); }).catch(function(){});
                  Object.defineProperty(navigator.serviceWorker, 'register', { value: function(){ return Promise.resolve({}); } });
                }
              } catch (e) {}
              // Background Auto-Run anti-pause + rAF pump (active ONLY when window.__pbBgKeepAlive is true!)
              try {
                var hidDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden') || Object.getOwnPropertyDescriptor(document, 'hidden');
                var visDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState') || Object.getOwnPropertyDescriptor(document, 'visibilityState');
                var origHidden = hidDesc && hidDesc.get ? function(){ return !!hidDesc.get.call(document); } : function(){ return false; };
                var origVis = visDesc && visDesc.get ? function(){ return visDesc.get.call(document); } : function(){ return 'visible'; };
                Object.defineProperty(document, 'hidden', { get: function(){ return window.__pbBgKeepAlive ? false : origHidden(); }, configurable: true });
                Object.defineProperty(document, 'visibilityState', { get: function(){ return window.__pbBgKeepAlive ? 'visible' : origVis(); }, configurable: true });
                var origHasFocus = document.hasFocus ? document.hasFocus.bind(document) : function(){ return true; };
                document.hasFocus = function(){ return window.__pbBgKeepAlive ? true : origHasFocus(); };
                var blockBgEv = function(ev){ if (window.__pbBgKeepAlive) { ev.stopImmediatePropagation(); } };
                document.addEventListener('visibilitychange', blockBgEv, true);
                window.addEventListener('blur', blockBgEv, true);
                window.addEventListener('pagehide', blockBgEv, true);
                // Prevent permanent WebGL canvas freeze if Android evicts GPU context while Auto-Run is backgrounded
                window.addEventListener('webglcontextlost', function(ev) {
                  if (window.__pbBgKeepAlive) { try { ev.preventDefault(); } catch (e) {} }
                }, true);
                // Pump requestAnimationFrame via setInterval whenever Android suspends hardware vsync
                // (backgrounded OR screen-locked/off, even when View.VISIBLE is spoofed and origHidden() is false!).
                var origRaf = window.requestAnimationFrame.bind(window);
                var origCaf = window.cancelAnimationFrame.bind(window);
                var bgRafId = 1000000;
                var bgRafQueue = new Map();
                var fgRafQueue = new Map();
                var lastNativeRafAt = performance.now();
                var needsBgPump = function() {
                  return !!window.__pbBgKeepAlive && (origHidden() || !!window.__pbScreenOrBg || (performance.now() - lastNativeRafAt > 250));
                };
                window.requestAnimationFrame = function(cb) {
                  if (needsBgPump()) {
                    var id = ++bgRafId;
                    bgRafQueue.set(id, cb);
                    return id;
                  }
                  var fgId = origRaf(function(ts) {
                    lastNativeRafAt = performance.now();
                    fgRafQueue.delete(fgId);
                    cb(ts);
                  });
                  fgRafQueue.set(fgId, cb);
                  return fgId;
                };
                window.cancelAnimationFrame = function(id) {
                  if (bgRafQueue.delete(id)) return;
                  fgRafQueue.delete(id);
                  return origCaf(id);
                };
                setInterval(function() {
                  if (needsBgPump() && fgRafQueue.size) {
                    var handed = Array.from(fgRafQueue.entries());
                    fgRafQueue.clear();
                    for (var h = 0; h < handed.length; h++) {
                      try { origCaf(handed[h][0]); } catch (e) {}
                      bgRafQueue.set(++bgRafId, handed[h][1]);
                    }
                  }
                  if (!bgRafQueue.size) return;
                  var batch = Array.from(bgRafQueue.entries());
                  bgRafQueue.clear();
                  var now = performance.now();
                  for (var i = 0; i < batch.length; i++) {
                    try { batch[i][1](now); } catch (e) {}
                  }
                }, 16);
              } catch (e) {}
              $desktopSpoof
            })();
            </script>
        """.trimIndent()
        val patchedHtml = if (html.contains("<head>", ignoreCase = true)) {
            html.replaceFirst(Regex("<head>", RegexOption.IGNORE_CASE), "<head>\n$swDisableScript")
        } else {
            swDisableScript + html
        }
        val headers = mapOf("Cache-Control" to "no-store")
        return WebResourceResponse(
            "text/html",
            "utf-8",
            200,
            "OK",
            headers,
            ByteArrayInputStream(patchedHtml.toByteArray(Charsets.UTF_8))
        )
    }

    private fun httpGetText(urlStr: String, timeoutMs: Int = 15_000): String {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = timeoutMs
            readTimeout = timeoutMs
            useCaches = false
            setRequestProperty("Accept", "*/*")
            setRequestProperty("Cache-Control", "no-cache")
        }
        try {
            if (conn.responseCode !in 200..299) {
                throw IllegalStateException("HTTP ${conn.responseCode}")
            }
            return conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    private fun interceptAndPatchJs(urlStr: String): WebResourceResponse? {
        val orig = httpGetText(urlStr, 15_000)
        var patched = orig
        var changed = false

        fun safe(expr: String) = "(()=>{try{return $expr}catch(_){return null}})()"

        // 1) Per-Frame Movement: insert before `let X=run.camYaw,Y=input.axis(`
        val reFrame = Regex("""let [\w$]+=([\w$]+)\.camYaw,[\w$]+=([\w$]+)\.axis\(""")
        reFrame.find(patched)?.let { m ->
            val call = "(window.__pbBot&&window.__pbBot.frame(${m.groupValues[1]},${m.groupValues[2]}));"
            patched = patched.substring(0, m.range.first) + call + patched.substring(m.range.first)
            changed = true
        }

        fun hookAfterBrace(re: Regex, buildCall: (MatchResult, String) -> String) {
            re.find(patched)?.let { m ->
                val call = buildCall(m, patched)
                val insertAt = m.range.last + 1
                patched = patched.substring(0, insertAt) + call + patched.substring(insertAt)
                changed = true
            }
        }

        val itemLookupRe = Regex("""let [\w$]+=([\w$]+)\([\w$]+\),[\w$]+=[\w$]+\.player\.items\.get\([\w$]+\)\?\?0,[\w$]+=([\w$]+)\.get\(""")

        // 2) Level-Up Choice
        hookAfterBrace(Regex("""showLevelUp\(([\w$]+),([\w$]+),([\w$]+)\)\{""")) { m, src ->
            val vit = Regex("""([\w$]+)\.get\([\w$]+\.vit\)\.stat""").find(src)?.groupValues?.get(1)
            val stats = if (vit != null) safe("${m.groupValues[2]}.map(o=>o.vit!=null?$vit.get(o.vit)?.stat??null:null)") else "null"
            "(window.__pbBot&&window.__pbBot.levelUp(${m.groupValues[1]},${m.groupValues[2]},$stats,${m.groupValues[3]}));"
        }

        // 3) Item Choice
        hookAfterBrace(Regex("""showItemChoice\(([\w$]+),([\w$]+),[\w$]+\)\{""")) { m, src ->
            val x = itemLookupRe.find(src)
            val info = if (x != null) safe("${m.groupValues[2]}.map(id=>({rarity:${x.groupValues[1]}(id)?.rarity??0,stats:(${x.groupValues[2]}.get(id)?.mods??[]).map(q=>q.stat)}))") else "null"
            "(window.__pbBot&&window.__pbBot.itemChoice(${m.groupValues[1]},${m.groupValues[2]},$info));"
        }

        // 4) Blessing Choice
        hookAfterBrace(Regex("""showBlessing\(([\w$]+),[\w$]+,([\w$]+),[\w$]+,[\w$]+\)\{""")) { m, _ ->
            "(window.__pbBot&&window.__pbBot.blessing(${m.groupValues[1]},${m.groupValues[2]}));"
        }

        // 5) Sanctuary Path
        hookAfterBrace(Regex("""showSanctuaryPath\(([\w$]+),([\w$]+),([\w$]+)\)\{""")) { m, _ ->
            "(window.__pbBot&&window.__pbBot.sanctuaryPath?.(${m.groupValues[1]},${m.groupValues[2]},${m.groupValues[3]}));"
        }

        // 6) Boss Seals
        hookAfterBrace(Regex("""showSeals\(([\w$]+),([\w$]+),([\w$]+)\)\{""")) { m, _ ->
            "(window.__pbBot&&window.__pbBot.seals?.(${m.groupValues[1]},${m.groupValues[2]},${m.groupValues[3]}));"
        }

        // 7) Cash Overtime
        hookAfterBrace(Regex("""showCashOvertime\(([\w$]+),([\w$]+)\)\{""")) { m, _ ->
            "(window.__pbBot&&window.__pbBot.cashOvertime?.(${m.groupValues[1]},${m.groupValues[2]}));"
        }

        // 8) Leave Sanctuary
        hookAfterBrace(Regex("""showLeaveSanctuary\(([\w$]+),([\w$]+)\)\{""")) { m, _ ->
            "(window.__pbBot&&window.__pbBot.leaveSanctuary?.(${m.groupValues[1]},${m.groupValues[2]}));"
        }

        // 9) Shiny Ally Swap
        hookAfterBrace(Regex("""showShinySwap\(([\w$]+),([\w$]+),([\w$]+),[\w$]+,([\w$]+)\)\{""")) { m, _ ->
            "(window.__pbBot&&window.__pbBot.shinySwap?.(${m.groupValues[1]},${m.groupValues[2]},${m.groupValues[3]},${m.groupValues[4]}));"
        }

        // 10) Meowth Shop
        hookAfterBrace(Regex("""showShop\(([\w$]+),([\w$]+)\)\{""")) { m, src ->
            val x = itemLookupRe.find(src)
            val stock = if (x != null) {
                safe("(${m.groupValues[1]}.shop?.stock??[]).map(s=>({key:s.key,price:s.price,sold:!!s.sold,rarity:${x.groupValues[1]}(s.key)?.rarity??0,stats:(${x.groupValues[2]}.get(s.key)?.mods??[]).map(q=>q.stat)}))")
            } else {
                safe("(${m.groupValues[1]}.shop?.stock??[]).map(s=>({key:s.key,price:s.price,sold:!!s.sold,rarity:0,stats:[]}))")
            }
            "(window.__pbBot&&window.__pbBot.shopData?.(${m.groupValues[1]},$stock,${m.groupValues[2]}));"
        }

        // 11) Ditto Copy
        hookAfterBrace(Regex("""showDitto\(([\w$]+),([\w$]+)\)\{""")) { m, src ->
            val x = itemLookupRe.find(src)
            val list = if (x != null) {
                safe("[...(${m.groupValues[1]}.player?.items??[])].map(([k,c])=>({key:k,count:c,rarity:${x.groupValues[1]}(k)?.rarity??0,stats:(${x.groupValues[2]}.get(k)?.mods??[]).map(q=>q.stat)}))")
            } else {
                safe("[...(${m.groupValues[1]}.player?.items??[])].map(([k,c])=>({key:k,count:c,rarity:0,stats:[]}))")
            }
            "(window.__pbBot&&window.__pbBot.dittoData?.(${m.groupValues[1]},$list,${m.groupValues[2]}));"
        }

        // 12) Hypno Forget
        hookAfterBrace(Regex("""showForget\(([\w$]+),([\w$]+)\)\{""")) { m, _ ->
            "(window.__pbBot&&window.__pbBot.forgetData?.(${m.groupValues[1]},${m.groupValues[2]}));"
        }

        // 13) Between-Zones Route
        val reRoute = Regex("""this\.routeOffer\[Number\(([\w$]+)\)\]""")
        reRoute.find(patched)?.let { m ->
            val repl = "(window.__pbBot&&window.__pbBot.zoneRouteData?.(this.run,this.routeOffer),${m.value})"
            patched = patched.substring(0, m.range.first) + repl + patched.substring(m.range.last + 1)
            changed = true
        }

        // 14) Endless Milestone Pact
        hookAfterBrace(Regex("""showPact\(([\w$]+),([\w$]+),([\w$]+)\)\{""")) { m, _ ->
            "(window.__pbBot&&window.__pbBot.pactData?.(${m.groupValues[1]},${m.groupValues[2]},${m.groupValues[3]}));"
        }

        if (!changed) return null

        val headers = mapOf(
            "Access-Control-Allow-Origin" to "*",
            "Access-Control-Allow-Methods" to "GET, OPTIONS",
            "Cache-Control" to "no-store"
        )
        return WebResourceResponse(
            "application/javascript",
            "utf-8",
            200,
            "OK",
            headers,
            ByteArrayInputStream(patched.toByteArray(Charsets.UTF_8))
        )
    }
}
