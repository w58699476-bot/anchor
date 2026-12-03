package com.anchor.habit

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build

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
