package com.pokebonk.bot

import android.annotation.SuppressLint
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import java.io.ByteArrayInputStream
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * Zero-maintenance Android WebView wrapper for PokéBonk Auto-Bot.
 * - Loads https://pokebonk.com in fullscreen hardware-accelerated WebView (WebGL + Wake Lock + persistent login).
 * - Fetches the latest src/01-core.js..08-bootstrap.js live from GitHub `main` (with local offline cache fallback),
 *   so bot updates apply automatically on next launch without rebuilding or reinstalling the APK.
 * - Uses WebViewClient.shouldInterceptRequest() to patch the same 13 hooks as launcher.mjs directly into
 *   PokéBonk's asset bundles in memory — running 100% of the full desktop bot & 5-tab Planner on Android.
 */
class MainActivity : AppCompatActivity() {

    companion object {
        private const val GAME_URL = "https://pokebonk.com/"
        private const val RAW_BASE = "https://raw.githubusercontent.com/maestrini/pokebonk-bot/main/src/"
        private val SRC_PARTS = listOf(
            "01-core.js",
            "02-combat.js",
            "03-modals.js",
            "04-bot-ui.js",
            "05-planner-core.js",
            "06-dust-lab-builds.js",
            "07-planner-ui.js",
            "08-bootstrap.js"
        )
        // Mobile viewport touch polish for the desktop bot & planner overlays
        private const val MOBILE_CSS_INJECT = """
            (function(){
              if(document.getElementById('pb-android-css'))return;
              var s=document.createElement('style');
              s.id='pb-android-css';
              s.textContent='@media (pointer:coarse),(max-width:960px){#pb-bot{max-width:min(268px,calc(100vw - 16px));max-height:calc(100dvh - 16px);-webkit-overflow-scrolling:touch}#pb-league{max-width:calc(100vw - 16px)!important;max-height:calc(100dvh - 16px)!important;-webkit-overflow-scrolling:touch}}';
              (document.head||document.documentElement).appendChild(s);
            })();
        """
    }

    private lateinit var webView: WebView
    private val ioPool = Executors.newCachedThreadPool()
    @Volatile private var botBundle: String? = null
    private var lastBackAt = 0L

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        hideSystemUI()

        webView = WebView(this)
        setContentView(webView)

        val cm = CookieManager.getInstance()
        cm.setAcceptCookie(true)
        cm.setAcceptThirdPartyCookies(webView, true)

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
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        webView.webChromeClient = WebChromeClient()

        // Load cached bot immediately if present, then refresh latest from GitHub `main` in background
        val cacheFile = File(filesDir, "pokebonk-bot-cache.js")
        if (cacheFile.exists()) {
            botBundle = runCatching { cacheFile.readText(Charsets.UTF_8) }.getOrNull()
        }
        fetchLatestBotAsync(cacheFile)

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val url = request?.url?.toString() ?: return null
                if (request.method != "GET") return null
                // Intercept PokéBonk JS asset bundles to inject all 13 desktop hooks cleanly in memory
                if (!url.startsWith("https://pokebonk.com/assets/") || !url.endsWith(".js")) {
                    return null
                }
                return runCatching { interceptAndPatchJs(url) }.getOrNull()
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                if (url != null && url.startsWith("https://pokebonk.com")) {
                    injectBotIntoPage()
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

        webView.loadUrl(GAME_URL)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemUI()
    }

    override fun onDestroy() {
        ioPool.shutdownNow()
        webView.destroy()
        super.onDestroy()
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
                val sb = StringBuilder(650_000)
                for (part in SRC_PARTS) {
                    val text = httpGetText(RAW_BASE + part, 12_000)
                    if (text.isBlank()) throw IllegalStateException("Empty module: $part")
                    sb.append(text).append('\n')
                }
                val assembled = sb.toString()
                botBundle = assembled
                runCatching { cacheFile.writeText(assembled, Charsets.UTF_8) }
                runOnUiThread { injectBotIntoPage() }
            } catch (_: Throwable) {
                // Offline or GitHub unreachable -> keep cached bundle if available
                if (botBundle != null) runOnUiThread { injectBotIntoPage() }
            }
        }
    }

    private fun injectBotIntoPage() {
        val src = botBundle ?: return
        val script = MOBILE_CSS_INJECT + "\n" + src
        webView.evaluateJavascript(script, null)
    }

    private fun httpGetText(urlStr: String, timeoutMs: Int = 15_000): String {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = timeoutMs
            readTimeout = timeoutMs
            setRequestProperty("Accept", "*/*")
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

    /**
     * Fetches a PokéBonk JS asset bundle and injects the same 13 hooks as launcher.mjs directly in memory.
     * If the bundle doesn't match any hook, returns null so WebView handles it natively.
     */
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

        // Helper for `fnName(a,b,c){` -> insert immediately after `{`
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

        if (!changed) return null

        val headers = mapOf(
            "Access-Control-Allow-Origin" to "https://pokebonk.com",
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
