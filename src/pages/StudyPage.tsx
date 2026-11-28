import React, { useEffect, useRef, useState } from 'react'
import { AppWindow, Atom, BookOpen, Brain, CreditCard, FileText, Layers, Library, MonitorPlay, NotebookPen, Scissors, Shell } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { DockItem, TrackId } from '../types'
import { APP_LIBRARY, QUICK_SLICES } from '../data'
import { useApp } from '../store'
import { PageShell } from './shared'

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
    customSubjects,
    addCustomSubject,
    removeCustomSubject,
    studyApps,
    addStudyApp,
    removeStudyApp,
    moveStudyApp,
    setInvestLevel,
    markStudied,
    absorbStudy,
    saveHarvest,
    pushFire,
  } = useApp()

  const [selected, setSelected] = useState('english')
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

  const startAtRef = useRef(0)
  const baseRef = useRef(0)

  const resolveTrack = (sel: string): TrackId =>
    sel === 'english' || sel === 'professional' || sel === 'finance' ? (sel as TrackId) : 'professional'

  const track = tracks[resolveTrack(selected)]
  const subjectLabel =
    selected === 'english' ? '英语' : selected === 'professional' ? '专业·AI' : customSubjects.find((c) => c.id === selected)?.name ?? '专业·AI'

  const liveElapsed = baseRef.current + (phase === 'running' ? (Date.now() - startAtRef.current) / 1000 : 0)
  const displaySeconds = mode === 'flow' ? liveElapsed : Math.max(0, POMODORO - liveElapsed)

  useEffect(() => {
    if (phase !== 'running') return
    const id = window.setInterval(() => setTick((t) => t + 1), 1000)
    return () => window.clearInterval(id)
  }, [phase])

  const begin = () => {
    markStudied(resolveTrack(selected))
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
    absorbStudy(resolveTrack(selected), minutes)
    baseRef.current = 0
    startAtRef.current = 0
    setPhase('idle')
    setHarvest(true)
  }

  const launch = (app: DockItem) => {
    begin()
    if (app.url) {
      try {
        window.location.href = app.url
      } catch {
        /* ignore */
      }
    }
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
          {[{ id: 'english', label: '英语' }, { id: 'professional', label: '专业·AI' }, ...customSubjects.map((c) => ({ id: c.id, label: c.name }))].map((o) => (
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
          <input
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
            placeholder="+ 新科目"
            className="chip flex-1"
            style={{ color: 'var(--text)' }}
            onKeyDown={(e) => { if (e.key === 'Enter') { addCustomSubject(subjectName); setSubjectName('') } }}
          />
          <button className="chip" onClick={() => { addCustomSubject(subjectName); setSubjectName('') }}>添加</button>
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
            <input className="chip flex-1" placeholder="顺手记一句刚才学到的新词或灵感？（可跳过）" value={harvestNote} onChange={(e) => setHarvestNote(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { if (harvestNote.trim()) saveHarvest(subjectLabel, harvestNote); setHarvestNote(''); setHarvest(false) } }} style={{ color: 'var(--text)' }} />
            <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => { if (harvestNote.trim()) saveHarvest(subjectLabel, harvestNote); setHarvestNote(''); setHarvest(false) }}>保存</button>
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
            <button className="card flex flex-col items-center justify-center gap-1 p-3" style={{ border: '1.5px dashed var(--border)' }} onClick={() => setAdding((v) => !v)}>
              <span style={{ fontSize: 24, color: 'var(--text3)' }}>+</span>
              <span className="t-label" style={{ color: 'var(--text3)' }}>添加应用</span>
            </button>
          </div>

          {adding && (
            <div className="card flex flex-col gap-3 p-4">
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
            </div>
          )}
        </div>
      </div>
    </PageShell>
  )
}
