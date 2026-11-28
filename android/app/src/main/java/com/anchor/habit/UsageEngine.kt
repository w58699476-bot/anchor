package com.anchor.habit

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import java.util.Calendar

/**
 * 精准 UsageEvents 统计引擎。
 * 放弃误差较大的 queryUsageStats 累计方式，改为遍历 ACTIVITY_RESUMED / ACTIVITY_PAUSED 事件，
 * 精确还原每个包名今日累计前台秒数、每 2 小时分时段分布，以及最近窗口内最新前台包名。
 */
object UsageEngine {

    /** 某个包名在一段时间内的会话结果 */
    data class AppSession(
        val seconds: Long,
        val buckets: LongArray, // 12 个 2 小时槽位，单位秒
        val lastForegroundAt: Long,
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

    /** 查询 [start, end) 区间的精确前台使用分布（按包名聚合） */
    fun query(context: Context, start: Long, end: Long): Map<String, AppSession> {
        val mgr = usm(context) ?: return emptyMap()
        val events = runCatching { mgr.queryEvents(start, end) }.getOrNull() ?: return emptyMap()
        val result = HashMap<String, AppSession>()
        val resume = HashMap<String, Long>()

        fun add(pkg: String, startTs: Long, durMs: Long) {
            if (durMs <= 0) return
            val sec = durMs / 1000
            val prev = result[pkg]
            val buckets = prev?.buckets?.copyOf() ?: LongArray(12)
            buckets[bucketIndex(startTs)] += sec
            result[pkg] = AppSession(
                seconds = (prev?.seconds ?: 0) + sec,
                buckets = buckets,
                lastForegroundAt = maxOf(prev?.lastForegroundAt ?: 0L, startTs + durMs),
            )
        }

        val e = UsageEvents.Event()
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            val pkg = e.packageName ?: continue
            when (e.eventType) {
                UsageEvents.Event.ACTIVITY_RESUMED -> resume[pkg] = e.timeStamp
                UsageEvents.Event.ACTIVITY_PAUSED -> {
                    val startTs = resume.remove(pkg) ?: continue
                    if (e.timeStamp > startTs) add(pkg, startTs, e.timeStamp - startTs)
                }
                else -> Unit
            }
        }
        // 关掉那些到 end 仍未 PAUSED 的会话
        for ((pkg, ts) in resume) {
            if (end > ts) add(pkg, ts, end - ts)
        }
        return result
    }

    /** 今日累计前台使用 */
    fun queryToday(context: Context, end: Long = System.currentTimeMillis()): Map<String, AppSession> =
        query(context, startOfToday(), end)

    /** 最近 [withinMs] 窗口内最新 ACTIVITY_RESUMED 的包名（亚秒级响应） */
    fun recentForeground(context: Context, withinMs: Long = 10_000L): String? {
        val mgr = usm(context) ?: return null
        val end = System.currentTimeMillis()
        val events = runCatching { mgr.queryEvents(end - withinMs, end) }.getOrNull() ?: return null
        var lastPkg: String? = null
        var lastTs = 0L
        val e = UsageEvents.Event()
        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            val pkg = e.packageName ?: continue
            if (e.eventType == UsageEvents.Event.ACTIVITY_RESUMED && e.timeStamp > lastTs) {
                lastTs = e.timeStamp
                lastPkg = pkg
            }
        }
        return lastPkg
    }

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
