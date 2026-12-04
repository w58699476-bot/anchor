import React, { useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, CheckCircle, ChevronDown, ChevronLeft, ChevronRight, Menu, Plus, Search, X } from 'lucide-react'
import type { ScheduledHabit, Task } from '../types'
import { useApp } from '../store'
import { TaskEditor, TaskDraft, dayStr, isDueOn, effectiveTime, WEEKDAYS } from './shared'
import { vibrate } from '../nativeMonitor'
import { taskColorById, TASK_COLORS } from '../data'
import { TaskColorPicker } from '../components/TaskColorPicker'
import { useBatchSelect } from '../components/BatchBar'
import { TaskBatchBar } from '../components/TaskBatchBar'
import { TaskReminderEditor } from '../components/TaskReminderEditor'
import { TimeWheelPicker, splitTime } from '../components/TimeWheelPicker'

type CalView = 'schedule' | 'day' | 'three' | 'week' | 'month'

const VIEWS: { id: CalView; label: string }[] = [
  { id: 'schedule', label: '日程' },
  { id: 'day', label: '日' },
  { id: 'three', label: '3 天' },
  { id: 'week', label: '周' },
  { id: 'month', label: '月' },
]

interface CalItem {
  kind: 'task' | 'habit'
  id: string
  title: string
  time?: string
  done: boolean
  naturalDate: string
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
}

function monthDays(anchor: Date): Date[] {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  const start = addDays(first, -first.getDay())
  const daysInMonth = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate()
  const total = Math.ceil((first.getDay() + daysInMonth) / 7) * 7
  return Array.from({ length: total }, (_, i) => addDays(start, i))
}

function weekDays(anchor: Date): Date[] {
  const start = addDays(anchor, -anchor.getDay())
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

function threeDays(anchor: Date): Date[] {
  return Array.from({ length: 3 }, (_, i) => addDays(anchor, i))
}

function dayRange(d: Date): Date[] {
  return [d]
}

const pad = (n: number) => String(n).padStart(2, '0')

export function CalendarPage({ onBack, onNavigate }: { onBack: () => void; onNavigate: (t: string) => void }) {
  const { tasks, habits, scheduledHabits, dayOverrides, completeTask, undoTask, updateTask, removeTask, completeScheduledHabit, undoScheduledHabit, removeScheduledHabit, addDayOverride, clearDayOverride } = useApp()
  const [view, setView] = useState<CalView>('day')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [cursor, setCursor] = useState(() => new Date())
  const [selected, setSelected] = useState(() => new Date())
  const [adjust, setAdjust] = useState<null | { kind: 'task' | 'habit'; refId: string; naturalDate: string; title: string; isSingle: boolean }>(null)
  const [moveTo, setMoveTo] = useState('')
  const [editing, setEditing] = useState<null | 'single' | 'periodic'>(null)
  const [editingDraft, setEditingDraft] = useState<Partial<TaskDraft> | null>(null)
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [colorTarget, setColorTarget] = useState<string[] | null>(null)
  const [remindTarget, setRemindTarget] = useState<string[] | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const longPressTimer = useRef<number | null>(null)

  const habitById = (id: string) => habits.find((h) => h.id === id)

  function habitDueOnWeekday(sch: ScheduledHabit, weekday: number): boolean {
    return !sch.weekdays || sch.weekdays.length === 0 || sch.weekdays.includes(weekday)
  }

  function taskDone(t: Task, d: string): boolean {
    if (t.type === 'periodic') return !!t.lastDoneAt && dayStr(new Date(t.lastDoneAt)) === d
    return t.done
  }

  function itemsForDate(date: Date): CalItem[] {
    const d = dayStr(date)
    const out: CalItem[] = []
    const push = (it: CalItem) => out.push(it)
    for (const t of tasks) {
      if (!isDueOn(t, date)) continue
      const ov = dayOverrides.find((o) => o.kind === 'task' && o.refId === t.id && o.date === d)
      if (ov?.action === 'skip' || ov?.action === 'move') continue
      push({ kind: 'task', id: t.id, title: t.title, time: effectiveTime(t, date), done: taskDone(t, d), naturalDate: d })
    }
    for (const t of tasks) {
      const ov = dayOverrides.find((o) => o.kind === 'task' && o.refId === t.id && o.action === 'move' && o.toDate === d)
      if (ov) push({ kind: 'task', id: t.id, title: t.title, time: effectiveTime(t, new Date(ov.date + 'T00:00:00')), done: taskDone(t, d), naturalDate: ov.date })
    }
    for (const sch of scheduledHabits) {
      const h = habitById(sch.habitId)
      if (!h) continue
      if (!habitDueOnWeekday(sch, date.getDay())) continue
      const ov = dayOverrides.find((o) => o.kind === 'habit' && o.refId === sch.id && o.date === d)
      if (ov?.action === 'skip' || ov?.action === 'move') continue
      push({ kind: 'habit', id: sch.id, title: h.name, time: sch.timeTag, done: sch.completedDate === d, naturalDate: d })
    }
    for (const sch of scheduledHabits) {
      const h = habitById(sch.habitId)
      if (!h) continue
      const ov = dayOverrides.find((o) => o.kind === 'habit' && o.refId === sch.id && o.action === 'move' && o.toDate === d)
      if (ov) push({ kind: 'habit', id: sch.id, title: h.name, time: sch.timeTag, done: sch.completedDate === d, naturalDate: ov.date })
    }
    return out.sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0))
  }

  const todayStr = dayStr(new Date())
  const itemsOf = (d: Date) => itemsForDate(d)
  const isDailyItem = (it: CalItem): boolean => it.kind === 'habit' || tasks.find((x) => x.id === it.id)?.type === 'periodic'

  const goToday = () => {
    const t = new Date()
    setSelected(t)
    setCursor(t)
  }

  const openAdjust = (it: CalItem) => {
    const t = tasks.find((x) => x.id === it.id)
    const isSingle = it.kind === 'task' && t?.type === 'single'
    setAdjust({ kind: it.kind, refId: it.id, naturalDate: it.naturalDate, title: it.title, isSingle: !!isSingle })
    setMoveTo('')
    setConfirming(false)
  }

  const startLongPress = (it: CalItem, e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return
    if (longPressTimer.current != null) clearTimeout(longPressTimer.current)
    longPressTimer.current = window.setTimeout(() => {
      vibrate()
      openAdjust(it)
    }, 500)
  }
  const cancelLongPress = () => {
    if (longPressTimer.current != null) { clearTimeout(longPressTimer.current); longPressTimer.current = null }
  }

  const doDelete = () => {
    if (!adjust) return
    if (adjust.kind === 'task') removeTask(adjust.refId)
    else removeScheduledHabit(adjust.refId)
    setAdjust(null)
    setConfirming(false)
  }

  const hasOverride = (kind: 'task' | 'habit', refId: string, date: string) =>
    dayOverrides.some((o) => o.kind === kind && o.refId === refId && o.date === date)

  const renderItem = (it: CalItem, idx: number, isToday: boolean) => {
    return (
      <div key={`${it.kind}-${it.id}-${idx}`} className="task-card" style={{ padding: '10px 12px', opacity: it.done ? 0.55 : 1 }} onPointerDown={(e) => startLongPress(it, e)} onPointerUp={cancelLongPress} onPointerLeave={cancelLongPress}>
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: it.done ? 'var(--border)' : (it.kind === 'task' ? (taskColorById(tasks.find((x) => x.id === it.id)?.color)?.bar ?? '#0B57D0') : '#137333'), flexShrink: 0 }} />
        <div className="min-w-0 flex-1" onClick={() => { if (!isToday) openAdjust(it) }} style={{ cursor: isToday ? 'default' : 'pointer' }}>
          <span className="t-body" style={{ color: it.done ? 'var(--text3)' : 'var(--text)', textDecoration: it.done ? 'line-through' : 'none', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.title}</span>
          {it.time && <span className="t-small tabular" style={{ color: 'var(--text3)' }}>{it.time}</span>}
        </div>
        {isToday ? (
          it.done ? (
            <span onClick={(e) => { e.stopPropagation(); it.kind === 'task' ? undoTask(it.id) : undoScheduledHabit(it.id) }} style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--primary)', color: 'var(--primary-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer' }}>
              <Check size={14} strokeWidth={2.5} />
            </span>
          ) : (
            <button className="chip" style={{ padding: '4px 8px', background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              const from = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
              it.kind === 'task' ? completeTask(it.id, from) : completeScheduledHabit(it.id, 'normal', from)
            }}>打卡</button>
          )
        ) : (
          <button className="chip" style={{ padding: '4px 8px' }} onClick={() => openAdjust(it)}>调整</button>
        )}
      </div>
    )
  }

  const selItems = itemsOf(selected)
  const selIsToday = dayStr(selected) === todayStr

  const renderDayList = (date: Date) => {
    const list = itemsOf(date)
    const isToday = dayStr(date) === todayStr
    return (
      <div className="flex flex-col gap-2">
        {list.filter(isDailyItem).filter((x) => !x.done).length > 0 && (
          <>
            <span className="t-label" style={{ color: 'var(--text2)' }}>每天的</span>
            {list.filter(isDailyItem).filter((x) => !x.done).map((it, i) => renderItem(it, i, isToday))}
          </>
        )}
        {list.filter((x) => !isDailyItem(x)).filter((x) => !x.done).length > 0 && (
          <>
            <span className="t-label" style={{ color: 'var(--text2)' }}>一次性的</span>
            {list.filter((x) => !isDailyItem(x)).filter((x) => !x.done).map((it, i) => renderItem(it, i, isToday))}
          </>
        )}
        {list.some((x) => x.done) && (
          <>
            <div className="flex items-center gap-2" style={{ marginTop: 4 }}>
              <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
              <span className="t-label" style={{ color: 'var(--text3)' }}>已完成</span>
              <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
            </div>
            {list.filter((x) => x.done).map((it, i) => renderItem(it, i, isToday))}
          </>
        )}
        {list.length === 0 && <p className="t-label" style={{ color: 'var(--text3)', padding: '12px 0' }}>这一天没有安排。</p>}
      </div>
    )
  }

  const renderTimeAxis = (date: Date) => {
    const list = itemsOf(date)
    const timed = list.filter((it) => it.time && /^\d{1,2}:\d{2}$/.test(it.time))
    const allDay = list.filter((it) => !it.time || !/^\d{1,2}:\d{2}$/.test(it.time))
    const isToday = dayStr(date) === todayStr
    const now = new Date()
    return (
      <div className="flex flex-col gap-2">
        {/* 全天 */}
        {allDay.length > 0 && (
          <div className="card flex flex-col gap-1 p-3">
            <span className="t-label" style={{ color: 'var(--text3)' }}>全天 · 未设时间</span>
            {allDay.map((it, i) => renderItem(it, i, isToday))}
          </div>
        )}
        {/* 时间轴 */}
        <div className="card flex flex-col p-2" style={{ background: 'var(--surface-high)' }}>
          {Array.from({ length: 24 }, (_, h) => {
            const hourItems = timed.filter((it) => {
              const hh = Number(it.time!.split(':')[0])
              return hh === h
            })
            const isNowHour = isToday && now.getHours() === h
            return (
              <div key={h} style={{ display: 'flex', minHeight: 52, borderTop: h > 0 ? '1px solid var(--surface)' : 'none', position: 'relative' }}>
                <span className="t-small tabular" style={{ width: 40, color: 'var(--text3)', paddingTop: 2, flexShrink: 0 }}>{pad(h)}:00</span>
                <div className="flex-1 flex flex-col gap-1" onClick={() => { if (isToday && hourItems.length === 0) { setSelected(date); setEditorOpen(true) } }}>
                  {hourItems.map((it, i) => (
                    <div key={`${it.id}-${i}`} onClick={(e) => { e.stopPropagation(); openAdjust(it) }} style={{ background: it.kind === 'task' ? (taskColorById(tasks.find((x) => x.id === it.id)?.color)?.bg ?? '#DCEAFB') : '#DEF0DA', borderLeft: `3px solid ${it.kind === 'task' ? (taskColorById(tasks.find((x) => x.id === it.id)?.color)?.bar ?? '#1E6FD9') : '#3E9E4A'}`, borderRadius: 8, padding: '4px 8px', opacity: it.done ? 0.5 : 1 }}>
                      <span className="t-small" style={{ color: 'var(--text)', textDecoration: it.done ? 'line-through' : 'none' }}>{it.time} · {it.title}</span>
                    </div>
                  ))}
                </div>
                {isNowHour && (
                  <span style={{ position: 'absolute', left: 0, right: 0, top: Math.round(now.getMinutes() / 60 * 52), height: 2, background: '#4285F4' }} />
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  const renderHeader = () => {
    const label = view === 'month' ? `${cursor.getFullYear()} 年 ${cursor.getMonth() + 1} 月` : `${selected.getFullYear()} 年 ${selected.getMonth() + 1} 月`
    return (
      <header className="page-header">
        <button className="back-btn" onClick={onBack} aria-label="返回"><ArrowLeft size={20} strokeWidth={1.75} /></button>
        <button className="back-btn" onClick={() => setDrawerOpen(true)} aria-label="菜单"><Menu size={20} strokeWidth={1.75} /></button>
        <span className="t-card" style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 2 }} onClick={goToday}>{label} <ChevronDown size={16} strokeWidth={1.75} /></span>
        <span style={{ flex: 1 }} />
        <button className="back-btn" onClick={() => setSearchQuery(searchQuery ? '' : '___')} aria-label="搜索"><Search size={20} strokeWidth={1.75} /></button>
        <button className="back-btn" onClick={goToday} aria-label="回到今天"><span className="t-small tabular" style={{ fontWeight: 700, color: 'var(--primary)' }}>{new Date().getDate()}</span></button>
        <button className="back-btn" onClick={() => onNavigate('todos')} aria-label="任务清单"><CheckCircle size={20} strokeWidth={1.75} /></button>
        <button className="back-btn" onClick={() => onNavigate('settings')} aria-label="头像" style={{ background: 'var(--nav-pill)', borderRadius: '50%', width: 32, height: 32, padding: 0 }}>
          <span className="t-body" style={{ color: 'var(--primary)' }}>A</span>
        </button>
      </header>
    )
  }

  return (
    <div className="page">
      {renderHeader()}

      {/* 搜索过滤 */}
      {searchQuery && searchQuery !== '___' && (
        <div style={{ padding: '0 16px 8px' }}>
          <input autoFocus className="capsule-input" placeholder="搜索任务与习惯…" value={searchQuery === '___' ? '' : searchQuery} onChange={(e) => setSearchQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setSearchQuery('') }} />
        </div>
      )}

      <div className="page-body no-scroll" style={{ paddingBottom: 96 }}>
        {/* 日视图 */}
        {view === 'day' && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <button onClick={() => { const d = addDays(selected, -1); setSelected(d); setCursor(d) }} style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)' }}><ChevronLeft size={20} strokeWidth={1.75} /></button>
              <span className="t-card" style={{ fontWeight: 600 }}>周{WEEKDAYS[selected.getDay()]} · {selected.getMonth() + 1} 月 {selected.getDate()} 日</span>
              <button onClick={() => { const d = addDays(selected, 1); setSelected(d); setCursor(d) }} style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)' }}><ChevronRight size={20} strokeWidth={1.75} /></button>
            </div>
            {renderTimeAxis(selected)}
          </div>
        )}

        {/* 日程视图 */}
        {view === 'schedule' && (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 14 }, (_, i) => addDays(new Date(), i)).map((d) => {
              const list = itemsOf(d).filter((it) => !searchQuery || searchQuery === '___' || it.title.includes(searchQuery))
              if (list.length === 0) return null
              return (
                <div key={dayStr(d)} className="card flex gap-3 p-3">
                  <div className="flex flex-col items-center" style={{ width: 44, flexShrink: 0 }}>
                    <span className="t-small" style={{ color: 'var(--text3)' }}>周{WEEKDAYS[d.getDay()]}</span>
                    <span className="t-card tabular" style={{ fontWeight: 700, color: dayStr(d) === todayStr ? 'var(--primary)' : 'var(--text)' }}>{d.getDate()}</span>
                  </div>
                  <div className="flex-1 min-w-0">{renderDayList(d)}</div>
                </div>
              )
            })}
          </div>
        )}

        {/* 3 天视图 */}
        {view === 'three' && (
          <div className="grid grid-cols-3 gap-2">
            {threeDays(cursor).map((d) => (
              <div key={dayStr(d)} className="card flex flex-col gap-2 p-2">
                <div className="text-center">
                  <span className="t-small" style={{ color: 'var(--text3)' }}>周{WEEKDAYS[d.getDay()]}</span>
                  <span className="t-card tabular" style={{ fontWeight: 700, display: 'block', color: dayStr(d) === todayStr ? 'var(--primary)' : 'var(--text)' }}>{d.getDate()}</span>
                </div>
                {itemsOf(d).map((it, i) => (
                  <div key={i} onClick={() => { setSelected(d); openAdjust(it) }} style={{ background: it.kind === 'task' ? '#DCEAFB' : '#DEF0DA', borderRadius: 6, padding: '3px 6px', opacity: it.done ? 0.5 : 1 }}>
                    <span className="t-small" style={{ color: 'var(--text)', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.title}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* 周视图 */}
        {view === 'week' && (
          <div className="grid grid-cols-7 gap-2">
            {weekDays(cursor).map((d) => (
              <div key={dayStr(d)} className="card flex flex-col gap-2 p-2">
                <div className="text-center">
                  <span className="t-small" style={{ color: 'var(--text3)' }}>周{WEEKDAYS[d.getDay()]}</span>
                  <span className="t-card tabular" style={{ fontWeight: 700, display: 'block', color: dayStr(d) === todayStr ? 'var(--primary)' : 'var(--text)' }}>{d.getDate()}</span>
                </div>
                {itemsOf(d).map((it, i) => (
                  <div key={i} onClick={() => { setSelected(d); openAdjust(it) }} style={{ background: it.kind === 'task' ? '#DCEAFB' : '#DEF0DA', borderRadius: 6, padding: '3px 6px', opacity: it.done ? 0.5 : 1 }}>
                    <span className="t-small" style={{ color: 'var(--text)', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.title}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* 月视图 */}
        {view === 'month' && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <button onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() - 1, 1))} style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)' }}><ChevronLeft size={20} strokeWidth={1.75} /></button>
              <span className="t-card" style={{ fontWeight: 600 }}>{cursor.getFullYear()} 年 {cursor.getMonth() + 1} 月</span>
              <button onClick={() => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + 1, 1))} style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)' }}><ChevronRight size={20} strokeWidth={1.75} /></button>
            </div>
            <div className="card flex flex-col gap-2 p-4">
              <div className="grid grid-cols-7" style={{ gap: 4 }}>
                {WEEKDAYS.map((w) => <div key={w} className="t-small" style={{ textAlign: 'center', color: 'var(--text3)' }}>周{w}</div>)}
                {monthDays(cursor).map((d) => {
                  const list = itemsOf(d)
                  const isSel = dayStr(d) === dayStr(selected)
                  const isToday = dayStr(d) === todayStr
                  return (
                    <button key={dayStr(d)} onClick={() => { setSelected(d); setView('day') }} style={{ height: 54, borderRadius: 8, border: isSel ? '1.5px solid var(--primary)' : '1px solid var(--border)', background: isToday ? '#E8F0FE' : 'var(--surface)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', gap: 2, paddingTop: 3, opacity: d.getMonth() === cursor.getMonth() ? 1 : 0.4 }}>
                      <span className="tabular" style={{ fontSize: 13, fontWeight: isToday ? 700 : 500, color: 'var(--text)' }}>{d.getDate()}</span>
                      {list.slice(0, 2).map((it, i) => (
                        <span key={i} style={{ width: '90%', height: 6, borderRadius: 3, background: it.kind === 'task' ? '#4285F4' : '#3E9E4A', opacity: it.done ? 0.35 : 1 }} />
                      ))}
                      {list.length > 2 && <span className="t-small" style={{ color: 'var(--text3)', fontSize: 9 }}>+{list.length - 2}</span>}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="card flex flex-col gap-2 p-4">{renderDayList(selected)}</div>
          </div>
        )}
      </div>

      {/* 抽屉 */}
      {drawerOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 82 }}>
          <div onClick={() => setDrawerOpen(false)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.3)' }} />
          <div className="card flex flex-col gap-2" style={{ position: 'fixed', top: 0, left: 0, bottom: 0, width: 260, background: 'var(--canvas)', borderRadius: '0 24px 24px 0', padding: '20px 16px' }}>
            <span className="t-card" style={{ fontWeight: 700, padding: '0 8px 12px' }}>Anchor 日历</span>
            {VIEWS.map((v) => (
              <button key={v.id} onClick={() => { setView(v.id); setDrawerOpen(false) }} style={{ display: 'flex', alignItems: 'center', gap: 12, height: 46, padding: '0 14px', borderRadius: 9999, background: view === v.id ? 'var(--nav-pill)' : 'transparent', color: view === v.id ? 'var(--primary)' : 'var(--text)', fontWeight: view === v.id ? 600 : 400 }}>
                {v.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* FAB */}
      <button onClick={() => setEditorOpen(true)} aria-label="新建日程" style={{ position: 'fixed', right: 20, bottom: 90, zIndex: 64, width: 56, height: 56, borderRadius: 16, background: 'var(--primary)', color: 'var(--primary-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 16px rgba(0,0,0,0.2)' }}>
        <Plus size={26} strokeWidth={2} />
      </button>

      {/* 新建日程编辑器 */}
      {editorOpen && <CalendarEditor onClose={() => setEditorOpen(false)} onNavigate={onNavigate} />}

      {/* 调整菜单（长按） */}
      {adjust && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 70 }}>
          <div onClick={() => setAdjust(null)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.3)' }} />
          <div className="card flex flex-col gap-2" style={{ position: 'fixed', bottom: 0, left: 0, right: 0, margin: '0 auto', maxWidth: 430, background: 'var(--canvas)', borderRadius: '28px 28px 0 0', padding: '16px 20px 28px' }}>
            <p className="t-body" style={{ fontWeight: 600 }}>{adjust.title}</p>
            <button className="chip" onClick={() => {
              if (adjust.kind === 'task') { const t = tasks.find((x) => x.id === adjust.refId); if (t) { setEditingDraft({ ...t }); setEditingTaskId(t.id); setEditing('single'); setAdjust(null) } }
              else { onNavigate('schedule'); setAdjust(null) }
            }}>编辑</button>
            {adjust.kind === 'task' && (
              <>
                <button className="chip" onClick={() => { setColorTarget([adjust.refId]); setAdjust(null) }}>颜色</button>
                <button className="chip" onClick={() => { setRemindTarget([adjust.refId]); setAdjust(null) }}>提醒</button>
              </>
            )}
            <div className="flex items-center gap-2">
              <input type="date" className="chip flex-1" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} />
              <button className="chip" disabled={!moveTo} onClick={() => { if (adjust.isSingle) updateTask(adjust.refId, { deadline: moveTo }); else addDayOverride({ kind: adjust.kind, refId: adjust.refId, date: adjust.naturalDate, action: 'move', toDate: moveTo }); setAdjust(null) }}>改到某天</button>
            </div>
            {!adjust.isSingle && (
              <>
                <button className="chip" onClick={() => { addDayOverride({ kind: adjust.kind, refId: adjust.refId, date: adjust.naturalDate, action: 'skip' }); setAdjust(null) }}>这天不做</button>
                {hasOverride(adjust.kind, adjust.refId, adjust.naturalDate) && <button className="chip" style={{ color: '#B3261E' }} onClick={() => { clearDayOverride(adjust.kind, adjust.refId, adjust.naturalDate); setAdjust(null) }}>撤销调整</button>}
              </>
            )}
            {confirming ? (
              <div className="flex items-center gap-2">
                <button className="chip" style={{ background: '#B3261E', color: '#fff' }} onClick={doDelete}>确认删除</button>
                <button className="chip" onClick={() => setConfirming(false)}>取消</button>
              </div>
            ) : (
              <button className="chip" style={{ color: '#B3261E' }} onClick={() => setConfirming(true)}>删除</button>
            )}
            <button className="chip" onClick={() => setAdjust(null)}>取消</button>
          </div>
        </div>
      )}

      {editing && (
        <div className="rise-in" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'var(--canvas)', overflowY: 'auto', padding: 16 }}>
          <TaskEditor initialType="single" initialDraft={editingDraft ?? undefined} onAdd={(d) => { if (editingTaskId) updateTask(editingTaskId, d); setEditing(null); setEditingDraft(null); setEditingTaskId(null) }} onCancel={() => { setEditing(null); setEditingDraft(null); setEditingTaskId(null) }} />
        </div>
      )}

      {colorTarget && (
        <TaskColorPicker current={colorTarget.length === 1 ? tasks.find((t) => t.id === colorTarget[0])?.color : undefined} onConfirm={(color) => { colorTarget.forEach((id) => updateTask(id, { color })); setColorTarget(null) }} onClose={() => setColorTarget(null)} />
      )}
      {remindTarget && <TaskReminderEditor ids={remindTarget} onClose={() => setRemindTarget(null)} />}
    </div>
  )
}

/* 全屏新建/编辑日程（简化版） */
function CalendarEditor({ onClose, onNavigate }: { onClose: () => void; onNavigate: (t: string) => void }) {
  const { addTask, addHabit, scheduleHabit, habits } = useApp()
  const [title, setTitle] = useState('')
  const [type, setType] = useState<'task' | 'habit'>('task')
  const [date, setDate] = useState(() => dayStr(new Date()))
  const [hour, setHour] = useState(() => new Date().getHours() + 1)
  const [minute, setMinute] = useState(0)
  const [color, setColor] = useState<string | undefined>(undefined)

  const save = () => {
    if (!title.trim()) return
    const execTime = `${pad(hour)}:${pad(minute)}`
    if (type === 'task') {
      addTask({ title: title.trim(), type: 'single', weekdays: [], parity: 'every', execTime, dayTimes: {}, deadline: date, quadrant: 'q2', coins: 10, color })
    } else {
      const habit = addHabit({ name: title.trim(), wishes: [], kind: 'quantifiable', normalAction: title.trim(), fallbackAction: `保底 ${title.trim()}`, unit: '次', totalTarget: 30, normalValue: 1, stepValue: 1, anyAmountCounts: true, fallbackValue: 1, normalCoins: 1, fallbackCoins: 1, color: color ?? '#0B57D0' })
      scheduleHabit(habit.id, 'morning', execTime)
    }
    onClose()
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 85, background: 'var(--canvas)', display: 'flex', flexDirection: 'column' }}>
      <header className="page-header">
        <button className="back-btn" onClick={onClose} aria-label="关闭"><X size={20} strokeWidth={1.75} /></button>
        <span style={{ flex: 1 }} />
        <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={save}>保存</button>
      </header>
      <div className="page-body no-scroll" style={{ padding: 16 }}>
        <input className="t-h1" placeholder="添加标题" value={title} onChange={(e) => setTitle(e.target.value)} style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent', color: 'var(--text)' }} autoFocus />
        <div className="flex gap-2" style={{ marginTop: 12 }}>
          {([['task', '一次性任务'], ['habit', '长期习惯']] as const).map(([t, label]) => (
            <button key={t} className="chip" style={{ background: type === t ? 'var(--primary)' : 'var(--surface)', color: type === t ? 'var(--primary-ink)' : 'var(--text3)' }} onClick={() => setType(t)}>{label}</button>
          ))}
        </div>
        <div className="card flex flex-col gap-3 p-4" style={{ marginTop: 16 }}>
          <span className="t-label" style={{ color: 'var(--text2)' }}>时间</span>
          <TimeWheelPicker withDate date={date} hour={hour} minute={minute} onDate={setDate} onHour={setHour} onMinute={setMinute} />
        </div>
        <div className="card flex flex-col gap-2 p-4" style={{ marginTop: 14 }}>
          <span className="t-label" style={{ color: 'var(--text2)' }}>颜色</span>
          <div className="flex items-center gap-3">
            {TASK_COLORS.map((c) => (
              <button key={c.id} onClick={() => setColor(c.id)} style={{ width: 28, height: 28, borderRadius: '50%', background: c.bar, outline: color === c.id ? '2px solid var(--primary)' : 'none', outlineOffset: 2 }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
