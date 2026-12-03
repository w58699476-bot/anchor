package com.anchor.habit

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat

/** 任务到点提醒（通知路径）：由 AlarmManager 触发，弹系统通知；重复提醒响完再排下一次 */
class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val title = intent.getStringExtra("title") ?: "任务提醒"
        val id = intent.getStringExtra("id") ?: "task"
        val at = intent.getLongExtra("at", 0L)
        val repeat = intent.getStringExtra("repeat") ?: "once"
        val method = intent.getStringExtra("method") ?: "notification"

        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(
                NotificationChannel("task_reminder", "任务提醒", NotificationManager.IMPORTANCE_HIGH),
            )
        }
        val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
        val contentPi = PendingIntent.getActivity(
            context,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val n = NotificationCompat.Builder(context, "task_reminder")
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("Anchor · 任务提醒")
            .setContentText(title)
            .setContentIntent(contentPi)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .build()
        nm.notify(id.hashCode(), n)

        // 重复提醒：响完排下一次（不走 setRepeating）
        val next = nextAt(at, repeat)
        if (next > 0L) scheduleOne(context, id, title, next, repeat, method)
    }
}
