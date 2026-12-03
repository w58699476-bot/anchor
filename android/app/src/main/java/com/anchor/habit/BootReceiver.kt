package com.anchor.habit

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

/** 开机自启：恢复前台监控守护服务 + 重排未取消的任务提醒 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != Intent.ACTION_BOOT_COMPLETED) return
        runCatching {
            val service = Intent(context, AppMonitorService::class.java)
            service.action = AppMonitorService.ACTION_START
            ContextCompat.startForegroundService(context, service)
        }
        runCatching { rescheduleAll(context) }
    }
}
