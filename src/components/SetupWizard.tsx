import React, { useState } from 'react'
import { Check, ChevronDown, ShieldAlert } from 'lucide-react'
import type { NativePermissionStatus } from '../nativeMonitor'
import { openAccessibilitySettings, openAppDetailsSettings, openOverlaySettings, openUsageAccessSettings } from '../nativeMonitor'

export function SetupWizard({ perms }: { perms: NativePermissionStatus }) {
  const [open, setOpen] = useState(true)
  const items = [
    { key: 'usageAccess' as const, label: '使用情况访问', desc: '统计应用真实使用时长', done: perms.usageAccess, onOpen: openUsageAccessSettings },
    { key: 'overlay' as const, label: '悬浮窗权限', desc: '超限时全屏拦截', done: perms.overlay, onOpen: openOverlaySettings },
    { key: 'accessibility' as const, label: '无障碍服务', desc: '应用内阻止干扰模块', done: perms.accessibility, onOpen: openAccessibilitySettings },
    { key: 'batteryOptimization' as const, label: '电池无限制', desc: '守护服务常驻不中断 · 请在应用信息中开启「允许后台运行 / 自启动」与「后台弹出界面」', done: perms.batteryOptimization, onOpen: openAppDetailsSettings },
  ]
  const done = items.filter((i) => i.done).length
  if (done === items.length) return null
  return (
    <div className="card" style={{ background: 'var(--surface-high)', borderRadius: 24, padding: 16 }}>
      <button onClick={() => setOpen(!open)} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div className="flex items-center gap-2">
          <ShieldAlert size={18} strokeWidth={1.75} style={{ color: '#0B57D0' }} />
          <span className="t-card" style={{ color: 'var(--text)' }}>完成 Anchor 设置（{done}/4）</span>
        </div>
        <ChevronDown size={18} strokeWidth={1.75} style={{ color: '#5F6368', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
      </button>
      {open && (
        <div className="flex flex-col" style={{ marginTop: 8 }}>
          {items.map((it) => (
            <div key={it.key} className="flex items-center" style={{ gap: 12, padding: '10px 0', borderTop: '1px solid var(--surface)' }}>
              <div className="min-w-0 flex-1">
                <p className="t-body" style={{ color: 'var(--text)' }}>{it.label}</p>
                <p className="t-small" style={{ color: '#5F6368' }}>{it.desc}</p>
              </div>
              {it.done ? (
                <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#E6F4EA', color: '#137333', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Check size={15} strokeWidth={2.25} />
                </span>
              ) : (
                <button onClick={() => it.onOpen()} className="t-label" style={{ background: '#0B57D0', color: 'var(--canvas)', padding: '6px 14px', borderRadius: 9999, fontWeight: 600, flexShrink: 0 }}>
                  去开启
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
