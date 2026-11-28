package com.anchor.habit

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.view.KeyEvent
import android.view.WindowManager

/**
 * 全屏超限拦截 Activity（launchMode=singleInstance, excludeFromRecents=true）。
 * 作为双层拦截的第二层，确保在小米/澎湃 OS 等国产系统下即使未开「后台弹出界面」也能遮挡屏幕。
 */
class BlockActivity : Activity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val pkg = intent.getStringExtra("packageName") ?: ""
        val appName = intent.getStringExtra("appName") ?: runCatching {
            packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString()
        }.getOrDefault("该应用")
        val quote = intent.getStringExtra("quote") ?: "你在每一个有意识的决定中变得更加有意图。"
        val icon = runCatching { packageManager.getApplicationIcon(pkg) }.getOrNull()

        setContentView(
            BlockScreenView(this, appName, icon, quote) {
                returnHome()
            },
        )
    }

    private fun returnHome() {
        runCatching {
            val launch = packageManager.getLaunchIntentForPackage(packageName)
            if (launch != null) {
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
                startActivity(launch)
            }
        }
        finish()
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_BACK) return true
        return super.onKeyDown(keyCode, event)
    }
}
