import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Ban,
  BarChart2,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Gamepad2,
  GraduationCap,
  Hourglass,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { MonitoredApp } from '../types'
import { QUOTE_LIBRARY } from '../data'
import { useApp, SUPPORTED_BLOCK_APPS, effectiveLimitMinutes } from '../store'
import { AppAvatar } from '../components/AppAvatar'
import {
  checkAllPermissions,
  getInstalledApps,
  getTodayUsageStats,
  isNative,
  openAccessibilitySettings,
  openAppDetailsSettings,
  openOverlaySettings,
  openUsageAccessSettings,
} from '../nativeMonitor'
import type { InstalledApp, NativePermissionStatus, NativeUsageStat } from '../nativeMonitor'

/* ---------------- helpers ---------------- */
function fmtMMSS(sec: number): string {
  const s = Math.max(0, sec)
  const m = Math.floor(s / 60)
  const ss = s % 60
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
}
function fmtTotal(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  if (h > 0) return `${h}时 ${m}分`
  return `${m}分`
}

const COMMON_APPS: InstalledApp[] = [
  { name: '王者荣耀', packageName: 'com.tencent.tmgp.sgame' },
  { name: '抖音', packageName: 'com.ss.android.ugc.aweme' },
  { name: 'B站', packageName: 'tv.danmaku.bili' },
  { name: '微信', packageName: 'com.tencent.mm' },
  { name: '小红书', packageName: 'com.xingin.xhs' },
  { name: '1688', packageName: 'com.alibaba.wireless' },
  { name: '淘宝', packageName: 'com.taobao.taobao' },
  { name: '知乎', packageName: 'com.zhihu.android' },
  { name: '微博', packageName: 'com.sina.weibo' },
]

type Category = 'game' | 'video' | 'learn' | 'social'

const CATEGORY_META: Record<Category, { label: string; legendColor: string; bg: string; fg: string; icon: LucideIcon }> = {
  game: { label: '游戏娱乐', legendColor: '#4285F4', bg: '#FCE8E6', fg: '#B3261E', icon: Gamepad2 },
  video: { label: '短视频', legendColor: '#EA4335', bg: '#E8F0FE', fg: '#0B57D0', icon: Play },
  learn: { label: '学习工具', legendColor: '#34A853', bg: '#E6F4EA', fg: '#137333', icon: GraduationCap },
  social: { label: '社交资讯', legendColor: '#FBBC05', bg: '#FEF7E0', fg: '#8D5B00', icon: Smartphone },
}

const CATEGORY_ORDER: Category[] = ['game', 'video', 'learn', 'social']

const CATEGORY_CYCLE: (Category | 'all')[] = ['all', 'game', 'video', 'social', 'learn']

const CATEGORY_LABEL: Record<Category | 'all', string> = {
  all: '所有类别',
  game: '游戏娱乐',
  video: '短视频',
  social: '社交资讯',
  learn: '学习工具',
}

function appCategory(app: { packageName: string; name: string }): Category {
  const pkg = app.packageName.toLowerCase()
  const name = app.name
  if (pkg.includes('sgame') || pkg.includes('game') || name.includes('王者') || name.includes('游戏')) return 'game'
  if (pkg.includes('aweme') || pkg.includes('bilibili') || pkg.includes('douyin') || name.includes('抖音') || name.includes('视频') || name.includes('直播')) return 'video'
  if (name.includes('学习') || name.includes('读书') || name.includes('词典') || name.includes('课程') || pkg.includes('edu')) return 'learn'
  return 'social'
}

function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length < 2) return ''
  let d = `M${pts[0].x},${pts[0].y}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = p1.y + (p2.y - p0.y) / 6
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = p2.y - (p3.y - p1.y) / 6
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`
  }
  return d
}

function StatsChart({ data, mode }: { data: number[]; mode: 'bar' | 'curve' }) {
  const W = 320
  const H = 160
  const base = H - 18
  const rawMax = Math.max(...data, 0)
  const max = Math.max(rawMax, 1)
  const peakIdx = rawMax > 0 ? data.indexOf(rawMax) : -1
  const pts = data.map((v, i) => ({ x: (i / (data.length - 1)) * W, y: base - (v / max) * (base - 14) }))
  const curve = smoothPath(pts)
  const area = `${curve} L${W},${base} L0,${base} Z`
  const nowLabel = `${String(new Date().getHours()).padStart(2, '0')}:00`
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: '100%' }}>
      <defs>
        <linearGradient id="statsArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0B57D0" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0B57D0" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1={(i / 3) * W} y1={8} x2={(i / 3) * W} y2={base} stroke="#E8EAED" strokeWidth={1} />
      ))}
      {mode === 'curve' ? (
        <>
          <path d={area} fill="url(#statsArea)" />
          <path d={curve} fill="none" stroke="#0B57D0" strokeWidth={2} strokeLinecap="round" />
          {pts.map((p, i) => (i % 2 === 0 ? <circle key={i} cx={p.x} cy={p.y} r={2.5} fill="#0B57D0" /> : null))}
        </>
      ) : (
        data.map((v, i) => {
          const bw = 7
          const x = (i / (data.length - 1)) * W - bw / 2
          const h = (v / max) * (base - 14)
          const y = base - h
          return <rect key={i} x={x} y={y} width={bw} height={h} rx={3.5} fill="#0B57D0" opacity={i === peakIdx ? 1 : 0.7} />
        })
      )}
      {peakIdx >= 0 && pts[peakIdx] && (
        <text x={pts[peakIdx].x} y={pts[peakIdx].y - 8} fontSize={11} fill="#5F6368" textAnchor="middle" className="tabular">
          {Math.round(data[peakIdx] / 60)}分
        </text>
      )}
      <text x={2} y={H - 5} fontSize={10} fill="#5F6368">00:00</text>
      <text x={W - 2} y={H - 5} fontSize={10} fill="#5F6368" textAnchor="end">{nowLabel}</text>
    </svg>
  )
}

function Switch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!on)}
      style={{ width: 46, height: 26, borderRadius: 13, background: on ? '#0B57D0' : 'var(--border)', position: 'relative', transition: 'background 0.2s', flexShrink: 0 }}
    >
      <span style={{ position: 'absolute', top: 3, left: on ? 23 : 3, width: 20, height: 20, borderRadius: '50%', background: '#fff', transition: 'left 0.2s', boxShadow: '0 1px 2px rgba(0,0,0,0.2)' }} />
    </button>
  )
}

function BottomSheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 70, pointerEvents: open ? 'auto' : 'none' }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.3)', opacity: open ? 1 : 0, transition: 'opacity 0.25s' }} />
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          margin: '0 auto',
          maxWidth: 430,
          background: 'var(--canvas)',
          borderRadius: '28px 28px 0 0',
          padding: '12px 20px 28px',
          transform: open ? 'translateY(0)' : 'translateY(100%)',
          transition: 'transform 0.28s cubic-bezier(0.2,0.8,0.2,1)',
        }}
      >
        <div style={{ width: 32, height: 4, borderRadius: 2, background: 'var(--border)', margin: '0 auto 14px' }} />
        {children}
      </div>
    </div>
  )
}

function SheetItem({ icon: Icon, label, danger, onClick }: { icon: LucideIcon; label: string; danger?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ width: '100%', padding: '16px 4px', display: 'flex', alignItems: 'center', gap: 14, borderBottom: '1px solid var(--surface)', textAlign: 'left' }}>
      <Icon size={20} strokeWidth={1.75} style={{ color: danger ? '#B3261E' : '#5F6368' }} />
      <span className="t-body" style={{ color: danger ? '#B3261E' : 'var(--text)' }}>{label}</span>
    </button>
  )
}

function UsageArea({ data, color = '#0B57D0' }: { data: number[]; color?: string }) {
  const W = 320
  const H = 110
  const max = Math.max(...data, 1)
  const pts = data.map((v, i) => ({ x: (i / (data.length - 1)) * W, y: H - (v / max) * (H - 14) - 7 }))
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const area = `${line} L${W},${H} L0,${H} Z`
  const gid = `area-${color.replace('#', '')}`
  const peakIdx = data.indexOf(max)
  const peak = pts[peakIdx]
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ width: '100%' }}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
      {peak && (
        <g>
          <circle cx={peak.x} cy={peak.y} r={3.5} fill={color} />
          <text x={peak.x} y={peak.y - 8} fontSize="0.625rem" fill="var(--text3)" textAnchor="middle">
            峰值 {Math.round(data[peakIdx] / 60)}分
          </text>
        </g>
      )}
    </svg>
  )
}

/* ---------------- CooldownGate ---------------- */
function CooldownGate({ appName, onConfirm, onCancel }: { appName: string; onConfirm: () => void; onCancel: () => void }) {
  const [left, setLeft] = useState(180)
  const [input, setInput] = useState('')
  const [paused, setPaused] = useState(false)
  const windowFocused = useRef(true)
  const [quote] = useState(() => QUOTE_LIBRARY[Math.floor(Math.random() * QUOTE_LIBRARY.length)])
  const phrase = '我确认保持克制'

  useEffect(() => {
    const sync = () => setPaused(document.visibilityState !== 'visible' || !windowFocused.current)
    const onBlur = () => { windowFocused.current = false; sync() }
    const onFocus = () => { windowFocused.current = true; sync() }
    const onVis = () => sync()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)
    sync()
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  useEffect(() => {
    const id = setInterval(() => {
      if (!paused) setLeft((l) => (l <= 1 ? 0 : l - 1))
    }, 1000)
    return () => clearInterval(id)
  }, [paused])
  const R = 86
  const C = 2 * Math.PI * R
  const p = left / 180

  return (
    <div className="rise-in" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'var(--canvas)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
        <div style={{ position: 'relative', width: 180, height: 180 }}>
          <svg width={180} height={180} viewBox="0 0 180 180">
            <circle cx={90} cy={90} r={R} fill="none" stroke="var(--surface)" strokeWidth={3} />
            <circle
              cx={90} cy={90} r={R} fill="none" stroke="#0B57D0" strokeWidth={3} strokeLinecap="round"
              strokeDasharray={`${p * C} ${C}`} transform="rotate(-90 90 90)"
              style={{ transition: 'stroke-dasharray 1s linear' }}
            />
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span className="tabular" style={{ fontSize: 32, fontWeight: 300, color: 'var(--text)' }}>{fmtMMSS(left)}</span>
          </div>
        </div>
        <p className="t-label" style={{ color: paused ? '#B3261E' : '#5F6368' }}>
          {paused ? '已离开当前页面，倒计时已暂停' : '请保持停留在此页面，切出后台将暂停计时'}
        </p>
        <p className="t-label" style={{ color: '#5F6368' }}>正在确认修改「{appName}」</p>
        <p className="t-body" style={{ color: '#444746', textAlign: 'center', maxWidth: 280, padding: '0 8px' }}>{quote.text}</p>

        <div className="flex flex-col" style={{ width: '100%', maxWidth: 360, gap: 16 }}>
          <button onClick={onCancel} style={{ width: '100%', height: 48, borderRadius: 24, background: '#0B57D0', color: 'var(--canvas)', fontWeight: 600, fontSize: 'var(--fs-body)' }}>
            我冷静了，保留限制
          </button>
          {left === 0 ? (
            <div className="flex flex-col gap-2">
              <input className="capsule-input" style={{ height: 44 }} placeholder={`输入「${phrase}」以解除`} value={input} onChange={(e) => setInput(e.target.value)} />
              <button
                disabled={input.trim() !== phrase}
                style={{ width: '100%', height: 44, borderRadius: 22, background: input.trim() === phrase ? '#B3261E' : 'var(--surface)', color: input.trim() === phrase ? 'var(--canvas)' : '#9AA0A6', fontWeight: 600, fontSize: 'var(--fs-body)' }}
                onClick={onConfirm}
              >
                确认解除限制
              </button>
            </div>
          ) : (
            <button style={{ color: '#5F6368', fontSize: 'var(--fs-label)', padding: 8, alignSelf: 'center' }} onClick={() => {}}>
              仍要继续修改（需等待倒计时结束）
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/* ---------------- BlockOverlay（网页环境预览） ---------------- */
export function BlockOverlay({ app, onClose }: { app: MonitoredApp; onClose: () => void }) {
  const { savedQuotes, usageLogs } = useApp()
  const [view, setView] = useState<'quote' | 'chart'>('quote')
  const [qi, setQi] = useState(0)
  const quotes = savedQuotes.length ? savedQuotes : QUOTE_LIBRARY
  const quote = quotes[qi % quotes.length]
  const hourly = (() => {
    const arr = new Array(24).fill(0)
    usageLogs.forEach((l) => {
      if (l.appId === app.id && l.hour >= 0 && l.hour < 24) arr[l.hour] += l.seconds
    })
    return arr
  })()

  return (
    <div className="rise-in" style={{ position: 'fixed', inset: 0, zIndex: 75, background: 'var(--canvas)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 12px', borderBottom: '1px solid var(--surface)' }}>
        <button onClick={onClose} aria-label="返回" style={{ width: 40, height: 40, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text)' }}>
          <ArrowLeft size={20} strokeWidth={1.75} />
        </button>
        <span style={{ fontSize: 'var(--fs-card)', color: 'var(--text)', fontWeight: 500 }}>拦截效果预览</span>
      </div>
      <div className="page-body no-scroll" style={{ display: 'flex', flexDirection: 'column', paddingTop: 24, gap: 20 }}>
        <div className="flex flex-col items-center gap-3">
          <AppAvatar app={app} size={64} />
          <p className="t-h1" style={{ color: 'var(--text)', fontWeight: 400 }}>「{app.name}」已暂停</p>
          <p className="t-body" style={{ color: '#5F6368' }}>你已达到今天设定的使用限额</p>
        </div>

        <div className="card" style={{ background: 'var(--surface-high)', borderRadius: 28, padding: 24 }}>
          <div style={{ display: 'flex', borderBottom: '1px solid var(--border)' }}>
            <button
              onClick={() => setView('quote')}
              style={{ flex: 1, padding: '12px 0', textAlign: 'center', color: view === 'quote' ? '#0B57D0' : '#5F6368', borderBottom: view === 'quote' ? '2px solid #0B57D0' : '2px solid transparent', fontWeight: view === 'quote' ? 600 : 400, fontSize: 'var(--fs-body)' }}
            >
              清醒寄语
            </button>
            <button
              onClick={() => setView('chart')}
              style={{ flex: 1, padding: '12px 0', textAlign: 'center', color: view === 'chart' ? '#0B57D0' : '#5F6368', borderBottom: view === 'chart' ? '2px solid #0B57D0' : '2px solid transparent', fontWeight: view === 'chart' ? 600 : 400, fontSize: 'var(--fs-body)' }}
            >
              今日使用
            </button>
          </div>

          <div style={{ marginTop: 16 }}>
            {view === 'quote' ? (
              <div className="flex flex-col items-center gap-2 text-center">
                <p className="t-card" style={{ color: 'var(--text)' }}>{quote.text}</p>
                <div className="flex items-center gap-2">
                  <p className="t-label" style={{ color: '#5F6368' }}>—— {quote.source}</p>
                  <button onClick={() => setQi(qi + 1)} style={{ color: '#5F6368' }}><RefreshCw size={14} strokeWidth={1.75} /></button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="t-label" style={{ color: '#444746' }}>使用时间</p>
                <UsageArea data={hourly} />
              </div>
            )}
          </div>
        </div>

        <button
          onClick={onClose}
          style={{ width: '100%', height: 48, borderRadius: 24, background: '#0B57D0', color: 'var(--canvas)', fontWeight: 600, fontSize: 'var(--fs-body)' }}
        >
          关闭
        </button>
      </div>
    </div>
  )
}

/* ---------------- 设置向导 ---------------- */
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

/* ---------------- 无障碍引导弹窗 ---------------- */
function A11yDialog({ onClose }: { onClose: () => void }) {
  return (
    <div className="rise-in" style={{ position: 'fixed', inset: 0, zIndex: 85, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div className="card" style={{ background: 'var(--canvas)', borderRadius: 28, padding: 24, maxWidth: 360, width: '100%' }}>
        <div style={{ width: 48, height: 48, borderRadius: 24, background: '#D3E3FD', color: '#0B57D0', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
          <ShieldAlert size={24} strokeWidth={1.75} />
        </div>
        <p className="t-h1" style={{ color: 'var(--text)', marginBottom: 8 }}>需要开启无障碍服务</p>
        <p className="t-body" style={{ color: '#5F6368', marginBottom: 24 }}>应用内阻止依赖系统无障碍服务识别并拦截干扰模块，开启后规则即可生效。</p>
        <div className="flex flex-col gap-2">
          <button className="chip" style={{ background: '#0B57D0', color: 'var(--canvas)', height: 48, borderRadius: 24 }} onClick={() => { openAccessibilitySettings(); onClose() }}>去开启</button>
          <button className="chip" style={{ background: 'var(--surface)', color: 'var(--text)', height: 48, borderRadius: 24 }} onClick={onClose}>取消</button>
        </div>
      </div>
    </div>
  )
}

/* ---------------- MonitorPage ---------------- */
const TABS = [
  { id: 'stats' as const, label: '使用统计', icon: BarChart2 },
  { id: 'limits' as const, label: '使用限制', icon: Hourglass },
  { id: 'blocks' as const, label: '应用内阻止', icon: Ban },
]

export function MonitorPage({ onBack, onShowBlock }: { onBack: () => void; onShowBlock: (app: MonitoredApp) => void }) {
  const {
    monitoredApps,
    usageLogs,
    coins,
    spendCoins,
    grantTodayBonusById,
    showEncouragement,
    addMonitoredApp,
    setLimitEnabled,
    setDailyLimit,
    setTiming,
    tickTimingApps,
    removeMonitoredApp,
    syncNativeUsage,
    nativeStatus,
    setNativeStatus,
    blockFlags,
    setBlockFlag,
  } = useApp()

  const [tab, setTab] = useState<'stats' | 'limits' | 'blocks'>('stats')
  const [sheetApp, setSheetApp] = useState<MonitoredApp | null>(null)
  const [adding, setAdding] = useState(false)
  const [cooldown, setCooldown] = useState<null | { appName: string; action: () => void }>(null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [chartMode, setChartMode] = useState<'bar' | 'curve'>('curve')
  const [hideZero, setHideZero] = useState(false)
  const [limitInput, setLimitInput] = useState('')
  const [native, setNative] = useState(false)
  const [perms, setPerms] = useState<NativePermissionStatus | null>(null)
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([])
  const [installedLoading, setInstalledLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [addDuration, setAddDuration] = useState(30)
  const [a11yDialog, setA11yDialog] = useState(false)
  const [usageStats, setUsageStats] = useState<NativeUsageStat[]>([])

  useEffect(() => {
    const id = setInterval(tickTimingApps, 1000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 原生环境：权限状态 + UsageEvents 真实使用时长（前台恢复时刷新）
  useEffect(() => {
    const n = isNative()
    setNative(n)
    if (!n) return
    let cancelled = false
    const loadInstalled = async () => {
      try {
        const apps = await getInstalledApps()
        if (!cancelled) setInstalledApps(apps)
      } catch {
        /* ignore */
      }
    }
    loadInstalled()
    const refresh = async () => {
      try {
        const p = await checkAllPermissions()
        if (!cancelled) setPerms(p)
        if (p.usageAccess) {
          const stats = await getTodayUsageStats()
          if (!cancelled) {
            setUsageStats(stats)
            if (stats.length) syncNativeUsage(stats)
          }
        }
      } catch (e) {
        if (!cancelled) setNativeStatus({ connected: false, error: e instanceof Error ? e.message : String(e) })
      }
    }
    const onVis = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVis)
    refresh()
    const id = setInterval(refresh, 30000)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVis)
      clearInterval(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 网页环境：限额超限时预览拦截界面
  const shownRef = useRef<Set<string>>(new Set())
  useEffect(() => {
    if (native) return
    for (const a of monitoredApps) {
      const over = a.limitEnabled && a.usedSeconds >= effectiveLimitMinutes(a) * 60
      if (over && !shownRef.current.has(a.id)) {
        shownRef.current.add(a.id)
        onShowBlock(a)
      }
      if (!over) shownRef.current.delete(a.id)
    }
  }, [monitoredApps, native, onShowBlock])

  const userPkgSet = installedApps.length > 0 ? new Set(installedApps.map((a) => a.packageName)) : null
  const visibleUsageStats = userPkgSet ? usageStats.filter((s) => userPkgSet.has(s.packageName)) : usageStats
  const statsActive = native && visibleUsageStats.length > 0
  const nameOf = (pkg: string) => installedApps.find((a) => a.packageName === pkg)?.name ?? pkg
  const totalUsed = statsActive
    ? visibleUsageStats.reduce((s, x) => s + x.seconds, 0)
    : monitoredApps.reduce((s, a) => s + a.usedSeconds, 0)
  const dayLabel = '今日统计'
  const categoryLabel = CATEGORY_LABEL[category]
  const chartData = statsActive
    ? (() => {
        const arr = new Array(24).fill(0)
        const rows = visibleUsageStats.filter((s) => category === 'all' || appCategory({ packageName: s.packageName, name: nameOf(s.packageName) }) === category)
        rows.forEach((s) => {
          if (!Array.isArray(s.buckets) || s.buckets.length !== 12) return
          s.buckets.forEach((sec, bi) => {
            const half = Math.round(sec / 2)
            arr[bi * 2] += half
            arr[bi * 2 + 1] += sec - half
          })
        })
        return arr
      })()
    : (() => {
        const arr = new Array(24).fill(0)
        const ids = new Set(
          category === 'all'
            ? monitoredApps.map((a) => a.id)
            : monitoredApps.filter((a) => appCategory(a) === category).map((a) => a.id),
        )
        usageLogs.forEach((l) => {
          if (ids.has(l.appId) && l.hour >= 0 && l.hour < 24) arr[l.hour] += l.seconds
        })
        return arr
      })()
  const categoryTotals = statsActive
    ? CATEGORY_ORDER.map((cat) => ({
        cat,
        seconds: visibleUsageStats.filter((s) => appCategory({ packageName: s.packageName, name: nameOf(s.packageName) }) === cat).reduce((sum, s) => sum + s.seconds, 0),
      }))
    : CATEGORY_ORDER.map((cat) => ({
        cat,
        seconds: monitoredApps.filter((a) => appCategory(a) === cat).reduce((s, a) => s + a.usedSeconds, 0),
      }))

  const requestDisable = (a: MonitoredApp) => setCooldown({ appName: a.name, action: () => setLimitEnabled(a.id, false) })
  const requestDelete = (a: MonitoredApp) => {
    if (!a.limitEnabled) removeMonitoredApp(a.id)
    else setCooldown({ appName: a.name, action: () => removeMonitoredApp(a.id) })
  }
  const openSheet = (a: MonitoredApp) => {
    setSheetApp(a)
    setLimitInput(String(a.dailyLimitMinutes))
  }
  const openSheetForPackage = (pkg: string) => {
    const existing = monitoredApps.find((a) => a.packageName === pkg)
    if (existing) {
      openSheet(existing)
      return
    }
    const info = installedApps.find((a) => a.packageName === pkg)
    const stat = usageStats.find((s) => s.packageName === pkg)
    setSheetApp({
      id: '',
      name: info?.name ?? pkg,
      packageName: pkg,
      iconUrl: info?.iconUrl,
      dailyLimitMinutes: 60,
      usedSeconds: stat?.seconds ?? 0,
      limitEnabled: true,
      timing: false,
    })
    setLimitInput('60')
  }
  const targetLimit = Math.max(1, Math.round(Number(limitInput) || 0))
  const isRaise = !!sheetApp && !!sheetApp.id && targetLimit > sheetApp.dailyLimitMinutes

  const saveBaseLimit = () => {
    if (!sheetApp || !limitInput.trim()) return
    const doSave = () => {
      if (sheetApp.id) {
        setDailyLimit(sheetApp.id, targetLimit)
      } else {
        addMonitoredApp(sheetApp.name, sheetApp.packageName, targetLimit, sheetApp.iconUrl)
      }
      setSheetApp(null)
    }
    if (isRaise) {
      setSheetApp(null)
      setCooldown({ appName: sheetApp.name, action: doSave })
    } else {
      doSave()
    }
  }

  const addBonus = (minutes: number, cost: number) => {
    if (!sheetApp || !sheetApp.id) return
    if (coins < cost) return
    if (spendCoins(cost)) {
      grantTodayBonusById(sheetApp.id, minutes)
      showEncouragement({ text: `今日已延长 ${minutes} 分钟，消耗 ${cost} 金币`, source: '临时加时', kind: 'quote' })
    }
  }

  const openAddSheet = async () => {
    setAdding(true)
    setSearchQuery('')
    setAddDuration(30)
    if (native && perms?.usageAccess) {
      setInstalledLoading(true)
      try {
        setInstalledApps(await getInstalledApps())
      } catch {
        setInstalledApps([])
      } finally {
        setInstalledLoading(false)
      }
    }
  }

  const addFromList = (app: InstalledApp) => {
    addMonitoredApp(app.name, app.packageName, addDuration, app.iconUrl)
    setAdding(false)
    setSearchQuery('')
  }

  const toggleBlockFlag = (feature: string, v: boolean) => {
    setBlockFlag(feature, v)
    if (v && native && perms && !perms.accessibility) setA11yDialog(true)
  }

  const toggleExpand = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const statsRows = statsActive
    ? visibleUsageStats
        .filter((s) => s.seconds > 0)
        .sort((a, b) => b.seconds - a.seconds)
        .map((s) => ({
          packageName: s.packageName,
          name: nameOf(s.packageName),
          iconUrl: installedApps.find((a) => a.packageName === s.packageName)?.iconUrl,
          seconds: s.seconds,
        }))
    : [...monitoredApps]
        .sort((a, b) => b.usedSeconds - a.usedSeconds)
        .map((a) => ({ packageName: a.packageName, name: a.name, iconUrl: a.iconUrl, seconds: a.usedSeconds }))
  const visibleRows = hideZero ? statsRows.filter((r) => r.seconds > 0) : statsRows
  const fallbackApps = !(native && perms?.usageAccess && installedApps.length > 0)
  const selectableApps: InstalledApp[] = fallbackApps ? COMMON_APPS : installedApps
  const filteredSelectable = selectableApps.filter((a) => {
    const q = searchQuery.trim().toLowerCase()
    return !q || a.name.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q)
  })

  return (
    <div className="page">
      <header className="page-header">
        <button className="back-btn" onClick={onBack} aria-label="返回"><ArrowLeft size={20} strokeWidth={1.75} /></button>
        <h1 className="page-title">应用监控</h1>
        {tab === 'limits' && (
          <button onClick={openAddSheet} aria-label="添加" style={{ width: 40, height: 40, borderRadius: '50%', background: '#C2E7FF', color: '#001D35', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Plus size={20} strokeWidth={1.75} />
          </button>
        )}
      </header>

      <div className="page-body no-scroll" style={{ paddingBottom: 96 }}>
        {/* 原生引擎状态指示条 */}
        {native &&
          (nativeStatus.error ? (
            <div style={{ background: '#FCE8E6', borderRadius: 16, padding: '12px 16px', display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
              <ShieldAlert size={18} strokeWidth={1.75} style={{ color: '#B3261E', flexShrink: 0, marginTop: 1 }} />
              <div className="min-w-0 flex-1">
                <p className="t-label" style={{ color: '#B3261E', fontWeight: 600 }}>原生引擎连接失败</p>
                <p className="t-small" style={{ color: '#B3261E', wordBreak: 'break-word' }}>{nativeStatus.error}</p>
              </div>
            </div>
          ) : nativeStatus.connected ? (
            <div style={{ background: '#E6F4EA', borderRadius: 16, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#34A853', flexShrink: 0 }} />
              <span className="t-label" style={{ color: '#137333' }}>守护服务已连接 · 已同步 {nativeStatus.syncedCount} 条限额规则</span>
            </div>
          ) : (
            <div style={{ background: 'var(--surface)', borderRadius: 16, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#9AA0A6', flexShrink: 0 }} />
              <span className="t-label" style={{ color: '#5F6368' }}>正在连接守护服务…</span>
            </div>
          ))}

        {/* ---------------- stats ---------------- */}
        {tab === 'stats' && (
          <div className="flex flex-col gap-4 pt-2">
            {/* filter bar */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2" style={{ background: 'var(--surface-high)', border: '1px solid var(--border)', borderRadius: 9999, height: 36, padding: '0 12px', flexShrink: 0 }}>
                <BarChart2 size={15} strokeWidth={1.75} style={{ color: '#5F6368' }} />
                <span className="t-label" style={{ color: 'var(--text)' }}>{dayLabel}</span>
              </div>
              <button
                onClick={() => setCategory((c) => CATEGORY_CYCLE[(CATEGORY_CYCLE.indexOf(c) + 1) % CATEGORY_CYCLE.length])}
                style={{ display: 'flex', alignItems: 'center', gap: 4, height: 36, padding: '0 12px', background: 'var(--surface-high)', border: '1px solid var(--border)', borderRadius: 9999, color: 'var(--text)', fontSize: 'var(--fs-label)', flexShrink: 0 }}
              >
                {categoryLabel} <ChevronDown size={15} strokeWidth={1.75} style={{ color: '#5F6368' }} />
              </button>
            </div>

            {/* overview card */}
            <div className="card" style={{ background: 'var(--surface-high)', borderRadius: 24, padding: 18 }}>
              <div className="flex justify-end">
                <div className="flex items-center rounded-xl p-0.5" style={{ background: 'var(--surface)' }}>
                  <button onClick={() => setChartMode('bar')} style={{ width: 34, height: 30, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', background: chartMode === 'bar' ? '#D3E3FD' : 'transparent', color: chartMode === 'bar' ? '#0B57D0' : '#5F6368' }}>
                    <BarChart2 size={17} strokeWidth={1.75} />
                  </button>
                  <button onClick={() => setChartMode('curve')} style={{ width: 34, height: 30, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', background: chartMode === 'curve' ? '#D3E3FD' : 'transparent', color: chartMode === 'curve' ? '#0B57D0' : '#5F6368' }}>
                    <TrendingUp size={17} strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              <div style={{ marginTop: 8, height: 160 }}>
                <StatsChart data={chartData} mode={chartMode} />
              </div>

              <div className="grid grid-cols-4" style={{ gap: 8 }}>
                {CATEGORY_ORDER.map((cat) => {
                  const meta = CATEGORY_META[cat]
                  const sec = categoryTotals.find((c) => c.cat === cat)?.seconds ?? 0
                  return (
                    <div key={cat} className="flex items-start gap-1.5">
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: meta.legendColor, flexShrink: 0, marginTop: 3 }} />
                      <div className="min-w-0">
                        <p className="t-small" style={{ color: '#5F6368', lineHeight: 1.2 }}>{meta.label}</p>
                        <p className="tabular" style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', lineHeight: 1.3 }}>{fmtTotal(sec)}</p>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="flex items-center justify-between" style={{ borderTop: '1px solid #E8EAED', paddingTop: 12, marginTop: 12 }}>
                <button onClick={() => setHideZero((v) => !v)} style={{ width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5F6368' }}>
                  {hideZero ? <EyeOff size={18} strokeWidth={1.75} /> : <Eye size={18} strokeWidth={1.75} />}
                </button>
                <button onClick={() => setTab('limits')} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span className="t-label" style={{ color: '#5F6368' }}>总使用量：</span>
                  <span className="tabular" style={{ fontSize: 14, fontWeight: 700, color: '#0B57D0' }}>{fmtTotal(totalUsed)} →</span>
                </button>
              </div>
            </div>

            {/* ranking（点击行滑出设置/修改每日限额抽屉） */}
            <div className="flex flex-col">
              {visibleRows.map((r) => {
                const pct = totalUsed > 0 ? (r.seconds / totalUsed) * 100 : 0
                return (
                  <div key={r.packageName} onClick={() => openSheetForPackage(r.packageName)} role="button" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 4px', cursor: 'pointer' }}>
                    <AppAvatar app={{ name: r.name, packageName: r.packageName, iconUrl: r.iconUrl }} size={42} />
                    <div className="min-w-0 flex-1">
                      <span style={{ fontSize: 15, fontWeight: 500, color: 'var(--text)' }}>{r.name}</span>
                      <div style={{ height: 4, borderRadius: 2, background: 'var(--surface)', marginTop: 6, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: '#0B57D0', borderRadius: 2 }} />
                      </div>
                    </div>
                    <div className="text-right" style={{ flexShrink: 0 }}>
                      <p className="tabular" style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)', lineHeight: 1.3 }}>{fmtTotal(r.seconds)}</p>
                      <p className="tabular" style={{ fontSize: 12, color: '#5F6368', lineHeight: 1.4 }}>{pct.toFixed(1)}%</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ---------------- limits ---------------- */}
        {tab === 'limits' && (
          <div className="flex flex-col pt-2">
            {monitoredApps.map((a) => {
              const liveUsed = usageStats.find((s) => s.packageName === a.packageName)?.seconds ?? a.usedSeconds
              const remaining = effectiveLimitMinutes(a) * 60 - liveUsed
              const remainingMin = Math.max(0, Math.round(remaining / 60))
              return (
                <div key={a.id} onClick={() => openSheet(a)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0', minHeight: 72, cursor: 'pointer' }}>
                  <AppAvatar app={a} size={40} />
                  <div className="min-w-0 flex-1">
                    <span className="t-card" style={{ color: 'var(--text)' }}>{a.name}</span>
                    <p className="t-label tabular" style={{ color: a.timing ? '#0B57D0' : '#5F6368', marginTop: 2 }}>
                      {a.timing ? `计时中 · ${fmtMMSS(remaining)}` : `剩余 ${remainingMin} 分钟`}
                    </p>
                  </div>
                  {!native && (
                    <button
                      onClick={(e) => { e.stopPropagation(); setTiming(a.id, !a.timing) }}
                      aria-label="计时"
                      style={{ width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: a.timing ? '#0B57D0' : '#5F6368' }}
                    >
                      <Hourglass size={18} strokeWidth={1.75} />
                    </button>
                  )}
                  <div onClick={(e) => e.stopPropagation()}>
                    <Switch on={a.limitEnabled} onChange={(v) => (v ? setLimitEnabled(a.id, true) : requestDisable(a))} />
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* ---------------- blocks ---------------- */}
        {tab === 'blocks' && (
          <div className="flex flex-col pt-2">
            {SUPPORTED_BLOCK_APPS.map((app) => {
              const open = expanded.has(app.packageName)
              const enabledCount = app.rules.filter((r) => blockFlags[r.feature]).length
              const info = installedApps.find((a) => a.packageName === app.packageName)
              const appName = info?.name ?? app.name
              return (
                <div key={app.packageName}>
                  <button onClick={() => toggleExpand(app.packageName)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0', textAlign: 'left' }}>
                    <AppAvatar app={{ name: appName, packageName: app.packageName, iconUrl: info?.iconUrl }} size={40} />
                    <div className="min-w-0 flex-1">
                      <span className="t-body" style={{ color: 'var(--text)' }}>{appName}</span>
                      <p className="t-label" style={{ color: '#5F6368', marginTop: 2 }}>{enabledCount > 0 ? `已开启 ${enabledCount} 项屏蔽规则` : '未开启屏蔽规则'}</p>
                    </div>
                    <ChevronDown size={18} strokeWidth={1.75} style={{ color: '#5F6368', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                  </button>
                  {open && (
                    <div className="flex flex-col" style={{ padding: '0 0 6px 52px' }}>
                      {app.rules.map((r) => (
                        <div key={r.feature} className="flex items-center justify-between" style={{ padding: '12px 0' }}>
                          <span className="t-body" style={{ color: 'var(--text)' }}>{r.label}</span>
                          <Switch on={!!blockFlags[r.feature]} onChange={(v) => toggleBlockFlag(r.feature, v)} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* bottom 3-tab switch */}
      <nav className="bottom-nav" style={{ height: 72, position: 'absolute', bottom: 0, left: 0, right: 0 }}>
        {TABS.map((t) => (
          <button key={t.id} className={`nav-item ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            <span className="nav-pill"><t.icon size={18} strokeWidth={1.75} /></span>
            <span className="nav-label">{t.label}</span>
          </button>
        ))}
      </nav>

      {/* 设置/修改每日限额底部抽屉 */}
      <BottomSheet open={!!sheetApp} onClose={() => setSheetApp(null)}>
        {sheetApp && (
          <div className="flex flex-col">
            <div className="flex items-center gap-3" style={{ marginBottom: 12 }}>
              <AppAvatar app={sheetApp} size={56} />
              <div className="flex-1">
                <p className="t-h1" style={{ color: 'var(--text)' }}>{sheetApp.name}</p>
                <p className="t-small" style={{ color: '#5F6368' }}>{sheetApp.packageName}</p>
              </div>
            </div>
            <p className="t-label" style={{ color: '#5F6368', marginBottom: 8 }}>修改每日基础限额</p>

            <div className="flex flex-wrap gap-2" style={{ marginBottom: 10 }}>
              {[15, 30, 45, 60, 90].map((m) => (
                <button
                  key={m}
                  onClick={() => setLimitInput(String(m))}
                  className="t-label"
                  style={{ padding: '7px 14px', borderRadius: 9999, background: limitInput === String(m) ? '#D3E3FD' : 'var(--surface)', color: limitInput === String(m) ? '#0B57D0' : 'var(--text)', fontWeight: limitInput === String(m) ? 600 : 400 }}
                >
                  {m}分钟
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2" style={{ marginBottom: 8 }}>
              <input
                className="capsule-input"
                style={{ height: 44, flex: 1, minWidth: 0 }}
                placeholder="输入分钟数"
                value={limitInput}
                inputMode="numeric"
                onChange={(e) => setLimitInput(e.target.value.replace(/\D/g, ''))}
              />
              <button
                onClick={saveBaseLimit}
                className="t-label"
                style={{ padding: '0 18px', height: 44, borderRadius: 22, fontWeight: 600, whiteSpace: 'nowrap', background: '#0B57D0', color: 'var(--canvas)' }}
              >
                保存基础限额
              </button>
            </div>
            {isRaise && (
              <p className="t-small" style={{ color: '#8D5B00', marginBottom: 10 }}>调高基础限额需经过 180 秒冷静期确认</p>
            )}

            {sheetApp.id ? (
              <div className="flex flex-col" style={{ borderTop: '1px solid var(--border)', paddingTop: 12, marginTop: 4 }}>
                <p className="t-label" style={{ color: '#5F6368', marginBottom: 2 }}>今日临时加时（仅今日有效）</p>
                <p className="t-small" style={{ color: '#9AA0A6', marginBottom: 10 }}>不改动每日基础限额，次日自动失效</p>
                <div className="flex gap-2" style={{ marginBottom: 12 }}>
                  <button
                    className="chip flex-1"
                    disabled={coins < 30}
                    style={{ opacity: coins < 30 ? 0.4 : 1, background: coins >= 30 ? 'var(--primary)' : 'var(--surface)', color: coins >= 30 ? 'var(--primary-ink)' : 'var(--text3)' }}
                    onClick={() => addBonus(15, 30)}
                  >
                    +15 分钟 · 30 金币
                  </button>
                  <button
                    className="chip flex-1"
                    disabled={coins < 60}
                    style={{ opacity: coins < 60 ? 0.4 : 1, background: coins >= 60 ? 'var(--primary)' : 'var(--surface)', color: coins >= 60 ? 'var(--primary-ink)' : 'var(--text3)' }}
                    onClick={() => addBonus(30, 60)}
                  >
                    +30 分钟 · 60 金币
                  </button>
                </div>
              </div>
            ) : null}

            {sheetApp.id ? (
              <>
                <SheetItem icon={Eye} label="预览超限拦截效果" onClick={() => { onShowBlock(sheetApp); setSheetApp(null) }} />
                <SheetItem icon={Trash2} label="删除此限制" danger onClick={() => { requestDelete(sheetApp); setSheetApp(null) }} />
              </>
            ) : null}
          </div>
        )}
      </BottomSheet>

      {/* 添加应用定时器底部抽屉（仅搜索 + 时长快选 + 应用列表） */}
      <BottomSheet open={adding} onClose={() => setAdding(false)}>
        <p className="t-h1" style={{ color: 'var(--text)', marginBottom: 4 }}>添加应用定时器</p>
        <p className="t-small" style={{ color: '#5F6368', marginBottom: 12 }}>选择每日使用限额</p>

        <div className="flex gap-2" style={{ marginBottom: 12 }}>
          {[15, 30, 45, 60].map((m) => (
            <button
              key={m}
              onClick={() => setAddDuration(m)}
              className="t-label"
              style={{ padding: '8px 16px', borderRadius: 9999, background: addDuration === m ? '#D3E3FD' : 'var(--surface)', color: addDuration === m ? '#0B57D0' : 'var(--text)', fontWeight: addDuration === m ? 600 : 400 }}
            >
              {m}分钟
            </button>
          ))}
        </div>

        <input className="capsule-input" style={{ height: 40, marginBottom: 8 }} placeholder="搜索应用" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />

        {native && fallbackApps && (
          <p className="t-small" style={{ color: '#8D5B00', marginBottom: 6 }}>未授权使用情况访问或未读取到应用，展示内置常用应用</p>
        )}

        <div className="no-scroll flex flex-col" style={{ maxHeight: 260, overflowY: 'auto' }}>
          {installedLoading ? (
            <p className="t-label" style={{ color: '#5F6368', padding: '12px 0' }}>正在加载已安装应用…</p>
          ) : filteredSelectable.length === 0 ? (
            <p className="t-label" style={{ color: '#5F6368', padding: '12px 0' }}>未找到匹配应用</p>
          ) : (
            filteredSelectable.map((app) => (
              <button key={app.packageName} onClick={() => addFromList(app)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 4px', cursor: 'pointer', borderBottom: '1px solid var(--surface)', textAlign: 'left', width: '100%' }}>
                <AppAvatar app={app} size={40} />
                <div className="flex-1 min-w-0">
                  <span className="t-body" style={{ color: 'var(--text)' }}>{app.name}</span>
                  <p className="t-small" style={{ color: '#5F6368' }}>{app.packageName}</p>
                </div>
                <Plus size={18} strokeWidth={1.75} style={{ color: '#5F6368' }} />
              </button>
            ))
          )}
        </div>
      </BottomSheet>

      {a11yDialog && <A11yDialog onClose={() => setA11yDialog(false)} />}

      {cooldown && (
        <CooldownGate
          appName={cooldown.appName}
          onConfirm={() => { cooldown.action(); setCooldown(null) }}
          onCancel={() => setCooldown(null)}
        />
      )}
    </div>
  )
}
