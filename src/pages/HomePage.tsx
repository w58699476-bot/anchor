import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  Coins,
  Gift,
  GraduationCap,
  ListChecks,
  Minus,
  Plus,
  Quote,
  Settings,
  Sparkles,
  StickyNote,
  Sun,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Task, ScheduleSlot } from '../types'
import { QUADRANTS } from '../data'
import { useApp } from '../store'
import { Brand } from '../icons'
import { TaskEditor, TaskDraft, deadlineLabel, effectiveTime, isDueToday, sortTasks, WEEKDAYS, dayStr } from './shared'
import { parseCommand } from '../ai'
import type { CommandResult, HabitCommandDraft, ParsedTask } from '../ai'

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

const NAV_LABELS: Record<string, string> = {
  monitor: '打开应用监控', study: '打开学习区', growth: '打开复利成长', bank: '打开愿望商店',
  habits: '打开习惯培养', schedule: '打开习惯日程', todos: '打开每日必办', quotes: '打开金句与故事',
  diary: '打开日记随笔', memos: '打开备忘录', boredom: '打开无聊急救', settings: '打开设置',
}

const SLOT_OPTIONS: { slot: ScheduleSlot; label: string }[] = [
  { slot: 'morning', label: '早晨' },
  { slot: 'afternoon', label: '下午' },
  { slot: 'evening', label: '晚上' },
]

const EXAMPLE_HINTS = [
  '每天晚上 8 点提醒我背 30 个单词',
  '帮我创建一个健身习惯',
  '打开应用监控',
]

const INTENT_TABS: { intent: 'task' | 'habit' | 'schedule' | 'navigate'; label: string }[] = [
  { intent: 'task', label: '记任务' },
  { intent: 'habit', label: '建习惯' },
  { intent: 'schedule', label: '排日程' },
  { intent: 'navigate', label: '找功能' },
]

const PALETTE = ['#0B57D0', '#146C2E', '#B3261E', '#9A6700', '#02638E', '#6E41E2', '#00838F']

const UNIT_TOTAL: Record<string, number> = { 词: 3000, 页: 300, 分钟: 3000, 小时: 300, 次: 60, 组: 60, 篇: 100, 遍: 100 }

function slotForTime(time: string): ScheduleSlot {
  const h = Number(time.split(':')[0] || '0')
  if (h < 12) return 'morning'
  if (h < 18) return 'afternoon'
  return 'evening'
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
  const { tasks, coins, settings, completeTask, undoTask, addTask, habits, scheduledHabits, completeScheduledHabit, stepScheduledHabit, undoStepScheduledHabit, undoScheduledHabit, addHabit, scheduleHabit } = useApp()
  const [input, setInput] = useState('')
  const [editing, setEditing] = useState<null | 'single' | 'periodic'>(null)
  const [focused, setFocused] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [command, setCommand] = useState<CommandResult | null>(null)
  const [habitDraft, setHabitDraft] = useState<HabitCommandDraft | null>(null)
  const [habitSlot, setHabitSlot] = useState<ScheduleSlot | null>(null)
  const [habitTime, setHabitTime] = useState('')
  const [habitDetail, setHabitDetail] = useState(false)
  const animatedCoins = useAnimatedNumber(coins)

  const todayOpen = useMemo(() => sortTasks(tasks.filter((t) => isDueToday(t, new Date()))), [tasks])
  const todayDone = useMemo(() => sortTasks(tasks.filter((t) => !!t.lastDoneAt && dayStr(new Date(t.lastDoneAt)) === dayStr(new Date()))), [tasks])

  const runCommand = async (raw?: string, force?: 'task' | 'habit' | 'schedule' | 'navigate') => {
    const text = (raw ?? input).trim()
    if (!text) return
    setAiLoading(true)
    setCommand(null)
    try {
      const r = await parseCommand(settings.deepseekKey, text, force)
      setCommand(r)
      if (r.intent === 'habit') {
        setHabitDraft({ ...r.draft })
        setHabitSlot(r.draft.slot ?? (r.draft.time ? slotForTime(r.draft.time) : null))
        setHabitTime(r.draft.time ?? '')
        setHabitDetail(false)
      }
    } catch {
      setCommand({ intent: 'unknown', message: '没解析出来，请换一种说法' })
    } finally {
      setAiLoading(false)
    }
  }

  const addFromEditor = (d: TaskDraft) => {
    addTask(d)
    setEditing(null)
  }

  const confirmTasks = (list: ParsedTask[]) => {
    list.forEach((t) => addTask({ ...t, dayTimes: t.dayTimes || {} }))
    setCommand(null)
    setInput('')
  }

  const createHabit = () => {
    if (!habitDraft || !habitDraft.name.trim()) return
    const unit = habitDraft.unit || '次'
    const normalValue = Math.max(1, habitDraft.normalValue || 1)
    const fallbackValue = Math.max(1, habitDraft.fallbackValue || 1)
    const habit = addHabit({
      name: habitDraft.name.trim(),
      wishes: habitDraft.wishes || [],
      kind: 'quantifiable',
      normalAction: `每天 ${normalValue} ${unit}`,
      fallbackAction: habitDraft.fallbackAction || `保底 ${fallbackValue} ${unit}`,
      unit,
      totalTarget: habitDraft.totalTarget || UNIT_TOTAL[unit] || 60,
      normalValue,
      stepValue: Math.max(1, Math.min(normalValue, Math.round(normalValue / 3))),
      anyAmountCounts: true,
      fallbackValue,
      normalCoins: habitDraft.normalCoins ?? 15,
      fallbackCoins: habitDraft.fallbackCoins ?? 3,
      color: PALETTE[habits.length % PALETTE.length],
    })
    const slot = habitSlot ?? (habitTime ? slotForTime(habitTime) : null)
    if (slot) scheduleHabit(habit.id, slot, habitTime || undefined)
    setCommand(null)
    setHabitDraft(null)
    setInput('')
  }

  const completeHabit = (scheduleId: string, mode: 'normal' | 'fallback', el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    completeScheduledHabit(scheduleId, mode, { x: r.left + r.width / 2, y: r.top + r.height / 2 })
  }

  const canCreateHabit = !!habitDraft && !!habitDraft.name.trim() && !!habitDraft.normalValue && habitDraft.normalValue > 0 && !!habitDraft.fallbackValue && habitDraft.fallbackValue > 0

  return (
    <div className="page">
      <div className="page-body no-scroll" style={{ paddingTop: 44 }}>
        {/* brand */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Brand />
        </div>

        {/* AI 指挥口 */}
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
            onKeyDown={(e) => { if (e.key === 'Enter') runCommand() }}
            placeholder="告诉 AI 你想做什么…"
            style={{ flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none', fontSize: 'var(--fs-input)', color: 'var(--text)', fontWeight: 400 }}
          />
          <button onClick={() => runCommand()} aria-label="AI 识别" style={{ background: 'none' }}>
            <span style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
              <Sparkles size={22} strokeWidth={1.75} />
            </span>
          </button>
        </div>

        {/* 示例提示 */}
        <div className="flex flex-wrap gap-2" style={{ marginTop: 10 }}>
          {EXAMPLE_HINTS.map((h) => (
            <button key={h} className="chip" style={{ fontSize: 'var(--fs-label)' }} onClick={() => { setInput(h); runCommand(h) }}>{h}</button>
          ))}
        </div>

        {editing && <div style={{ marginTop: 12 }}><TaskEditor initialType={editing} onAdd={addFromEditor} onCancel={() => setEditing(null)} /></div>}

        {/* AI 结果面板 */}
        {(aiLoading || command) && (
          <div className="card flex flex-col gap-3 p-4" style={{ marginTop: 12, background: 'var(--surface-high)', borderRadius: 20 }}>
            {aiLoading ? (
              <p className="t-label" style={{ color: 'var(--text3)' }}>AI 正在识别意图…</p>
            ) : command ? (
              <>
                {/* 意图类型切换（判错一键切换，不用重打字） */}
                <div className="flex flex-wrap gap-1.5">
                  {INTENT_TABS.map((tab) => {
                    const active = tab.intent === command.intent || (tab.intent === 'task' && command.intent === 'schedule')
                    return (
                      <button key={tab.intent} className="chip" style={active ? { background: 'var(--primary)', color: 'var(--primary-ink)' } : undefined} onClick={() => runCommand(undefined, tab.intent)}>
                        {tab.label}
                      </button>
                    )
                  })}
                </div>

                {command.intent === 'unknown' && (
                  <p className="t-label" style={{ color: 'var(--text2)' }}>{command.message}</p>
                )}

                {command.intent === 'navigate' && (
                  <button className="chip self-start" style={{ background: 'var(--primary)', color: 'var(--primary-ink)', display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={() => { onNavigate(command.target); setCommand(null); setInput('') }}>
                    {NAV_LABELS[command.target] ?? '打开功能'} <ArrowRight size={15} strokeWidth={1.75} />
                  </button>
                )}

                {command.intent === 'guide' && (
                  <>
                    <p className="t-label" style={{ color: 'var(--text2)' }}>{command.message}</p>
                    <button className="chip self-start" style={{ background: 'var(--primary)', color: 'var(--primary-ink)', display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={() => { onNavigate(command.target); setCommand(null); setInput('') }}>
                      去应用监控里改 <ArrowRight size={15} strokeWidth={1.75} />
                    </button>
                  </>
                )}

                {(command.intent === 'task' || command.intent === 'schedule') && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="t-label" style={{ color: 'var(--text2)' }}>{command.intent === 'task' ? 'AI 解析结果（记任务）' : '一次性日程预览'}</span>
                      <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => confirmTasks(command.tasks)}>确认创建</button>
                    </div>
                    {command.tasks.map((t, i) => (
                      <div key={i} className="task-card">
                        <div className="min-w-0 flex-1">
                          <span className="t-body" style={{ color: 'var(--text)' }}>{t.title}</span>
                          <p className="t-label" style={{ color: 'var(--text3)' }}>
                            {t.type === 'periodic' ? `周期 · 周${t.weekdays.map((w) => WEEKDAYS[w]).join('/')}` : '单次'}{t.execTime ? ` · ${t.execTime}` : ''}{t.deadline ? ` · ${t.deadline}` : ''} · {t.coins} 金币
                          </p>
                        </div>
                      </div>
                    ))}
                    <button className="chip self-start" onClick={() => setEditing((v) => (v ? null : 'single'))}>详细编辑（手动精细排期）</button>
                  </>
                )}

                {command.intent === 'habit' && habitDraft && (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="t-card" style={{ color: 'var(--text)' }}>习惯预览</span>
                      <span className="t-small" style={{ background: '#D3E3FD', color: '#0B57D0', borderRadius: 9999, padding: '1px 8px', fontWeight: 600 }}>建习惯</span>
                    </div>

                    <input className="capsule-input" value={habitDraft.name} placeholder="习惯名，如：背单词" onChange={(e) => setHabitDraft((d) => d && { ...d, name: e.target.value })} />

                    <div className="flex flex-col gap-1">
                      <span className="t-label" style={{ color: 'var(--text3)' }}>几点提醒你？</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {SLOT_OPTIONS.map((s) => (
                          <button key={s.slot} className="chip" style={habitSlot === s.slot ? { background: 'var(--primary)', color: 'var(--primary-ink)' } : undefined} onClick={() => setHabitSlot(s.slot)}>{s.label}</button>
                        ))}
                        <input type="time" className="chip" value={habitTime} onChange={(e) => setHabitTime(e.target.value)} style={{ color: 'var(--text)' }} />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="t-label" style={{ color: 'var(--text3)' }}>每次做多少？</span>
                      <input className="chip" style={{ width: 64, color: 'var(--text)' }} inputMode="numeric" value={habitDraft.normalValue ?? ''} onChange={(e) => setHabitDraft((d) => d && { ...d, normalValue: Number(e.target.value.replace(/\D/g, '')) })} placeholder="数量" />
                      <input className="chip" style={{ width: 64, color: 'var(--text)' }} value={habitDraft.unit ?? ''} onChange={(e) => setHabitDraft((d) => d && { ...d, unit: e.target.value })} placeholder="单位" />
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="t-label" style={{ color: 'var(--text3)' }}>保底水准做多少？</span>
                      <input className="chip" style={{ width: 64, color: 'var(--text)' }} inputMode="numeric" value={habitDraft.fallbackValue ?? ''} onChange={(e) => setHabitDraft((d) => d && { ...d, fallbackValue: Number(e.target.value.replace(/\D/g, '')) })} placeholder="保底" />
                      <span className="t-small" style={{ color: 'var(--text3)' }}>例如：1 个 / 5 分钟</span>
                    </div>

                    <p className="t-small" style={{ color: 'var(--text3)' }}>提示：可以说「每天晚上 8 点，背 30 个单词，实在没空时背 5 个也算」</p>

                    <div className="flex gap-2">
                      <span className="t-small" style={{ background: '#E8F0FE', color: '#0B57D0', borderRadius: 9999, padding: '2px 10px' }}>正常 +{habitDraft.normalCoins ?? 15} 金币</span>
                      <span className="t-small" style={{ background: '#F1F3F4', color: 'var(--text2)', borderRadius: 9999, padding: '2px 10px' }}>保底 +{habitDraft.fallbackCoins ?? 3} 金币</span>
                    </div>

                    {habitDetail && (
                      <div className="flex flex-col gap-2">
                        <input className="chip" placeholder="明确愿望（可选，多个用顿号分隔）" value={(habitDraft.wishes || []).join('、')} onChange={(e) => setHabitDraft((d) => d && { ...d, wishes: e.target.value ? e.target.value.split(/[、,，]/).map((s) => s.trim()).filter(Boolean) : [] })} style={{ color: 'var(--text)' }} />
                        <label className="flex items-center gap-2">
                          <span className="t-label" style={{ color: 'var(--text3)' }}>目标总量</span>
                          <input className="chip" style={{ width: 80, color: 'var(--text)' }} inputMode="numeric" value={habitDraft.totalTarget ?? ''} onChange={(e) => setHabitDraft((d) => d && { ...d, totalTarget: Number(e.target.value.replace(/\D/g, '')) })} placeholder="自动" />
                        </label>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <button className="chip flex-1" onClick={() => { setCommand(null); setHabitDraft(null); setInput('') }}>取消</button>
                      <button className="chip" onClick={() => setHabitDetail((v) => !v)}>详细编辑</button>
                      <button className="chip flex-1" disabled={!canCreateHabit} style={{ background: canCreateHabit ? 'var(--primary)' : 'var(--surface)', color: canCreateHabit ? 'var(--primary-ink)' : 'var(--text3)' }} onClick={createHabit}>确认创建</button>
                    </div>
                  </div>
                )}
              </>
            ) : null}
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
