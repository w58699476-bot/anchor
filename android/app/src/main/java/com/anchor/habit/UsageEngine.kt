package com.anchor.habit

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import java.util.Calendar

/**
 * 精准 UsageEvents 统计引擎。
 * 通过单遍事件流分析，彻底消除「停留超过 10 秒即丢失前台检测」的盲区：
 * 即使连续停留 1 小时不退出，也能实时拿到 currentForeground 与最新累计秒数。
 */
object UsageEngine {

    /** 某个包名在一段时间内的会话结果 */
    data class AppSession(
        val seconds: Long,
        val buckets: LongArray, // 12 个 2 小时槽位，单位秒
        val lastForegroundAt: Long,
    )

    /** 单遍事件流分析的今日报告 */
    data class TodayReport(
        val sessions: Map<String, AppSession>,
        val currentForeground: String?,
    )

    private fun startOfDay(offsetDays: Int): Long {
        val c = Calendar.getInstance()
        c.add(Calendar.DAY_OF_YEAR, offsetDays)
        c.set(Calendar.HOUR_OF_DAY, 0)
        c.set(Calendar.MINUTE, 0)
        c.set(Calendar.SECOND, 0)
        c.set(Calendar.MILLISECOND, 0)
        return c.timeInMillis
    }

    fun startOfToday(): Long = startOfDay(0)

    private fun usm(context: Context): UsageStatsManager? =
        context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager

    private fun bucketIndex(ts: Long): Int {
        val c = Calendar.getInstance()
        c.timeInMillis = ts
        return (c.get(Calendar.HOUR_OF_DAY) / 2).coerceIn(0, 11)
    }

    /**
     * 单遍事件流分析今日使用。
     * 维护单一当前前台状态 activePkg/activeStart，事件流结束时把仍在前台的会话实时计入。
     */
    fun analyzeToday(context: Context, now: Long = System.currentTimeMillis()): TodayReport {
        val mgr = usm(context) ?: return TodayReport(emptyMap(), null)
        val todayStart = startOfToday()
        val lookbackStart = todayStart - 12 * 3600_000L
        val events = runCatching { mgr.queryEvents(lookbackStart, now) }.getOrNull()
            ?: return TodayReport(emptyMap(), null)
        val sessions = HashMap<String, AppSession>()
        var activePkg: String? = null
        var activeClass: String? = null
        var activeStart = 0L

        fun accumulate(pkg: String, startTs: Long, endTs: Long) {
            val effectiveStart = maxOf(startTs, todayStart)
            if (endTs <= effectiveStart) return
            val sec = (endTs - effectiveStart) / 1000
            val prev = sessions[pkg]
            val buckets = prev?.buckets?.copyOf() ?: LongArray(12)
            buckets[bucketIndex(effectiveStart)] += sec
            sessions[pkg] = AppSession(
                seconds = (prev?.seconds ?: 0) + sec,
                buckets = buckets,
                lastForegroundAt = maxOf(prev?.lastForegroundAt ?: 0L, endTs),
            )
        }

        val e = UsageEvents.Event()
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            val pkg = e.packageName ?: continue
            when (e.eventType) {
                UsageEvents.Event.ACTIVITY_RESUMED -> {
                    val cur = activePkg
                    if (cur != null && cur != pkg && e.timeStamp > activeStart) {
                        accumulate(cur, activeStart, e.timeStamp)
                    }
                    if (activePkg != pkg) {
                        activeStart = e.timeStamp
                    }
                    activePkg = pkg
                    activeClass = e.className?.toString()
                }
                UsageEvents.Event.ACTIVITY_PAUSED -> {
                    val cls = e.className?.toString()
                    if (activePkg == pkg && e.timeStamp > activeStart &&
                        (cls == null || activeClass == null || cls == activeClass)
                    ) {
                        accumulate(pkg, activeStart, e.timeStamp)
                        activePkg = null
                        activeClass = null
                    }
                }
                else -> Unit
            }
        }
        // 事件流结束仍在前台的应用，把 (now - activeStart) 实时计入
        val cur = activePkg
        if (cur != null && now > activeStart) {
            accumulate(cur, activeStart, now)
        }
        return TodayReport(sessions, cur)
    }

    /** 今日累计前台使用（复用 analyzeToday） */
    fun queryToday(context: Context, end: Long = System.currentTimeMillis()): Map<String, AppSession> =
        analyzeToday(context, end).sessions

    /** 近 [days] 天内有前台活跃记录的应用包名集合 */
    fun activePackages(context: Context, days: Int = 7): Set<String> {
        val mgr = usm(context) ?: return emptySet()
        val end = System.currentTimeMillis()
        val start = startOfDay(-(days - 1))
        val events = runCatching { mgr.queryEvents(start, end) }.getOrNull() ?: return emptySet()
        val set = HashSet<String>()
        val e = UsageEvents.Event()
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            val pkg = e.packageName ?: continue
            if (e.eventType == UsageEvents.Event.ACTIVITY_RESUMED ||
                e.eventType == UsageEvents.Event.ACTIVITY_PAUSED
            ) {
                set.add(pkg)
            }
        }
        return set
    }
}
