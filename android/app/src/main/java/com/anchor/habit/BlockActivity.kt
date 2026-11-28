package com.anchor.habit

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class BlockActivity : Activity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val blockedPkg = intent.getStringExtra("packageName") ?: ""
        val appName = runCatching {
            packageManager.getApplicationLabel(packageManager.getApplicationInfo(blockedPkg, 0)).toString()
        }.getOrDefault("该应用")

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.WHITE)
            setPadding(64, 64, 64, 64)
        }

        val title = TextView(this).apply {
            text = "「$appName」已暂停"
            textSize = 22f
            setTextColor(Color.parseColor("#1F1F1F"))
            gravity = Gravity.CENTER
        }
        val subtitle = TextView(this).apply {
            text = "你已达到今天设定的使用限额"
            textSize = 14f
            setTextColor(Color.parseColor("#5F6368"))
            gravity = Gravity.CENTER
            setPadding(0, 12, 0, 28)
        }
        val quote = TextView(this).apply {
            text = "你在每一个有意识的决定中变得更加有意图。"
            textSize = 14f
            setTextColor(Color.parseColor("#444746"))
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 44)
        }
        val close = Button(this).apply {
            text = "关闭"
            textSize = 14f
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#0B57D0"))
            setOnClickListener {
                // 回到 Anchor 首页
                runCatching {
                    val launch = packageManager.getLaunchIntentForPackage(packageName)
                    if (launch != null) startActivity(launch)
                }
                finish()
            }
        }

        root.addView(title)
        root.addView(subtitle)
        root.addView(quote)
        root.addView(close)
        setContentView(root)
    }
}
