package com.anchor.habit

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.os.IBinder
import org.json.JSONArray

class AppMonitorService : Service() {

    companion object {
        const val ACTION_START = "com.anchor.habit.START"
        const val ACTION_UPDATE = "com.anchor.habit.UPDATE"
        const val CHANNEL_ID = "app_monitor"
        private const val NOTIFICATION_ID = 1001
        private const val INTERVAL_MS = 3000L
    }

    private var rules: JSONArray = JSONArray()
    private var running = false
    private var thread: Thread? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> {
                startForeground(NOTIFICATION_ID, buildNotification())
                rules = parse(intent.getStringExtra("rules"))
                startLoop()
            }
            ACTION_UPDATE -> {
                rules = parse(intent.getStringExtra("rules"))
                startLoop()
            }
        }
        return START_STICKY
    }

    override fun onDestroy() {
        running = false
        super.onDestroy()
    }

    private fun parse(raw: String?): JSONArray = runCatching { JSONArray(raw ?: "[]") }.getOrDefault(JSONArray())

    private fun startLoop() {
        if (running) return
        running = true
        thread = Thread {
            while (running) {
                try {
                    checkForeground()
                } catch (_: Exception) {
                    // ignore transient errors
                }
                Thread.sleep(INTERVAL_MS)
            }
        }
        thread?.start()
    }

    private fun checkForeground() {
        val usm = getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager ?: return
        val now = System.currentTimeMillis()
        val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, now - 10000, now)
        val top = stats?.maxByOrNull { it.lastTimeUsed } ?: return
        val pkg = top.packageName

        for (i in 0 until rules.length()) {
            val rule = rules.getJSONObject(i)
            if (rule.optString("packageName") != pkg) continue
            val limitSeconds = rule.optInt("limitSeconds", 0)
            val usedSeconds = queryTodaySeconds(usm, pkg, now)
            if (limitSeconds > 0 && usedSeconds >= limitSeconds) {
                launchBlockScreen(pkg)
            }
            break
        }
    }

    private fun queryTodaySeconds(usm: UsageStatsManager, pkg: String, now: Long): Long {
        val cal = java.util.Calendar.getInstance()
        cal.set(java.util.Calendar.HOUR_OF_DAY, 0)
        cal.set(java.util.Calendar.MINUTE, 0)
        cal.set(java.util.Calendar.SECOND, 0)
        cal.set(java.util.Calendar.MILLISECOND, 0)
        val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, cal.timeInMillis, now)
        return stats?.firstOrNull { it.packageName == pkg }?.totalTimeInForeground?.div(1000) ?: 0L
    }

    private fun launchBlockScreen(pkg: String) {
        val intent = Intent(this, BlockActivity::class.java)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        intent.putExtra("packageName", pkg)
        startActivity(intent)
    }

    private fun buildNotification(): Notification {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL_ID, "应用监控守护", NotificationManager.IMPORTANCE_LOW)
        )
        val pi = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE
        )
        return Notification.Builder(this, CHANNEL_ID)
            .setContentTitle("Anchor 正在守护你的时间")
            .setContentText("应用监控后台运行中")
            .setSmallIcon(android.R.drawable.ic_menu_view)
            .setContentIntent(pi)
            .setOngoing(true)
            .build()
    }
}
