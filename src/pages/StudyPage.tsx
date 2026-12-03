import React, { useEffect, useState } from 'react'
import { AppWindow, ArrowLeft, Atom, BellRing, BookOpen, Brain, CreditCard, FileText, Layers, Library, MonitorPlay, NotebookPen, Scissors, Search, Shell } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { DockItem } from '../types'
import { APP_LIBRARY } from '../data'
import { useApp } from '../store'
import { AppAvatar } from '../components/AppAvatar'
import { getInstalledApps, launchApp, setDnd } from '../nativeMonitor'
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

function GradientStar() {
  return (
    <svg width={16} height={16} viewBox="0 0 20 20">
      <defs>
        <linearGradient id="gstar" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#EA4335" />
          <stop offset="35%" stopColor="#FBBC05" />
          <stop offset="70%" stopColor="#34A853" />
          <stop offset="100%" stopColor="#4285F4" />
        </linearGradient>
      </defs>
      <path d="M10 1 L12.2 7.8 L19 10 L12.2 12.2 L10 19 L7.8 12.2 L1 10 L7.8 7.8 Z" fill="url(#gstar)" />
    </svg>
  )
}

export function StudyPage({ onBack }: { onBack: () => void }) {
  const { settings, updateSettings, addStudySubject, studyApps, addStudyApp, removeStudyApp, moveStudyApp } = useApp()
  const [editMode, setEditMode] = useState(false)
  const [adding, setAdding] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customUrl, setCustomUrl] = useState('')
  const [customGlyph, setCustomGlyph] = useState('app')
  const [subjectName, setSubjectName] = useState('')
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [pickerMode, setPickerMode] = useState<'installed' | 'custom'>('installed')
  const [installedIcons, setInstalledIcons] = useState<Record<string, string>>({})

  // 防悬空：页面加载时静默结束可能残留的专注免打扰
  useEffect(() => {
    setDnd(false)
  }, [])

  // 加载已安装应用，供选择器与模板同名匹配真实图标
  useEffect(() => {
    getInstalledApps()
      .then((apps) => {
        setInstalledApps(apps)
        const map: Record<string, string> = {}
        apps.forEach((a) => { if (a.iconUrl) map[a.name] = a.iconUrl })
        setInstalledIcons(map)
      })
      .catch(() => {})
  }, [])

  const launch = async (app: DockItem) => {
    if (app.packageName) {
      const ok = await launchApp(app.packageName)
      if (ok) return
    }
    if (app.url) {
      try { window.location.href = app.url } catch { /* ignore */ }
    }
  }

  const addCustom = () => {
    if (!customName.trim() || !customUrl.trim()) return
    const url = customUrl.includes('://') ? customUrl : `${customUrl}://`
    addStudyApp({ id: `s${Date.now()}`, name: customName.trim(), url, glyph: customGlyph })
    setCustomName('')
    setCustomUrl('')
  }

  const openInstalledPicker = async () => {
    setAdding(true)
    setPickerMode('installed')
    setSearchQuery('')
    try { setInstalledApps(await getInstalledApps()) } catch { setInstalledApps([]) }
  }

  const addInstalled = (app: InstalledApp) => {
    addStudyApp({ id: `pkg-${app.packageName}`, name: app.name, url: '', glyph: 'app', packageName: app.packageName, icon: app.iconUrl })
    setSearchQuery('')
  }

  const iconOf = (app: DockItem): string | undefined => app.icon ?? installedIcons[app.name]

  return (
    <div className="page">
      {/* 背景：上半纯白，底部晕开极淡天蓝 */}
      <div style={{ position: 'absolute', inset: 0, zIndex: -1, background: 'linear-gradient(to bottom, var(--canvas), var(--canvas) 62%, rgba(210,227,252,0.38))' }} />

      <header className="page-header">
        <button className="back-btn" onClick={onBack} aria-label="返回"><ArrowLeft size={20} strokeWidth={1.75} /></button>
        <h1 className="page-title" style={{ fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 7 }}>学习区 <GradientStar /></h1>
        <span style={{ width: 40 }} />
      </header>

      <div className="page-body no-scroll" style={{ paddingBottom: 32 }}>
        {/* 专注免打扰 */}
        <div className="flex items-center justify-between" style={{ padding: '6px 2px' }}>
          <div className="flex items-center gap-2.5">
            <BellRing size={18} strokeWidth={1.75} style={{ color: 'var(--text)' }} />
            <span className="t-body" style={{ color: 'var(--text)' }}>专注免打扰</span>
          </div>
          <button onClick={() => updateSettings({ studyDnd: !settings.studyDnd })} style={{ width: 46, height: 26, borderRadius: 13, background: settings.studyDnd ? 'var(--primary)' : 'var(--border)', position: 'relative', flexShrink: 0 }}>
            <span style={{ position: 'absolute', top: 3, left: settings.studyDnd ? 23 : 3, width: 20, height: 20, borderRadius: '50%', background: '#fff', transition: 'left 0.2s' }} />
          </button>
        </div>

        {/* 新科目 */}
        <div className="flex items-center gap-2" style={{ marginTop: 22 }}>
          <input
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
            placeholder="+ 新科目"
            className="flex-1"
            style={{ color: 'var(--text)', background: 'var(--canvas)', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', borderRadius: 9999, padding: '0 18px', height: 46, border: '1px solid var(--border)', outline: 'none', fontSize: 'var(--fs-body)' }}
            onKeyDown={(e) => { if (e.key === 'Enter') { addStudySubject(subjectName); setSubjectName('') } }}
          />
          <button className="t-label" style={{ background: '#E8F0FE', color: '#444746', borderRadius: 9999, height: 46, padding: '0 20px', fontWeight: 500, whiteSpace: 'nowrap' }} onClick={() => { addStudySubject(subjectName); setSubjectName('') }}>添加</button>
        </div>

        {/* 应用启动坞 */}
        <div className="flex flex-col" style={{ marginTop: 30 }}>
          <div className="flex items-center justify-between">
            <h2 className="t-h1" style={{ color: 'var(--text)', fontWeight: 500 }}>应用启动坞</h2>
            <button className="chip" onClick={() => setEditMode((v) => !v)}>{editMode ? '完成' : '编辑'}</button>
          </div>

          <div className="grid grid-cols-4" style={{ gap: 18, marginTop: 18 }}>
            {studyApps.map((app) => {
              const icon = iconOf(app)
              return (
                <div key={app.id} className="flex flex-col items-center gap-2" onClick={() => { if (!editMode) launch(app) }} style={{ cursor: editMode ? 'default' : 'pointer' }}>
                  <span className="flex items-center justify-center" style={{ width: 52, height: 52, borderRadius: 14, overflow: 'hidden', background: '#E8F0FE', flexShrink: 0 }}>
                    {icon ? <img src={icon} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <AppGlyph glyph={app.glyph} size={22} />}
                  </span>
                  <span className="t-label" style={{ color: 'var(--text)', fontSize: 12, maxWidth: 76, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }}>{app.name}</span>
                  {editMode && (
                    <div className="flex items-center gap-1">
                      <button className="chip" style={{ padding: '3px 7px' }} onClick={(e) => { e.stopPropagation(); moveStudyApp(app.id, -1) }}>◀</button>
                      <button className="chip" style={{ padding: '3px 7px', color: '#D9604A' }} onClick={(e) => { e.stopPropagation(); removeStudyApp(app.id) }}>×</button>
                      <button className="chip" style={{ padding: '3px 7px' }} onClick={(e) => { e.stopPropagation(); moveStudyApp(app.id, 1) }}>▶</button>
                    </div>
                  )}
                </div>
              )
            })}
            <button className="flex flex-col items-center justify-center gap-2" style={{ border: '1.5px dashed var(--border)', borderRadius: 16, minHeight: 100 }} onClick={() => (adding ? setAdding(false) : openInstalledPicker())}>
              <span style={{ fontSize: 24, color: 'var(--text3)' }}>+</span>
              <span className="t-label" style={{ color: 'var(--text3)' }}>添加应用</span>
            </button>
          </div>

          {adding && (
            <div className="flex flex-col gap-3" style={{ marginTop: 16 }}>
              <div className="flex items-center justify-between">
                <span className="t-label" style={{ color: 'var(--text2)' }}>{pickerMode === 'installed' ? '选择已安装应用' : '添加应用'}</span>
                <button className="chip" onClick={() => setAdding(false)}>完成</button>
              </div>
              {pickerMode === 'installed' ? (
                <>
                  <input className="capsule-input" placeholder="搜索已安装应用" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                  <div className="no-scroll flex flex-col" style={{ maxHeight: 260, overflowY: 'auto' }}>
                    {installedApps.filter((a) => !searchQuery.trim() || a.name.toLowerCase().includes(searchQuery.trim().toLowerCase())).map((a) => {
                      const added = studyApps.some((x) => x.packageName === a.packageName)
                      return (
                        <button key={a.packageName} onClick={() => { if (!added) addInstalled(a) }} disabled={added} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 4px', borderBottom: '1px solid var(--surface)', textAlign: 'left', width: '100%', opacity: added ? 0.45 : 1 }}>
                          <AppAvatar app={{ name: a.name, packageName: a.packageName, iconUrl: a.iconUrl }} size={36} />
                          <div className="flex-1 min-w-0">
                            <span className="t-body" style={{ color: 'var(--text)' }}>{a.name}</span>
                            <p className="t-small" style={{ color: 'var(--text3)' }}>{a.packageName}</p>
                          </div>
                          {added && <span className="t-small" style={{ color: '#137333', whiteSpace: 'nowrap' }}>已添加 ✓</span>}
                        </button>
                      )
                    })}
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
                    <button className="chip" style={{ background: '#E8F0FE', color: '#444746' }} onClick={addCustom}>添加</button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
