import React, { useMemo, useRef, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import type { ScheduledHabit, Task } from '../types'
import { useApp } from '../store'
import { PageShell, TaskEditor, TaskDraft, dayStr, isDueOn, effectiveTime, WEEKDAYS } from './shared'
import { vibrate } from '../nativeMonitor'

type CalView = 'month' | 'week' | 'year'

interface CalItem {
  kind: 'task' | 'habit'
  id: string
  title: string
  time?: string
  done: boolean
  naturalDate: string // 排期覆盖表的 key（自然排期日）
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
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
  const [view, setView] = useState<CalView>('month')
  const [cursor, setCursor] = useState(() => new Date())
  const [selected, setSelected] = useState(() => new Date())
  const [adjust, setAdjust] = useState<null | { kind: 'task' | 'habit'; refId: string; naturalDate: string; title: string; isSingle: boolean }>(null)
  const [moveTo, setMoveTo] = useState('')
  const [drag, setDrag] = useState<null | { item: CalItem; x: number; y: number; active: boolean }>(null)
  const [overDate, setOverDate] = useState<string | null>(null)
  const [editing, setEditing] = useState<null | 'single' | 'periodic'>(null)
  const [editingDraft, setEditingDraft] = useState<Partial<TaskDraft> | null>(null)
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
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
    return out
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

  const startItemDrag = (it: CalItem, e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return
    setDrag({ item: it, x: e.clientX, y: e.clientY, active: false })
  }

  const moveItemDrag = (e: React.PointerEvent) => {
    if (!drag) return
    cancelLongPress()
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (!drag.active && Math.hypot(dx, dy) < 8) return
    if (!drag.active) setDrag({ ...drag, active: true })
    setDrag({ ...drag, active: true, x: e.clientX, y: e.clientY })
    const el = document.elementFromPoint(e.clientX, e.clientY)
    const col = el?.closest?.('[data-date]') as HTMLElement | null
    setOverDate(col?.getAttribute('data-date') ?? null)
  }

  const endItemDrag = () => {
    if (drag?.active && overDate) dropItem(drag.item, overDate)
    setDrag(null)
    setOverDate(null)
  }

  const dropItem = (it: CalItem, targetDate: string) => {
    if (it.kind === 'task') {
      const t = tasks.find((x) => x.id === it.id)
      if (t?.type === 'single') {
        updateTask(it.id, { deadline: targetDate })
        return
      }
      if (targetDate === it.naturalDate) clearDayOverride('task', it.id, it.naturalDate)
      else addDayOverride({ kind: 'task', refId: it.id, date: it.naturalDate, action: 'move', toDate: targetDate })
    } else {
      if (targetDate === it.naturalDate) clearDayOverride('habit', it.id, it.naturalDate)
      else addDayOverride({ kind: 'habit', refId: it.id, date: it.naturalDate, action: 'move', toDate: targetDate })
    }
  }

  const renderItem = (it: CalItem, idx: number, isToday: boolean, onDragStart?: (it: CalItem, e: React.PointerEvent) => void) => {
    return (
      <div key={`${it.kind}-${it.id}-${idx}`} className="task-card" style={{ padding: '8px 10px', opacity: it.done ? 0.55 : 1 }} onPointerDown={(e) => startLongPress(it, e)} onPointerUp={cancelLongPress} onPointerLeave={cancelLongPress}>
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: it.kind === 'task' ? '#0B57D0' : '#137333', flexShrink: 0 }} />
        <div className="min-w-0 flex-1" onClick={() => { if (!isToday) openAdjust(it) }} onPointerDown={onDragStart ? (e) => onDragStart(it, e) : undefined} style={{ cursor: isToday ? 'default' : 'pointer', touchAction: onDragStart ? 'none' : undefined }}>
          <span className="t-body" style={{ color: 'var(--text)', textDecoration: it.done ? 'line-through' : 'none', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {it.title}
          </span>
          {it.time && <span className="t-small tabular" style={{ color: 'var(--text3)' }}>{it.time}</span>}
        </div>
        {isToday ? (
          it.done ? (
            <button className="chip" style={{ padding: '4px 8px' }} onClick={() => (it.kind === 'task' ? undoTask(it.id) : undoScheduledHabit(it.id))}>回退</button>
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
        )}
      </div>
    )
  }

  return (
    <div className="page">
      <header className="page-header">
        <button className="back-btn" onClick={onBack} aria-label="返回"><ArrowLeft size={20} strokeWidth={1.75} /></button>
        <span className="page-title">日历</span>
        <div className="flex items-center rounded-xl p-0.5" style={{ background: 'var(--surface)' }}>
          {([['week', '周'], ['month', '月'], ['year', '年']] as const).map(([v, label]) => (
            <button key={v} onClick={() => setView(v)} style={{ height: 32, padding: '0 12px', borderRadius: 10, background: view === v ? 'var(--canvas)' : 'transparent', color: view === v ? 'var(--text)' : 'var(--text3)', fontWeight: view === v ? 600 : 400, fontSize: 'var(--fs-label)' }}>
              {label}
            </button>
          ))}
        </div>
      </header>

      <div className="page-body no-scroll" style={{ paddingBottom: 32 }}>
        {/* nav */}
        <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
          <button onClick={() => shift(-1)} aria-label="上一" style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)' }}><ChevronLeft size={20} strokeWidth={1.75} /></button>
          <span className="t-body" style={{ color: 'var(--text)', fontWeight: 600 }}>{headerLabel}</span>
          <button onClick={() => shift(1)} aria-label="下一" style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)' }}><ChevronRight size={20} strokeWidth={1.75} /></button>
        </div>

        {/* 月视图 */}
        {view === 'month' && (
          <>
            <div className="grid grid-cols-7" style={{ gap: 4 }}>
              {WEEKDAYS.map((w) => (
                <div key={w} className="t-small" style={{ textAlign: 'center', color: 'var(--text3)', padding: '4px 0' }}>周{w}</div>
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
                      height: 52,
                      borderRadius: 12,
                      border: isSel ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                      background: isToday ? '#E8F0FE' : 'var(--surface)',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3,
                      opacity: isCur ? 1 : 0.4,
                    }}
                  >
                    <span className="tabular" style={{ fontSize: 14, fontWeight: isToday ? 700 : 500, color: 'var(--text)' }}>{d.getDate()}</span>
                    {items.length > 0 && (
                      <div className="flex gap-1" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
                        {items.slice(0, 3).map((it, i) => (
                          <span key={i} style={{ width: 4, height: 4, borderRadius: '50%', background: it.kind === 'task' ? '#0B57D0' : '#137333', opacity: it.done ? 0.35 : 1 }} />
                        ))}
                        {items.length > 3 && <span className="t-small" style={{ color: 'var(--text3)', fontSize: 9, lineHeight: 1 }}>+{items.length - 3}</span>}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>

            {/* 选中日列表 */}
            <div className="flex flex-col gap-2" style={{ marginTop: 16 }}>
              <div className="flex items-center justify-between">
                <span className="t-card" style={{ color: 'var(--text)', fontWeight: 600 }}>
                  {selected.getMonth() + 1} 月 {selected.getDate()} 日 · 周{WEEKDAYS[selected.getDay()]}
                </span>
                {dayStr(selected) === todayStr && <span className="t-small" style={{ color: '#137333' }}>今天</span>}
              </div>
              {itemsOf(selected).length === 0 ? (
                <p className="t-label" style={{ color: 'var(--text3)', padding: '12px 0' }}>这一天没有安排。</p>
              ) : (
                <>
                  {itemsOf(selected).filter(isDailyItem).length > 0 && (
                    <>
                      <span className="t-label" style={{ color: 'var(--text2)' }}>每天的</span>
                      {itemsOf(selected).filter(isDailyItem).map((it, i) => renderItem(it, i, dayStr(selected) === todayStr))}
                    </>
                  )}
                  {itemsOf(selected).filter((it) => !isDailyItem(it)).length > 0 && (
                    <>
                      <span className="t-label" style={{ color: 'var(--text2)' }}>一次性的</span>
                      {itemsOf(selected).filter((it) => !isDailyItem(it)).map((it, i) => renderItem(it, i, dayStr(selected) === todayStr))}
                    </>
                  )}
                </>
              )}
            </div>
          </>
        )}

        {/* 周视图 */}
        {view === 'week' && (
          <div className="grid grid-cols-7" style={{ gap: 4 }} onPointerMove={moveItemDrag} onPointerUp={endItemDrag} onPointerCancel={endItemDrag}>
            {weekDays(cursor).map((d) => {
              const ds = dayStr(d)
              const isToday = ds === todayStr
              const items = itemsOf(d)
              return (
                <div key={ds} data-date={ds} style={{ minWidth: 0, outline: overDate === ds ? '2px solid var(--primary)' : 'none', borderRadius: 8 }}>
                  <div style={{ textAlign: 'center', padding: '6px 0', background: isToday ? '#E8F0FE' : 'var(--surface)', borderRadius: 10, marginBottom: 6 }}>
                    <span className="t-small" style={{ color: 'var(--text3)', display: 'block' }}>周{WEEKDAYS[d.getDay()]}</span>
                    <span className="tabular" style={{ fontSize: 15, fontWeight: isToday ? 700 : 500, color: 'var(--text)' }}>{d.getDate()}</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    {items.map((it, i) => renderItem(it, i, isToday, startItemDrag))}
                  </div>
                </div>
              )
            })}
          </div>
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

      {/* 拖动跟手卡片 */}
      {drag?.active && (
        <div className="pointer-events-none" style={{ position: 'fixed', left: drag.x + 12, top: drag.y + 12, zIndex: 90, transform: 'translate(-50%, -50%)', background: 'var(--canvas)', border: '1px solid var(--primary)', borderRadius: 12, padding: '8px 14px', boxShadow: '0 4px 16px rgba(0,0,0,0.16)', opacity: 0.9 }}>
          <span className="t-body" style={{ color: 'var(--text)', whiteSpace: 'nowrap' }}>{drag.item.title}</span>
        </div>
      )}
    </div>
  )
}
