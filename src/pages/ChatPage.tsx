import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Send, Sparkles } from 'lucide-react'
import type { ScheduleSlot, ScheduledHabit, Task } from '../types'
import { useApp, uid } from '../store'
import { TaskEditor, TaskDraft, WEEKDAYS, dayStr } from './shared'
import { parseCommand, estimateHabitGoal } from '../ai'
import type { CommandResult, HabitCommandDraft, HabitQuestionField, ParsedTask } from '../ai'
import { launchApp, vibrate } from '../nativeMonitor'

const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六']
const SLOT_LABEL: Record<ScheduleSlot, string> = { morning: '早晨', afternoon: '下午', evening: '晚上' }
const PALETTE = ['#0B57D0', '#146C2E', '#B3261E', '#9A6700', '#02638E', '#6E41E2', '#00838F']
const NAV_LABELS: Record<string, string> = {
  monitor: '打开应用监控', study: '打开学习区', growth: '打开复利成长', bank: '打开愿望商店',
  habits: '打开习惯培养', schedule: '打开习惯日程', todos: '打开任务清单', quotes: '打开金句与故事',
  diary: '打开日记随笔', memos: '打开备忘录', boredom: '打开无聊急救', settings: '打开设置',
}

function weekdayPhrase(weekdays?: number[]): string {
  if (!weekdays || weekdays.length === 0 || weekdays.length === 7) return '每天'
  return '每周' + [...weekdays].sort((a, b) => a - b).map((w) => WEEKDAY_NAMES[w]).join('/')
}

function slotForTime(time: string): ScheduleSlot {
  const h = Number(time.split(':')[0] || '0')
  if (h < 12) return 'morning'
  if (h < 18) return 'afternoon'
  return 'evening'
}

export interface Msg {
  id: string
  role: 'user' | 'ai'
  text?: string
  done?: boolean
}

export function ChatPage({ onClose, onNavigate, messages, setMessages }: { onClose: () => void; onNavigate: (t: string) => void; messages: Msg[]; setMessages: React.Dispatch<React.SetStateAction<Msg[]>> }) {
  const { settings, tasks, habits, scheduledHabits, studyApps, addTask, addHabit, scheduleHabit, addDayOverride } = useApp()
  const [input, setInput] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [command, setCommand] = useState<CommandResult | null>(null)
  const [habitDraft, setHabitDraft] = useState<HabitCommandDraft | null>(null)
  const [habitDetail, setHabitDetail] = useState(false)
  const [editing, setEditing] = useState<null | 'single' | 'periodic'>(null)
  const [editingDraft, setEditingDraft] = useState<Partial<TaskDraft> | null>(null)
  const reqSeq = useRef(0)
  const estSeqRef = useRef(0)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const pushMsg = (m: Omit<Msg, 'id'>) => setMessages((ms) => [...ms, { ...m, id: uid() }])

  useEffect(() => {
    if (messages.length === 0) {
      vibrate()
      pushMsg({ role: 'ai', text: '想让我帮你做什么？可以直接说，比如「明天下午 3 点提醒我开会」。' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, command, aiLoading, habitDraft])

  const send = async () => {
    const text = input.trim()
    if (!text || aiLoading) return
    vibrate()
    setInput('')
    pushMsg({ role: 'user', text })
    setAiLoading(true)
    setCommand(null)
    const seq = ++reqSeq.current
    try {
      const history = messages.slice(-8).map((m) => `${m.role === 'user' ? '用户' : 'AI'}：${m.text || ''}`).join('\n')
      const r = await parseCommand(settings.deepseekKey, text, undefined, { tasks, habits, scheduledHabits, studyApps }, history)
      if (seq !== reqSeq.current) return
      if (r.intent === 'chat') {
        pushMsg({ role: 'ai', text: r.local ? `（本地模式）${r.reply}` : r.reply })
        setCommand(null)
        return
      }
      setCommand(r)
      if (r.intent === 'habit') {
        setHabitDraft({ ...r.draft })
        setHabitDetail(false)
        const est = await estimateHabitGoal(settings.deepseekKey, {
          name: r.draft.name,
          wishes: r.draft.wishes || [],
          normalAction: r.draft.normalValue && r.draft.unit ? `${r.draft.name} ${r.draft.normalValue} ${r.draft.unit}` : r.draft.name,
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

  const finish = (text: string) => {
    vibrate()
    pushMsg({ role: 'ai', text, done: true })
    setCommand(null)
    setHabitDraft(null)
    setInput('')
  }

  const addFromEditor = (d: TaskDraft) => {
    addTask(d)
    setEditing(null)
    setEditingDraft(null)
    finish(`已创建任务：${d.title.trim()}`)
  }

  const confirmTasks = (list: ParsedTask[]) => {
    list.forEach((t) => addTask({ ...t, dayTimes: t.dayTimes || {} }))
    finish(list.length > 1 ? `已创建 ${list.length} 个任务` : `已创建任务：${list[0]?.title ?? ''}`)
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
    if (slot) scheduleHabit(habit.id, slot, habitDraft.time || undefined, habitDraft.weekdays)
    finish(`已创建习惯：${habit.name}`)
  }

  const answerQuestion = (field: HabitQuestionField, value: string | number | number[]) => {
    setHabitDraft((d) => {
      if (!d) return d
      const next = { ...d, questions: d.questions.filter((q) => q.field !== field) }
      if (field === 'slot') next.slot = value as ScheduleSlot
      else if (field === 'time') next.time = String(value)
      else if (field === 'weekdays') next.weekdays = value as number[]
      else if (field === 'unit') next.unit = String(value)
      else if (field === 'normalValue') { next.normalValue = Number(value); next.stepValue = Math.max(1, Math.round(Number(value) / 3)) }
      else if (field === 'fallbackValue') next.fallbackValue = Number(value)
      return next
    })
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
          }).then((est) => {
            if (seq !== estSeqRef.current) return
            setHabitDraft((prev) => prev ? { ...prev, totalTarget: est.totalTarget, normalCoins: est.normalCoins, fallbackCoins: est.fallbackCoins } : prev)
          }).catch(() => {})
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

  const confirmOverride = (ov: { kind: 'task' | 'habit'; refId: string; date: string; action: 'skip' | 'move'; toDate?: string; title: string }) => {
    addDayOverride({ kind: ov.kind, refId: ov.refId, date: ov.date, action: ov.action, toDate: ov.toDate })
    finish(ov.action === 'skip' ? `已跳过：${ov.title}` : `已将「${ov.title}」改期`)
  }

  const renderCommand = () => {
    if (!command) return null
    const c = command
    return (
      <div className="chat-bubble ai" style={{ alignSelf: 'flex-start' }}>
        {c.intent === 'unknown' && (
          <div className="flex flex-col gap-2">
            <p className="t-body" style={{ color: 'var(--text2)' }}>{c.message}</p>
            <button className="chip self-start" onClick={() => { setEditingDraft({ title: input.trim() || '新任务' }); setEditing('single') }}>手动创建任务</button>
          </div>
        )}
        {c.intent === 'navigate' && (
          <button className="chip self-start" style={{ background: 'var(--primary)', color: 'var(--primary-ink)', display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={() => { if (c.launchPackage) launchApp(c.launchPackage); onNavigate(c.target); onClose() }}>
            {NAV_LABELS[c.target] ?? '打开功能'} <ArrowRight size={15} strokeWidth={1.75} />
          </button>
        )}
        {c.intent === 'guard' && (
          <div className="flex flex-col gap-2">
            <p className="t-body" style={{ color: 'var(--text2)' }}>{c.message}</p>
            <button className="chip self-start" style={{ background: 'var(--primary)', color: 'var(--primary-ink)', display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={() => { onNavigate(c.target); onClose() }}>
              去应用监控里改 <ArrowRight size={15} strokeWidth={1.75} />
            </button>
          </div>
        )}
        {(c.intent === 'task' || c.intent === 'schedule') && (
          <div className="flex flex-col gap-2">
            {c.intent === 'schedule' && c.override ? (
              <div className="flex flex-col gap-2">
                <p className="t-body" style={{ color: 'var(--text)' }}>
                  {c.override.action === 'skip' ? `${c.override.date} 跳过：${c.override.title}` : `将 ${c.override.date} 的「${c.override.title}」改到 ${c.override.toDate}`}
                </p>
                <div className="flex gap-2">
                  <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => confirmOverride({ ...c.override!, title: c.override!.title })}>确认调整</button>
                  <button className="chip" onClick={() => setCommand(null)}>取消</button>
                </div>
              </div>
            ) : (
              <>
                <span className="t-label" style={{ color: 'var(--text2)' }}>{c.intent === 'task' ? 'AI 解析结果' : '一次性日程'}</span>
                {c.local && <p className="t-small" style={{ color: '#8D5B00' }}>本地模式未做智能拆解，可在手动编辑里拆分。</p>}
                {c.tasks.map((t, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="t-body" style={{ color: 'var(--text)', flex: 1, minWidth: 0 }}>{t.title}{t.deadline ? ` · ${t.deadline === dayStr(new Date()) ? '今天' : t.deadline}` : ''}</span>
                    <button className="chip" style={{ padding: '3px 8px', fontSize: 12 }} onClick={() => { setEditingDraft({ ...t }); setEditing('single') }}>编辑</button>
                  </div>
                ))}
                <div className="flex gap-2">
                  <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => confirmTasks(c.tasks)}>全部添加</button>
                  <button className="chip" onClick={() => setCommand(null)}>取消</button>
                </div>
              </>
            )}
          </div>
        )}
        {c.intent === 'habit' && habitDraft && (
          <div className="flex flex-col gap-2" style={{ minWidth: 0 }}>
            <span className="t-label" style={{ color: 'var(--text2)' }}>习惯预览</span>
            <input className="chip" value={habitDraft.name} placeholder="习惯名" onChange={(e) => setHabitDraft((d) => d && { ...d, name: e.target.value })} style={{ color: 'var(--text)' }} />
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
            {habitDraft.totalTarget != null && (
              <div className="flex flex-wrap gap-1.5">
                <span className="chip">总量 {habitDraft.totalTarget} {habitDraft.unit || ''}</span>
                <span className="chip">正常 +{habitDraft.normalCoins ?? 0} 金币</span>
                <span className="chip">保底 +{habitDraft.fallbackCoins ?? 0} 金币</span>
              </div>
            )}
            <div className="flex gap-2">
              <button className="chip flex-1" onClick={() => setCommand(null)}>取消</button>
              <button className="chip flex-1" disabled={!canCreateHabit} style={{ background: canCreateHabit ? 'var(--primary)' : 'var(--surface)', color: canCreateHabit ? 'var(--primary-ink)' : 'var(--text3)' }} onClick={createHabit}>确认创建</button>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'var(--canvas)', display: 'flex', flexDirection: 'column' }}>
      <header className="page-header">
        <button className="back-btn" onClick={onClose} aria-label="返回"><ArrowLeft size={20} strokeWidth={1.75} /></button>
        <span className="page-title" style={{ fontWeight: 500 }}>AI 指挥</span>
        <span style={{ width: 40 }} />
      </header>

      <div ref={scrollRef} className="no-scroll flex flex-col" style={{ flex: 1, padding: 16, gap: 12, overflowY: 'auto' }}>
        {messages.map((m) => (
          <div key={m.id} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
            {m.role === 'user' ? (
              <div style={{ maxWidth: '80%', padding: '10px 14px', borderRadius: 18, borderBottomRightRadius: 4, background: 'var(--primary)', color: 'var(--primary-ink)' }}>
                <span className="t-body" style={{ color: 'inherit' }}>{m.text}</span>
              </div>
            ) : (
              <div style={{ maxWidth: '88%', padding: '10px 14px', borderRadius: 18, borderBottomLeftRadius: 4, background: 'var(--surface-high)' }}>
                {m.done ? (
                  <span className="t-body" style={{ color: '#137333', display: 'inline-flex', alignItems: 'center', gap: 5 }}><Check size={15} strokeWidth={2.25} /> {m.text}</span>
                ) : (
                  <span className="t-body" style={{ color: 'var(--text)' }}>{m.text}</span>
                )}
              </div>
            )}
          </div>
        ))}
        {command && (
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>{renderCommand()}</div>
        )}
        {aiLoading && <p className="t-small" style={{ color: 'var(--text3)', padding: '0 4px' }}>AI 正在思考…</p>}
      </div>

      {editing && <div style={{ padding: '0 16px 8px' }}><TaskEditor initialType={editing} initialDraft={editingDraft ?? undefined} onAdd={addFromEditor} onCancel={() => { setEditing(null); setEditingDraft(null) }} /></div>}

      <div className="flex items-center gap-2" style={{ padding: '12px 16px 16px', borderTop: '1px solid var(--surface)' }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') send() }}
          placeholder="告诉 AI 你想做什么…"
          className="flex-1"
          style={{ height: 48, borderRadius: 24, padding: '0 18px', border: '1px solid var(--border)', background: 'var(--surface)', outline: 'none', color: 'var(--text)', fontSize: 'var(--fs-body)' }}
        />
        <button onClick={send} disabled={aiLoading} aria-label="发送" style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--primary)', color: 'var(--primary-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Send size={18} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  )
}
