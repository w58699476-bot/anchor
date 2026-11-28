package com.anchor.habit

import android.app.AppOpsManager
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import android.util.Base64
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.ByteArrayOutputStream
import java.util.Calendar
import org.json.JSONArray
import org.json.JSONObject

@CapacitorPlugin(name = "AppMonitor")
class AppMonitorPlugin : Plugin() {

    @PluginMethod
    fun checkPermissions(call: PluginCall) {
        val ret = JSObject()
        ret.put("usage", hasUsageAccess())
        ret.put("overlay", Settings.canDrawOverlays(context))
        call.resolve(ret)
    }

    @PluginMethod
    fun requestPermissions(call: PluginCall) {
        try {
            when {
                !hasUsageAccess() ->
                    context.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
                !Settings.canDrawOverlays(context) ->
                    context.startActivity(
                        Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}"))
                    )
            }
            call.resolve()
        } catch (e: Exception) {
            call.reject("无法打开权限设置", e)
        }
    }

    @PluginMethod
    fun getInstalledApps(call: PluginCall) {
        try {
            val pm = context.packageManager
            val apps = pm.getInstalledApplications(PackageManager.GET_META_DATA)
            val arr = JSONArray()
            for (info in apps) {
                if (info.flags and ApplicationInfo.FLAG_SYSTEM != 0) continue
                if (info.packageName == context.packageName) continue
                val obj = JSONObject()
                obj.put("packageName", info.packageName)
                obj.put("name", pm.getApplicationLabel(info).toString())
                obj.put("iconUrl", drawableToBase64(pm.getApplicationIcon(info)) ?: JSONObject.NULL)
                arr.put(obj)
            }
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
            val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
            val cal = Calendar.getInstance()
            cal.set(Calendar.HOUR_OF_DAY, 0)
            cal.set(Calendar.MINUTE, 0)
            cal.set(Calendar.SECOND, 0)
            cal.set(Calendar.MILLISECOND, 0)
            val start = cal.timeInMillis
            val end = System.currentTimeMillis()
            val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, start, end)
            val arr = JSONArray()
            stats?.forEach { s ->
                if (s.totalTimeInForeground > 0) {
                    val obj = JSONObject()
                    obj.put("packageName", s.packageName)
                    obj.put("seconds", s.totalTimeInForeground / 1000)
                    arr.put(obj)
                }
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
            val rules = call.getArray("rules")
            val intent = Intent(context, AppMonitorService::class.java)
            intent.action = AppMonitorService.ACTION_START
            intent.putExtra("rules", rules.toString())
            ContextCompat.startForegroundService(context, intent)
            call.resolve()
        } catch (e: Exception) {
            call.reject("启动监控失败", e)
        }
    }

    @PluginMethod
    fun syncBlockingRules(call: PluginCall) {
        try {
            val rules = call.getArray("rules")
            val intent = Intent(context, AppMonitorService::class.java)
            intent.action = AppMonitorService.ACTION_UPDATE
            intent.putExtra("rules", rules.toString())
            ContextCompat.startForegroundService(context, intent)
            call.resolve()
        } catch (e: Exception) {
            call.reject("同步规则失败", e)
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

    private fun drawableToBase64(drawable: Drawable): String? {
        return try {
            val size = 128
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
