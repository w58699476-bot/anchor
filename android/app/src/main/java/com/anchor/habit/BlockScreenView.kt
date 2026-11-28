package com.anchor.habit

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/**
 * 双层拦截共用的全屏 M3 浅色界面内容。
 * 同时用于 WindowManager 悬浮遮罩与 BlockActivity。
 */
class BlockScreenView(
    context: Context,
    appName: String,
    icon: Drawable?,
    quote: String,
    onReturnHome: () -> Unit,
) : LinearLayout(context) {

    init {
        orientation = VERTICAL
        gravity = Gravity.CENTER_HORIZONTAL
        setBackgroundColor(Color.WHITE)
        setPadding(dp(32), dp(48), dp(32), dp(48))
        isFocusableInTouchMode = true
        isClickable = true

        // 真实应用图标
        val iconView = ImageView(context).apply {
            layoutParams = LayoutParams(dp(72), dp(72))
            setImageDrawable(icon)
        }
        addView(iconView)

        addView(space(dp(20)))

        // 沙漏
        addView(
            HourglassView(context).apply {
                layoutParams = LayoutParams(dp(40), dp(40))
            },
        )

        addView(space(dp(16)))

        addView(text("「$appName」已达到今日限额", 20f, 0xFF1F1F1F.toInt(), Typeface.NORMAL, true))
        addView(space(dp(8)))
        addView(text("你已用完今天为自己设定的专注额度，明天再来。", 14f, 0xFF5F6368.toInt(), Typeface.NORMAL, false))

        addView(space(dp(28)))

        // 清醒鼓励金句（由前端同步）
        addView(
            text(quote, 14f, 0xFF444746.toInt(), Typeface.ITALIC, false).apply {
                layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT).apply {
                    setMargins(dp(24), 0, dp(24), 0)
                }
                gravity = Gravity.CENTER
            },
        )

        addView(space(dp(36)))

        // 唯一出口：返回桌面
        val home = TextView(context).apply {
            text = "返回桌面"
            textSize = 14f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            background = GradientDrawable().apply {
                setColor(0xFF0B57D0.toInt())
                cornerRadius = dp(24).toFloat()
            }
            layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, dp(48))
            setOnClickListener { onReturnHome() }
        }
        addView(home)

        // 拦截返回键
        setOnKeyListener { _, keyCode, event ->
            if (keyCode == KeyEvent.KEYCODE_BACK && event.action == KeyEvent.ACTION_UP) true else false
        }
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun space(h: Int): View = View(context).apply {
        layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, h)
    }

    private fun text(s: String, size: Float, color: Int, style: Int, bold: Boolean): TextView =
        TextView(context).apply {
            text = s
            textSize = size
            setTextColor(color)
            gravity = Gravity.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, if (bold) Typeface.BOLD else style)
        }
}
