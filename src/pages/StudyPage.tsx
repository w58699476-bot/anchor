import React, { useEffect, useRef, useState } from 'react'
import { AppWindow, Atom, BellRing, BookOpen, Brain, CreditCard, FileText, Layers, Library, MonitorPlay, NotebookPen, Scissors, Search, Shell } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { DockItem, TrackId } from '../types'
import { APP_LIBRARY, QUICK_SLICES } from '../data'
import { useApp } from '../store'
import { PageShell } from './shared'
import { AppAvatar } from '../components/AppAvatar'
import { getInstalledApps, launchApp, checkDndAccess, openDndSettings, setDnd } from '../nativeMonitor'
import type { InstalledApp } from '../nativeMonitor'

const APP_ICONS: Record<string, LucideIcon> = {
  book: BookOpen,
  layers: Layers,
  play: MonitorPlay,
  library: Library,
  brain: Brain,
  scissors: Scissors,
  shell: Shell,
  atom: Atom,
  card: CreditCard,
  pen: NotebookPen,
  file: FileText,
}

function AppGlyph({ glyph, size = 26 }: { glyph: string; size?: number }) {
  const Icon = APP_ICONS[glyph] ?? AppWindow
  return <Icon size={size} strokeWidth={1.75} />
}

const POMODORO = 25 * 60

function TimerRing({ seconds, mode, color, glow, paused }: { seconds: number; mode: 'flow' | 'pomodoro'; color: string; glow: string; paused: boolean }) {
  const R = 52
  const C = 2 * Math.PI * R
  const p = mode === 'flow' ? Math.min(1, seconds / 1500) : Math.max(0, seconds / POMODORO)
  const fmt = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = Math.floor(s % 60)
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  }
  return (
    <div className="breathe-ring" style={{ '--ring-glow': glow } as React.CSSProperties}>
      <svg width={132} height={132} viewBox="0 0 132 132">
        <circle cx={66} cy={66} r={R} fill="none" stroke="var(--border)" strokeWidth={7} />
        <circle cx={66} cy={66} r={R} fill="none" stroke={color} strokeWidth={7} strokeLinecap="round" strokeDasharray={`${p * C} ${C}`} transform="rotate(-90 66 66)" style={{ transition: 'stroke-dasharray 0.5s linear' }} />
        <text x={66} y={62} textAnchor="middle" fontSize="1.5rem" fontWeight={700} fill="var(--text)" className="tabular">{fmt(seconds)}</text>
        <text x={66} y={82} textAnchor="middle" fontSize="0.8125rem" fill="var(--text3)">{mode === 'flow' ? (paused ? '已暂停' : '心流计时') : paused ? '已暂停' : '番茄钟'}</text>
      </svg>
    </div>
  )
}

export function StudyPage({ onBack }: { onBack: () => void }) {
  const {
    tracks,
    studySubjects,
    addStudySubject,
    removeStudySubject,
    studyApps,
    addStudyApp,
    removeStudyApp,
    moveStudyApp,
    setInvestLevel,
    markStudied,
    absorbStudy,
    saveHarvest,
    pushFire,
    settings,
    updateSettings,
  } = useApp()

  const [selected, setSelected] = useState('')
  const [microIntent, setMicroIntent] = useState('')
  const [mode, setMode] = useState<'flow' | 'pomodoro'>('flow')
  const [phase, setPhase] = useState<'idle' | 'running' | 'paused'>('idle')
  const [tick, setTick] = useState(0)
  const [harvest, setHarvest] = useState(false)
  const [harvestNote, setHarvestNote] = useState('')
  const [editMode, setEditMode] = useState(false)
  const [adding, setAdding] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customUrl, setCustomUrl] = useState('')
  const [customGlyph, setCustomGlyph] = useState('app')
  const [subjectName, setSubjectName] = useState('')
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [pickerMode, setPickerMode] = useState<'installed' | 'custom'>('installed')
  const [dndPrompt, setDndPrompt] = useState(false)

  const startAtRef = useRef(0)
  const baseRef = useRef(0)

  const resolveTrack = (sel: string): TrackId =>
    sel === 'english' || sel === 'professional' || sel === 'finance' ? (sel as TrackId) : 'professional'

  const track = tracks[resolveTrack(selected)]
  const subjectLabel =
    selected === '' ? '不分科目' : selected === 'english' ? '英语' : selected === 'professional' ? '专业·AI' : studySubjects.find((c) => c.id === selected)?.name ?? '专业·AI'
  const subjectId = selected === '' || selected === 'english' || selected === 'professional' ? undefined : selected

  const liveElapsed = baseRef.current + (phase === 'running' ? (Date.now() - startAtRef.current) / 1000 : 0)
  const displaySeconds = mode === 'flow' ? liveElapsed : Math.max(0, POMODORO - liveElapsed)

  useEffect(() => {
    if (phase !== 'running') return
    const id = window.setInterval(() => setTick((t) => t + 1), 1000)
    return () => window.clearInterval(id)
  }, [phase])

  const enterDnd = async () => {
    const granted = await checkDndAccess()
    if (!granted) {
      setDndPrompt(true)
      return
    }
    setDnd(true)
  }

  const begin = () => {
    markStudied(resolveTrack(selected))
    if (settings.studyDnd && phase !== 'running') enterDnd()
    if (phase === 'paused') {
      startAtRef.current = Date.now()
      setPhase('running')
    } else if (phase !== 'running') {
      baseRef.current = 0
      startAtRef.current = Date.now()
      setPhase('running')
    }
  }
  const pause = () => {
    if (phase === 'running') {
      baseRef.current += (Date.now() - startAtRef.current) / 1000
      setPhase('paused')
    }
  }
  const end = (el: HTMLElement) => {
    let total = baseRef.current
    if (phase === 'running') total += (Date.now() - startAtRef.current) / 1000
    if (mode === 'pomodoro') total = Math.min(POMODORO, total)
    const minutes = Math.round(total / 60)
    const r = el.getBoundingClientRect()
    pushFire({ from: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, to: { x: window.innerWidth / 2, y: window.innerHeight / 2 }, color: track.color })
    if (settings.studyDnd) setDnd(false)
    absorbStudy(resolveTrack(selected), minutes)
    baseRef.current = 0
    startAtRef.current = 0
    setPhase('idle')
    setHarvest(true)
  }

  const launch = async (app: DockItem) => {
    begin()
    if (app.packageName) {
      const ok = await launchApp(app.packageName)
      if (ok) return
    }
    if (app.url) {
      try {
        window.location.href = app.url
      } catch {
        /* ignore */
      }
    }
  }

  const openInstalledPicker = async () => {
    setAdding(true)
    setPickerMode('installed')
    setSearchQuery('')
    try {
      setInstalledApps(await getInstalledApps())
    } catch {
      setInstalledApps([])
    }
  }

  const addInstalled = (app: InstalledApp) => {
    addStudyApp({ id: `pkg-${app.packageName}`, name: app.name, url: '', glyph: 'app', packageName: app.packageName })
    setAdding(false)
    setSearchQuery('')
  }

  const addCustom = () => {
    if (!customName.trim() || !customUrl.trim()) return
    const url = customUrl.includes('://') ? customUrl : `${customUrl}://`
    addStudyApp({ id: `s${Date.now()}`, name: customName.trim(), url, glyph: customGlyph })
    setCustomName('')
    setCustomUrl('')
    setAdding(false)
  }

  const LEVELS = [
    { label: '保底', x: 1.0 },
    { label: '标准', x: 1.5 },
    { label: '超额', x: 2.0 },
  ]

  return (
    <PageShell title="学习区" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2">
        {/* subject selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[{ id: '', label: '不分科目' }, { id: 'english', label: '英语' }, { id: 'professional', label: '专业·AI' }, ...studySubjects.map((c) => ({ id: c.id, label: c.name }))].map((o) => (
            <button
              key={o.id}
              className="chip"
              onClick={() => { setSelected(o.id); setPhase('idle'); baseRef.current = 0; startAtRef.current = 0; setHarvest(false) }}
              style={selected === o.id ? { background: 'var(--primary)', color: 'var(--primary-ink)' } : undefined}
            >
              {o.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="t-label" style={{ color: 'var(--text2)' }}>专注免打扰</span>
          <button onClick={() => updateSettings({ studyDnd: !settings.studyDnd })} style={{ width: 46, height: 26, borderRadius: 13, background: settings.studyDnd ? 'var(--primary)' : 'var(--border)', position: 'relative', flexShrink: 0 }}>
            <span style={{ position: 'absolute', top: 3, left: settings.studyDnd ? 23 : 3, width: 20, height: 20, borderRadius: '50%', background: '#fff', transition: 'left 0.2s' }} />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
            placeholder="+ 新科目"
            className="chip flex-1"
            style={{ color: 'var(--text)' }}
            onKeyDown={(e) => { if (e.key === 'Enter') { addStudySubject(subjectName); setSubjectName('') } }}
          />
          <button className="chip" onClick={() => { addStudySubject(subjectName); setSubjectName('') }}>添加</button>
        </div>

        {/* micro intent */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="t-label" style={{ color: 'var(--text2)' }}>最小切片</span>
          {QUICK_SLICES.map((s) => (
            <button key={s} className="chip" onClick={() => setMicroIntent(s)} style={microIntent === s ? { outline: `2px solid ${track.color}` } : undefined}>{s}</button>
          ))}
          <input className="chip flex-1" placeholder="本次学习最小切片（可手写）" value={microIntent} onChange={(e) => setMicroIntent(e.target.value)} style={{ color: 'var(--text)' }} />
        </div>

        {/* control */}
        <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-1.5">
            {LEVELS.map((l) => (
              <button key={l.x} className="chip" onClick={() => setInvestLevel(resolveTrack(selected), l.x)} style={{ padding: '8px 12px', background: track.investLevel === l.x ? 'var(--primary)' : undefined, color: track.investLevel === l.x ? 'var(--primary-ink)' : undefined }}>
                {l.label} {l.x}×
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              {(['flow', 'pomodoro'] as const).map((m) => (
                <button key={m} className="chip" onClick={() => setMode(m)} style={{ padding: '8px 12px', background: mode === m ? 'var(--primary)' : undefined, color: mode === m ? 'var(--primary-ink)' : undefined }}>
                  {m === 'flow' ? '正计时' : '25m 番茄钟'}
                </button>
              ))}
            </div>
            {phase === 'idle' ? (
              <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)', fontWeight: 700 }} onClick={begin}>启动学习</button>
            ) : (
              <>
                <button className="chip" onClick={phase === 'running' ? pause : begin}>{phase === 'running' ? '暂停' : '继续'}</button>
                <button className="chip" style={{ background: track.color, color: '#1F1F1F', fontWeight: 700 }} onClick={(e) => end(e.currentTarget)}>结束并吸收火苗</button>
              </>
            )}
          </div>
        </div>

        {phase !== 'idle' && (
          <div className="flex justify-center">
            <TimerRing seconds={displaySeconds} mode={mode} color={track.color} glow={track.glow} paused={phase === 'paused'} />
          </div>
        )}

        {harvest && (
          <div className="card flex items-center gap-2 p-3">
            <input className="chip flex-1" placeholder="顺手记一句刚才学到的新词或灵感？（可跳过）" value={harvestNote} onChange={(e) => setHarvestNote(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { if (harvestNote.trim()) saveHarvest(subjectLabel, harvestNote, subjectId); setHarvestNote(''); setHarvest(false) } }} style={{ color: 'var(--text)' }} />
            <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => { if (harvestNote.trim()) saveHarvest(subjectLabel, harvestNote, subjectId); setHarvestNote(''); setHarvest(false) }}>保存</button>
            <button className="chip" onClick={() => { setHarvestNote(''); setHarvest(false) }}>跳过</button>
          </div>
        )}

        {/* launcher grid */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="t-h1">应用启动坞</h2>
            <button className="chip" onClick={() => setEditMode((v) => !v)}>{editMode ? '完成' : '编辑'}</button>
          </div>
          <div className="grid grid-cols-4 gap-3">
            {studyApps.map((app) => (
              <div key={app.id} className="card flex flex-col items-center gap-2 p-3" onClick={() => { if (!editMode) launch(app) }}>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: '#E8F0FE', color: '#0B57D0' }}>
                  <AppGlyph glyph={app.glyph} size={22} />
                </span>
                <span className="t-label" style={{ color: 'var(--text)' }}>{app.name}</span>
                {editMode && (
                  <div className="flex items-center gap-1">
                    <button className="chip" style={{ padding: '4px 8px' }} onClick={(e) => { e.stopPropagation(); moveStudyApp(app.id, -1) }}>◀</button>
                    <button className="chip" style={{ padding: '4px 8px', color: '#D9604A' }} onClick={(e) => { e.stopPropagation(); removeStudyApp(app.id) }}>×</button>
                    <button className="chip" style={{ padding: '4px 8px' }} onClick={(e) => { e.stopPropagation(); moveStudyApp(app.id, 1) }}>▶</button>
                  </div>
                )}
              </div>
            ))}
            <button className="card flex flex-col items-center justify-center gap-1 p-3" style={{ border: '1.5px dashed var(--border)' }} onClick={() => (adding ? setAdding(false) : openInstalledPicker())}>
              <span style={{ fontSize: 24, color: 'var(--text3)' }}>+</span>
              <span className="t-label" style={{ color: 'var(--text3)' }}>添加应用</span>
            </button>
          </div>

          {adding && (
            <div className="card flex flex-col gap-3 p-4">
              {pickerMode === 'installed' ? (
                <>
                  <input className="capsule-input" placeholder="搜索已安装应用" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                  <div className="no-scroll flex flex-col" style={{ maxHeight: 260, overflowY: 'auto' }}>
                    {installedApps.filter((a) => !searchQuery.trim() || a.name.toLowerCase().includes(searchQuery.trim().toLowerCase())).map((a) => (
                      <button key={a.packageName} onClick={() => addInstalled(a)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 4px', borderBottom: '1px solid var(--surface)', textAlign: 'left', width: '100%' }}>
                        <AppAvatar app={{ name: a.name, packageName: a.packageName, iconUrl: a.iconUrl }} size={36} />
                        <div className="flex-1 min-w-0">
                          <span className="t-body" style={{ color: 'var(--text)' }}>{a.name}</span>
                          <p className="t-small" style={{ color: 'var(--text3)' }}>{a.packageName}</p>
                        </div>
                      </button>
                    ))}
                    {installedApps.length === 0 && <p className="t-label" style={{ color: 'var(--text3)', padding: '8px 0' }}>未读取到已安装应用</p>}
                  </div>
                  <button className="chip self-start" onClick={() => setPickerMode('custom')}>其他方式（内置模板 / 自填 Scheme）</button>
                </>
              ) : (
                <>
                  <p className="t-body" style={{ color: 'var(--text2)' }}>一键选择内置 App 模板</p>
                  <div className="grid grid-cols-4 gap-2">
                    {APP_LIBRARY.map((app) => (
                      <button key={app.id} className="chip flex flex-col items-center gap-1" onClick={() => addStudyApp(app)}>
                        <AppGlyph glyph={app.glyph} size={20} />
                        <span className="t-label" style={{ color: 'var(--text)' }}>{app.name}</span>
                      </button>
                    ))}
                  </div>
                  <p className="t-body" style={{ color: 'var(--text2)' }}>或自定义名称 / 图标 / Scheme</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {['app', 'book', 'layers', 'play', 'library', 'brain', 'scissors', 'atom', 'card', 'pen', 'file'].map((key) => (
                      <button
                        key={key}
                        onClick={() => setCustomGlyph(key)}
                        style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: customGlyph === key ? 'var(--focus-ring)' : 'var(--surface)', color: 'var(--text2)' }}
                      >
                        <AppGlyph glyph={key} size={18} />
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input className="chip flex-1" placeholder="名称" value={customName} onChange={(e) => setCustomName(e.target.value)} style={{ color: 'var(--text)' }} />
                    <input className="chip flex-1" placeholder="Scheme 如 myapp://" value={customUrl} onChange={(e) => setCustomUrl(e.target.value)} style={{ color: 'var(--text)' }} />
                    <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={addCustom}>添加</button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* 勿扰授权引导 */}
        {dndPrompt && (
          <div className="rise-in" style={{ position: 'fixed', inset: 0, zIndex: 85, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <div className="card" style={{ background: 'var(--canvas)', borderRadius: 28, padding: 24, maxWidth: 360, width: '100%' }}>
              <div style={{ width: 48, height: 48, borderRadius: 24, background: '#D3E3FD', color: '#0B57D0', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                <BellRing size={24} strokeWidth={1.75} />
              </div>
              <p className="t-h1" style={{ color: 'var(--text)', marginBottom: 8 }}>需要勿扰权限</p>
              <p className="t-body" style={{ color: 'var(--text2)', marginBottom: 24 }}>专注时进入免打扰需要授权勿扰访问，去系统设置开启后即可生效。</p>
              <div className="flex flex-col gap-2">
                <button className="chip" style={{ background: '#0B57D0', color: 'var(--canvas)', height: 48, borderRadius: 24 }} onClick={() => { openDndSettings(); setDndPrompt(false) }}>去开启</button>
                <button className="chip" style={{ background: 'var(--surface)', color: 'var(--text)', height: 48, borderRadius: 24 }} onClick={() => setDndPrompt(false)}>取消</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageShell>
  )
}
