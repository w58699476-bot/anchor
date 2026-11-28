package com.anchor.habit

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * 跨组件共享的规则仓库：守护服务、无障碍服务、拦截页统一从这里读取
 * 前端通过 syncBlockingRules 同步的结构化规则与清醒鼓励金句。
 */
object RulesStore {
    private const val PREFS = "anchor_monitor"
    private const val KEY_RULES = "rules_json"
    private const val KEY_QUOTE = "quote"

    fun save(context: Context, rulesJson: String, quote: String) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_RULES, rulesJson)
            .putString(KEY_QUOTE, quote)
            .apply()
    }

    fun quote(context: Context): String =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_QUOTE, "你在每一个有意识的决定中变得更加有意图。") ?: ""

    fun rulesArray(context: Context): JSONArray =
        runCatching {
            JSONArray(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_RULES, "[]"))
        }.getOrDefault(JSONArray())

    /** 找到某个包名的规则（含 limitEnabled / limitSeconds / blocks 特征表） */
    fun find(context: Context, packageName: String): JSONObject? {
        val arr = rulesArray(context)
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (o.optString("packageName") == packageName) return o
        }
        return null
    }
}
