import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CalendarDays,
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
import type { Task, ScheduleSlot, ScheduledHabit } from '../types'
import { QUADRANTS } from '../data'
import { useApp } from '../store'
import { Brand } from '../icons'
import { TaskEditor, TaskDraft, deadlineLabel, effectiveTime, isDueToday, sortTasks, WEEKDAYS, dayStr } from './shared'
import { estimateHabitGoal, parseCommand } from '../ai'
import type { CommandResult, HabitCommandDraft, HabitQuestionField, ParsedTask } from '../ai'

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

const SLOT_LABEL: Record<ScheduleSlot, string> = { morning: '早晨', afternoon: '下午', evening: '晚上' }

const EXAMPLE_HINTS = [
  '每天晚上 8 点提醒我背 30 个单词',
  '帮我创建一个健身习惯',
  '打开应用监控',
]

const INTENT_TABS: { intent: 'task' | 'habit' | 'schedule' | 'navigate' | 'guard'; label: string }[] = [
  { intent: 'task', label: '记任务' },
  { intent: 'habit', label: '建习惯' },
  { intent: 'schedule', label: '排日程' },
  { intent: 'navigate', label: '找功能' },
  { intent: 'guard', label: '防沉迷' },
]

const PALETTE = ['#0B57D0', '#146C2E', '#B3261E', '#9A6700', '#02638E', '#6E41E2', '#00838F']

function slotForTime(time: string): ScheduleSlot {
  const h = Number(time.split(':')[0] || '0')
  if (h < 12) return 'morning'
  if (h < 18) return 'afternoon'
  return 'evening'
}

const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六']

function weekdayPhrase(weekdays?: number[]): string {
  if (!weekdays || weekdays.length === 0 || weekdays.length === 7) return '每天'
  return '每周' + [...weekdays].sort((a, b) => a - b).map((w) => WEEKDAY_NAMES[w]).join('/')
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
  const { tasks, coins, settings, completeTask, undoTask, addTask, habits, scheduledHabits, completeScheduledHabit, stepScheduledHabit, undoStepScheduledHabit, undoScheduledHabit, addHabit, scheduleHabit, dayOverrides, addDayOverride } = useApp()
  const [input, setInput] = useState('')
  const [editing, setEditing] = useState<null | 'single' | 'periodic'>(null)
  const [focused, setFocused] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [command, setCommand] = useState<CommandResult | null>(null)
  const [habitDraft, setHabitDraft] = useState<HabitCommandDraft | null>(null)
  const [habitDetail, setHabitDetail] = useState(false)
  const [editingDraft, setEditingDraft] = useState<Partial<TaskDraft> | null>(null)
  const animatedCoins = useAnimatedNumber(coins)
  const reqSeq = useRef(0)
  const estSeqRef = useRef(0)

  const todayStr = dayStr(new Date())
  const overrideFor = (kind: 'task' | 'habit', refId: string, date: string) => dayOverrides.find((o) => o.kind === kind && o.refId === refId && o.date === date)
  const movedHereToday = (kind: 'task' | 'habit', refId: string) => dayOverrides.some((o) => o.kind === kind && o.refId === refId && o.action === 'move' && o.toDate === todayStr)
  const habitDueToday = (sch: ScheduledHabit): boolean => {
    const ov = overrideFor('habit', sch.id, todayStr)
    if (ov && (ov.action === 'skip' || ov.action === 'move')) return false
    if (sch.weekdays && sch.weekdays.length > 0 && !sch.weekdays.includes(new Date().getDay())) return movedHereToday('habit', sch.id)
    return true
  }

  const todayOpen = useMemo(() => sortTasks(tasks.filter((t) => {
    const ov = overrideFor('task', t.id, todayStr)
    if (ov && (ov.action === 'skip' || ov.action === 'move')) return false
    if (isDueToday(t, new Date())) return true
    return movedHereToday('task', t.id)
  })), [tasks, dayOverrides, todayStr])

  const todayDone = useMemo(() => sortTasks(tasks.filter((t) => {
    const ov = overrideFor('task', t.id, todayStr)
    if (ov && (ov.action === 'skip' || ov.action === 'move')) return false
    return !!t.lastDoneAt && dayStr(new Date(t.lastDoneAt)) === todayStr
  })), [tasks, dayOverrides, todayStr])

  const runCommand = async (raw?: string, force?: 'task' | 'habit' | 'schedule' | 'navigate' | 'guard') => {
    const text = (raw ?? input).trim()
    if (!text) return
    const seq = ++reqSeq.current
    setAiLoading(true)
    setCommand(null)
    try {
      const r = await parseCommand(settings.deepseekKey, text, force, { tasks, habits, scheduledHabits })
      if (seq !== reqSeq.current) return
      setCommand(r)
      if (r.intent === 'habit') {
        setHabitDraft({ ...r.draft })
        setHabitDetail(false)
        // 测算前移：生成预览卡时即完成科学总量测算，预览值即落库值
        const est = await estimateHabitGoal(settings.deepseekKey, {
          name: r.draft.name,
          wishes: r.draft.wishes || [],
          normalAction: r.draft.normalValue && r.draft.unit ? `${weekdayPhrase(r.draft.weekdays)} ${r.draft.name} ${r.draft.normalValue} ${r.draft.unit}` : r.draft.name,
          fallbackAction: r.draft.fallbackValue && r.draft.unit ? `保底 ${r.draft.fallbackValue} ${r.draft.unit}` : '',
          kind: r.draft.kind,
        }).catch(() => null)
        if (seq !== reqSeq.current) return
        setHabitDraft((prev) => {
          if (!prev) return prev
          return {
            ...prev,
            totalTarget: est?.totalTarget ?? prev.totalTarget,
            normalCoins: est?.normalCoins ?? prev.normalCoins,
            fallbackCoins: est?.fallbackCoins ?? prev.fallbackCoins,
            anyAmountCounts: prev.anyAmountCounts ?? true,
            stepValue: prev.stepValue ?? Math.max(1, Math.round((prev.normalValue || 1) / 3)),
          }
        })
      }
    } catch {
      if (seq === reqSeq.current) setCommand({ intent: 'unknown', message: '没解析出来，请换一种说法' })
    } finally {
      if (seq === reqSeq.current) setAiLoading(false)
    }
  }

  const addFromEditor = (d: TaskDraft) => {
    addTask(d)
    setEditing(null)
    setEditingDraft(null)
  }

  const applyTaskList = (next: ParsedTask[]) => {
    if (!command || (command.intent !== 'task' && command.intent !== 'schedule')) return
    if (next.length === 0) {
      setCommand(null)
      setInput('')
    } else {
      setCommand({ ...command, tasks: next })
    }
  }

  const addOneTask = (i: number) => {
    if (!command || (command.intent !== 'task' && command.intent !== 'schedule')) return
    const t = command.tasks[i]
    if (!t) return
    addTask({ ...t, dayTimes: t.dayTimes || {} })
    applyTaskList(command.tasks.filter((_, idx) => idx !== i))
  }

  const removeOneTask = (i: number) => {
    if (!command || (command.intent !== 'task' && command.intent !== 'schedule')) return
    applyTaskList(command.tasks.filter((_, idx) => idx !== i))
  }

  const editOneTask = (i: number) => {
    if (!command || (command.intent !== 'task' && command.intent !== 'schedule')) return
    const t = command.tasks[i]
    if (!t) return
    setEditingDraft({ ...t })
    setEditing('single')
    applyTaskList(command.tasks.filter((_, idx) => idx !== i))
  }

  const confirmAllTasks = () => {
    if (!command || (command.intent !== 'task' && command.intent !== 'schedule')) return
    command.tasks.forEach((t) => addTask({ ...t, dayTimes: t.dayTimes || {} }))
    setCommand(null)
    setInput('')
  }

  const cancelCommand = () => {
    setCommand(null)
    setInput('')
    setHabitDraft(null)
  }

  const createHabit = () => {
    if (!habitDraft || !canCreateHabit) return
    const unit = habitDraft.unit!
    const normalValue = habitDraft.normalValue!
    const fallbackValue = habitDraft.fallbackValue!
    const normalAction = `${habitDraft.name.trim()} ${normalValue} ${unit}`
    const fallbackAction = habitDraft.fallbackAction || `保底 ${fallbackValue} ${unit}`
    const habit = addHabit({
      name: habitDraft.name.trim(),
      wishes: habitDraft.wishes || [],
      kind: habitDraft.kind ?? 'quantifiable',
      normalAction,
      fallbackAction,
      unit,
      totalTarget: habitDraft.totalTarget!,
      normalValue,
      stepValue: habitDraft.stepValue ?? 1,
      anyAmountCounts: habitDraft.anyAmountCounts ?? true,
      fallbackValue,
      normalCoins: habitDraft.normalCoins!,
      fallbackCoins: habitDraft.fallbackCoins!,
      color: PALETTE[habits.length % PALETTE.length],
    })
    const slot = habitDraft.slot ?? (habitDraft.time ? slotForTime(habitDraft.time) : null)
    if (slot) {
      scheduleHabit(habit.id, slot, habitDraft.time || undefined, habitDraft.weekdays)
    }
    setCommand(null)
    setHabitDraft(null)
    setInput('')
  }

  const completeHabit = (scheduleId: string, mode: 'normal' | 'fallback', el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    completeScheduledHabit(scheduleId, mode, { x: r.left + r.width / 2, y: r.top + r.height / 2 })
  }

  const answerQuestion = (field: HabitQuestionField, value: string | number | number[]) => {
    setHabitDraft((d) => {
      if (!d) return d
      const next = { ...d, questions: d.questions.filter((q) => q.field !== field) }
      if (field === 'slot') next.slot = value as ScheduleSlot
      else if (field === 'time') next.time = String(value)
      else if (field === 'weekdays') next.weekdays = value as number[]
      else if (field === 'unit') next.unit = String(value)
      else if (field === 'normalValue') {
        next.normalValue = Number(value)
        next.stepValue = Math.max(1, Math.round(Number(value) / 3))
      } else if (field === 'fallbackValue') next.fallbackValue = Number(value)
      return next
    })
    // 回答了单位或数量后，用最新 unit + normalValue 重新测算总量与金币
    if (field === 'unit' || field === 'normalValue') {
      const cur = habitDraft
      if (cur) {
        const u = field === 'unit' ? String(value) : (cur.unit || '')
        const nv = field === 'normalValue' ? Number(value) : (cur.normalValue || 0)
        if (u && nv > 0) {
          const seq = ++estSeqRef.current
          estimateHabitGoal(settings.deepseekKey, {
            name: cur.name,
            wishes: cur.wishes || [],
            normalAction: `${cur.name} ${nv} ${u}`,
            fallbackAction: cur.fallbackValue ? `保底 ${cur.fallbackValue} ${u}` : '',
            kind: cur.kind,
          })
            .then((est) => {
              if (seq !== estSeqRef.current) return
              setHabitDraft((prev) => prev ? { ...prev, totalTarget: est.totalTarget, normalCoins: est.normalCoins, fallbackCoins: est.fallbackCoins } : prev)
            })
            .catch(() => {})
        }
      }
    }
  }

  const toggleWeekday = (day: number) => {
    setHabitDraft((d) => {
      if (!d) return d
      const cur = d.weekdays ?? []
      const weekdays = cur.includes(day) ? cur.filter((w) => w !== day) : [...cur, day].sort((a, b) => a - b)
      return { ...d, weekdays, questions: d.questions.filter((q) => q.field !== 'weekdays') }
    })
  }

  const canCreateHabit = !!habitDraft && !!habitDraft.name.trim() && (!!habitDraft.slot || !!habitDraft.time) && !!habitDraft.unit && !!habitDraft.normalValue && habitDraft.normalValue > 0 && !!habitDraft.fallbackValue && habitDraft.fallbackValue > 0 && habitDraft.questions.length === 0 && !!habitDraft.totalTarget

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

        {editing && <div style={{ marginTop: 12 }}><TaskEditor initialType={editing} initialDraft={editingDraft ?? undefined} onAdd={addFromEditor} onCancel={() => { setEditing(null); setEditingDraft(null) }} /></div>}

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
                    const active = tab.intent === command.intent
                    return (
                      <button key={tab.intent} className="chip" style={active ? { background: 'var(--primary)', color: 'var(--primary-ink)' } : undefined} onClick={() => runCommand(undefined, tab.intent)}>
                        {tab.label}
                      </button>
                    )
                  })}
                </div>

                {command.intent === 'unknown' && (
                  <>
                    <p className="t-label" style={{ color: 'var(--text2)' }}>{command.message}</p>
                    <button className="chip self-start" onClick={() => { setEditingDraft({ title: input.trim() }); setEditing('single') }}>手动创建任务</button>
                  </>
                )}

                {command.intent === 'navigate' && (
                  <button className="chip self-start" style={{ background: 'var(--primary)', color: 'var(--primary-ink)', display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={() => { onNavigate(command.target); setCommand(null); setInput('') }}>
                    {NAV_LABELS[command.target] ?? '打开功能'} <ArrowRight size={15} strokeWidth={1.75} />
                  </button>
                )}

                {command.intent === 'guard' && (
                  <>
                    <p className="t-label" style={{ color: 'var(--text2)' }}>{command.message}</p>
                    <button className="chip self-start" style={{ background: 'var(--primary)', color: 'var(--primary-ink)', display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={() => { onNavigate(command.target); setCommand(null); setInput('') }}>
                      去应用监控里改 <ArrowRight size={15} strokeWidth={1.75} />
                    </button>
                  </>
                )}

                {(command.intent === 'task' || command.intent === 'schedule') && (
                  <>
                    {command.intent === 'schedule' && command.override ? (
                      <div className="flex flex-col gap-3">
                        <span className="t-label" style={{ color: 'var(--text2)' }}>单日调整预览</span>
                        <p className="t-body" style={{ color: 'var(--text)' }}>
                          {command.override.action === 'skip'
                            ? `${command.override.date} 跳过：${command.override.title}`
                            : `将 ${command.override.date} 的「${command.override.title}」改到 ${command.override.toDate}`}
                        </p>
                        <div className="flex gap-2">
                          <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => { addDayOverride({ kind: command.override!.kind, refId: command.override!.refId, date: command.override!.date, action: command.override!.action, toDate: command.override!.toDate }); setCommand(null); setInput('') }}>确认调整</button>
                          <button className="chip" onClick={cancelCommand}>取消</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="t-label" style={{ color: 'var(--text2)' }}>{command.intent === 'task' ? 'AI 解析结果（记任务）' : '一次性日程预览'}</span>
                          <div className="flex gap-1.5">
                            <button className="chip" onClick={cancelCommand}>取消</button>
                            <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={confirmAllTasks}>全部添加</button>
                          </div>
                        </div>
                        {command.local && (
                          <p className="t-small" style={{ color: '#8D5B00' }}>本地模式未做智能拆解，可在详细编辑里手动拆分。</p>
                        )}
                        {command.tasks.map((t, i) => (
                          <div key={i} className="task-card">
                            <div className="min-w-0 flex-1">
                              <span className="t-body" style={{ color: 'var(--text)' }}>{t.title}</span>
                              <p className="t-label" style={{ color: 'var(--text3)' }}>
                                {t.type === 'periodic' ? `周期 · 周${t.weekdays.map((w) => WEEKDAYS[w]).join('/')}` : '单次'}{t.execTime ? ` · ${t.execTime}` : ''}{t.deadline ? ` · ${t.deadline === dayStr(new Date()) ? '今天' : t.deadline}` : ''} · {t.coins} 金币
                              </p>
                            </div>
                            <button className="chip" onClick={() => addOneTask(i)}>添加</button>
                            <button className="chip" onClick={() => editOneTask(i)}>编辑</button>
                            <button className="t-body" style={{ color: 'var(--text3)' }} onClick={() => removeOneTask(i)}>×</button>
                          </div>
                        ))}
                      </>
                    )}
                  </>
                )}

                {command.intent === 'habit' && habitDraft && (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="t-card" style={{ color: 'var(--text)' }}>习惯预览</span>
                      <span className="t-small" style={{ background: '#D3E3FD', color: '#0B57D0', borderRadius: 9999, padding: '1px 8px', fontWeight: 600 }}>建习惯</span>
                    </div>

                    <input className="capsule-input" value={habitDraft.name} placeholder="习惯名，如：背单词" onChange={(e) => setHabitDraft((d) => d && { ...d, name: e.target.value })} />

                    {/* 已确认字段摘要 */}
                    {(habitDraft.slot || habitDraft.time || habitDraft.weekdays || habitDraft.unit || (habitDraft.normalValue || 0) > 0 || (habitDraft.fallbackValue || 0) > 0) && (
                      <div className="flex flex-wrap gap-1.5">
                        {habitDraft.slot && <span className="chip">{SLOT_LABEL[habitDraft.slot]}</span>}
                        {habitDraft.time && <span className="chip">提醒 {habitDraft.time}</span>}
                        {habitDraft.weekdays && <span className="chip">{weekdayPhrase(habitDraft.weekdays)}</span>}
                        {habitDraft.unit && <span className="chip">单位：{habitDraft.unit}</span>}
                        {(habitDraft.normalValue || 0) > 0 && <span className="chip">每次 +{habitDraft.normalValue} {habitDraft.unit || ''}</span>}
                        {(habitDraft.fallbackValue || 0) > 0 && <span className="chip">保底 +{habitDraft.fallbackValue}</span>}
                      </div>
                    )}

                    {/* 待确认问题（点选项即回填） */}
                    {habitDraft.questions.map((q) => (
                      <div key={q.field} className="flex flex-col gap-1">
                        <span className="t-label" style={{ color: 'var(--text)' }}>{q.label}</span>
                        <span className="t-small" style={{ color: 'var(--text3)' }}>{q.hint}</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(q.options || []).map((o) => (
                            <button key={String(o.value)} className="chip" onClick={() => answerQuestion(q.field, o.value)}>{o.label}</button>
                          ))}
                        </div>
                        {q.field === 'weekdays' && (
                          <div className="flex flex-wrap gap-1">
                            {WEEKDAY_NAMES.map((n, d) => (
                              <button key={d} className="chip" style={(habitDraft.weekdays || []).includes(d) ? { background: 'var(--primary)', color: 'var(--primary-ink)' } : undefined} onClick={() => toggleWeekday(d)}>周{n}</button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}

                    {/* 测算结果（预览主区域展示，所见即所得） */}
                    {habitDraft.totalTarget != null && (
                      <div className="flex flex-wrap gap-1.5">
                        <span className="chip">总量 {habitDraft.totalTarget} {habitDraft.unit || ''}</span>
                        <span className="chip">正常 +{habitDraft.normalCoins ?? 0} 金币</span>
                        <span className="chip">保底 +{habitDraft.fallbackCoins ?? 0} 金币</span>
                        <span className="chip">每次 +{habitDraft.stepValue ?? 1}</span>
                      </div>
                    )}

                    {habitDetail && (
                      <div className="flex flex-col gap-2">
                        <input type="time" className="chip" value={habitDraft.time ?? ''} onChange={(e) => setHabitDraft((d) => d && { ...d, time: e.target.value, questions: d.questions.filter((q) => q.field !== 'time') })} style={{ color: 'var(--text)', alignSelf: 'flex-start' }} />
                        <input className="chip" placeholder="明确愿望（可选，多个用顿号分隔）" value={(habitDraft.wishes || []).join('、')} onChange={(e) => setHabitDraft((d) => d && { ...d, wishes: e.target.value ? e.target.value.split(/[、,，]/).map((s) => s.trim()).filter(Boolean) : [] })} style={{ color: 'var(--text)' }} />
                        <label className="flex items-center gap-2">
                          <span className="t-label" style={{ color: 'var(--text3)' }}>目标总量</span>
                          <input className="chip" style={{ width: 80, color: 'var(--text)' }} inputMode="numeric" value={habitDraft.totalTarget ?? ''} onChange={(e) => setHabitDraft((d) => d && { ...d, totalTarget: Number(e.target.value.replace(/\D/g, '')) })} placeholder="自动测算" />
                        </label>
                        <label className="flex items-center gap-2">
                          <span className="t-label" style={{ color: 'var(--text3)' }}>每次增量</span>
                          <input className="chip" style={{ width: 80, color: 'var(--text)' }} inputMode="numeric" value={habitDraft.stepValue ?? ''} onChange={(e) => setHabitDraft((d) => d && { ...d, stepValue: Number(e.target.value.replace(/\D/g, '')) })} placeholder="1" />
                        </label>
                      </div>
                    )}

                    {!canCreateHabit && (
                      <p className="t-small" style={{ color: '#B3261E' }}>
                        还差：{[!habitDraft.name.trim() && '习惯名', (!habitDraft.slot && !habitDraft.time) && '时段/时刻', !habitDraft.unit && '单位', !habitDraft.normalValue && '每次数量', !habitDraft.fallbackValue && '保底数量', !habitDraft.totalTarget && '总量'].filter(Boolean).join('、')}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <button className="chip flex-1" onClick={cancelCommand}>取消</button>
                      <button className="chip" onClick={() => setHabitDetail((v) => !v)}>详细编辑</button>
                      <button className="chip flex-1" disabled={!canCreateHabit} style={{ background: canCreateHabit ? 'var(--primary)' : 'var(--surface)', color: canCreateHabit ? 'var(--primary-ink)' : 'var(--text3)' }} onClick={createHabit}>确认创建</button>
                    </div>
                  </div>
                )}
              </>
            ) : null}
          </div>
        )}

        {/* 三个区域入口（日程 / 学习区 / 习惯培养） */}
        <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          <button
            onClick={() => onNavigate('calendar')}
            style={{ height: 56, borderRadius: 28, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--text)', fontSize: 'var(--fs-body)', fontWeight: 500, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}
          >
            <CalendarDays size={18} strokeWidth={1.75} />
            <span>日程</span>
          </button>
          <button
            onClick={() => onNavigate('study')}
            style={{ height: 56, borderRadius: 28, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--text)', fontSize: 'var(--fs-body)', fontWeight: 500, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}
          >
            <GraduationCap size={18} strokeWidth={1.75} />
            <span>学习区</span>
          </button>
          <button
            onClick={() => onNavigate('habits')}
            data-fire-target="coins"
            style={{ height: 56, borderRadius: 28, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--text)', minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}
          >
            <Sparkles size={18} strokeWidth={1.75} />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.15 }}>
              <span style={{ fontSize: 'var(--fs-body)', fontWeight: 500 }}>习惯培养</span>
              <span className="tabular" style={{ fontSize: 'var(--fs-label)', color: 'var(--text3)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                <Coins size={11} strokeWidth={1.75} />
                {animatedCoins}
              </span>
            </div>
          </button>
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
                      if (!habitDueToday(sch)) return null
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
