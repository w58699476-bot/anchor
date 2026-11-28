package com.anchor.habit

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.view.View

/** 线性沙漏图标（Material 风格，无 Emoji） */
class HourglassView(context: Context) : View(context) {

    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xFF5F6368.toInt()
        style = Paint.Style.STROKE
        strokeWidth = dp(1.6f)
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }

    private fun dp(v: Float): Float = v * resources.displayMetrics.density

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        val cx = w / 2f
        val top = h * 0.08f
        val bottom = h * 0.92f
        val mid = h * 0.5f
        val half = w * 0.32f
        val waist = w * 0.09f

        // 上三角
        val topPath = Path().apply {
            moveTo(cx - half, top)
            lineTo(cx + half, top)
            lineTo(cx + waist, mid)
            lineTo(cx - waist, mid)
            close()
        }
        // 下三角
        val bottomPath = Path().apply {
            moveTo(cx - waist, mid)
            lineTo(cx + waist, mid)
            lineTo(cx + half, bottom)
            lineTo(cx - half, bottom)
            close()
        }
        canvas.drawPath(topPath, paint)
        canvas.drawPath(bottomPath, paint)
        // 上下横梁
        canvas.drawLine(cx - half - w * 0.12f, top, cx + half + w * 0.12f, top, paint)
        canvas.drawLine(cx - half - w * 0.12f, bottom, cx + half + w * 0.12f, bottom, paint)
    }
}
