package com.anchor.habit

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(AppMonitorPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
