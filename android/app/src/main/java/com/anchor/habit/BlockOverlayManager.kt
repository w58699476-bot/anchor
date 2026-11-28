package com.anchor.habit

import android.content.Context
import android.graphics.PixelFormat
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager

/**
 * 全局唯一的全屏悬浮遮罩管理器。
 * 两个服务（AnchorAccessibilityService / AppMonitorService）共用同一个遮罩实例，避免重叠弹出两层拦截页。
 */
object BlockOverlayManager {

    private val handler = Handler(Looper.getMainLooper())
    private var overlay: View? = null
    private var overlayWm: WindowManager? = null
    private var lastBlockAt = 0L

    fun show(context: Context, pkg: String, name: String) {
        val now = System.currentTimeMillis()
        if (now - lastBlockAt < 3000L) return
        lastBlockAt = now
        handler.post {
            HomeNav.goHome(context)
            showOverlay(context, pkg, name)
        }
    }

    fun hide() {
        handler.post {
            val wm = overlayWm
            val v = overlay
            if (wm != null && v != null) runCatching { wm.removeView(v) }
            overlay = null
            overlayWm = null
        }
    }

    private fun showOverlay(context: Context, pkg: String, name: String) {
        if (overlay != null) return
        if (!Settings.canDrawOverlays(context)) return
        val icon = runCatching { context.packageManager.getApplicationIcon(pkg) }.getOrNull()
        val quote = RulesStore.quote(context)
        val view = BlockScreenView(context, name, pkg, icon, quote) {
            hide()
            BlockActivity.instance?.finish()
            HomeNav.goHome(context)
        }
        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }
        val lp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            type,
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
            PixelFormat.TRANSLUCENT,
        )
        lp.gravity = Gravity.TOP or Gravity.START
        try {
            val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
            wm.addView(view, lp)
            overlay = view
            overlayWm = wm
        } catch (_: Exception) {
            // 遮罩失败则仅依赖回桌面
        }
    }
}
