import React, { useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronLeft, ChevronRight } from 'lucide-react'
import type { ScheduledHabit, Task } from '../types'
import { useApp } from '../store'
import { PageShell, TaskEditor, TaskDraft, dayStr, isDueOn, effectiveTime, WEEKDAYS } from './shared'
import { vibrate } from '../nativeMonitor'
import { taskColorById } from '../data'
import { TaskColorPicker } from '../components/TaskColorPicker'
import { useBatchSelect } from '../components/BatchBar'
import { TaskBatchBar } from '../components/TaskBatchBar'
import { TaskReminderEditor } from '../components/TaskReminderEditor'

type CalView = 'month' | 'week' | 'year'

interface CalItem {
  kind: 'task' | 'habit'
  id: string
  title: string
  time?: string
  done: boolean
  naturalDate: string // 排期覆盖表的 key（自然排期日）
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
}

function monthDays(anchor: Date): Date[] {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  const startWeekday = first.getDay()
  const start = addDays(first, -startWeekday)
  const daysInMonth = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate()
  const total = Math.ceil((startWeekday + daysInMonth) / 7) * 7
  return Array.from({ length: total }, (_, i) => addDays(start, i))
}

function weekDays(anchor: Date): Date[] {
  const start = addDays(anchor, -anchor.getDay())
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

function yearDays(year: number): Date[] {
  const days: Date[] = []
  const start = new Date(year, 0, 1)
  for (let i = 0; i < 365; i++) {
    const d = addDays(start, i)
    if (d.getFullYear() !== year) break
    days.push(d)
  }
  return days
}

export function CalendarPage({ onBack, onNavigate }: { onBack: () => void; onNavigate: (t: string) => void }) {
  const { tasks, habits, scheduledHabits, dayOverrides, checkinDates, completeTask, undoTask, updateTask, removeTask, completeScheduledHabit, undoScheduledHabit, removeScheduledHabit, addDayOverride, clearDayOverride } = useApp()
  const [view, setView] = useState<CalView>('week')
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
  const longPressTimer = useRef<number | null>(null)
  const swipeStartX = useRef<number | null>(null)
  const swiped = useRef(false)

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
      if (ov?.action === 'skip') continue
      if (ov?.action === 'move') continue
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
      if (ov?.action === 'skip') continue
      if (ov?.action === 'move') continue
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

  const itemsByDate = useMemo(() => {
    const map = new Map<string, CalItem[]>()
    const all = view === 'year' ? yearDays(cursor.getFullYear()) : view === 'month' ? monthDays(cursor) : weekDays(cursor)
    for (const d of all) map.set(dayStr(d), itemsForDate(d))
    return map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, cursor, tasks, habits, scheduledHabits, dayOverrides])

  const todayStr = dayStr(new Date())

  const itemsOf = (d: Date) => itemsByDate.get(dayStr(d)) ?? []
  const isDailyItem = (it: CalItem): boolean => it.kind === 'habit' || tasks.find((x) => x.id === it.id)?.type === 'periodic'

  const shift = (dir: number) => {
    if (view === 'month') setCursor((c) => new Date(c.getFullYear(), c.getMonth() + dir, 1))
    else if (view === 'week') setCursor((c) => addDays(c, dir * 7))
    else setCursor((c) => new Date(c.getFullYear() + dir, 0, 1))
  }

  const goToday = () => {
    const t = new Date()
    setSelected(t)
    setCursor(t)
  }

  const headerLabel = (() => {
    if (view === 'month') return `${cursor.getFullYear()} 年 ${cursor.getMonth() + 1} 月`
    if (view === 'week') return `${cursor.getFullYear()} 年 ${cursor.getMonth() + 1} 月`
    return `${cursor.getFullYear()} 年`
  })()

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

  // 周条左右滑动
  const onStripPointerDown = (e: React.PointerEvent) => {
    swipeStartX.current = e.clientX
    swiped.current = false
  }
  const onStripPointerMove = (e: React.PointerEvent) => {
    if (swipeStartX.current != null && Math.abs(e.clientX - swipeStartX.current) > 12) swiped.current = true
  }
  const onStripPointerUp = (e: React.PointerEvent) => {
    if (swipeStartX.current == null) return
    const dx = e.clientX - swipeStartX.current
    swipeStartX.current = null
    if (Math.abs(dx) > 40) shift(dx > 0 ? -1 : 1)
  }

  const renderDots = (items: CalItem[]) => (items.length > 0 ? (
    <div className="flex gap-1" style={{ flexWrap: 'wrap', justifyContent: 'center', minHeight: 6 }}>
      {items.slice(0, 3).map((it, i) => (
        <span key={i} style={{ width: 4, height: 4, borderRadius: '50%', background: it.kind === 'task' ? '#0B57D0' : '#137333', opacity: it.done ? 0.35 : 1 }} />
      ))}
      {items.length > 3 && <span className="t-small" style={{ color: 'var(--text3)', fontSize: 9, lineHeight: 1 }}>+{items.length - 3}</span>}
    </div>
  ) : null)

  const renderItem = (it: CalItem, idx: number, isToday: boolean) => {
    const selectable = batch.active && it.kind === 'task'
    return (
      <div key={`${it.kind}-${it.id}-${idx}`} className="task-card" style={{ padding: '12px 14px', opacity: it.done ? 0.55 : 1, outline: selectable ? (batch.selected.has(it.id) ? '2px solid var(--primary)' : '1px solid var(--border)') : undefined }} onClick={() => selectable && batch.toggle(it.id)} onPointerDown={(e) => !batch.active && startLongPress(it, e)} onPointerUp={cancelLongPress} onPointerLeave={cancelLongPress}>
        {selectable && (
          <span style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid', borderColor: batch.selected.has(it.id) ? 'var(--primary)' : 'var(--border)', background: batch.selected.has(it.id) ? 'var(--primary)' : 'transparent', color: batch.selected.has(it.id) ? 'var(--primary-ink)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            {batch.selected.has(it.id) && <Check size={12} strokeWidth={2.5} />}
          </span>
        )}
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: it.done ? 'var(--border)' : (it.kind === 'task' ? (taskColorById(tasks.find((x) => x.id === it.id)?.color)?.bar ?? '#0B57D0') : '#137333'), flexShrink: 0 }} />
        <div className="min-w-0 flex-1" onClick={() => { if (!isToday && !batch.active) openAdjust(it) }} style={{ cursor: isToday ? 'default' : 'pointer' }}>
          <span className="t-body" style={{ color: it.done ? 'var(--text3)' : 'var(--text)', textDecoration: it.done ? 'line-through' : 'none', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {it.title}
          </span>
          {it.time && <span className="t-small tabular" style={{ color: 'var(--text3)' }}>{it.time}</span>}
        </div>
        {!batch.active && (isToday ? (
          it.done ? (
            <span
              onClick={(e) => { e.stopPropagation(); if (it.kind === 'task') undoTask(it.id); else undoScheduledHabit(it.id) }}
              style={{ width: 26, height: 26, borderRadius: '50%', background: 'var(--primary)', color: 'var(--primary-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer' }}
            >
              <Check size={14} strokeWidth={2.5} />
            </span>
          ) : (
            <button
              className="chip"
              style={{ padding: '4px 8px', background: 'var(--primary)', color: 'var(--primary-ink)' }}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                const from = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
                if (it.kind === 'task') completeTask(it.id, from)
                else completeScheduledHabit(it.id, 'normal', from)
              }}
            >
              打卡
            </button>
          )
        ) : (
          <button className="chip" style={{ padding: '4px 8px' }} onClick={() => openAdjust(it)}>调整</button>
        ))}
      </div>
    )
  }

  // 选中那天的完整列表（周/月共用）
  const selItems = itemsForDate(selected)
  const selIsToday = dayStr(selected) === todayStr
  const batch = useBatchSelect(selItems.filter((it) => it.kind === 'task').map((it) => it.id))
  const renderDayList = () => (
    <div className="card flex flex-col gap-2 p-4">
      {batch.active && (
        <TaskBatchBar
          count={batch.selected.size}
          unfinishedCount={selItems.filter((it) => it.kind === 'task' && batch.selected.has(it.id) && !it.done).length}
          allSelected={batch.allSelected}
          onToggleAll={batch.toggleAll}
          onCancel={batch.cancel}
          onColor={() => setColorTarget(Array.from(batch.selected))}
          onRemind={() => setRemindTarget(Array.from(batch.selected))}
          onDelete={() => {}}
          onMarkDone={() => { batch.selected.forEach((id) => updateTask(id, { done: true, lastDoneAt: Date.now() })); batch.cancel() }}
          onMarkUndone={() => { batch.selected.forEach((id) => updateTask(id, { done: false, lastDoneAt: undefined })); batch.cancel() }}
          onEditDeadline={(date) => { batch.selected.forEach((id) => updateTask(id, { deadline: date })); batch.cancel() }}
          hideDelete
        />
      )}
      <div className="flex items-center justify-between">
        <span className="t-card" style={{ color: 'var(--text)', fontWeight: 600 }}>
          {selected.getMonth() + 1} 月 {selected.getDate()} 日 · 周{WEEKDAYS[selected.getDay()]}
        </span>
        {selIsToday && <span className="t-small" style={{ color: '#137333' }}>今天</span>}
      </div>
      {selItems.length === 0 ? (
        <p className="t-label" style={{ color: 'var(--text3)', padding: '12px 0' }}>这一天没有安排。</p>
      ) : (
        <>
          {(() => {
            const renderCalGroup = (label: string, items: CalItem[]) => {
              const unfinished = items.filter((it) => !it.done)
              const done = items.filter((it) => it.done)
              return (
                <>
                  {unfinished.length > 0 && (
                    <>
                      <span className="t-label" style={{ color: 'var(--text2)' }}>{label}</span>
                      {unfinished.map((it, i) => renderItem(it, i, selIsToday))}
                    </>
                  )}
                  {done.length > 0 && (
                    <>
                      <div className="flex items-center gap-2" style={{ marginTop: 6 }}>
                        <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                        <span className="t-label" style={{ color: 'var(--text3)' }}>已完成</span>
                        <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                      </div>
                      {done.map((it, i) => renderItem(it, i, selIsToday))}
                    </>
                  )}
                </>
              )
            }
            return (
              <>
                {selItems.filter(isDailyItem).length > 0 && renderCalGroup('每天的', selItems.filter(isDailyItem))}
                {selItems.filter((it) => !isDailyItem(it)).length > 0 && renderCalGroup('一次性的', selItems.filter((it) => !isDailyItem(it)))}
              </>
            )
          })()}
        </>
      )}
    </div>
  )

  return (
    <div className="page">
      <header className="page-header">
        <button className="back-btn" onClick={onBack} aria-label="返回"><ArrowLeft size={20} strokeWidth={1.75} /></button>
        <span className="page-title">日历</span>
      </header>

      <div className="page-body no-scroll" style={{ paddingBottom: 96 }}>
        {/* 顶栏：左 < 月份 >，右 周/月/年 */}
        <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
          <div className="flex items-center gap-1">
            <button onClick={() => shift(-1)} aria-label="上一" style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)' }}><ChevronLeft size={20} strokeWidth={1.75} /></button>
            <span className="t-body" style={{ color: 'var(--text)', fontWeight: 600 }}>{headerLabel}</span>
            <button onClick={() => shift(1)} aria-label="下一" style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)' }}><ChevronRight size={20} strokeWidth={1.75} /></button>
          </div>
          <div className="flex items-center rounded-xl p-0.5" style={{ background: 'var(--surface)' }}>
            {([['week', '周'], ['month', '月'], ['year', '年']] as const).map(([v, label]) => (
              <button key={v} onClick={() => setView(v)} style={{ height: 32, padding: '0 12px', borderRadius: 10, background: view === v ? 'var(--canvas)' : 'transparent', color: view === v ? 'var(--text)' : 'var(--text3)', fontWeight: view === v ? 600 : 400, fontSize: 'var(--fs-label)' }}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* 周视图：周条 + 当日列表 */}
        {view === 'week' && (
          <>
            <div className="card flex flex-col gap-2 p-4" onPointerDown={onStripPointerDown} onPointerMove={onStripPointerMove} onPointerUp={onStripPointerUp} style={{ touchAction: 'pan-y' }}>
              <span className="t-label" style={{ color: 'var(--text2)' }}>{cursor.getFullYear()} 年 {cursor.getMonth() + 1} 月</span>
              <div className="grid grid-cols-7" style={{ gap: 4 }}>
                {weekDays(cursor).map((d) => {
                  const ds = dayStr(d)
                  const isToday = ds === todayStr
                  const isSel = ds === dayStr(selected)
                  const items = itemsOf(d)
                  return (
                    <button
                      key={ds}
                      onClick={() => { if (swiped.current) { swiped.current = false; return } setSelected(d) }}
                      style={{
                        height: 70,
                        borderRadius: 14,
                        border: isSel ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                        background: isToday ? '#E8F0FE' : 'var(--surface)',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3,
                      }}
                    >
                      <span className="t-small" style={{ color: isToday ? 'var(--primary)' : 'var(--text3)' }}>周{WEEKDAYS[d.getDay()]}</span>
                      <span className="tabular" style={{ fontSize: 18, fontWeight: isToday ? 700 : 500, color: 'var(--text)' }}>{d.getDate()}</span>
                      {renderDots(items)}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="flex flex-col gap-2" style={{ marginTop: 16 }}>{renderDayList()}</div>
          </>
        )}

        {/* 月视图：整月网格（高度下调）+ 当日列表 */}
        {view === 'month' && (
          <>
            <div className="card flex flex-col gap-2 p-4">
              <span className="t-label" style={{ color: 'var(--text2)' }}>{cursor.getFullYear()} 年 {cursor.getMonth() + 1} 月</span>
              <div className="grid grid-cols-7" style={{ gap: 4 }}>
                {WEEKDAYS.map((w) => (
                  <div key={w} className="t-small" style={{ textAlign: 'center', color: 'var(--text3)', padding: '1px 0' }}>周{w}</div>
                ))}
                {monthDays(cursor).map((d) => {
                  const ds = dayStr(d)
                  const isCur = d.getMonth() === cursor.getMonth()
                  const items = itemsOf(d)
                  const isSel = ds === dayStr(selected)
                  const isToday = ds === todayStr
                  return (
                    <button
                      key={ds}
                      onClick={() => setSelected(d)}
                      style={{
                        height: 24,
                        borderRadius: 8,
                        border: isSel ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                        background: isToday ? '#E8F0FE' : 'var(--surface)',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1,
                        opacity: isCur ? 1 : 0.4,
                      }}
                    >
                      <span className="tabular" style={{ fontSize: 13, fontWeight: isToday ? 700 : 500, color: 'var(--text)' }}>{d.getDate()}</span>
                      {renderDots(items)}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="flex flex-col gap-2" style={{ marginTop: 16 }}>{renderDayList()}</div>
          </>
        )}

        {/* 年视图热力图 */}
        {view === 'year' && (
          <>
            <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
              <span className="t-label" style={{ color: 'var(--text3)' }}>完成历史热力图</span>
              <span className="t-small" style={{ color: 'var(--text3)' }}>从本版开始记录 · 之前留空</span>
            </div>
            <div className="grid grid-cols-7" style={{ gap: 3 }}>
              {yearDays(cursor.getFullYear()).map((d) => {
                const checked = checkinDates.includes(dayStr(d))
                const isToday = dayStr(d) === todayStr
                return (
                  <div
                    key={dayStr(d)}
                    title={dayStr(d)}
                    style={{
                      aspectRatio: '1',
                      borderRadius: 4,
                      background: checked ? '#0B57D0' : 'var(--surface)',
                      border: isToday ? '1px solid var(--primary)' : '1px solid var(--border)',
                      opacity: checked ? 1 : 0.6,
                    }}
                  />
                )
              })}
            </div>
          </>
        )}
      </div>

      {/* 一键回到今天 */}
      {dayStr(selected) !== todayStr && (
        <button
          onClick={goToday}
          className="rise-in"
          style={{
            position: 'fixed', right: 20, bottom: 24, zIndex: 60,
            background: '#fff', color: '#333', borderRadius: 9999,
            padding: '10px 20px', boxShadow: '0 4px 16px rgba(0,0,0,0.14)', border: '1px solid var(--border)',
            fontWeight: 600,
          }}
        >
          今天
        </button>
      )}

      {/* 条目操作菜单（长按 / 点调整） */}
      {adjust && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 70 }}>
          <div onClick={() => setAdjust(null)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.3)' }} />
          <div className="card flex flex-col gap-2" style={{ position: 'fixed', bottom: 0, left: 0, right: 0, margin: '0 auto', maxWidth: 430, background: 'var(--canvas)', borderRadius: '28px 28px 0 0', padding: '16px 20px 28px' }}>
            <div style={{ width: 32, height: 4, borderRadius: 2, background: 'var(--border)', margin: '0 auto 12px' }} />
            <p className="t-body" style={{ color: 'var(--text)', fontWeight: 600 }}>{adjust.title}</p>

            <button className="chip" onClick={() => {
              if (adjust.kind === 'task') {
                const t = tasks.find((x) => x.id === adjust.refId)
                if (t) { setEditingDraft({ ...t }); setEditingTaskId(t.id); setEditing('single'); setAdjust(null) }
              } else {
                onNavigate('schedule')
                setAdjust(null)
              }
            }}>编辑</button>

            {adjust.kind === 'task' && (
              <>
                <button className="chip" onClick={() => { setColorTarget([adjust.refId]); setAdjust(null) }}>颜色</button>
                <button className="chip" onClick={() => { batch.start(); setAdjust(null) }}>批量选择</button>
              </>
            )}

            <div className="flex items-center gap-2">
              <input type="date" className="chip flex-1" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} style={{ color: 'var(--text)' }} />
              <button className="chip" disabled={!moveTo} style={{ background: moveTo ? 'var(--primary)' : 'var(--surface)', color: moveTo ? 'var(--primary-ink)' : 'var(--text3)' }} onClick={() => {
                if (adjust.isSingle) updateTask(adjust.refId, { deadline: moveTo })
                else addDayOverride({ kind: adjust.kind, refId: adjust.refId, date: adjust.naturalDate, action: 'move', toDate: moveTo })
                setAdjust(null)
              }}>改到某天</button>
            </div>

            {!adjust.isSingle && (
              <>
                <button className="chip" onClick={() => { addDayOverride({ kind: adjust.kind, refId: adjust.refId, date: adjust.naturalDate, action: 'skip' }); setAdjust(null) }}>这天不做</button>
                {hasOverride(adjust.kind, adjust.refId, adjust.naturalDate) && (
                  <button className="chip" style={{ color: '#B3261E' }} onClick={() => { clearDayOverride(adjust.kind, adjust.refId, adjust.naturalDate); setAdjust(null) }}>撤销调整</button>
                )}
              </>
            )}

            {confirming ? (
              <div className="flex items-center gap-2">
                <span className="t-small" style={{ color: '#B3261E' }}>确认删除？</span>
                <button className="chip" style={{ background: '#B3261E', color: '#fff' }} onClick={doDelete}>确认删除</button>
                <button className="chip" onClick={() => setConfirming(false)}>取消</button>
              </div>
            ) : (
              <button className="chip" style={{ color: '#B3261E' }} onClick={() => setConfirming(true)}>删除{adjust.kind === 'task' ? '任务' : '排期'}</button>
            )}

            <button className="chip" onClick={() => setAdjust(null)}>取消</button>
          </div>
        </div>
      )}

      {/* 编辑任务 */}
      {editing && (
        <div className="rise-in" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'var(--canvas)', overflowY: 'auto', padding: 16 }}>
          <TaskEditor
            initialType="single"
            initialDraft={editingDraft ?? undefined}
            onAdd={(d) => { if (editingTaskId) updateTask(editingTaskId, d); setEditing(null); setEditingDraft(null); setEditingTaskId(null) }}
            onCancel={() => { setEditing(null); setEditingDraft(null); setEditingTaskId(null) }}
          />
        </div>
      )}

      {colorTarget && (
        <TaskColorPicker
          current={colorTarget.length === 1 ? tasks.find((t) => t.id === colorTarget[0])?.color : undefined}
          onConfirm={(color) => { colorTarget.forEach((id) => updateTask(id, { color })); setColorTarget(null) }}
          onClose={() => setColorTarget(null)}
        />
      )}

      {remindTarget && (
        <TaskReminderEditor ids={remindTarget} onClose={() => setRemindTarget(null)} />
      )}
    </div>
  )
}
