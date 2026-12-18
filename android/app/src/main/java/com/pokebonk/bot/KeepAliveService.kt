package com.pokebonk.bot

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.net.wifi.WifiManager
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat

class KeepAliveService : Service() {

    companion object {
        const val CHANNEL_ID = "pb_autorun_bg_v2"
        private const val LEGACY_CHANNEL_ID = "pb_autorun_bg"
        const val NOTIF_ID = 4201
        const val ACTION_START = "com.pokebonk.bot.action.START_BG"
        const val ACTION_STOP = "com.pokebonk.bot.action.STOP_BG"
        const val ACTION_TOGGLE_MUTE = "com.pokebonk.bot.action.TOGGLE_MUTE"
        const val ACTION_STOP_AUTORUN = "com.pokebonk.bot.action.STOP_AUTORUN"
        const val ACTION_CLOSE_APP = "com.pokebonk.bot.action.CLOSE_APP"
        const val EXTRA_STATUS = "status"
        const val EXTRA_MUTED = "muted"

        @Volatile
        var onControlAction: ((String) -> Unit)? = null
    }

    private var wakeLock: PowerManager.WakeLock? = null
    private var wifiLock: WifiManager.WifiLock? = null
    private var largeIconBitmap: Bitmap? = null
    private var lastStatus: String = "Auto-Run active · Tap to return"
    private var lastMuted: Boolean = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                releaseWakeLock()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_TOGGLE_MUTE -> {
                lastMuted = !lastMuted
                onControlAction?.invoke(ACTION_TOGGLE_MUTE)
                ensureChannel()
                val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                nm.notify(NOTIF_ID, buildNotification(lastStatus, lastMuted))
                return START_STICKY
            }
            ACTION_STOP_AUTORUN -> {
                onControlAction?.invoke(ACTION_STOP_AUTORUN)
                releaseWakeLock()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_CLOSE_APP -> {
                onControlAction?.invoke(ACTION_CLOSE_APP)
                releaseWakeLock()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
                return START_NOT_STICKY
            }
        }
        lastStatus = intent?.getStringExtra(EXTRA_STATUS)?.takeIf { it.isNotBlank() }
            ?: "Auto-Run active · Tap to return"
        if (intent?.hasExtra(EXTRA_MUTED) == true) {
            lastMuted = intent.getBooleanExtra(EXTRA_MUTED, false)
        }
        ensureChannel()
        val notif = buildNotification(lastStatus, lastMuted)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(NOTIF_ID, notif)
        }
        acquireWakeLock()
        return START_STICKY
    }

    override fun onDestroy() {
        releaseWakeLock()
        super.onDestroy()
    }

    private fun ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            // Remove legacy low-importance channel so upgraded installs immediately get lock-screen visibility
            runCatching { nm.deleteNotificationChannel(LEGACY_CHANNEL_ID) }
            if (nm.getNotificationChannel(CHANNEL_ID) == null) {
                val ch = NotificationChannel(
                    CHANNEL_ID,
                    "PokéBonk Auto-Run",
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "Keeps PokéBonk Auto-Run active in the background and visible on the lock screen"
                    setSound(null, null)
                    enableVibration(false)
                    setShowBadge(false)
                    lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                }
                nm.createNotificationChannel(ch)
            }
        }
    }

    private fun serviceActionIntent(action: String, reqCode: Int): PendingIntent {
        val i = Intent(this, KeepAliveService::class.java).apply { this.action = action }
        val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
        return PendingIntent.getService(this, reqCode, i, piFlags)
    }

    private fun buildNotification(status: String, muted: Boolean): Notification {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            action = Intent.ACTION_MAIN
            addCategory(Intent.CATEGORY_LAUNCHER)
            addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
        val pendingOpen = PendingIntent.getActivity(this, 0, openIntent, piFlags)

        val muteLabel = if (muted) "🔊 Unmute" else "🔇 Mute"
        if (largeIconBitmap == null) {
            largeIconBitmap = runCatching { BitmapFactory.decodeResource(resources, R.mipmap.ic_launcher) }.getOrNull()
        }
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_pokebonk)
            .setLargeIcon(largeIconBitmap)
            .setColor(Color.rgb(230, 57, 70))
            .setContentTitle("PokéBonk Bot · Auto-Run")
            .setContentText(status)
            .setStyle(NotificationCompat.BigTextStyle().bigText(status))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setContentIntent(pendingOpen)
            .addAction(0, muteLabel, serviceActionIntent(ACTION_TOGGLE_MUTE, 101))
            .addAction(0, "⏹ Stop", serviceActionIntent(ACTION_STOP_AUTORUN, 102))
            .addAction(0, "✖ Close", serviceActionIntent(ACTION_CLOSE_APP, 103))
            .build()
    }

    private fun acquireWakeLock() {
        try {
            val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
            if (wakeLock == null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "PokeBonkBot::AutoRunBg").apply {
                    setReferenceCounted(false)
                }
            }
            // Rolling 2-hour timeout renewed on every live status update so 8h+ overnight sessions never expire
            wakeLock?.acquire(2L * 60L * 60L * 1000L)
        } catch (_: Throwable) {}
        try {
            if (wifiLock?.isHeld != true) {
                val wm = applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
                if (wm != null) {
                    @Suppress("DEPRECATION")
                    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        WifiManager.WIFI_MODE_FULL_LOW_LATENCY
                    } else {
                        WifiManager.WIFI_MODE_FULL_HIGH_PERF
                    }
                    wifiLock = wm.createWifiLock(mode, "PokeBonkBot::AutoRunWifi").apply {
                        setReferenceCounted(false)
                        acquire()
                    }
                }
            }
        } catch (_: Throwable) {}
    }

    private fun releaseWakeLock() {
        try {
            if (wakeLock?.isHeld == true) wakeLock?.release()
        } catch (_: Throwable) {}
        wakeLock = null
        try {
            if (wifiLock?.isHeld == true) wifiLock?.release()
        } catch (_: Throwable) {}
        wifiLock = null
    }
}
