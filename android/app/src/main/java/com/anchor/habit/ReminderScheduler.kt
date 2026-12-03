package com.anchor.habit

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

private const val REMINDER_PREFS = "anchor_reminders"
private const val REMINDER_KEY = "reminders_json"

/** 下一次提醒时间（毫秒）；once 返回 0 表示不重复 */
fun nextAt(at: Long, repeat: String): Long = when (repeat) {
    "daily" -> at + 86400000L
    "weekly" -> at + 7 * 86400000L
    else -> 0L
}

/** 只排一次：闹钟走 setAlarmClock（全屏），通知走精确排期（拿不到精确权限降级 set） */
fun scheduleOne(context: Context, id: String, title: String, at: Long, repeat: String, method: String) {
    val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val reqCode = id.hashCode()
    if (method == "alarm") {
        val intent = Intent(context, ReminderAlarmActivity::class.java).apply {
            putExtra("id", id)
            putExtra("title", title)
            putExtra("at", at)
            putExtra("repeat", repeat)
            putExtra("method", method)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val pi = PendingIntent.getActivity(context, reqCode, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        am.setAlarmClock(AlarmManager.AlarmClockInfo(at, pi), pi)
    } else {
        val intent = Intent(context, ReminderReceiver::class.java).apply {
            action = "com.anchor.habit.REMIND"
            putExtra("id", id)
            putExtra("title", title)
            putExtra("at", at)
            putExtra("repeat", repeat)
            putExtra("method", method)
        }
        val pi = PendingIntent.getBroadcast(context, reqCode, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, at, pi)
            }
        } catch (e: SecurityException) {
            am.set(AlarmManager.RTC_WAKEUP, at, pi)
        }
    }
}

private fun remindersArray(context: Context): JSONArray =
    runCatching { JSONArray(context.getSharedPreferences(REMINDER_PREFS, Context.MODE_PRIVATE).getString(REMINDER_KEY, "[]")) }.getOrDefault(JSONArray())

/** 写入提醒到 SharedPreferences（scheduleReminder 时调用） */
fun saveReminder(context: Context, id: String, title: String, at: Long, repeat: String, method: String) {
    val p = context.getSharedPreferences(REMINDER_PREFS, Context.MODE_PRIVATE)
    val out = JSONArray()
    for (i in 0 until remindersArray(context).length()) {
        val o = remindersArray(context).optJSONObject(i) ?: continue
        if (o.optString("id") != id) out.put(o)
    }
    out.put(JSONObject().apply {
        put("id", id); put("title", title); put("at", at); put("repeat", repeat); put("method", method)
    })
    p.edit().putString(REMINDER_KEY, out.toString()).apply()
}

/** 从 SharedPreferences 移除提醒（cancelReminder 时调用） */
fun removeReminder(context: Context, id: String) {
    val p = context.getSharedPreferences(REMINDER_PREFS, Context.MODE_PRIVATE)
    val out = JSONArray()
    for (i in 0 until remindersArray(context).length()) {
        val o = remindersArray(context).optJSONObject(i) ?: continue
        if (o.optString("id") != id) out.put(o)
    }
    p.edit().putString(REMINDER_KEY, out.toString()).apply()
}

/** 开机/启动时重排：单次已过期跳过并清掉；重复提醒顺延到下一个未来时刻 */
fun rescheduleAll(context: Context) {
    val p = context.getSharedPreferences(REMINDER_PREFS, Context.MODE_PRIVATE)
    val arr = remindersArray(context)
    val now = System.currentTimeMillis()
    val out = JSONArray()
    for (i in 0 until arr.length()) {
        val o = arr.optJSONObject(i) ?: continue
        val id = o.optString("id")
        val title = o.optString("title", "任务提醒")
        var at = o.optLong("at", 0L)
        val repeat = o.optString("repeat", "once")
        val method = o.optString("method", "notification")
        if (repeat == "once" && at <= now) continue
        while (at <= now) {
            val next = nextAt(at, repeat)
            if (next <= 0L || next <= at) break
            at = next
        }
        if (at <= now) continue
        scheduleOne(context, id, title, at, repeat, method)
        out.put(JSONObject().apply {
            put("id", id); put("title", title); put("at", at); put("repeat", repeat); put("method", method)
        })
    }
    p.edit().putString(REMINDER_KEY, out.toString()).apply()
}
