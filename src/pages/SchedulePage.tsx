import React, { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Clock, Trash2 } from 'lucide-react'
import type { HabitCard, ScheduleSlot, ScheduledHabit } from '../types'
import { useApp } from '../store'
import { PageShell, dayStr } from './shared'

const SLOTS: { slot: ScheduleSlot; label: string }[] = [
  { slot: 'morning', label: '早晨' },
  { slot: 'afternoon', label: '下午' },
  { slot: 'evening', label: '晚上' },
]

function center(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

interface DragState {
  kind: 'habit' | 'schedule'
  id: string
  name: string
  startX: number
  startY: number
  active: boolean
}

export function SchedulePage({ onBack }: { onBack: () => void }) {
  const { habits, scheduledHabits, scheduleHabit, moveScheduledHabit, updateScheduledTimeTag, removeScheduledHabit, completeScheduledHabit, undoScheduledHabit } = useApp()
  const [pickFor, setPickFor] = useState<string | null>(null)
  const [completeFor, setCompleteFor] = useState<string | null>(null)
  const [timeFor, setTimeFor] = useState<string | null>(null)
  const [dragPos, setDragPos] = useState<{ x: number; y: number; name: string } | null>(null)
  const [dropSlot, setDropSlot] = useState<ScheduleSlot | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const dropSlotRef = useRef<ScheduleSlot | null>(null)
  const didDragRef = useRef(false)
  const today = dayStr(new Date())

  const habitById = (id: string) => habits.find((h) => h.id === id)
  const slotItems = (slot: ScheduleSlot): ScheduledHabit[] =>
    scheduledHabits.filter((x) => x.slot === slot).sort((a, b) => a.order - b.order)

  const startDrag = (kind: 'habit' | 'schedule', id: string, name: string, e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return
    didDragRef.current = false
    dragRef.current = { kind, id, name, startX: e.clientX, startY: e.clientY, active: false }
  }

  const moveDrag = (e: React.PointerEvent) => {
    const d = dragRef.current
    if (!d) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (!d.active && Math.hypot(dx, dy) < 8) return
    d.active = true
    didDragRef.current = true
    setDragPos({ x: e.clientX, y: e.clientY, name: d.name })
    const el = document.elementFromPoint(e.clientX, e.clientY)
    const slotEl = el?.closest?.('[data-slot]') as HTMLElement | null
    const slot = (slotEl?.getAttribute('data-slot') as ScheduleSlot | undefined) ?? null
    dropSlotRef.current = slot
    setDropSlot(slot)
  }

  const endDrag = () => {
    const d = dragRef.current
    if (d?.active && dropSlotRef.current) {
      if (d.kind === 'habit') scheduleHabit(d.id, dropSlotRef.current)
      else moveScheduledHabit(d.id, dropSlotRef.current)
    }
    dragRef.current = null
    dropSlotRef.current = null
    setDragPos(null)
    setDropSlot(null)
  }

  return (
    <PageShell title="习惯日程" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2" onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
        {/* 顶部习惯卡片拖放区 */}
        <div className="card flex flex-col gap-2 p-4" style={{ background: 'var(--surface-high)' }}>
          <p className="t-label" style={{ color: 'var(--text3)' }}>按住卡片拖动到下方时段，或点击卡片选择时段</p>
          <div className="flex gap-2" style={{ overflowX: 'auto', paddingBottom: 4 }}>
            {habits.map((h) => (
              <div key={h.id} className="flex flex-col gap-1">
                <button
                  onPointerDown={(e) => startDrag('habit', h.id, h.name, e)}
                  onClick={() => { if (didDragRef.current) { didDragRef.current = false; return } setPickFor(pickFor === h.id ? null : h.id) }}
                  className="flex flex-col items-center gap-1 p-3"
                  style={{ minWidth: 96, background: 'var(--canvas)', border: '1px solid var(--border)', borderRadius: 16, touchAction: 'none', cursor: 'grab' }}
                >
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: h.color }} />
                  <span className="t-label" style={{ color: 'var(--text)', whiteSpace: 'nowrap' }}>{h.name}</span>
                  <span className="t-small tabular" style={{ color: 'var(--text3)' }}>{h.currentValue}/{h.totalTarget}</span>
                </button>
                {pickFor === h.id && (
                  <div className="flex gap-1">
                    {SLOTS.map((s) => (
                      <button key={s.slot} className="chip" style={{ fontSize: 12, padding: '4px 8px' }} onClick={() => { scheduleHabit(h.id, s.slot); setPickFor(null) }}>{s.label}</button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 三时段分组 */}
        {SLOTS.map((s) => {
          const items = slotItems(s.slot)
          return (
            <div
              key={s.slot}
              data-slot={s.slot}
              className="card flex flex-col gap-2 p-4"
              style={{ background: 'var(--surface-high)', minHeight: 80, outline: dropSlot === s.slot ? '2px solid var(--primary)' : 'none' }}
            >
              <h3 className="t-card" style={{ fontWeight: 600 }}>{s.label}</h3>
              {items.length === 0 ? (
                <p className="t-label" style={{ color: 'var(--text3)', padding: '8px 0' }}>拖入习惯卡片，或点击上方卡片选择</p>
              ) : (
                items.map((sch, i) => {
                  const h = habitById(sch.habitId)
                  if (!h) return null
                  const done = sch.completedDate === today
                  return (
                    <div key={sch.id} className="flex flex-col gap-1" style={{ padding: '8px 0' }}>
                      <div
                        onPointerDown={(e) => !done && startDrag('schedule', sch.id, h.name, e)}
                        onClick={() => { if (didDragRef.current) { didDragRef.current = false; return } if (!done) setCompleteFor(completeFor === sch.id ? null : sch.id) }}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: done ? 'default' : 'pointer', touchAction: 'none' }}
                      >
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: h.color, opacity: done ? 0.35 : 1, flexShrink: 0 }} />
                        <span className="t-body flex-1 min-w-0" style={{ color: 'var(--text)', textDecoration: done ? 'line-through' : 'none', opacity: done ? 0.5 : 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {h.name}{sch.timeTag ? ` · ${sch.timeTag}` : ''}
                        </span>
                        {done && (
                          <span className="t-small" style={{ color: '#137333', whiteSpace: 'nowrap' }}>{sch.completedMode === 'normal' ? '正常完成' : '今日保底'}</span>
                        )}
                        <button onClick={(e) => { e.stopPropagation(); setTimeFor(timeFor === sch.id ? null : sch.id) }} style={{ color: 'var(--text3)' }}><Clock size={16} strokeWidth={1.75} /></button>
                        <button disabled={i === 0} onClick={(e) => { e.stopPropagation(); moveScheduledHabit(sch.id, s.slot, i - 1) }} style={{ color: i === 0 ? 'var(--border)' : 'var(--text3)' }}><ArrowUp size={16} strokeWidth={1.75} /></button>
                        <button disabled={i === items.length - 1} onClick={(e) => { e.stopPropagation(); moveScheduledHabit(sch.id, s.slot, i + 1) }} style={{ color: i === items.length - 1 ? 'var(--border)' : 'var(--text3)' }}><ArrowDown size={16} strokeWidth={1.75} /></button>
                        <button onClick={(e) => { e.stopPropagation(); removeScheduledHabit(sch.id) }} style={{ color: 'var(--text3)' }}><Trash2 size={15} strokeWidth={1.75} /></button>
                      </div>

                      {done && (
                        <div className="flex items-center gap-1.5" style={{ paddingLeft: 18 }}>
                          <span className="t-small" style={{ color: '#137333' }}>{sch.completedMode === 'normal' ? '正常完成' : '今日保底'}</span>
                          <button className="chip" style={{ padding: '4px 10px' }} onClick={() => undoScheduledHabit(sch.id)}>回退</button>
                        </div>
                      )}

                      {timeFor === sch.id && (
                        <input
                          type="time"
                          value={sch.timeTag ?? ''}
                          onChange={(e) => updateScheduledTimeTag(sch.id, e.target.value)}
                          className="chip"
                          style={{ color: 'var(--text)', alignSelf: 'flex-start' }}
                          autoFocus
                        />
                      )}

                      {completeFor === sch.id && !done && (
                        <div className="flex gap-2" style={{ paddingLeft: 18 }}>
                          <button className="chip flex-1" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={(e) => { completeScheduledHabit(sch.id, 'normal', center(e.currentTarget)); setCompleteFor(null) }}>
                            <Check size={15} strokeWidth={1.75} /> 正常完成 (+{h.normalCoins})
                          </button>
                          <button className="chip flex-1" onClick={(e) => { completeScheduledHabit(sch.id, 'fallback', center(e.currentTarget)); setCompleteFor(null) }}>
                            今日保底 (+{h.fallbackCoins})
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          )
        })}
      </div>

      {/* 指尖半透明跟随卡片 */}
      {dragPos && (
        <div className="pointer-events-none" style={{ position: 'fixed', left: dragPos.x + 12, top: dragPos.y + 12, zIndex: 90, transform: 'translate(-50%, -50%)', background: 'var(--canvas)', border: '1px solid var(--primary)', borderRadius: 12, padding: '8px 14px', boxShadow: '0 4px 16px rgba(0,0,0,0.16)', opacity: 0.88 }}>
          <span className="t-body" style={{ color: 'var(--text)', whiteSpace: 'nowrap' }}>{dragPos.name}</span>
        </div>
      )}
    </PageShell>
  )
}
