package com.anchor.habit

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper

/**
 * 前台守护服务：基于 UsageEvents 单遍分析，命中限额时通过全局遮罩管理器弹出唯一遮罩并启动 BlockActivity。
 */
class AppMonitorService : Service() {

    companion object {
        const val ACTION_START = "com.anchor.habit.START"
        const val ACTION_UPDATE = "com.anchor.habit.UPDATE"
        const val CHANNEL_ID = "app_monitor"
        private const val NOTIFICATION_ID = 1001
        private const val LOOP_MS = 2000L
    }

    private val handler = Handler(Looper.getMainLooper())
    private var running = false
    private var thread: Thread? = null
    private var lastNotifiedPkg: String? = null
    private var lastNotifiedMinute = -1L
    private var lastBlockAt = 0L

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START, ACTION_UPDATE -> {
                saveRules(intent)
                startForegroundCompat()
                startLoop()
            }
            else -> startForegroundCompat()
        }
        return START_STICKY
    }

    override fun onDestroy() {
        running = false
        super.onDestroy()
    }

    private fun saveRules(intent: Intent?) {
        if (intent?.hasExtra("rules") != true) return
        val rules = intent.getStringExtra("rules") ?: "[]"
        val quote = intent.getStringExtra("quote") ?: "你在每一个有意识的决定中变得更加有意图。"
        val coins = intent.getIntExtra("coins", 0)
        RulesStore.save(this, rules, quote, coins)
    }

    private fun startForegroundCompat() {
        val n = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(NOTIFICATION_ID, n)
        }
    }

    private fun startLoop() {
        if (running) return
        running = true
        thread = Thread {
            while (running) {
                try {
                    tick()
                } catch (_: Exception) {
                    // ignore transient errors
                }
                try {
                    Thread.sleep(LOOP_MS)
                } catch (_: InterruptedException) {
                    return@Thread
                }
            }
        }
        thread?.start()
    }

    /** 定时（约每 2 秒）单遍分析，实时拿 currentForeground 与已用秒数，更新通知并触发拦截 */
    private fun tick() {
        val now = System.currentTimeMillis()
        val report = UsageEngine.analyzeToday(this, now)
        val fg = report.currentForeground ?: return
        if (fg == packageName) return
        val rule = RulesStore.find(this, fg) ?: return
        if (!rule.optBoolean("limitEnabled", false)) return
        val limitSeconds = rule.optInt("limitSeconds", 0)
        if (limitSeconds <= 0) return
        val appName = rule.optString("name", fg)
        val used = report.sessions[fg]?.seconds ?: 0L
        val effectiveLimit = RulesStore.effectiveLimitSeconds(this, fg, limitSeconds)
        RulesStore.checkAndNotifyWarnings(this, fg, appName, used, effectiveLimit)
        // 仅在分钟数或前台应用发生变化时才刷新系统通知，避免每 2 秒无谓刷新
        val usedMin = used / 60
        if (lastNotifiedPkg != fg || lastNotifiedMinute != usedMin) {
            lastNotifiedPkg = fg
            lastNotifiedMinute = usedMin
            notifyUsage(appName, used, effectiveLimit.toLong())
        }
        if (used >= effectiveLimit) {
            handler.post { block(fg, appName) }
        }
    }

    private fun notifyUsage(appName: String, usedSeconds: Long, limitSeconds: Long) {
        val usedMin = usedSeconds / 60
        val usedSec = usedSeconds % 60
        val limitMin = limitSeconds / 60
        val text = "「$appName」已用 ${usedMin}分${usedSec}秒 / 限额 ${limitMin}分"
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(NOTIFICATION_ID, buildNotification(text))
    }

    private fun block(pkg: String, name: String) {
        val now = System.currentTimeMillis()
        if (now - lastBlockAt < 3000L) return
        lastBlockAt = now
        BlockOverlayManager.show(this, pkg, name)
        if (BlockActivity.instance == null) {
            launchBlockActivity(pkg, name, RulesStore.quote(this))
        }
    }

    private fun launchBlockActivity(pkg: String, name: String, quote: String) {
        val intent = Intent(this, BlockActivity::class.java)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS)
        intent.putExtra("packageName", pkg)
        intent.putExtra("appName", name)
        intent.putExtra("quote", quote)
        runCatching { startActivity(intent) }
    }

    private fun buildNotification(text: String = "应用监控后台运行中"): Notification {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL_ID, "应用监控守护", NotificationManager.IMPORTANCE_LOW),
        )
        val pi = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        return Notification.Builder(this, CHANNEL_ID)
            .setContentTitle("Anchor 守护中 · 专注自律")
            .setContentText(text)
            .setSmallIcon(android.R.drawable.ic_menu_view)
            .setContentIntent(pi)
            .setOngoing(true)
            .setCategory(Notification.CATEGORY_SERVICE)
            .build()
    }
}
