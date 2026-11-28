package com.anchor.habit

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Toast

/**
 * 真正生效的「应用内阻止」无障碍服务。
 * 监听窗口状态/内容变化，读取前端同步的启用规则，命中特征节点后执行返回并 Toast 提示。
 */
class AnchorAccessibilityService : AccessibilityService() {

    private var lastTriggerAt = 0L

    override fun onServiceConnected() {
        super.onServiceConnected()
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
        if (shouldBlock(pkg)) trigger()
    }

    override fun onInterrupt() = Unit

    private fun shouldBlock(pkg: String): Boolean {
        val rule = RulesStore.find(this, pkg) ?: return false
        val blocks = rule.optJSONObject("blocks") ?: return false
        val root = rootInActiveWindow ?: return false
        return when (pkg) {
            "com.ss.android.ugc.aweme" ->
                blocks.optBoolean("douyin.liveShop", false) &&
                    nodeContainsText(root, listOf("直播中", "抖音商城", "团购", "直播", "商城"))

            "tv.danmaku.bili" ->
                blocks.optBoolean("bilibili.feed", false) && bilibiliFeed(root)

            "com.tencent.mm" ->
                (blocks.optBoolean("wechat.moments", false) && nodeContainsClass(root, "SnsTimeLineUI")) ||
                    (blocks.optBoolean("wechat.channels", false) && nodeContainsClass(root, "FinderHomeUI"))

            "com.xingin.xhs" ->
                blocks.optBoolean("xhs.discover", false) && xhsFeed(root)

            else -> false
        }
    }

    /** B站：处于首页推荐/热门且非搜索、非播放页时触发返回 */
    private fun bilibiliFeed(root: AccessibilityNodeInfo): Boolean {
        val text = nodeText(root)
        val isHomeTab = text.contains("推荐") || text.contains("热门") || text.contains("首页")
        val isPlayOrSearch = text.contains("播放") || text.contains("搜索") || text.contains("评论")
        return isHomeTab && !isPlayOrSearch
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

    private fun nodeContainsText(node: AccessibilityNodeInfo, keywords: List<String>): Boolean {
        val text = node.text?.toString() ?: ""
        if (keywords.any { text.contains(it) }) return true
        for (i in 0 until node.childCount) {
            val c = node.getChild(i) ?: continue
            if (nodeContainsText(c, keywords)) return true
        }
        return false
    }

    private fun nodeContainsClass(node: AccessibilityNodeInfo, key: String): Boolean {
        val cls = node.className?.toString() ?: ""
        if (cls.contains(key)) return true
        for (i in 0 until node.childCount) {
            val c = node.getChild(i) ?: continue
            if (nodeContainsClass(c, key)) return true
        }
        return false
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
