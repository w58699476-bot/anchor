package com.anchor.habit;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // 必须在 super.onCreate 之前注册原生插件，否则 Capacitor 报
        // "AppMonitor plugin is not implemented on android"
        registerPlugin(AppMonitorPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
