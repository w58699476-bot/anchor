package com.anchor.habit

import android.app.AlarmManager
import android.app.AppOpsManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.Process
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import android.util.Base64
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONArray
import org.json.JSONObject

@CapacitorPlugin(name = "AppMonitor")
class AppMonitorPlugin : Plugin() {

    private val handler = Handler(Looper.getMainLooper())

    @PluginMethod
    override fun checkPermissions(call: PluginCall) {
        val ret = JSObject()
        ret.put("usage", hasUsageAccess())
        ret.put("overlay", Settings.canDrawOverlays(context))
        call.resolve(ret)
    }

    @PluginMethod
    fun checkAllPermissions(call: PluginCall) {
        val ret = JSObject()
        ret.put("usageAccess", hasUsageAccess())
        ret.put("overlay", Settings.canDrawOverlays(context))
        ret.put("accessibility", isAccessibilityEnabled())
        ret.put("batteryOptimization", isBatteryOptimizationIgnored())
        call.resolve(ret)
    }

    @PluginMethod
    override fun requestPermissions(call: PluginCall) {
        try {
            when {
                !hasUsageAccess() ->
                    context.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
                !Settings.canDrawOverlays(context) ->
                    context.startActivity(
                        Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}")),
                    )
                else -> openAccessibilitySettings(call)
            }
            call.resolve()
        } catch (e: Exception) {
            call.reject("无法打开权限设置", e)
        }
    }

    @PluginMethod
    fun openUsageAccessSettings(call: PluginCall) {
        context.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
        call.resolve()
    }

    @PluginMethod
    fun openOverlaySettings(call: PluginCall) {
        context.startActivity(
            Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}")),
        )
        call.resolve()
    }

    @PluginMethod
    fun openAccessibilitySettings(call: PluginCall) {
        context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        call.resolve()
    }

    @PluginMethod
    fun openAppDetailsSettings(call: PluginCall) {
        context.startActivity(
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}")),
        )
        call.resolve()
    }

    @PluginMethod
    fun getInstalledApps(call: PluginCall) {
        try {
            val arr = buildInstalledApps()
            val ret = JSObject()
            ret.put("apps", arr)
            call.resolve(ret)
        } catch (e: Exception) {
            call.reject("读取应用列表失败", e)
        }
    }

    @PluginMethod
    fun getTodayUsageStats(call: PluginCall) {
        try {
            val arr = JSONArray()
            for ((pkg, session) in UsageEngine.queryToday(context)) {
                if (session.seconds <= 0) continue
                val obj = JSONObject()
                obj.put("packageName", pkg)
                obj.put("seconds", session.seconds)
                obj.put("lastForegroundAt", session.lastForegroundAt)
                val buckets = JSONArray()
                for (i in 0 until 12) buckets.put(session.buckets[i])
                obj.put("buckets", buckets)
                arr.put(obj)
            }
            val ret = JSObject()
            ret.put("usage", arr)
            call.resolve(ret)
        } catch (e: Exception) {
            call.reject("读取使用统计失败", e)
        }
    }

    @PluginMethod
    fun startMonitoring(call: PluginCall) {
        try {
            val rulesJson = call.getArray("rules")?.toString() ?: "[]"
            val quote = call.getString("quote") ?: "你在每一个有意识的决定中变得更加有意图。"
            val coins = call.getInt("coins", 0) ?: 0
            RulesStore.save(context, rulesJson, quote, coins)
            val intent = Intent(context, AppMonitorService::class.java)
            intent.action = AppMonitorService.ACTION_START
            intent.putExtra("rules", rulesJson)
            intent.putExtra("quote", quote)
            intent.putExtra("coins", coins)
            ContextCompat.startForegroundService(context, intent)
            call.resolve()
        } catch (e: Exception) {
            call.reject("启动监控失败", e)
        }
    }

    @PluginMethod
    fun syncBlockingRules(call: PluginCall) {
        try {
            val rulesJson = call.getArray("rules")?.toString() ?: "[]"
            val quote = call.getString("quote") ?: "你在每一个有意识的决定中变得更加有意图。"
            val coins = call.getInt("coins", 0) ?: 0
            // 先落盘，让无障碍服务/守护服务立即读取
            RulesStore.save(context, rulesJson, quote, coins)
            val intent = Intent(context, AppMonitorService::class.java)
            intent.action = AppMonitorService.ACTION_UPDATE
            intent.putExtra("rules", rulesJson)
            intent.putExtra("quote", quote)
            intent.putExtra("coins", coins)
            ContextCompat.startForegroundService(context, intent)
            call.resolve()
        } catch (e: Exception) {
            call.reject("同步规则失败", e)
        }
    }

    @PluginMethod
    fun consumePendingAdjustments(call: PluginCall) {
        val ret = JSObject()
        ret.put("adjustments", RulesStore.consumePendingAdjustments(context))
        call.resolve(ret)
    }

    @PluginMethod
    fun vibrate(call: PluginCall) {
        try {
            val vibrator = context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createOneShot(35L, VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                vibrator.vibrate(35L)
            }
            call.resolve()
        } catch (e: Exception) {
            call.reject("振动失败", e)
        }
    }

    @PluginMethod
    fun canRequestPackageInstalls(call: PluginCall) {
        val ret = JSObject()
        ret.put(
            "canRequest",
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.packageManager.canRequestPackageInstalls() else true,
        )
        call.resolve(ret)
    }

    @PluginMethod
    fun openInstallUnknownAppsSettings(call: PluginCall) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startActivity(
                    Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}")),
                )
            }
            call.resolve()
        } catch (e: Exception) {
            call.reject("无法打开安装未知应用设置", e)
        }
    }

    @PluginMethod
    fun downloadAndInstallApk(call: PluginCall) {
        val url = call.getString("url")
        if (url == null || url.isBlank()) {
            call.reject("缺少下载地址")
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.packageManager.canRequestPackageInstalls()) {
            call.reject("需要先授权安装未知应用")
            return
        }
        val authorization = call.getString("authorization")
        Thread {
            try {
                downloadApk(url, authorization)
                val apkFile = File(context.externalCacheDir ?: context.cacheDir, "anchor-update.apk")
                val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", apkFile)
                val intent = Intent(Intent.ACTION_VIEW)
                intent.setDataAndType(uri, "application/vnd.android.package-archive")
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                context.startActivity(intent)
                handler.post { call.resolve() }
            } catch (e: Exception) {
                handler.post { call.reject("下载或安装失败", e) }
            }
        }.start()
    }

    @PluginMethod
    fun fetchUrl(call: PluginCall) {
        val url = call.getString("url")
        if (url == null || url.isBlank()) {
            call.reject("缺少地址")
            return
        }
        Thread {
            try {
                val text = fetchText(url)
                val ret = JSObject()
                ret.put("body", text)
                handler.post { call.resolve(ret) }
            } catch (e: Exception) {
                handler.post { call.reject("请求失败", e) }
            }
        }.start()
    }

    @PluginMethod
    fun launchApp(call: PluginCall) {
        val pkg = call.getString("packageName")
        val ret = JSObject()
        if (pkg == null || pkg.isBlank()) {
            ret.put("launched", false)
            call.resolve(ret)
            return
        }
        val intent = context.packageManager.getLaunchIntentForPackage(pkg)
        if (intent == null) {
            ret.put("launched", false)
        } else {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            runCatching { context.startActivity(intent) }
            ret.put("launched", true)
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun checkDndAccess(call: PluginCall) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val ret = JSObject()
        ret.put("granted", nm.isNotificationPolicyAccessGranted)
        call.resolve(ret)
    }

    @PluginMethod
    fun openDndSettings(call: PluginCall) {
        runCatching { context.startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)) }
        call.resolve()
    }

    @PluginMethod
    fun setDnd(call: PluginCall) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val enabled = call.getBoolean("enabled", true) ?: true
        val ret = JSObject()
        if (nm.isNotificationPolicyAccessGranted) {
            nm.setInterruptionFilter(if (enabled) NotificationManager.INTERRUPTION_FILTER_PRIORITY else NotificationManager.INTERRUPTION_FILTER_ALL)
            ret.put("applied", true)
        } else {
            ret.put("applied", false)
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun scheduleReminder(call: PluginCall) {
        try {
            val id = call.getString("id") ?: throw Exception("缺少 id")
            val title = call.getString("title") ?: "任务提醒"
            val at = call.getLong("at") ?: throw Exception("缺少时间")
            val repeat = call.getString("repeat") ?: "once"
            val method = call.getString("method") ?: "notification"
            val useAlarm = method == "alarm"
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val reqCode = id.hashCode()
            val interval = when (repeat) {
                "daily" -> AlarmManager.INTERVAL_DAY
                "weekly" -> AlarmManager.INTERVAL_DAY * 7
                else -> 0L
            }
            if (useAlarm) {
                // 闹钟：全屏提醒，走系统闹钟通道（setAlarmClock，免 SCHEDULE_EXACT_ALARM）
                val fullIntent = Intent(context, ReminderAlarmActivity::class.java).apply {
                    putExtra("id", id)
                    putExtra("title", title)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                val pi = PendingIntent.getActivity(context, reqCode, fullIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
                if (interval == 0L) am.setAlarmClock(AlarmManager.AlarmClockInfo(at, pi), pi)
                else am.setRepeating(AlarmManager.RTC_WAKEUP, at, interval, pi)
            } else {
                // 通知：精确排期，拿不到精确权限时降级为普通 set()
                val intent = Intent(context, ReminderReceiver::class.java).apply {
                    action = "com.anchor.habit.REMIND"
                    putExtra("id", id)
                    putExtra("title", title)
                }
                val pi = PendingIntent.getBroadcast(context, reqCode, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
                if (interval == 0L) {
                    try {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
                        } else {
                            am.setExact(AlarmManager.RTC_WAKEUP, at, pi)
                        }
                    } catch (e: SecurityException) {
                        am.set(AlarmManager.RTC_WAKEUP, at, pi)
                    }
                } else {
                    am.setRepeating(AlarmManager.RTC_WAKEUP, at, interval, pi)
                }
            }
            val ret = JSObject()
            ret.put("ok", true)
            call.resolve(ret)
        } catch (e: Exception) {
            call.reject("安排提醒失败", e)
        }
    }

    @PluginMethod
    fun cancelReminder(call: PluginCall) {
        try {
            val id = call.getString("id") ?: throw Exception("缺少 id")
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val reqCode = id.hashCode()
            val bIntent = Intent(context, ReminderReceiver::class.java).apply { action = "com.anchor.habit.REMIND" }
            val bPi = PendingIntent.getBroadcast(context, reqCode, bIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            am.cancel(bPi)
            val aIntent = Intent(context, ReminderAlarmActivity::class.java).apply { putExtra("id", id); addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }
            val aPi = PendingIntent.getActivity(context, reqCode, aIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            am.cancel(aPi)
            val ret = JSObject()
            ret.put("ok", true)
            call.resolve(ret)
        } catch (e: Exception) {
            call.reject("取消提醒失败", e)
        }
    }

    @PluginMethod
    fun canScheduleExactAlarms(call: PluginCall) {
        val ret = JSObject()
        ret.put(
            "can",
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).canScheduleExactAlarms()
            } else {
                true
            },
        )
        call.resolve(ret)
    }

    @PluginMethod
    fun requestExactAlarmPermission(call: PluginCall) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                context.startActivity(
                    Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}")),
                )
            }
            call.resolve()
        } catch (e: Exception) {
            call.reject("无法打开精确闹钟设置", e)
        }
    }

    /**
     * 合并 UsageEvents（近 7 天活跃应用）与 PackageManager.queryIntentActivities
     * （ACTION_MAIN + CATEGORY_LAUNCHER），排除自身包名，提取 96×96 Base64 真实图标，
     * 彻底绕过国产 ROM 对应用列表的拦截。
     */
    private fun buildInstalledApps(): JSONArray {
        val pm = context.packageManager
        val active = UsageEngine.activePackages(context, 7)
        val seen = HashSet<String>()
        val arr = JSONArray()

        fun add(pkg: String) {
            if (pkg.isBlank() || pkg == context.packageName || !seen.add(pkg)) return
            val info = runCatching { pm.getApplicationInfo(pkg, 0) }.getOrNull() ?: return
            if (info.flags and ApplicationInfo.FLAG_SYSTEM != 0) return
            val obj = JSONObject()
            obj.put("packageName", pkg)
            obj.put("name", pm.getApplicationLabel(info).toString())
            obj.put("iconUrl", drawableToBase64(pm.getApplicationIcon(info)) ?: JSONObject.NULL)
            arr.put(obj)
        }

        // 1) Launcher 可见应用（真实图标最全）
        val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val resolves = pm.queryIntentActivities(launcher, PackageManager.MATCH_ALL)
        for (r in resolves) add(r.activityInfo?.packageName ?: "")

        // 2) 近 7 天活跃但可能没有 launcher 图标的应用
        for (pkg in active) add(pkg)

        return arr
    }

    private fun downloadApk(url: String, authorization: String?) {
        var conn: HttpURLConnection? = null
        try {
            var currentUrl = url
            var redirects = 0
            while (redirects < 5) {
                val c = URL(currentUrl).openConnection() as HttpURLConnection
                conn = c
                c.instanceFollowRedirects = false
                c.connectTimeout = 15000
                c.readTimeout = 30000
                c.setRequestProperty("User-Agent", "Anchor/1.0")
                if (!authorization.isNullOrEmpty()) c.setRequestProperty("Authorization", authorization)
                val code = c.responseCode
                if (code == HttpURLConnection.HTTP_MOVED_PERM || code == HttpURLConnection.HTTP_MOVED_TEMP || code == 307 || code == 308) {
                    val loc = c.getHeaderField("Location") ?: throw Exception("重定向缺少 Location")
                    c.disconnect()
                    currentUrl = if (loc.startsWith("http")) loc else URL(URL(currentUrl), loc).toString()
                    redirects++
                    continue
                }
                break
            }
            val connection = conn ?: throw Exception("连接失败")
            val total = connection.contentLengthLong
            val inStream = connection.inputStream
            val file = File(context.externalCacheDir ?: context.cacheDir, "anchor-update.apk")
            file.parentFile?.mkdirs()
            val outStream = FileOutputStream(file)
            try {
                val buf = ByteArray(8192)
                var downloaded = 0L
                var lastPercent = -1
                while (true) {
                    val read = inStream.read(buf)
                    if (read == -1) break
                    outStream.write(buf, 0, read)
                    downloaded += read
                    if (total > 0) {
                        val percent = ((downloaded * 100) / total).toInt()
                        if (percent != lastPercent) {
                            lastPercent = percent
                            val data = JSObject()
                            data.put("percent", percent)
                            handler.post { notifyListeners("apkDownloadProgress", data) }
                        }
                    }
                }
                outStream.flush()
            } finally {
                try { outStream.close() } catch (_: Exception) {}
                try { inStream.close() } catch (_: Exception) {}
            }
        } finally {
            try { conn?.disconnect() } catch (_: Exception) {}
        }
    }

    private fun fetchText(url: String): String {
        var conn: HttpURLConnection? = null
        try {
            var currentUrl = url
            var redirects = 0
            while (redirects < 5) {
                val c = URL(currentUrl).openConnection() as HttpURLConnection
                conn = c
                c.instanceFollowRedirects = false
                c.connectTimeout = 15000
                c.readTimeout = 20000
                c.setRequestProperty("User-Agent", "Anchor/1.0")
                val code = c.responseCode
                if (code == HttpURLConnection.HTTP_MOVED_PERM || code == HttpURLConnection.HTTP_MOVED_TEMP || code == 307 || code == 308) {
                    val loc = c.getHeaderField("Location") ?: throw Exception("重定向缺少 Location")
                    c.disconnect()
                    currentUrl = if (loc.startsWith("http")) loc else URL(URL(currentUrl), loc).toString()
                    redirects++
                    continue
                }
                break
            }
            val c = conn ?: throw Exception("连接失败")
            return c.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            try { conn?.disconnect() } catch (_: Exception) {}
        }
    }

    private fun hasUsageAccess(): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    private fun isAccessibilityEnabled(): Boolean {
        val enabled = Settings.Secure.getString(
            context.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES,
        ) ?: return false
        return enabled.split(':').any { it.contains("AnchorAccessibilityService") }
    }

    private fun isBatteryOptimizationIgnored(): Boolean {
        val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
        return pm.isIgnoringBatteryOptimizations(context.packageName)
    }

    private fun drawableToBase64(drawable: Drawable): String? {
        return try {
            val size = 96
            val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            drawable.setBounds(0, 0, size, size)
            drawable.draw(canvas)
            val stream = ByteArrayOutputStream()
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)
            "data:image/png;base64," + Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)
        } catch (e: Exception) {
            null
        }
    }
}
