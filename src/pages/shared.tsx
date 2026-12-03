import React, { useEffect, useState } from 'react'
import type { Quadrant, Task, WeekParity } from '../types'
import { ArrowLeft } from 'lucide-react'
import { QUADRANTS, QUADRANT_ORDER } from '../data'
import { TimeWheelPicker, splitTime } from '../components/TimeWheelPicker'

export function PageShell({
  title,
  onBack,
  children,
  actions,
}: {
  title: string
  onBack?: () => void
  children: React.ReactNode
  actions?: React.ReactNode
}) {
  const hasHeader = !!title || !!onBack || !!actions
  return (
    <div className="page">
      {hasHeader && (
        <header className="page-header">
          {onBack && (
            <button className="back-btn" onClick={onBack} aria-label="返回">
              <ArrowLeft size={20} strokeWidth={1.75} />
            </button>
          )}
          {title && <h1 className="page-title">{title}</h1>}
          {actions}
        </header>
      )}
      <div className="page-body no-scroll">{children}</div>
    </div>
  )
}

/* ---------------- Date / weekday helpers ---------------- */
export const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

export function dayStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function weekOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 1)
  return Math.floor((d.getTime() - start.getTime()) / 86400000 / 7)
}

// 通用「今日是否已完成」判断：单次任务看 t.done；周期任务看 lastDoneAt 是否为今天（跨天自动重置）
export function isTaskDoneToday(t: Task, now: Date): boolean {
  if (t.type === 'periodic') {
    return !!t.lastDoneAt && dayStr(new Date(t.lastDoneAt)) === dayStr(now)
  }
  return t.done
}

// 仅判断「排期归属」：单次任务按 deadline 精确匹配当天；周期任务按 weekdays/parity。
// 不排除已完成项，也不把逾期单次任务铺满之后每一天（那类逻辑由 isDueToday 叠加）。
export function isDueOn(t: Task, date: Date): boolean {
  if (t.type === 'periodic') {
    if (!t.weekdays.includes(date.getDay())) return false
    if (t.parity === 'odd') return weekOfYear(date) % 2 === 1
    if (t.parity === 'even') return weekOfYear(date) % 2 === 0
    return true
  }
  return !!t.deadline && t.deadline === dayStr(date)
}

export function isDueToday(t: Task, now: Date): boolean {
  if (isTaskDoneToday(t, now)) return false
  if (t.type === 'periodic') {
    return isDueOn(t, now)
  }
  // 单次任务：逾期未完成也算进今天（deadline <= 今天）
  if (!t.deadline) return false
  const d = new Date(t.deadline + 'T00:00:00').getTime()
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).getTime()
  return d <= endOfToday
}

export function deadlineLabel(deadline: string): { text: string; urgent: boolean } {
  if (!deadline) return { text: '', urgent: false }
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const d = new Date(deadline + 'T00:00:00')
  const diff = Math.round((d.getTime() - now.getTime()) / 86400000)
  if (diff < 0) return { text: `逾期 ${-diff} 天`, urgent: true }
  if (diff === 0) return { text: '今日截止', urgent: true }
  if (diff === 1) return { text: '剩 1 天', urgent: true }
  if (diff === 2) return { text: '剩 2 天', urgent: true }
  return { text: `剩 ${diff} 天`, urgent: false }
}

export function effectiveTime(t: Task, date: Date): string {
  if (t.type === 'periodic') return t.dayTimes?.[date.getDay()] ?? t.execTime ?? ''
  return t.execTime ?? ''
}

export function sortTasks(tasks: Task[], date: Date = new Date()): Task[] {
  const qScore: Record<Quadrant, number> = { q1: 0, q2: 1, q3: 2, q4: 3 }
  return [...tasks].sort((a, b) => {
    const da = isTaskDoneToday(a, date) ? 1 : 0
    const db = isTaskDoneToday(b, date) ? 1 : 0
    if (da !== db) return da - db
    if (qScore[a.quadrant] !== qScore[b.quadrant]) return qScore[a.quadrant] - qScore[b.quadrant]
    if (a.deadline !== b.deadline) return (a.deadline || '9999') < (b.deadline || '9999') ? -1 : 1
    const ta = effectiveTime(a, date)
    const tb = effectiveTime(b, date)
    if (ta !== tb) return ta < tb ? -1 : 1
    return a.createdAt - b.createdAt
  })
}

/* ---------------- Task editor ---------------- */
export type TaskDraft = Omit<Task, 'id' | 'done' | 'doneDays' | 'lastDoneAt' | 'createdAt'>

const EMPTY_DRAFT: TaskDraft = {
  title: '',
  type: 'single',
  weekdays: [],
  parity: 'every',
  execTime: '',
  dayTimes: {},
  deadline: '',
  quadrant: 'q2',
  coins: 10,
}

const MON_FIRST = [1, 2, 3, 4, 5, 6, 0]
const pad = (n: number) => String(n).padStart(2, '0')

export function TaskEditor({ onAdd, onCancel, initialType, initialDraft }: { onAdd: (d: TaskDraft) => void; onCancel: () => void; initialType?: 'single' | 'periodic'; initialDraft?: Partial<TaskDraft> }) {
  const [d, setD] = useState<TaskDraft>({ ...EMPTY_DRAFT, ...(initialDraft ?? {}), type: initialDraft?.type ?? initialType ?? EMPTY_DRAFT.type })
  const [customWeekdays, setCustomWeekdays] = useState(false)
  const [perDayOpen, setPerDayOpen] = useState(() => Object.keys(initialDraft?.dayTimes || {}).length > 0)

  // 编辑器已挂载时 initialDraft 变化要刷新表单；type 以 initialDraft.type 优先
  useEffect(() => {
    if (!initialDraft) return
    setD((prev) => ({ ...prev, ...initialDraft, type: initialDraft.type ?? initialType ?? prev.type }))
    setPerDayOpen(Object.keys(initialDraft.dayTimes || {}).length > 0)
  }, [initialDraft, initialType])

  const toggleWeekday = (w: number) =>
    setD((prev) => {
      const on = prev.weekdays.includes(w)
      const weekdays = on ? prev.weekdays.filter((x) => x !== w) : [...prev.weekdays, w]
      const dayTimes = { ...prev.dayTimes }
      if (on) delete dayTimes[w]
      return { ...prev, weekdays, dayTimes }
    })

  const setDayTime = (day: number, val: string) =>
    setD((prev) => {
      const dayTimes = { ...prev.dayTimes }
      if (!val || val === prev.execTime) delete dayTimes[day]
      else dayTimes[day] = val
      return { ...prev, dayTimes }
    })

  const save = () => {
    if (!d.title.trim()) return
    onAdd({ ...d, title: d.title.trim(), dayTimes: perDayOpen ? d.dayTimes : {} })
    setD(EMPTY_DRAFT)
    setPerDayOpen(false)
  }

  return (
    <div className="card rise-in flex flex-col gap-4 p-5">
      <input
        value={d.title}
        onChange={(e) => setD((p) => ({ ...p, title: e.target.value }))}
        placeholder="任务标题"
        className="capsule-input"
        autoFocus
      />

      {/* type */}
      <div className="flex items-center gap-2">
        {(['single', 'periodic'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setD((p) => ({ ...p, type: t }))}
            className="chip"
            style={d.type === t ? { background: 'var(--primary)', color: 'var(--primary-ink)' } : undefined}
          >
            {t === 'single' ? '单次任务' : '周期任务'}
          </button>
        ))}
      </div>

      {/* periodic options */}
      {d.type === 'periodic' && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {([['每天', [0, 1, 2, 3, 4, 5, 6]], ['工作日', [1, 2, 3, 4, 5]], ['周末', [0, 6]]] as [string, number[]][]).map(([label, wds]) => (
              <button key={label} className="chip" onClick={() => { setD((p) => ({ ...p, weekdays: wds })); setCustomWeekdays(false) }} style={!customWeekdays && d.weekdays.join(',') === wds.join(',') ? { background: 'var(--primary)', color: 'var(--primary-ink)' } : undefined}>{label}</button>
            ))}
            <button className="chip" onClick={() => setCustomWeekdays(true)} style={customWeekdays ? { background: 'var(--primary)', color: 'var(--primary-ink)' } : undefined}>自定义</button>
          </div>
          {customWeekdays && (
            <div className="flex flex-wrap items-center gap-1.5">
              {MON_FIRST.map((i) => (
                <button key={i} onClick={() => toggleWeekday(i)} className="chip" style={d.weekdays.includes(i) ? { background: 'var(--primary)', color: 'var(--primary-ink)' } : undefined}>周{WEEKDAYS[i]}</button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-1.5" style={{ opacity: 0.75 }}>
            {(['every', 'odd', 'even'] as WeekParity[]).map((p) => (
              <button key={p} onClick={() => setD((prev) => ({ ...prev, parity: p }))} className="chip" style={d.parity === p ? { outline: '1.5px solid var(--primary)' } : undefined}>
                {p === 'every' ? '每周' : p === 'odd' ? '仅单周' : '仅双周'}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div className="min-w-0 flex-1">
              <p className="t-body" style={{ color: 'var(--text)' }}>每天时间不同</p>
              <p className="t-small" style={{ color: 'var(--text3)' }}>打开后可为周一到周日分别设置执行时间</p>
            </div>
            <button onClick={() => setPerDayOpen((v) => !v)} style={{ width: 46, height: 26, borderRadius: 13, background: perDayOpen ? 'var(--primary)' : 'var(--border)', position: 'relative', flexShrink: 0 }}>
              <span style={{ position: 'absolute', top: 3, left: perDayOpen ? 23 : 3, width: 20, height: 20, borderRadius: '50%', background: '#fff', transition: 'left 0.2s' }} />
            </button>
          </div>
          {perDayOpen && (
            <div className="flex flex-col gap-1.5">
              <span className="t-label" style={{ color: 'var(--text3)' }}>逐日执行时间（未设置则继承统一时间）</span>
              {MON_FIRST.map((day) => (
                <div key={day} className="flex flex-col gap-2">
                  <span className="t-label" style={{ color: 'var(--text3)' }}>周{WEEKDAYS[day]}</span>
                  <TimeWheelPicker
                    hour={splitTime(d.dayTimes?.[day] ?? d.execTime).hour}
                    minute={splitTime(d.dayTimes?.[day] ?? d.execTime).minute}
                    onHour={(h) => setDayTime(day, `${pad(h)}:${pad(splitTime(d.dayTimes?.[day] ?? d.execTime).minute)}`)}
                    onMinute={(m) => setDayTime(day, `${pad(splitTime(d.dayTimes?.[day] ?? d.execTime).hour)}:${pad(m)}`)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* time + deadline */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          <span className="t-label" style={{ color: 'var(--text2)' }}>执行时间</span>
          <TimeWheelPicker
            hour={splitTime(d.execTime).hour}
            minute={splitTime(d.execTime).minute}
            onHour={(h) => setD((p) => ({ ...p, execTime: `${pad(h)}:${pad(splitTime(d.execTime).minute)}` }))}
            onMinute={(m) => setD((p) => ({ ...p, execTime: `${pad(splitTime(d.execTime).hour)}:${pad(m)}` }))}
          />
        </div>
        {d.type === 'single' && (
          <label className="flex items-center gap-2">
            <span className="t-label" style={{ color: 'var(--text2)' }}>截止日期</span>
            <input type="date" value={d.deadline} onChange={(e) => setD((p) => ({ ...p, deadline: e.target.value }))} className="chip" style={{ color: 'var(--text)' }} />
          </label>
        )}
      </div>

      {/* quadrant */}
      <div className="flex flex-wrap items-center gap-1.5">
        {QUADRANT_ORDER.map((q) => (
          <button
            key={q}
            onClick={() => setD((p) => ({ ...p, quadrant: q }))}
            className="chip flex items-center gap-2"
            style={d.quadrant === q ? { outline: `2px solid ${QUADRANTS[q].color}` } : undefined}
          >
            <span style={{ width: 10, height: 10, borderRadius: 3, background: QUADRANTS[q].color, display: 'inline-block' }} />
            {QUADRANTS[q].label}
          </button>
        ))}
      </div>

      {/* coins */}
      <div className="flex justify-end gap-2">
        <button className="chip" onClick={onCancel}>取消</button>
        <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={save}>
          保存任务
        </button>
      </div>
    </div>
  )
}
