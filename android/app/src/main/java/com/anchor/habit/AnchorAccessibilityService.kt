package com.anchor.habit

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.content.Intent
import android.graphics.PixelFormat
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Toast
import org.json.JSONObject

/**
 * 真正生效的「应用内阻止」无障碍服务。
 * 1) 接管秒级轮询：每 1 秒分析当前前台应用，命中限额时强制回桌面并弹出全屏悬浮遮罩；
 * 2) 监听窗口状态/内容变化，对抖音/微信/B站/小红书执行局部阻止；
 * 3) TYPE_WINDOW_STATE_CHANGED 时立即触发一次超限检查，实现打开瞬间零延迟拦截。
 */
class AnchorAccessibilityService : AccessibilityService() {

    companion object {
        var instance: AnchorAccessibilityService? = null
    }

    private val handler = Handler(Looper.getMainLooper())
    private var polling = false
    private var lastTriggerAt = 0L
    private var lastBlockAt = 0L
    private var overlay: View? = null

    private val windowManager: WindowManager
        get() = getSystemService(Context.WINDOW_SERVICE) as WindowManager

    private val pollTask = object : Runnable {
        override fun run() {
            if (!polling) return
            checkForeground()
            handler.postDelayed(this, 1000L)
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        startPolling()
    }

    override fun onUnbind(intent: Intent?): Boolean {
        stopPolling()
        hideOverlay()
        instance = null
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        stopPolling()
        hideOverlay()
        if (instance === this) instance = null
        super.onDestroy()
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        if (event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED &&
            event.eventType != AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED
        ) {
            return
        }
        val pkg = event.packageName?.toString() ?: return
        if (pkg == packageName) return

        // 打开瞬间零延迟拦截
        if (event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
            checkForeground()
        }
        // 应用内局部阻止
        if (shouldBlock(pkg, event)) trigger()
    }

    override fun onInterrupt() = Unit

    private fun startPolling() {
        if (polling) return
        polling = true
        handler.post(pollTask)
    }

    private fun stopPolling() {
        polling = false
        handler.removeCallbacks(pollTask)
    }

    /** 每秒单遍分析当前前台应用，命中已开启限额即强制拦截 */
    private fun checkForeground() {
        val report = UsageEngine.analyzeToday(this)
        val pkg = report.currentForeground ?: return
        if (pkg == packageName) return
        val rule = RulesStore.find(this, pkg) ?: return
        if (!rule.optBoolean("limitEnabled", false)) return
        val limitSeconds = rule.optInt("limitSeconds", 0)
        if (limitSeconds <= 0) return
        val used = report.sessions[pkg]?.seconds ?: 0L
        if (used >= limitSeconds) {
            forceBlock(pkg, rule.optString("name", pkg))
        }
    }

    private fun forceBlock(pkg: String, name: String) {
        val now = System.currentTimeMillis()
        if (now - lastBlockAt < 3000L) return
        lastBlockAt = now
        performGlobalAction(GLOBAL_ACTION_HOME)
        showOverlay(pkg, name, RulesStore.quote(this))
    }

    private fun showOverlay(pkg: String, name: String, quote: String) {
        if (overlay != null) return
        if (!Settings.canDrawOverlays(this)) return
        val icon = runCatching { packageManager.getApplicationIcon(pkg) }.getOrNull()
        val view = BlockScreenView(this, name, icon, quote) {
            hideOverlay()
            performGlobalAction(GLOBAL_ACTION_HOME)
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
            windowManager.addView(view, lp)
            overlay = view
        } catch (_: Exception) {
            // overlay 失败则仅依赖回桌面
        }
    }

    private fun hideOverlay() {
        overlay?.let { runCatching { windowManager.removeView(it) } }
        overlay = null
    }

    private fun shouldBlock(pkg: String, event: AccessibilityEvent): Boolean {
        val rule = RulesStore.find(this, pkg) ?: return false
        val blocks = rule.optJSONObject("blocks") ?: return false
        return when (pkg) {
            "com.ss.android.ugc.aweme" ->
                blocks.optBoolean("douyin.liveShop", false) && rootInActiveWindow?.let { douyinLiveOrShop(it) } == true

            "tv.danmaku.bili" ->
                blocks.optBoolean("bilibili.feed", false) && rootInActiveWindow?.let { bilibiliFeed(it) } == true

            "com.tencent.mm" -> wechatBlock(blocks, event)

            "com.xingin.xhs" ->
                blocks.optBoolean("xhs.discover", false) && rootInActiveWindow?.let { xhsFeed(it) } == true

            else -> false
        }
    }

    /** 抖音：仅进入直播间全屏特征或商城页时返回，避免底部导航栏文字误触发 */
    private fun douyinLiveOrShop(root: AccessibilityNodeInfo): Boolean {
        val text = nodeText(root)
        val isLive = text.contains("直播间") || text.contains("小时榜") || text.contains("说点什么")
        val isShop = text.contains("抖音商城") && (text.contains("购物车") || text.contains("我的订单"))
        return isLive || isShop
    }

    /** B站：首页信息流 Tab 且未处于播放页（无全屏/弹幕）或搜索页时拦截 */
    private fun bilibiliFeed(root: AccessibilityNodeInfo): Boolean {
        val text = nodeText(root)
        val isFeedTab = text.contains("推荐") || text.contains("热门") || text.contains("首页")
        val isPlayOrSearch = text.contains("全屏") || text.contains("发个友善的弹幕") || text.contains("搜索")
        return isFeedTab && !isPlayOrSearch
    }

    /** 微信：TYPE_WINDOW_STATE_CHANGED 时按窗口类名识别朋友圈/视频号 */
    private fun wechatBlock(blocks: JSONObject, event: AccessibilityEvent): Boolean {
        if (event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return false
        val cls = event.className?.toString() ?: return false
        return (blocks.optBoolean("wechat.moments", false) && cls.contains("SnsTimeLineUI")) ||
            (blocks.optBoolean("wechat.channels", false) && cls.contains("FinderHomeUI"))
    }

    /** 小红书：命中信息流/发现页触发返回 */
    private fun xhsFeed(root: AccessibilityNodeInfo): Boolean {
        val cls = nodeClassName(root)
        val text = nodeText(root)
        return cls.contains("Feed") || cls.contains("Discover") || cls.contains("Home") ||
            text.contains("发现页") || text.contains("推荐给你")
    }

    private fun trigger() {
        val now = System.currentTimeMillis()
        if (now - lastTriggerAt < 1500L) return
        lastTriggerAt = now
        Toast.makeText(this, "Anchor 已为你屏蔽该干扰模块", Toast.LENGTH_SHORT).show()
        performGlobalAction(GLOBAL_ACTION_BACK)
    }

    private fun nodeText(node: AccessibilityNodeInfo): String {
        val sb = StringBuilder(node.text?.toString() ?: "")
        for (i in 0 until node.childCount) {
            val c = node.getChild(i) ?: continue
            sb.append(' ').append(nodeText(c))
        }
        return sb.toString()
    }

    private fun nodeClassName(node: AccessibilityNodeInfo): String {
        val sb = StringBuilder(node.className?.toString() ?: "")
        for (i in 0 until node.childCount) {
            val c = node.getChild(i) ?: continue
            sb.append(' ').append(nodeClassName(c))
        }
        return sb.toString()
    }
}
