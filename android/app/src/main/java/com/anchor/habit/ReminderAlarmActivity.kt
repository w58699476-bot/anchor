package com.anchor.habit

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/** 闹钟提醒：全屏弹出（锁屏/息屏也能亮起），点击「知道了」关闭；重复提醒关闭后排下一次 */
class ReminderAlarmActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        @Suppress("DEPRECATION")
        window.addFlags(
            WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON,
        )
        val title = intent.getStringExtra("title") ?: "任务提醒"
        val id = intent.getStringExtra("id") ?: "task"
        val at = intent.getLongExtra("at", 0L)
        val repeat = intent.getStringExtra("repeat") ?: "once"
        val method = intent.getStringExtra("method") ?: "alarm"

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(48, 48, 48, 48)
            setBackgroundColor(Color.WHITE)
        }
        val label = TextView(this).apply {
            text = "Anchor · 任务提醒"
            textSize = 16f
            setTextColor(Color.parseColor("#5F6368"))
            gravity = Gravity.CENTER
        }
        val content = TextView(this).apply {
            text = title
            textSize = 26f
            setTextColor(Color.BLACK)
            gravity = Gravity.CENTER
            setPadding(0, 28, 0, 28)
        }
        val done = Button(this).apply {
            text = "知道了"
            setOnClickListener {
                val next = nextAt(at, repeat)
                if (next > 0L) scheduleOne(this@ReminderAlarmActivity, id, title, next, repeat, method)
                finish()
            }
        }
        root.addView(label)
        root.addView(content)
        root.addView(done)
        setContentView(root)
    }
}
