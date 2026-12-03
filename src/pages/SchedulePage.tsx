import React, { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Clock, Minus } from 'lucide-react'
import type { HabitCard, ScheduleSlot, ScheduledHabit } from '../types'
import { useApp } from '../store'
import { PageShell, dayStr } from './shared'
import { useLongPress } from '../useLongPress'
import { LongPressMenu } from '../components/LongPressMenu'
import { BatchBar, useBatchSelect } from '../components/BatchBar'
import { TimeWheelPicker, splitTime } from '../components/TimeWheelPicker'

const pad = (n: number) => String(n).padStart(2, '0')

const SLOTS: { slot: ScheduleSlot; label: string }[] = [
  { slot: 'morning', label: '早晨' },
  { slot: 'afternoon', label: '下午' },
  { slot: 'evening', label: '晚上' },
]

const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六']

function weekdayLabel(weekdays?: number[]): string {
  if (!weekdays || weekdays.length === 0) return '每天'
  return '周' + [...weekdays].sort((a, b) => a - b).map((w) => WEEKDAY_NAMES[w]).join('/')
}

function center(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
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

interface DragState {
  kind: 'habit' | 'schedule'
  id: string
  name: string
  startX: number
  startY: number
  active: boolean
}

export function SchedulePage({ onBack }: { onBack: () => void }) {
  const { habits, scheduledHabits, scheduleHabit, moveScheduledHabit, updateScheduledTimeTag, updateScheduledWeekdays, removeScheduledHabit, completeScheduledHabit, stepScheduledHabit, undoStepScheduledHabit, undoScheduledHabit, dayOverrides } = useApp()
  const [pickFor, setPickFor] = useState<string | null>(null)
  const [timeFor, setTimeFor] = useState<string | null>(null)
  const [weekdaysFor, setWeekdaysFor] = useState<string | null>(null)
  const [dragPos, setDragPos] = useState<{ x: number; y: number; name: string } | null>(null)
  const [dropSlot, setDropSlot] = useState<ScheduleSlot | null>(null)
  const [menu, setMenu] = useState<null | { schId: string; name: string }>(null)
  const dragRef = useRef<DragState | null>(null)
  const dropSlotRef = useRef<ScheduleSlot | null>(null)
  const didDragRef = useRef(false)
  const today = dayStr(new Date())
  const schLp = useLongPress<{ schId: string; name: string }>((p) => setMenu(p))
  const batch = useBatchSelect(scheduledHabits.map((sch) => sch.id))

  const overrideFor = (kind: 'task' | 'habit', refId: string, date: string) => dayOverrides.find((o) => o.kind === kind && o.refId === refId && o.date === date)
  const movedHereToday = (kind: 'task' | 'habit', refId: string) => dayOverrides.some((o) => o.kind === kind && o.refId === refId && o.action === 'move' && o.toDate === today)
  const habitDueToday = (sch: ScheduledHabit): boolean => {
    const ov = overrideFor('habit', sch.id, today)
    if (ov && (ov.action === 'skip' || ov.action === 'move')) return false
    if (sch.weekdays && sch.weekdays.length > 0 && !sch.weekdays.includes(new Date().getDay())) return movedHereToday('habit', sch.id)
    return true
  }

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
    schLp.cancel()
    didDragRef.current = true
    setDragPos({ x: e.clientX, y: e.clientY, name: d.name })
    const el = document.elementFromPoint(e.clientX, e.clientY)
    const slotEl = el?.closest?.('[data-slot]') as HTMLElement | null
    const slot = (slotEl?.getAttribute('data-slot') as ScheduleSlot | undefined) ?? null
    dropSlotRef.current = slot
    setDropSlot(slot)
  }

  const endDrag = () => {
    schLp.cancel()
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
        {batch.active && (
          <BatchBar count={batch.selected.size} allSelected={batch.allSelected} onToggleAll={batch.toggleAll} onDelete={() => { batch.selected.forEach((id) => removeScheduledHabit(id)); batch.cancel() }} onCancel={batch.cancel} />
        )}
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
                  if (!habitDueToday(sch)) return null
                  const done = sch.completedDate === today
                  const stepProgress = sch.stepProgress || 0
                  return (
                    <div key={sch.id} className="flex flex-col gap-1" style={{ padding: '8px 0' }}>
                      <div
                        onClick={() => batch.active && batch.toggle(sch.id)}
                        onPointerDown={(e) => {
                          if (batch.active) return
                          if ((e.target as HTMLElement).closest('button')) return
                          schLp.start({ schId: sch.id, name: h.name })
                          if (!done) startDrag('schedule', sch.id, h.name, e)
                        }}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: batch.active ? 'pointer' : (done ? 'default' : 'pointer'), touchAction: batch.active ? 'auto' : 'none', outline: batch.active ? (batch.selected.has(sch.id) ? '2px solid var(--primary)' : '1px solid var(--border)') : undefined }}
                      >
                        {batch.active && (
                          <span style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid', borderColor: batch.selected.has(sch.id) ? 'var(--primary)' : 'var(--border)', background: batch.selected.has(sch.id) ? 'var(--primary)' : 'transparent', color: batch.selected.has(sch.id) ? 'var(--primary-ink)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            {batch.selected.has(sch.id) && <Check size={12} strokeWidth={2.5} />}
                          </span>
                        )}
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: h.color, opacity: done ? 0.35 : 1, flexShrink: 0 }} />
                        <div className="min-w-0 flex-1">
                          <span className="t-body" style={{ color: 'var(--text)', textDecoration: done ? 'line-through' : 'none', opacity: done ? 0.5 : 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block' }}>
                            {h.name}{sch.timeTag ? ` · ${sch.timeTag}` : ''}
                          </span>
                          {h.wishes[0] && <p className="t-small" style={{ color: 'var(--text3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.wishes[0]}</p>}
                          <p className="t-small tabular" style={{ color: 'var(--text3)' }}>{stepProgress}/{h.normalValue}</p>
                        </div>

                        {!batch.active && (<>
                          {done ? (
                            <button className="chip" style={{ padding: '4px 10px', flexShrink: 0 }} onClick={() => undoScheduledHabit(sch.id)}>回退</button>
                          ) : (
                            <div className="flex shrink-0 items-center gap-1.5">
                              <RingButton
                                progress={stepProgress / Math.max(1, h.normalValue)}
                                label={`+${h.stepValue || h.normalValue}`}
                                color={h.color}
                                done={false}
                                onClick={(el) => { const r = el.getBoundingClientRect(); stepScheduledHabit(sch.id, { x: r.left + r.width / 2, y: r.top + r.height / 2 }) }}
                              />
                              {stepProgress > 0 && (
                                <button className="chip" style={{ padding: '4px 8px' }} onClick={(e) => { e.stopPropagation(); undoStepScheduledHabit(sch.id) }} aria-label="回退一格">
                                  <Minus size={15} strokeWidth={1.75} />
                                </button>
                              )}
                              {stepProgress > 0 && (
                                <button className="chip" style={{ padding: '4px 10px' }} onClick={(e) => { e.stopPropagation(); completeScheduledHabit(sch.id, 'fallback', center(e.currentTarget)) }}>保底</button>
                              )}
                            </div>
                          )}

                          <button onClick={(e) => { e.stopPropagation(); setTimeFor(timeFor === sch.id ? null : sch.id) }} style={{ color: 'var(--text3)' }}><Clock size={16} strokeWidth={1.75} /></button>
                          <button className="chip" style={{ padding: '4px 8px', fontSize: 12 }} onClick={(e) => { e.stopPropagation(); setWeekdaysFor(weekdaysFor === sch.id ? null : sch.id) }}>{weekdayLabel(sch.weekdays)}</button>
                          <button disabled={i === 0} onClick={(e) => { e.stopPropagation(); moveScheduledHabit(sch.id, s.slot, i - 1) }} style={{ color: i === 0 ? 'var(--border)' : 'var(--text3)' }}><ArrowUp size={16} strokeWidth={1.75} /></button>
                          <button disabled={i === items.length - 1} onClick={(e) => { e.stopPropagation(); moveScheduledHabit(sch.id, s.slot, i + 1) }} style={{ color: i === items.length - 1 ? 'var(--border)' : 'var(--text3)' }}><ArrowDown size={16} strokeWidth={1.75} /></button>
                        </>)}
                      </div>

                      {timeFor === sch.id && (
                        <TimeWheelPicker
                          hour={splitTime(sch.timeTag || '').hour}
                          minute={splitTime(sch.timeTag || '').minute}
                          onHour={(h) => updateScheduledTimeTag(sch.id, `${pad(h)}:${pad(splitTime(sch.timeTag || '').minute)}`)}
                          onMinute={(m) => updateScheduledTimeTag(sch.id, `${pad(splitTime(sch.timeTag || '').hour)}:${pad(m)}`)}
                        />
                      )}
                      {weekdaysFor === sch.id && (
                        <div className="flex flex-wrap items-center gap-1">
                          <button className="chip" style={{ fontSize: 12 }} onClick={() => { updateScheduledWeekdays(sch.id, []); setWeekdaysFor(null) }}>每天</button>
                          {WEEKDAY_NAMES.map((n, d) => {
                            const on = (sch.weekdays || []).includes(d)
                            return (
                              <button key={d} className="chip" style={{ fontSize: 12, background: on ? 'var(--primary)' : undefined, color: on ? 'var(--primary-ink)' : undefined }} onClick={() => {
                                const cur = sch.weekdays || []
                                const next = cur.includes(d) ? cur.filter((w) => w !== d) : [...cur, d]
                                updateScheduledWeekdays(sch.id, next.sort((a, b) => a - b))
                              }}>周{n}</button>
                            )
                          })}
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
      {menu && (
        <LongPressMenu
          title={menu.name}
          onClose={() => setMenu(null)}
          actions={[
            { label: '编辑', onClick: () => setTimeFor(menu.schId) },
            { label: '删除', danger: true, confirm: true, confirmMessage: '确认删除该排期？', onClick: () => removeScheduledHabit(menu.schId) },
            { label: '批量选择', onClick: () => batch.start() },
          ]}
        />
      )}
    </PageShell>
  )
}
