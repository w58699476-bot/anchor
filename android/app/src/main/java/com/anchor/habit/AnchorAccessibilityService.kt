package com.anchor.habit

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Toast
import org.json.JSONObject

/**
 * 真正生效的「应用内阻止」无障碍服务。
 * 监听窗口状态/内容变化，读取前端同步的启用规则，命中特征后执行返回并 Toast 提示；
 * 同时作为双引擎备份，超限时直接拉起 BlockActivity。
 */
class AnchorAccessibilityService : AccessibilityService() {

    companion object {
        var instance: AnchorAccessibilityService? = null
    }

    private var lastTriggerAt = 0L
    private var lastLimitAt = 0L

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onUnbind(intent: Intent?): Boolean {
        instance = null
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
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

        // 双引擎备份：超限拦截
        checkLimit(pkg, event)
        // 应用内局部阻止
        if (shouldBlock(pkg, event)) trigger()
    }

    override fun onInterrupt() = Unit

    private fun checkLimit(pkg: String, event: AccessibilityEvent) {
        if (event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val rule = RulesStore.find(this, pkg) ?: return
        if (!rule.optBoolean("limitEnabled", false)) return
        val limitSeconds = rule.optInt("limitSeconds", 0)
        if (limitSeconds <= 0) return
        val used = UsageEngine.analyzeToday(this).sessions[pkg]?.seconds ?: 0L
        if (used < limitSeconds) return
        val now = System.currentTimeMillis()
        if (now - lastLimitAt < 5000L) return
        lastLimitAt = now
        val intent = Intent(this, BlockActivity::class.java)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS)
        intent.putExtra("packageName", pkg)
        intent.putExtra("appName", rule.optString("name", pkg))
        intent.putExtra("quote", RulesStore.quote(this))
        runCatching { startActivity(intent) }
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
