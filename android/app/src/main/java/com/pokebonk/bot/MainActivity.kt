package com.pokebonk.bot

import android.annotation.SuppressLint
import android.os.Bundle
import android.util.Log
import android.view.View
import android.view.WindowManager
import android.webkit.ConsoleMessage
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
 * - Loads bundled assets/pokebonk-bot.js (or cached GitHub update) synchronously BEFORE loading pokebonk.com.
 * - Serves the full 780KB bot via shouldInterceptRequest at https://pokebonk.com/__pb_bot.js (avoids evaluateJavascript IPC limits!).
 * - Refreshes src/01-core.js..08-bootstrap.js from GitHub `main` in the background and hot-reloads if newer.
 * - Patches all 13 desktop hooks into https://pokebonk.com/assets/*.js in memory via shouldInterceptRequest().
 */
class MainActivity : AppCompatActivity() {

    companion object {
        private const val TAG = "PokeBonkBot"
        private const val GAME_URL = "https://pokebonk.com/"
        private const val BOT_VIRTUAL_PATH = "/__pb_bot.js"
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
    @Volatile private var botBundle: String = ""
    private var pageLoaded = false
    private var lastBackAt = 0L

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        hideSystemUI()

        // 1) Synchronously load cached or APK-bundled bot BEFORE WebView loads pokebonk.com (zero race condition!)
        val cacheFile = File(filesDir, "pokebonk-bot-cache.js")
        botBundle = loadInitialBotBundle(cacheFile)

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
        webView.webChromeClient = object : WebChromeClient() {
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

                // Serve assembled bot bundle cleanly as a real same-origin <script> (avoids evaluateJavascript size limits!)
                if (host.endsWith("pokebonk.com") && path == BOT_VIRTUAL_PATH) {
                    val code = MOBILE_CSS_INJECT + "\n" + botBundle
                    val headers = mapOf(
                        "Access-Control-Allow-Origin" to "*",
                        "Cache-Control" to "no-store"
                    )
                    return WebResourceResponse(
                        "application/javascript",
                        "utf-8",
                        200,
                        "OK",
                        headers,
                        ByteArrayInputStream(code.toByteArray(Charsets.UTF_8))
                    )
                }

                // Intercept PokéBonk JS asset bundles to inject all 13 desktop hooks cleanly in memory
                if (host.endsWith("pokebonk.com") && path.startsWith("/assets/") && path.endsWith(".js")) {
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
                    injectBotScriptTag(forceReload = false)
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
        fetchLatestBotAsync(cacheFile)

        // 3) Launch PokéBonk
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
                for (part in SRC_PARTS) {
                    val text = httpGetText(RAW_BASE + part, 15_000)
                    if (text.isBlank()) throw IllegalStateException("Empty module: $part")
                    sb.append(text).append('\n')
                }
                val assembled = sb.toString()
                val changed = assembled != botBundle
                botBundle = assembled
                runCatching { cacheFile.writeText(assembled, Charsets.UTF_8) }
                if (changed && pageLoaded) {
                    runOnUiThread { injectBotScriptTag(forceReload = true) }
                }
            } catch (t: Throwable) {
                Log.w(TAG, "GitHub live update skipped: ${t.message}")
            }
        }
    }

    private fun injectBotScriptTag(forceReload: Boolean) {
        if (botBundle.length < 10_000) return
        val js = if (forceReload) {
            """
            (function(){
              window.__pbReload=true;
              var old=document.getElementById('pb-android-loader');if(old)old.remove();
              var s=document.createElement('script');
              s.id='pb-android-loader';
              s.src='https://pokebonk.com$BOT_VIRTUAL_PATH?t='+Date.now();
              (document.head||document.documentElement).appendChild(s);
            })();
            """.trimIndent()
        } else {
            """
            (function(){
              if(window.__pbBot)return;
              var old=document.getElementById('pb-android-loader');if(old)old.remove();
              var s=document.createElement('script');
              s.id='pb-android-loader';
              s.src='https://pokebonk.com$BOT_VIRTUAL_PATH?t='+Date.now();
              (document.head||document.documentElement).appendChild(s);
            })();
            """.trimIndent()
        }
        webView.evaluateJavascript(js, null)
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
