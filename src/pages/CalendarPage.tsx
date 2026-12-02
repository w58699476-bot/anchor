import React, { useMemo, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import type { ScheduledHabit, Task } from '../types'
import { useApp } from '../store'
import { PageShell, dayStr, isDueOn, effectiveTime, WEEKDAYS } from './shared'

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

export function CalendarPage({ onBack }: { onBack: () => void }) {
  const { tasks, habits, scheduledHabits, dayOverrides, checkinDates, completeTask, undoTask, updateTask, completeScheduledHabit, undoScheduledHabit, addDayOverride, clearDayOverride } = useApp()
  const [view, setView] = useState<CalView>('month')
  const [cursor, setCursor] = useState(() => new Date())
  const [selected, setSelected] = useState(() => new Date())
  const [adjust, setAdjust] = useState<null | { kind: 'task' | 'habit'; refId: string; naturalDate: string; title: string; isSingle: boolean }>(null)
  const [moveTo, setMoveTo] = useState('')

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
      if (ov) push({ kind: 'task', id: t.id, title: t.title, time: effectiveTime(t, date), done: taskDone(t, d), naturalDate: ov.date })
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
  }

  const hasOverride = (kind: 'task' | 'habit', refId: string, date: string) =>
    dayOverrides.some((o) => o.kind === kind && o.refId === refId && o.date === date)

  const renderItem = (it: CalItem, idx: number, isToday: boolean) => {
    return (
      <div key={`${it.kind}-${it.id}-${idx}`} className="task-card" style={{ padding: '8px 10px', opacity: it.done ? 0.55 : 1 }}>
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: it.kind === 'task' ? '#0B57D0' : '#137333', flexShrink: 0 }} />
        <div className="min-w-0 flex-1" onClick={() => { if (!isToday) openAdjust(it) }} style={{ cursor: isToday ? 'default' : 'pointer' }}>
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
          {([['month', '月'], ['week', '周'], ['year', '年']] as const).map(([v, label]) => (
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
                itemsOf(selected).map((it, i) => renderItem(it, i, dayStr(selected) === todayStr))
              )}
            </div>
          </>
        )}

        {/* 周视图 */}
        {view === 'week' && (
          <div className="grid grid-cols-7" style={{ gap: 4 }}>
            {weekDays(cursor).map((d) => {
              const ds = dayStr(d)
              const isToday = ds === todayStr
              const items = itemsOf(d)
              return (
                <div key={ds} style={{ minWidth: 0 }}>
                  <div style={{ textAlign: 'center', padding: '6px 0', background: isToday ? '#E8F0FE' : 'var(--surface)', borderRadius: 10, marginBottom: 6 }}>
                    <span className="t-small" style={{ color: 'var(--text3)', display: 'block' }}>周{WEEKDAYS[d.getDay()]}</span>
                    <span className="tabular" style={{ fontSize: 15, fontWeight: isToday ? 700 : 500, color: 'var(--text)' }}>{d.getDate()}</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    {items.map((it, i) => renderItem(it, i, isToday))}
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

      {/* 单日调整菜单 */}
      {adjust && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 70 }}>
          <div onClick={() => setAdjust(null)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.3)' }} />
          <div className="card flex flex-col gap-2" style={{ position: 'fixed', bottom: 0, left: 0, right: 0, margin: '0 auto', maxWidth: 430, background: 'var(--canvas)', borderRadius: '28px 28px 0 0', padding: '16px 20px 28px' }}>
            <div style={{ width: 32, height: 4, borderRadius: 2, background: 'var(--border)', margin: '0 auto 12px' }} />
            <p className="t-body" style={{ color: 'var(--text)', fontWeight: 600 }}>{adjust.title}</p>
            <div className="flex items-center gap-2">
              <input type="date" className="chip flex-1" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} style={{ color: 'var(--text)' }} />
              <button
                className="chip"
                disabled={!moveTo}
                style={{ background: moveTo ? 'var(--primary)' : 'var(--surface)', color: moveTo ? 'var(--primary-ink)' : 'var(--text3)' }}
                onClick={() => {
                  if (adjust.isSingle) updateTask(adjust.refId, { deadline: moveTo })
                  else addDayOverride({ kind: adjust.kind, refId: adjust.refId, date: adjust.naturalDate, action: 'move', toDate: moveTo })
                  setAdjust(null)
                }}
              >
                改到某天
              </button>
            </div>
            {!adjust.isSingle && (
              <>
                <button className="chip" onClick={() => { addDayOverride({ kind: adjust.kind, refId: adjust.refId, date: adjust.naturalDate, action: 'skip' }); setAdjust(null) }}>这天不做</button>
                {hasOverride(adjust.kind, adjust.refId, adjust.naturalDate) && (
                  <button className="chip" style={{ color: '#B3261E' }} onClick={() => { clearDayOverride(adjust.kind, adjust.refId, adjust.naturalDate); setAdjust(null) }}>撤销调整</button>
                )}
              </>
            )}
            <button className="chip" onClick={() => setAdjust(null)}>取消</button>
          </div>
        </div>
      )}
    </div>
  )
}
