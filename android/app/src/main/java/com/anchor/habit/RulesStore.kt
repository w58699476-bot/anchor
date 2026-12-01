package com.anchor.habit

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.widget.Toast
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import org.json.JSONArray
import org.json.JSONObject

/**
 * 跨组件共享的规则仓库：守护服务、无障碍服务、拦截页统一从这里读取
 * 前端通过 syncBlockingRules 同步结构化规则、清醒金句与当前金币数；
 * 同时管理「透支明日」「花金币续时」与三级剩余时间预警。
 */
object RulesStore {
    private const val PREFS = "anchor_monitor"
    private const val KEY_RULES = "rules_json"
    private const val KEY_QUOTE = "quote"
    private const val KEY_COINS = "coins"
    private const val KEY_PENDING = "pending_adjustments"

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun dayKey(offsetDays: Int): String {
        val cal = Calendar.getInstance()
        cal.add(Calendar.DAY_OF_YEAR, offsetDays)
        return SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(cal.time)
    }

    fun todayKey(): String = dayKey(0)
    fun tomorrowKey(): String = dayKey(1)

    fun save(context: Context, rulesJson: String, quote: String, coins: Int) {
        val p = prefs(context)
        // 前端尚未消费的原生扣款账单（含今日与已过期记录），其扣款已在原生侧实际发生，
        // 同步时从余额中一并扣除，避免把旧余额覆盖回原生造成金币被无声退回。
        val pending = runCatching { JSONArray(p.getString(KEY_PENDING, "[]")) }.getOrDefault(JSONArray())
        var unconsumedSpent = 0
        for (i in 0 until pending.length()) {
            unconsumedSpent += pending.optJSONObject(i)?.optInt("spentCoins", 0) ?: 0
        }
        p.edit()
            .putString(KEY_RULES, rulesJson)
            .putString(KEY_QUOTE, quote)
            .putInt(KEY_COINS, maxOf(0, coins - unconsumedSpent))
            .apply()
    }

    fun quote(context: Context): String =
        prefs(context).getString(KEY_QUOTE, "你在每一个有意识的决定中变得更加有意图。") ?: ""

    fun rulesArray(context: Context): JSONArray =
        runCatching {
            JSONArray(prefs(context).getString(KEY_RULES, "[]"))
        }.getOrDefault(JSONArray())

    fun find(context: Context, packageName: String): JSONObject? {
        val arr = rulesArray(context)
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (o.optString("packageName") == packageName) return o
        }
        return null
    }

    fun getCoins(context: Context): Int = prefs(context).getInt(KEY_COINS, 0)

    /** 今日有效限额 = 基础限额 - 昨日透支 + 今日已透支 + 今日已花金币购买 */
    fun effectiveLimitSeconds(context: Context, pkg: String, baseLimitSeconds: Int): Int {
        val p = prefs(context)
        val debt = p.getInt("debt_${todayKey()}_$pkg", 0)
        val borrowed = p.getInt("borrowed_${todayKey()}_$pkg", 0)
        val paidBonus = p.getInt("paid_${todayKey()}_$pkg", 0)
        return maxOf(60, baseLimitSeconds - debt + borrowed + paidBonus)
    }

    fun canBorrowToday(context: Context, pkg: String): Boolean =
        prefs(context).getInt("borrowed_${todayKey()}_$pkg", 0) == 0

    fun borrow15Min(context: Context, pkg: String) {
        val p = prefs(context)
        val debtKey = "debt_${tomorrowKey()}_$pkg"
        p.edit()
            .putInt("borrowed_${todayKey()}_$pkg", 900)
            .putInt(debtKey, p.getInt(debtKey, 0) + 900)
            .apply()
    }

    /** 拦截页花金币续时，成功扣款并登记待同步调整后返回 true */
    fun grantPaidExtension(context: Context, pkg: String, minutes: Int = 15, cost: Int = 30): Boolean {
        val p = prefs(context)
        val coins = p.getInt(KEY_COINS, 0)
        if (coins < cost) return false
        val paidKey = "paid_${todayKey()}_$pkg"
        val pending = runCatching { JSONArray(p.getString(KEY_PENDING, "[]")) }.getOrDefault(JSONArray())
        val obj = JSONObject()
        obj.put("packageName", pkg)
        obj.put("addedMinutes", minutes)
        obj.put("spentCoins", cost)
        obj.put("date", todayKey())
        pending.put(obj)
        p.edit()
            .putInt(KEY_COINS, coins - cost)
            .putInt(paidKey, p.getInt(paidKey, 0) + minutes * 60)
            .putString(KEY_PENDING, pending.toString())
            .apply()
        return true
    }

    /** 读取并清空待同步调整；仅保留今日（date == 今天）的记录返回给前端，过期的旧记录直接丢弃不应用 */
    fun consumePendingAdjustments(context: Context): JSONArray {
        val p = prefs(context)
        val pending = runCatching { JSONArray(p.getString(KEY_PENDING, "[]")) }.getOrDefault(JSONArray())
        val today = todayKey()
        val result = JSONArray()
        val e = p.edit()
        for (i in 0 until pending.length()) {
            val obj = pending.optJSONObject(i) ?: continue
            if (obj.optString("date") != today) continue
            val pkg = obj.optString("packageName")
            e.putInt("paid_${today}_$pkg", 0)
            result.put(obj)
        }
        e.putString(KEY_PENDING, "[]")
        e.apply()
        return result
    }

    /** 三级剩余时间预警（20/5/1 分钟），仅当有效限额大于该档位时生效 */
    fun checkAndNotifyWarnings(
        context: Context,
        pkg: String,
        appName: String,
        usedSeconds: Long,
        effectiveLimitSeconds: Int,
    ) {
        val remaining = effectiveLimitSeconds - usedSeconds
        if (remaining <= 0) return
        val p = prefs(context)
        val handler = Handler(Looper.getMainLooper())
        val thresholds = listOf(1200L to 20, 300L to 5, 60L to 1)
        for ((thresholdSec, min) in thresholds) {
            if (effectiveLimitSeconds <= thresholdSec) continue
            val warnedKey = "warned_${todayKey()}_${pkg}_$min"
            if (remaining <= thresholdSec) {
                if (!p.getBoolean(warnedKey, false)) {
                    p.edit().putBoolean(warnedKey, true).apply()
                    val msg = when (min) {
                        20 -> "「$appName」今日额度仅剩 20 分钟，注意把控对局节奏"
                        5 -> "「$appName」今日额度仅剩 5 分钟，请勿开启新对局"
                        else -> "「$appName」今日额度仅剩 1 分钟，即将锁定"
                    }
                    handler.post { Toast.makeText(context, msg, Toast.LENGTH_LONG).show() }
                }
            } else {
                if (p.getBoolean(warnedKey, false)) {
                    p.edit().putBoolean(warnedKey, false).apply()
                }
            }
        }
    }
}
