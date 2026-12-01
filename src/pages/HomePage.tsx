import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Calendar,
  CalendarClock,
  Check,
  Coins,
  Gift,
  GraduationCap,
  ListChecks,
  Minus,
  Plus,
  Quote,
  Repeat,
  Settings,
  Sparkles,
  StickyNote,
  Sun,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Task } from '../types'
import { QUADRANTS } from '../data'
import { useApp } from '../store'
import { Brand } from '../icons'
import { TaskEditor, TaskDraft, deadlineLabel, effectiveTime, isDueToday, sortTasks, WEEKDAYS, dayStr } from './shared'
import { parseOrSplitTasks } from '../ai'
import type { ParsedTask } from '../ai'

const TARGET_ICONS: Record<string, LucideIcon> = {
  study: GraduationCap,
  todos: ListChecks,
  diary: BookOpen,
  quotes: Quote,
  memos: StickyNote,
  boredom: Zap,
  finance: Wallet,
  bank: Gift,
  growth: TrendingUp,
  settings: Settings,
  habits: Sparkles,
  schedule: CalendarClock,
}

function center(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

function useAnimatedNumber(target: number, duration = 400): number {
  const [display, setDisplay] = useState(target)
  const prevRef = useRef(target)
  useEffect(() => {
    if (target === prevRef.current) return
    const start = prevRef.current
    const diff = target - start
    const startTime = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(Math.round(start + diff * eased))
      if (t < 1) raf = requestAnimationFrame(tick)
      else prevRef.current = target
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  return display
}

function RingButton({ progress, label, color, done, onClick }: { progress: number; label: string; color: string; done: boolean; onClick: (el: HTMLElement) => void }) {
  const size = 42
  const R = 17
  const C = 2 * Math.PI * R
  const frac = Math.min(1, Math.max(0, progress))
  return (
    <button onClick={(e) => onClick(e.currentTarget)} style={{ width: size, height: size, borderRadius: '50%', position: 'relative', flexShrink: 0, background: 'transparent', border: 'none', padding: 0, cursor: done ? 'default' : 'pointer' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={R} fill="none" stroke="var(--border)" strokeWidth={4} />
        {!done && <circle cx={size / 2} cy={size / 2} r={R} fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" strokeDasharray={`${frac * C} ${C}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dasharray 0.2s' }} />}
      </svg>
      <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: done ? '#137333' : 'var(--text)' }}>
        {done ? '✓' : label}
      </span>
    </button>
  )
}

function metaText(t: Task): string {
  if (t.type === 'periodic') {
    const days = t.weekdays.map((w) => WEEKDAYS[w]).join('/')
    const et = effectiveTime(t, new Date())
    return [days, et].filter(Boolean).join(' · ')
  }
  return t.execTime || ''
}

export function HomePage({ onNavigate }: { onNavigate: (t: string) => void }) {
  const { tasks, coins, settings, completeTask, undoTask, addTask, habits, scheduledHabits, completeScheduledHabit, stepScheduledHabit, undoStepScheduledHabit, undoScheduledHabit } = useApp()
  const [input, setInput] = useState('')
  const [editing, setEditing] = useState<null | 'single' | 'periodic'>(null)
  const [focused, setFocused] = useState(false)
  const [aiPanel, setAiPanel] = useState(false)
  const [aiText, setAiText] = useState('')
  const [parsedTasks, setParsedTasks] = useState<ParsedTask[]>([])
  const [aiLoading, setAiLoading] = useState(false)
  const animatedCoins = useAnimatedNumber(coins)

  const todayOpen = useMemo(() => sortTasks(tasks.filter((t) => isDueToday(t, new Date()))), [tasks])
  const todayDone = useMemo(() => sortTasks(tasks.filter((t) => !!t.lastDoneAt && dayStr(new Date(t.lastDoneAt)) === dayStr(new Date()))), [tasks])

  const quickAdd = () => {
    if (!input.trim()) return
    addTask({ title: input.trim(), type: 'single', weekdays: [], parity: 'every', execTime: '', dayTimes: {}, deadline: dayStr(new Date()), quadrant: 'q2', coins: 10 })
    setInput('')
  }

  const addFromEditor = (d: TaskDraft) => {
    addTask(d)
    setEditing(null)
  }

  const runAi = async () => {
    if (!input.trim()) {
      setAiPanel((v) => !v)
      return
    }
    setAiLoading(true)
    setAiPanel(true)
    try {
      setParsedTasks(await parseOrSplitTasks(settings.deepseekKey, input.trim()))
    } catch {
      setParsedTasks([])
    } finally {
      setAiLoading(false)
    }
  }

  const aiSplit = async () => {
    if (!aiText.trim()) return
    setAiLoading(true)
    try {
      setParsedTasks(await parseOrSplitTasks(settings.deepseekKey, aiText.trim()))
    } catch {
      setParsedTasks([])
    } finally {
      setAiLoading(false)
    }
  }

  const addAll = () => {
    parsedTasks.forEach((t) => addTask({ ...t, dayTimes: t.dayTimes || {} }))
    setParsedTasks([])
    setInput('')
  }

  const addOne = (t: ParsedTask) => {
    addTask({ ...t, dayTimes: t.dayTimes || {} })
    setParsedTasks((arr) => arr.filter((x) => x !== t))
  }

  const completeHabit = (scheduleId: string, mode: 'normal' | 'fallback', el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    completeScheduledHabit(scheduleId, mode, { x: r.left + r.width / 2, y: r.top + r.height / 2 })
  }

  const iconBtn = (Icon: LucideIcon) => (
    <span style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text)' }}>
      <Icon size={22} strokeWidth={1.75} />
    </span>
  )

  return (
    <div className="page">
      <div className="page-body no-scroll" style={{ paddingTop: 44 }}>
        {/* brand */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Brand />
        </div>

        {/* capsule input */}
        <div
          style={{
            marginTop: 24,
            display: 'flex',
            alignItems: 'center',
            height: 60,
            padding: '0 8px 0 20px',
            borderRadius: 30,
            background: focused ? 'var(--canvas)' : 'var(--surface)',
            border: focused ? '1px solid var(--focus-ring)' : '1px solid transparent',
            boxShadow: focused ? '0 1px 2px rgba(0,0,0,0.08), 0 2px 8px rgba(0,0,0,0.06)' : 'none',
          }}
        >
          <input
            value={input}
            autoFocus
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && quickAdd()}
            placeholder="添加任务"
            style={{ flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none', fontSize: 'var(--fs-input)', color: 'var(--text)', fontWeight: 400 }}
          />
          <button onClick={() => setEditing(editing === 'single' ? null : 'single')} aria-label="日期与排期" style={{ background: 'none' }}>{iconBtn(Calendar)}</button>
          <button onClick={() => setEditing(editing === 'periodic' ? null : 'periodic')} aria-label="周期设置" style={{ background: 'none' }}>{iconBtn(Repeat)}</button>
          <button onClick={runAi} aria-label="AI 智能助手" style={{ background: 'none' }}>
            <span style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
              <Sparkles size={22} strokeWidth={1.75} />
            </span>
          </button>
        </div>

        {editing && <div style={{ marginTop: 12 }}><TaskEditor initialType={editing} onAdd={addFromEditor} onCancel={() => setEditing(null)} /></div>}

        {/* AI 智能助手面板 */}
        {aiPanel && (
          <div className="card flex flex-col gap-3 p-4" style={{ marginTop: 12, background: 'var(--surface-high)', borderRadius: 20 }}>
            {input.trim() ? (
              aiLoading ? (
                <p className="t-label" style={{ color: 'var(--text3)' }}>AI 正在解析拆解…</p>
              ) : parsedTasks.length > 0 ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="t-label" style={{ color: 'var(--text2)' }}>AI 解析结果</span>
                    <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={addAll}>全部加入今日待办</button>
                  </div>
                  {parsedTasks.map((t, i) => (
                    <div key={i} className="task-card">
                      <div className="min-w-0 flex-1">
                        <span className="t-body" style={{ color: 'var(--text)' }}>{t.title}</span>
                        <p className="t-label" style={{ color: 'var(--text3)' }}>
                          {t.type === 'periodic' ? `周期 · 周${t.weekdays.map((w) => WEEKDAYS[w]).join('/')}` : '单次'}{t.execTime ? ` · ${t.execTime}` : ''}{t.deadline ? ` · ${t.deadline}` : ''} · {t.coins} 金币
                        </p>
                      </div>
                      <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => addOne(t)}>+ 添加</button>
                    </div>
                  ))}
                </>
              ) : (
                <p className="t-label" style={{ color: 'var(--text3)' }}>未能解析出任务，请换一种描述。</p>
              )
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <input className="capsule-input flex-1" placeholder="输入模糊目标，AI 自动拆成可执行小步骤…" value={aiText} onChange={(e) => setAiText(e.target.value)} />
                  <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={aiSplit} disabled={aiLoading}>{aiLoading ? '…' : 'AI 拆解'}</button>
                </div>
                <div className="flex gap-2">
                  <button className="chip flex-1" onClick={() => onNavigate('quotes')}>AI 定制励志故事</button>
                  <button className="chip flex-1" onClick={() => onNavigate('quotes')}>打开金句与故事 →</button>
                </div>
                {parsedTasks.length > 0 && (
                  <div className="flex flex-col gap-2">
                    {parsedTasks.map((t, i) => (
                      <div key={i} className="task-card">
                        <div className="min-w-0 flex-1">
                          <span className="t-body" style={{ color: 'var(--text)' }}>{t.title}</span>
                          <p className="t-label" style={{ color: 'var(--text3)' }}>{t.type === 'periodic' ? '周期' : '单次'}{t.execTime ? ` · ${t.execTime}` : ''} · {t.coins} 金币</p>
                        </div>
                        <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => addOne(t)}>+ 添加</button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* quick capsules */}
        <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          <button
            onClick={() => onNavigate('bank')}
            data-fire-target="coins"
            style={{ height: 56, borderRadius: 28, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--text)', fontSize: 'var(--fs-body)', fontWeight: 500, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}
          >
            <Coins size={18} strokeWidth={1.75} />
            <span className="tabular" style={{ fontWeight: 600 }}>{animatedCoins}</span>
          </button>
          {settings.quickCapsules.map((c) => {
            const Icon = TARGET_ICONS[c.target] ?? Plus
            return (
              <button
                key={c.id}
                onClick={() => onNavigate(c.target)}
                style={{ height: 56, borderRadius: 28, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--text)', fontSize: 'var(--fs-body)', fontWeight: 500, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}
              >
                <Icon size={18} strokeWidth={1.75} />
                <span>{c.name}</span>
              </button>
            )
          })}
        </div>

        {/* 今日习惯日程 */}
        {scheduledHabits.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <div className="flex items-center justify-between">
              <h2 className="t-section" style={{ color: 'var(--text2)' }}>今日习惯日程</h2>
              <button className="chip" onClick={() => onNavigate('schedule')} style={{ fontSize: 'var(--fs-label)' }}>排期管理 →</button>
            </div>
            <div className="flex flex-col gap-2" style={{ marginTop: 12 }}>
              {(['morning', 'afternoon', 'evening'] as const).map((slot) => {
                const items = scheduledHabits.filter((x) => x.slot === slot).sort((a, b) => a.order - b.order)
                if (items.length === 0) return null
                const label = slot === 'morning' ? '早晨' : slot === 'afternoon' ? '下午' : '晚上'
                return (
                  <div key={slot}>
                    <span className="t-label" style={{ color: 'var(--text3)' }}>{label}</span>
                    {items.map((sch) => {
                      const h = habits.find((x) => x.id === sch.habitId)
                      if (!h) return null
                      const done = sch.completedDate === dayStr(new Date())
                      return (
                        <div key={sch.id} className="task-card" style={{ opacity: done ? 0.6 : 1 }}>
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: h.color, flexShrink: 0 }} />
                          <div className="min-w-0 flex-1">
                            <span className="t-body" style={{ color: 'var(--text)', textDecoration: done ? 'line-through' : 'none', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block' }}>
                              {h.name}{sch.timeTag ? ` · ${sch.timeTag}` : ''}
                            </span>
                            {h.wishes[0] && <p className="t-small" style={{ color: 'var(--text3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.wishes[0]}</p>}
                            <p className="t-small tabular" style={{ color: 'var(--text3)' }}>{sch.stepProgress || 0}/{h.normalValue}</p>
                          </div>
                          {done ? (
                            <button className="chip" style={{ padding: '4px 10px', flexShrink: 0 }} onClick={() => undoScheduledHabit(sch.id)}>回退</button>
                          ) : (
                            <div className="flex shrink-0 items-center gap-1.5">
                              <RingButton
                                progress={(sch.stepProgress || 0) / Math.max(1, h.normalValue)}
                                label={`+${h.stepValue || h.normalValue}`}
                                color={h.color}
                                done={false}
                                onClick={(el) => { const r = el.getBoundingClientRect(); stepScheduledHabit(sch.id, { x: r.left + r.width / 2, y: r.top + r.height / 2 }) }}
                              />
                              {(sch.stepProgress || 0) > 0 && (
                                <button className="chip" style={{ padding: '4px 8px' }} onClick={() => undoStepScheduledHabit(sch.id)} aria-label="回退一格">
                                  <Minus size={15} strokeWidth={1.75} />
                                </button>
                              )}
                              {(sch.stepProgress || 0) > 0 && (
                                <button className="chip" style={{ padding: '4px 10px' }} onClick={(e) => completeHabit(sch.id, 'fallback', e.currentTarget)}>保底</button>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* today list */}
        <h2 className="t-section" style={{ color: 'var(--text2)', marginTop: 24 }}>今日推荐</h2>
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {todayOpen.length === 0 && todayDone.length === 0 ? (
            <div className="card flex flex-col items-center gap-2 p-8" style={{ background: 'var(--surface-high)' }}>
              <Sun size={26} strokeWidth={1.75} style={{ color: 'var(--text3)' }} />
              <p className="t-body" style={{ color: 'var(--text2)' }}>今天没有待办，先添加一个小切片吧。</p>
            </div>
          ) : (
            <>
              {todayOpen.map((t) => {
                const dl = deadlineLabel(t.deadline)
                const meta = metaText(t)
                return (
                  <div
                    key={t.id}
                    className="task-card"
                    onClick={(e) => completeTask(t.id, center(e.currentTarget))}
                    role="button"
                  >
                    <span className="quad-bar" style={{ background: QUADRANTS[t.quadrant].color }} />
                    <div className="min-w-0 flex-1">
                      <div className="t-card" style={{ color: 'var(--text)' }}>{t.title}</div>
                      <div className="t-label" style={{ color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                        {meta && <span>{meta}</span>}
                        <Coins size={13} strokeWidth={1.75} />
                        <span className="tabular">{t.coins}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {dl.text && (
                        <span className="t-small" style={{ background: '#FCE8E6', color: '#B3261E', borderRadius: 9999, padding: '3px 10px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                          {dl.text}
                        </span>
                      )}
                      <span style={{ width: 22, height: 22, borderRadius: '50%', border: '1.8px solid #747775', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }} />
                    </div>
                  </div>
                )
              })}
              {todayDone.map((t) => (
                <div key={t.id} className="task-card" style={{ opacity: 0.65 }}>
                  <span className="quad-bar" style={{ background: QUADRANTS[t.quadrant].color }} />
                  <div className="min-w-0 flex-1">
                    <div className="t-card" style={{ color: 'var(--text)', textDecoration: 'line-through' }}>{t.title}</div>
                    <div className="t-label" style={{ color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                      <Coins size={13} strokeWidth={1.75} />
                      <span className="tabular">{t.coins}</span>
                      <span className="t-small" style={{ color: '#137333' }}>已完成</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--primary)', color: 'var(--primary-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Check size={14} strokeWidth={2.5} /></span>
                    <button className="chip" style={{ padding: '4px 10px' }} onClick={(e) => { e.stopPropagation(); undoTask(t.id) }}>回退</button>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
