import React, { Component, useEffect, useRef, useState } from 'react'
import { ArrowLeft, CalendarDays, Menu, PenLine, Settings, ShieldAlert, TrendingUp } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useApp, SUPPORTED_BLOCK_APPS, effectiveLimitMinutes } from './store'
import { checkAllPermissions, isNative, startMonitoring, syncBlockingRules, consumePendingAdjustments } from './nativeMonitor'
import type { BlockingRule, NativePermissionStatus } from './nativeMonitor'
import { QUOTE_LIBRARY } from './data'
import { HomePage } from './pages/HomePage'
import { NotesPage } from './pages/NotesPage'
import { GrowthPage } from './pages/GrowthPage'
import { SettingsPage } from './pages/SettingsPage'
import { StudyPage } from './pages/StudyPage'
import { TodosPage } from './pages/TodosPage'
import { BankPage } from './pages/BankPage'
import { MenuGrid } from './pages/MenuGrid'
import { DiaryPage, QuotesPage, MemosPage, BoredomPage, FinancePage } from './pages/ModulePages'
import { MonitorPage, BlockOverlay } from './pages/MonitorPage'
import { SetupWizard } from './components/SetupWizard'
import { HabitsPage } from './pages/HabitsPage'
import { SchedulePage } from './pages/SchedulePage'
import { CalendarPage } from './pages/CalendarPage'
import { StyleLabPage } from './pages/StyleLabPage'
import type { Msg } from './pages/ChatPage'
import type { MonitoredApp } from './types'
import { FireLayer } from './views/FireLayer'
import { EncouragementBar } from './views/EncouragementBar'
import { TaskDoneToast } from './views/TaskDoneToast'
import { BottomHint } from './views/BottomHint'

type PageId = 'today' | 'note' | 'growth' | 'settings'
type OverlayId = 'study' | 'todos' | 'diary' | 'quotes' | 'memos' | 'boredom' | 'finance' | 'bank' | 'monitor' | 'habits' | 'schedule' | 'calendar' | 'styleLab'

const TABS: { id: PageId; label: string; icon: LucideIcon }[] = [
  { id: 'today', label: '今日', icon: CalendarDays },
  { id: 'note', label: '速记', icon: PenLine },
  { id: 'growth', label: '复利成长', icon: TrendingUp },
  { id: 'settings', label: '设置', icon: Settings },
]

class OverlayErrorBoundary extends Component<{ onExit: () => void; children: React.ReactNode }, { error: Error | null }> {
  constructor(props: { onExit: () => void; children: React.ReactNode }) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ position: 'fixed', inset: 0, zIndex: 90, background: '#FFFFFF', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 12px', borderBottom: '1px solid #F1F3F4' }}>
            <button onClick={this.props.onExit} aria-label="返回" style={{ width: 40, height: 40, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1F1F1F' }}>
              <ArrowLeft size={20} strokeWidth={1.75} />
            </button>
            <span style={{ fontSize: 'var(--fs-card)', color: '#1F1F1F', fontWeight: 500 }}>出错了</span>
          </div>
          <div className="page-body no-scroll" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, flex: 1 }}>
            <p className="t-card" style={{ color: '#1F1F1F', textAlign: 'center' }}>页面渲染遇到问题</p>
            <p className="t-small" style={{ color: '#5F6368', textAlign: 'center', wordBreak: 'break-word' }}>{this.state.error.message || String(this.state.error)}</p>
            <button onClick={this.props.onExit} style={{ height: 48, padding: '0 24px', borderRadius: 24, background: '#0B57D0', color: '#FFFFFF', fontWeight: 600 }}>返回首页</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  const { settings, monitoredApps, blockFlags, coins, spendCoins, extendDailyLimitByPackage, rolloverStreaks, setNativeStatus, rescheduleReminders } = useApp()
  const [page, setPage] = useState<PageId>('today')
  const [overlay, setOverlay] = useState<OverlayId | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [blockedApp, setBlockedApp] = useState<MonitoredApp | null>(null)
  const [settled, setSettled] = useState(false)
  const [setupPerms, setSetupPerms] = useState<NativePermissionStatus | null>(null)
  const [setupDismissed, setSetupDismissed] = useState(false)
  const [quoteFocusId, setQuoteFocusId] = useState<string | null>(null)
  const [chatMessages, setChatMessages] = useState<Msg[]>([])

  // 原生环境：冷启动即自动激活后台守护，monitoredApps 变化时同步限额 + 应用内阻止规则
  const quoteRef = useRef(QUOTE_LIBRARY[Math.floor(Math.random() * QUOTE_LIBRARY.length)]?.text ?? '你在每一个有意识的决定中变得更加有意图。')
  useEffect(() => {
    if (!isNative() || !settled) return
    const supportedPkgs = new Set(SUPPORTED_BLOCK_APPS.map((a) => a.packageName))
    const rules: BlockingRule[] = SUPPORTED_BLOCK_APPS.map((app) => {
      const monitored = monitoredApps.find((a) => a.packageName === app.packageName)
      return {
        packageName: app.packageName,
        name: app.name,
        limitSeconds: monitored ? effectiveLimitMinutes(monitored) * 60 : 0,
        limitEnabled: monitored ? monitored.limitEnabled : false,
        blocks: Object.fromEntries(app.rules.map((r) => [r.feature, !!blockFlags[r.feature]])),
      }
    })
    monitoredApps.forEach((a) => {
      if (!supportedPkgs.has(a.packageName)) {
        rules.push({
          packageName: a.packageName,
          name: a.name,
          limitSeconds: effectiveLimitMinutes(a) * 60,
          limitEnabled: a.limitEnabled,
          blocks: {},
        })
      }
    })
    const enabledCount = monitoredApps.filter((a) => a.limitEnabled).length
    const run = async () => {
      try {
        await startMonitoring(rules, quoteRef.current, coins)
        await syncBlockingRules(rules, quoteRef.current, coins)
        setNativeStatus({ connected: true, error: null, syncedCount: enabledCount })
      } catch (e) {
        setNativeStatus({ connected: false, error: e instanceof Error ? e.message : String(e), syncedCount: enabledCount })
      }
    }
    run()
  }, [monitoredApps, blockFlags, coins, settled, setNativeStatus])

  // 冷启动 + 恢复前台：同步原生拦截页发生的金币续时
  const spendCoinsRef = useRef(spendCoins)
  const extendRef = useRef(extendDailyLimitByPackage)
  useEffect(() => {
    spendCoinsRef.current = spendCoins
    extendRef.current = extendDailyLimitByPackage
  })

  useEffect(() => {
    if (!isNative()) return
    const apply = async () => {
      try {
        const adjustments = await consumePendingAdjustments()
        for (const adj of adjustments) {
          if (adj.spentCoins > 0 && !spendCoinsRef.current(adj.spentCoins)) continue
          if (adj.addedMinutes > 0) extendRef.current(adj.packageName, adj.addedMinutes)
        }
      } catch {
        /* ignore */
      } finally {
        setSettled(true)
      }
    }
    apply()
    const onVis = () => { if (document.visibilityState === 'visible') apply() }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  // 连胜断签：冷启动 + 切回前台时检查并归零断签的连胜
  useEffect(() => {
    rolloverStreaks()
    const onVis = () => { if (document.visibilityState === 'visible') rolloverStreaks() }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [rolloverStreaks])

  // 任务提醒：启动 + 切回前台时重新排上还没到时间、未取消的提醒
  useEffect(() => {
    rescheduleReminders()
    const onVis = () => { if (document.visibilityState === 'visible') rescheduleReminders() }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [rescheduleReminders])

  // 首次启动引导：原生环境冷启动即检测权限，未完成则弹出设置向导
  useEffect(() => {
    if (!isNative()) return
    let cancelled = false
    const check = async () => {
      try {
        const p = await checkAllPermissions()
        if (!cancelled) setSetupPerms(p)
      } catch {
        /* ignore */
      }
    }
    check()
    const onVis = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  const setupIncomplete = !!setupPerms && !(setupPerms.usageAccess && setupPerms.overlay && setupPerms.accessibility && setupPerms.batteryOptimization)
  const showSetupOnboarding = !setupDismissed && setupIncomplete

  // 系统返回键 / 侧滑手势：优先逐层关闭浮层，而不是卡死或直接退出
  useEffect(() => {
    const handleBack = () => {
      if (blockedApp) {
        setBlockedApp(null)
        return
      }
      if (menuOpen) {
        setMenuOpen(false)
        return
      }
      if (overlay) {
        setOverlay(null)
        return
      }
    }
    document.addEventListener('backbutton', handleBack as EventListener)
    window.addEventListener('popstate', handleBack)
    return () => {
      document.removeEventListener('backbutton', handleBack as EventListener)
      window.removeEventListener('popstate', handleBack)
    }
  }, [blockedApp, menuOpen, overlay])

  const navigate = (target: string, focusId?: string) => {
    setMenuOpen(false)
    if (target === 'quotes') setQuoteFocusId(focusId ?? null)
    if (target === 'study' || target === 'todos' || target === 'diary' || target === 'quotes' || target === 'memos' || target === 'boredom' || target === 'finance' || target === 'bank' || target === 'monitor' || target === 'habits' || target === 'schedule' || target === 'calendar' || target === 'styleLab') {
      setOverlay(target)
    } else if (target === 'growth' || target === 'settings' || target === 'note') {
      setOverlay(null)
      setPage(target)
    } else {
      setOverlay(null)
      setPage('today')
    }
  }

  return (
    <div className="app-root">
      {settings.wallpaper && (
        <div style={{ position: 'absolute', inset: 0, zIndex: -2 }}>
          <img src={settings.wallpaper} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <div style={{ position: 'absolute', inset: 0, background: 'var(--canvas)', opacity: 0.6 }} />
        </div>
      )}

      {/* main tab content */}
      {page === 'today' && <HomePage onNavigate={navigate} chatMessages={chatMessages} setChatMessages={setChatMessages} />}
      {page === 'note' && <NotesPage onBack={() => setPage('today')} />}
      {page === 'growth' && <GrowthPage onBack={() => setPage('today')} />}
      {page === 'settings' && <SettingsPage onBack={() => setPage('today')} onOpenStyleLab={() => setOverlay('styleLab')} />}

      {/* bottom nav */}
      {!overlay && !menuOpen && (
        <nav className="bottom-nav">
          {TABS.map((t) => (
            <button key={t.id} className={`nav-item ${page === t.id ? 'active' : ''}`} onClick={() => setPage(t.id)} data-fire-target={t.id === 'growth' ? 'growth' : undefined}>
              <span className="nav-pill"><t.icon size={18} strokeWidth={1.75} /></span>
              <span className="nav-label">{t.label}</span>
            </button>
          ))}
        </nav>
      )}

      {/* top-right menu button (home only) */}
      {!overlay && !menuOpen && page === 'today' && (
        <div
          style={{
            position: 'absolute',
            top: 12,
            right: 16,
            width: 42,
            height: 42,
            borderRadius: '50%',
            padding: 2.5,
            background: 'conic-gradient(#4285F4, #EA4335, #FBBC05, #34A853, #4285F4)',
            zIndex: 40,
          }}
        >
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="菜单"
            style={{ width: '100%', height: '100%', borderRadius: '50%', background: '#1F1F1F', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF' }}
          >
            <Menu size={20} strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* full-screen menu */}
      {menuOpen && <MenuGrid onNavigate={navigate} onClose={() => setMenuOpen(false)} />}

      {/* full-screen overlay pages */}
      {overlay && (
        <OverlayErrorBoundary onExit={() => { setOverlay(null); setPage('today') }}>
          <div className="overlay-shell">
            {overlay === 'study' && <StudyPage onBack={() => setOverlay(null)} />}
            {overlay === 'todos' && <TodosPage onBack={() => setOverlay(null)} />}
            {overlay === 'diary' && <DiaryPage onBack={() => setOverlay(null)} />}
            {overlay === 'quotes' && <QuotesPage onBack={() => setOverlay(null)} initialId={quoteFocusId ?? undefined} />}
            {overlay === 'memos' && <MemosPage onBack={() => setOverlay(null)} />}
            {overlay === 'boredom' && <BoredomPage onBack={() => setOverlay(null)} />}
            {overlay === 'finance' && <FinancePage onBack={() => setOverlay(null)} />}
            {overlay === 'bank' && <BankPage onBack={() => setOverlay(null)} />}
            {overlay === 'monitor' && <MonitorPage onBack={() => setOverlay(null)} onShowBlock={(app) => setBlockedApp(app)} />}
            {overlay === 'habits' && <HabitsPage onBack={() => setOverlay(null)} />}
            {overlay === 'schedule' && <SchedulePage onBack={() => setOverlay(null)} />}
            {overlay === 'calendar' && <CalendarPage onBack={() => setOverlay(null)} onNavigate={navigate} />}
            {overlay === 'styleLab' && <StyleLabPage onBack={() => setOverlay(null)} />}
          </div>
        </OverlayErrorBoundary>
      )}

      {blockedApp && (
        <BlockOverlay
          app={blockedApp}
          onClose={() => setBlockedApp(null)}
        />
      )}

      {/* 首次启动权限引导 */}
      {showSetupOnboarding && setupPerms && (
        <div className="rise-in" style={{ position: 'fixed', inset: 0, zIndex: 95, background: 'var(--canvas)', display: 'flex', flexDirection: 'column' }}>
          <div className="page-body no-scroll" style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: 24, paddingTop: 48 }}>
            <div className="flex flex-col items-center gap-3" style={{ textAlign: 'center' }}>
              <span style={{ width: 64, height: 64, borderRadius: 20, background: '#D3E3FD', color: '#0B57D0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ShieldAlert size={30} strokeWidth={1.75} />
              </span>
              <h1 className="t-h1" style={{ color: 'var(--text)' }}>完成 Anchor 设置</h1>
              <p className="t-body" style={{ color: 'var(--text2)' }}>开启以下权限后，守护才能精准统计并拦截超限应用。</p>
            </div>
            <SetupWizard perms={setupPerms} />
            <button className="t-card" onClick={() => setSetupDismissed(true)} style={{ width: '100%', height: 48, borderRadius: 24, background: '#0B57D0', color: 'var(--canvas)', fontWeight: 600 }}>
              进入 Anchor
            </button>
          </div>
        </div>
      )}

      <FireLayer />
      <EncouragementBar />
      <TaskDoneToast />
      <BottomHint />
    </div>
  )
}
