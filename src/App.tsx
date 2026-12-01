import React, { Component, useEffect, useRef, useState } from 'react'
import { ArrowLeft, CalendarDays, Menu, PenLine, Settings, TrendingUp } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useApp, SUPPORTED_BLOCK_APPS, effectiveLimitMinutes } from './store'
import { isNative, startMonitoring, syncBlockingRules, consumePendingAdjustments } from './nativeMonitor'
import type { BlockingRule } from './nativeMonitor'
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
import { HabitsPage } from './pages/HabitsPage'
import { SchedulePage } from './pages/SchedulePage'
import type { MonitoredApp } from './types'
import { FireLayer } from './views/FireLayer'
import { EncouragementBar } from './views/EncouragementBar'

type PageId = 'today' | 'note' | 'growth' | 'settings'
type OverlayId = 'study' | 'todos' | 'diary' | 'quotes' | 'memos' | 'boredom' | 'finance' | 'bank' | 'monitor' | 'habits' | 'schedule'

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
  const { settings, monitoredApps, blockFlags, coins, spendCoins, extendDailyLimitByPackage, setNativeStatus } = useApp()
  const [page, setPage] = useState<PageId>('today')
  const [overlay, setOverlay] = useState<OverlayId | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [blockedApp, setBlockedApp] = useState<MonitoredApp | null>(null)

  // 原生环境：冷启动即自动激活后台守护，monitoredApps 变化时同步限额 + 应用内阻止规则
  const quoteRef = useRef(QUOTE_LIBRARY[Math.floor(Math.random() * QUOTE_LIBRARY.length)]?.text ?? '你在每一个有意识的决定中变得更加有意图。')
  useEffect(() => {
    if (!isNative()) return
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
  }, [monitoredApps, blockFlags, coins, setNativeStatus])

  // 冷启动 + 恢复前台：同步原生拦截页发生的金币续时
  useEffect(() => {
    if (!isNative()) return
    const apply = async () => {
      try {
        const adjustments = await consumePendingAdjustments()
        for (const adj of adjustments) {
          if (adj.spentCoins > 0 && !spendCoins(adj.spentCoins)) continue
          if (adj.addedMinutes > 0) extendDailyLimitByPackage(adj.packageName, adj.addedMinutes)
        }
      } catch {
        /* ignore */
      }
    }
    apply()
    const onVis = () => { if (document.visibilityState === 'visible') apply() }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coins])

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

  const navigate = (target: string) => {
    setMenuOpen(false)
    if (target === 'study' || target === 'todos' || target === 'diary' || target === 'quotes' || target === 'memos' || target === 'boredom' || target === 'finance' || target === 'bank' || target === 'monitor' || target === 'habits' || target === 'schedule') {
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
      {page === 'today' && <HomePage onNavigate={navigate} />}
      {page === 'note' && <NotesPage onBack={() => setPage('today')} />}
      {page === 'growth' && <GrowthPage onBack={() => setPage('today')} />}
      {page === 'settings' && <SettingsPage onBack={() => setPage('today')} />}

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
            {overlay === 'quotes' && <QuotesPage onBack={() => setOverlay(null)} />}
            {overlay === 'memos' && <MemosPage onBack={() => setOverlay(null)} />}
            {overlay === 'boredom' && <BoredomPage onBack={() => setOverlay(null)} />}
            {overlay === 'finance' && <FinancePage onBack={() => setOverlay(null)} />}
            {overlay === 'bank' && <BankPage onBack={() => setOverlay(null)} />}
            {overlay === 'monitor' && <MonitorPage onBack={() => setOverlay(null)} onShowBlock={(app) => setBlockedApp(app)} />}
            {overlay === 'habits' && <HabitsPage onBack={() => setOverlay(null)} />}
            {overlay === 'schedule' && <SchedulePage onBack={() => setOverlay(null)} />}
          </div>
        </OverlayErrorBoundary>
      )}

      {blockedApp && (
        <BlockOverlay
          app={blockedApp}
          onClose={() => setBlockedApp(null)}
        />
      )}

      <FireLayer />
      <EncouragementBar />
    </div>
  )
}
