package com.anchor.habit

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.content.Intent

/**
 * 真正退回手机桌面：优先通过无障碍 GLOBAL_ACTION_HOME，
 * 未开启无障碍时退回 ACTION_MAIN + CATEGORY_HOME，避免后台启动 Activity 被国产 ROM 拦截。
 */
object HomeNav {
    fun goHome(context: Context) {
        val acc = AnchorAccessibilityService.instance
        if (acc != null) {
            runCatching { acc.performGlobalAction(AccessibilityService.GLOBAL_ACTION_HOME) }
        } else {
            runCatching {
                val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
                home.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(home)
            }
        }
    }
}
