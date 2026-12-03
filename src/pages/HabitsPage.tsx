import React, { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Ban, BookA, BookOpen, Check, CheckCircle2, Gauge, Plus, SlidersHorizontal, Sparkles, Timer, X } from 'lucide-react'
import type { HabitCard, HabitKind, ScheduleSlot } from '../types'
import { useApp } from '../store'
import { estimateHabitGoal } from '../ai'
import type { HabitEstimate } from '../ai'
import { PageShell } from './shared'
import { useLongPress } from '../useLongPress'
import { LongPressMenu } from '../components/LongPressMenu'
import { BatchBar, useBatchSelect } from '../components/BatchBar'

const STEPS = ['习惯名称', '明确愿望', '习惯类型与量化', '设置保底行为', '科学总量与双档激励']
const ORDINALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二']
const PALETTE = ['#0B57D0', '#146C2E', '#B3261E', '#9A6700', '#02638E', '#6E41E2', '#00838F']

const KIND_LABEL: Record<HabitKind, string> = { normal: '普通', quit: '戒除', quantifiable: '可量化' }

const SLOT_OPTIONS: { slot: ScheduleSlot; label: string }[] = [
  { slot: 'morning', label: '早晨' },
  { slot: 'afternoon', label: '下午' },
  { slot: 'evening', label: '晚上' },
]

function ord(i: number): string {
  return ORDINALS[i] ?? String(i + 1)
}

function pct(h: HabitCard): number {
  return Math.min(100, (h.currentValue / Math.max(1, h.totalTarget)) * 100)
}

const QUICK_NAMES = ['学英语', '健身', '专业精进', '早睡阅读']

const blankDraft = () => ({
  name: '',
  wishes: [] as string[],
  kind: 'quantifiable' as HabitKind,
  normalAction: '',
  normalValue: '30',
  stepValue: '30',
  anyAmountCounts: true,
  unit: '词',
  fallbackAction: '',
  fallbackValue: '1',
  totalTarget: '3000',
  normalCoins: '15',
  fallbackCoins: '3',
})

export function HabitsPage({ onBack }: { onBack: () => void }) {
  const { habits, settings, addHabit, addHabitWish, removeHabitWish, removeHabit, updateHabit, scheduleHabit } = useApp()
  const [wizard, setWizard] = useState(false)
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState(blankDraft())
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null)
  const [menu, setMenu] = useState<HabitCard | null>(null)
  const lp = useLongPress<HabitCard>((h) => setMenu(h))
  const batch = useBatchSelect(habits.map((h) => h.id))
  const [wishInput, setWishInput] = useState('')
  const [estimate, setEstimate] = useState<HabitEstimate | null>(null)
  const [scheduleFor, setScheduleFor] = useState<string | null>(null)
  const [addingWishFor, setAddingWishFor] = useState<string | null>(null)
  const [wishText, setWishText] = useState('')
  const unitRef = useRef<HTMLInputElement | null>(null)

  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }))

  const runEstimate = async () => {
    const r = await estimateHabitGoal(settings.deepseekKey, { name: draft.name, wishes: draft.wishes, normalAction: draft.normalAction, fallbackAction: draft.fallbackAction, kind: draft.kind })
    setEstimate(r)
    set({ normalValue: String(r.normalValue), unit: r.unit, fallbackValue: String(r.fallbackValue), totalTarget: String(r.totalTarget), normalCoins: String(r.normalCoins), fallbackCoins: String(r.fallbackCoins), stepValue: String(Math.min(Number(draft.stepValue) || 1, r.normalValue)) })
  }

  const openWizard = () => {
    setWizard(true)
    setStep(0)
    setDraft(blankDraft())
    setWishInput('')
    setEstimate(null)
    setEditingHabitId(null)
  }

  const openEdit = (h: HabitCard) => {
    setEditingHabitId(h.id)
    setWizard(true)
    setStep(0)
    setDraft({
      name: h.name,
      wishes: h.wishes,
      kind: h.kind ?? 'quantifiable',
      normalAction: h.normalAction,
      normalValue: String(h.normalValue),
      stepValue: String(h.stepValue ?? h.normalValue),
      anyAmountCounts: h.anyAmountCounts ?? true,
      unit: h.unit,
      fallbackAction: h.fallbackAction,
      fallbackValue: String(h.fallbackValue),
      totalTarget: String(h.totalTarget),
      normalCoins: String(h.normalCoins),
      fallbackCoins: String(h.fallbackCoins),
    })
    setWishInput('')
    setEstimate(null)
  }

  const canNext = () => {
    if (step === 0) return draft.name.trim().length > 0
    if (step === 2) return draft.normalAction.trim().length > 0
    if (step === 3) return draft.fallbackAction.trim().length > 0
    return true
  }

  const generate = () => {
    const data = {
      name: draft.name.trim(),
      wishes: draft.wishes,
      kind: draft.kind,
      normalAction: draft.normalAction.trim(),
      fallbackAction: draft.fallbackAction.trim(),
      unit: draft.unit || '次',
      totalTarget: Math.max(1, Number(draft.totalTarget) || 1),
      normalValue: Math.max(1, Number(draft.normalValue) || 1),
      stepValue: Math.max(1, Number(draft.stepValue) || 1),
      anyAmountCounts: draft.anyAmountCounts,
      fallbackValue: Math.max(1, Number(draft.fallbackValue) || 1),
      normalCoins: Math.max(0, Number(draft.normalCoins) || 0),
      fallbackCoins: Math.max(0, Number(draft.fallbackCoins) || 0),
    }
    if (editingHabitId) updateHabit(editingHabitId, data)
    else addHabit({ ...data, color: PALETTE[habits.length % PALETTE.length] })
    setWizard(false)
    setEditingHabitId(null)
  }

  const addWish = () => {
    if (!wishInput.trim()) return
    setDraft((d) => ({ ...d, wishes: [...d.wishes, wishInput.trim()] }))
    setWishInput('')
  }

  return (
    <PageShell title="习惯培养" onBack={onBack} actions={<button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)', whiteSpace: 'nowrap' }} onClick={openWizard}><Plus size={16} strokeWidth={1.75} /> 培养新习惯</button>}>
      <div className="flex flex-col gap-4 pt-2">
        {batch.active && (
          <BatchBar count={batch.selected.size} allSelected={batch.allSelected} onToggleAll={batch.toggleAll} onDelete={() => { batch.selected.forEach((id) => removeHabit(id)); batch.cancel() }} onCancel={batch.cancel} />
        )}
        {habits.length === 0 ? (
          <div className="card flex flex-col items-center gap-3 p-8" style={{ background: 'var(--surface-high)' }}>
            <Sparkles size={28} strokeWidth={1.75} style={{ color: 'var(--text3)' }} />
            <p className="t-body" style={{ color: 'var(--text2)' }}>还没有习惯卡片，从五步向导开始培养一个吧。</p>
            <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={openWizard}>+ 培养新习惯</button>
          </div>
        ) : (
          habits.map((h) => (
            <div key={h.id} className="card flex flex-col gap-3 p-5" style={{ outline: batch.active ? (batch.selected.has(h.id) ? '2px solid var(--primary)' : '1px solid var(--border)') : undefined }} onClick={() => batch.active && batch.toggle(h.id)} onPointerDown={(e) => { if (batch.active || (e.target as HTMLElement).closest('button')) return; lp.start(h) }} onPointerUp={lp.cancel} onPointerLeave={lp.cancel}>
              {batch.active && (
                <span style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid', borderColor: batch.selected.has(h.id) ? 'var(--primary)' : 'var(--border)', background: batch.selected.has(h.id) ? 'var(--primary)' : 'transparent', color: batch.selected.has(h.id) ? 'var(--primary-ink)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {batch.selected.has(h.id) && <Check size={12} strokeWidth={2.5} />}
                </span>
              )}
              <div className="flex items-center gap-3">
                <span style={{ width: 12, height: 12, borderRadius: 4, background: h.color, flexShrink: 0 }} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="t-card" style={{ fontWeight: 600 }}>{h.name}</h3>
                    <span className="t-small" style={{ background: 'var(--surface)', color: 'var(--text3)', borderRadius: 9999, padding: '1px 8px', whiteSpace: 'nowrap' }}>{KIND_LABEL[h.kind ?? 'quantifiable']}</span>
                  </div>
                  <p className="t-label" style={{ color: 'var(--text3)' }}>{h.normalAction} / {h.fallbackAction}</p>
                  {h.kind === 'quantifiable' && h.stepValue != null && h.stepValue < h.normalValue && (
                    <p className="t-small" style={{ color: 'var(--text3)' }}>每次 +{h.stepValue} {h.unit}</p>
                  )}
                </div>
                <span className="t-label tabular" style={{ color: h.color, fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {h.currentValue}/{h.totalTarget} {h.unit} · {pct(h).toFixed(2)}%
                </span>
              </div>

              {/* 明确愿望 */}
              <div className="flex flex-col gap-1">
                <span className="t-label" style={{ color: 'var(--text3)' }}>明确愿望</span>
                {h.wishes.length === 0 ? (
                  <span className="t-label" style={{ color: 'var(--text3)' }}>（暂时跳过，以后再想）</span>
                ) : (
                  h.wishes.map((w, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="t-body" style={{ color: 'var(--text2)' }}>{ord(i)}、{w}</span>
                      <button onClick={() => removeHabitWish(h.id, i)} style={{ color: 'var(--text3)' }}><X size={14} strokeWidth={1.75} /></button>
                    </div>
                  ))
                )}
                {addingWishFor === h.id ? (
                  <div className="flex items-center gap-2">
                    <input className="chip flex-1" placeholder="输入愿望" value={wishText} onChange={(e) => setWishText(e.target.value)} autoFocus />
                    <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => { if (wishText.trim()) addHabitWish(h.id, wishText.trim()); setWishText(''); setAddingWishFor(null) }}>确认</button>
                    <button className="chip" onClick={() => { setWishText(''); setAddingWishFor(null) }}>取消</button>
                  </div>
                ) : (
                  <button className="chip self-start" onClick={() => { setWishText(''); setAddingWishFor(h.id) }}>+ 添加愿望</button>
                )}
              </div>

              <div style={{ height: 6, borderRadius: 3, background: 'var(--surface)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${pct(h)}%`, background: h.color, borderRadius: 3 }} />
              </div>

              {/* 双列胶囊对比 */}
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1 p-3" style={{ background: '#E8F0FE', borderRadius: 14 }}>
                  <span className="t-label" style={{ color: '#0B57D0', fontWeight: 600 }}>正常水准</span>
                  <span className="t-body tabular" style={{ color: 'var(--text)' }}>+{h.normalValue} {h.unit}</span>
                  <span className="t-small tabular" style={{ color: 'var(--text3)' }}>{((h.normalValue / Math.max(1, h.totalTarget)) * 100).toFixed(2)}% · +{h.normalCoins} 金币</span>
                </div>
                <div className="flex flex-col gap-1 p-3" style={{ background: '#F1F3F4', borderRadius: 14 }}>
                  <span className="t-label" style={{ color: 'var(--text2)', fontWeight: 600 }}>保底水准</span>
                  <span className="t-body tabular" style={{ color: 'var(--text)' }}>+{h.fallbackValue} {h.unit}</span>
                  <span className="t-small tabular" style={{ color: 'var(--text3)' }}>{((h.fallbackValue / Math.max(1, h.totalTarget)) * 100).toFixed(2)}% · +{h.fallbackCoins} 金币</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button className="chip" onClick={() => setScheduleFor(scheduleFor === h.id ? null : h.id)} style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }}>排入日程</button>
              </div>

              {scheduleFor === h.id && (
                <div className="flex gap-2">
                  {SLOT_OPTIONS.map((s) => (
                    <button key={s.slot} className="chip flex-1" onClick={() => { scheduleHabit(h.id, s.slot); setScheduleFor(null) }}>{s.label}</button>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* 五步创建向导 */}
      {wizard && (
        <div className="rise-in" style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'var(--canvas)', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 12px', borderBottom: '1px solid var(--border)' }}>
            <button onClick={() => setWizard(false)} aria-label="关闭" style={{ width: 40, height: 40, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text)' }}>
              <X size={20} strokeWidth={1.75} />
            </button>
            <span style={{ fontSize: 'var(--fs-card)', color: 'var(--text)', fontWeight: 500 }}>{STEPS[step]}</span>
          </div>

          <div className="page-body no-scroll" style={{ flex: 1, padding: 20 }}>
            {/* 步骤指示条 */}
            <div className="flex items-center gap-1.5" style={{ marginBottom: 20 }}>
              {STEPS.map((_, i) => (
                <div key={i} style={{ height: 4, flex: 1, borderRadius: 2, background: i <= step ? 'var(--primary)' : 'var(--border)' }} />
              ))}
            </div>

            {step === 0 && (
              <div className="flex flex-col gap-3">
                <p className="t-body" style={{ color: 'var(--text2)' }}>想培养什么习惯？</p>
                <input className="capsule-input" placeholder="如：学英语" value={draft.name} onChange={(e) => set({ name: e.target.value })} autoFocus />
                <div className="flex flex-wrap gap-2">
                  {QUICK_NAMES.map((n) => (
                    <button key={n} className="chip" style={draft.name === n ? { background: 'var(--primary)', color: 'var(--primary-ink)' } : undefined} onClick={() => set({ name: n })}>{n}</button>
                  ))}
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="flex flex-col gap-3">
                <p className="t-body" style={{ color: 'var(--text2)' }}>为什么想培养这个习惯？（明确愿望）</p>
                {draft.wishes.map((w, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="t-body flex-1" style={{ color: 'var(--text)' }}>{ord(i)}、{w}</span>
                    <button onClick={() => setDraft((d) => ({ ...d, wishes: d.wishes.filter((_, j) => j !== i) }))} style={{ color: 'var(--text3)' }}><X size={16} strokeWidth={1.75} /></button>
                  </div>
                ))}
                <input className="capsule-input" placeholder="如：能读懂原版书" value={wishInput} onChange={(e) => setWishInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addWish()} />
                <div className="flex items-center gap-2">
                  <button className="chip flex-1" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={addWish}>+ 添加一条愿望</button>
                  <button className="chip flex-1" onClick={() => setStep(2)}>暂时跳过，以后再想</button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="flex flex-col gap-3">
                {/* 习惯类型三选一 */}
                <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                  {([
                    { k: 'normal' as HabitKind, label: '普通', Icon: CheckCircle2 },
                    { k: 'quit' as HabitKind, label: '戒除', Icon: Ban },
                    { k: 'quantifiable' as HabitKind, label: '可量化', Icon: Gauge },
                  ]).map(({ k, label, Icon }) => (
                    <button
                      key={k}
                      onClick={() => {
                        if (k === 'normal') set({ kind: k, unit: '次', normalValue: '1', stepValue: '1' })
                        else if (k === 'quit') set({ kind: k, unit: '天', normalValue: '1', stepValue: '1' })
                        else set({ kind: k })
                      }}
                      style={{
                        height: 72,
                        borderRadius: 20,
                        border: 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        background: draft.kind === k ? 'var(--nav-pill)' : 'var(--surface)',
                        color: draft.kind === k ? 'var(--primary)' : 'var(--text2)',
                        fontWeight: draft.kind === k ? 600 : 400,
                      }}
                    >
                      <Icon size={22} strokeWidth={1.75} />
                      <span className="t-label">{label}</span>
                    </button>
                  ))}
                </div>

                {/* 行为描述 */}
                <input
                  className="capsule-input"
                  style={{ height: 54 }}
                  placeholder={draft.kind === 'quit' ? '如：全天不刷短视频' : draft.kind === 'normal' ? '如：23:30 前放下手机睡觉' : '如：每天背 30 个单词'}
                  value={draft.normalAction}
                  onChange={(e) => set({ normalAction: e.target.value })}
                />

                {/* 可量化配置面板 */}
                {draft.kind === 'quantifiable' && (
                  <div style={{ background: 'var(--surface-high)', borderRadius: 24, padding: 16, display: 'flex', flexDirection: 'column', gap: 12, border: 'none' }}>
                    {/* 4 个快捷预设 */}
                    <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                      {([
                        { unit: '词', label: '单词', Icon: BookA, nv: '30', sv: '10' },
                        { unit: '页', label: '阅读', Icon: BookOpen, nv: '20', sv: '5' },
                        { unit: '分钟', label: '时间', Icon: Timer, nv: '30', sv: '15' },
                      ]).map((p) => (
                        <button
                          key={p.unit}
                          onClick={() => set({ unit: p.unit, normalValue: p.nv, stepValue: p.sv })}
                          style={{
                            height: 60,
                            borderRadius: 16,
                            border: 'none',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 4,
                            background: draft.unit === p.unit ? 'var(--nav-pill)' : 'var(--canvas)',
                            color: draft.unit === p.unit ? 'var(--primary)' : 'var(--text2)',
                            fontWeight: draft.unit === p.unit ? 600 : 400,
                          }}
                        >
                          <p.Icon size={18} strokeWidth={1.75} />
                          <span className="t-small">{p.label}</span>
                        </button>
                      ))}
                      <button
                        onClick={() => unitRef.current?.focus()}
                        style={{
                          height: 60,
                          borderRadius: 16,
                          border: 'none',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 4,
                          background: 'var(--canvas)',
                          color: 'var(--text2)',
                          fontWeight: 400,
                        }}
                      >
                        <SlidersHorizontal size={18} strokeWidth={1.75} />
                        <span className="t-small">自定义</span>
                      </button>
                    </div>

                    {/* 单位输入框 */}
                    <input
                      ref={unitRef}
                      className="t-body"
                      style={{ borderRadius: 16, height: 46, background: 'var(--canvas)', border: '1px solid var(--border)', padding: '0 14px', outline: 'none', color: 'var(--text)' }}
                      placeholder="单位（例如：词、页、分钟、次）"
                      value={draft.unit}
                      onChange={(e) => set({ unit: e.target.value })}
                    />

                    {/* 每日目标步进器 */}
                    <div style={{ height: 50, borderRadius: 16, background: 'var(--canvas)', padding: '0 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span className="t-body" style={{ color: 'var(--text)' }}>每日目标</span>
                      <div className="flex items-center gap-2">
                        <button onClick={() => { const nv = Math.max(1, (Number(draft.normalValue) || 1) - 1); const sv = Math.min(Number(draft.stepValue) || 1, nv); set({ normalValue: String(nv), stepValue: String(sv) }) }} style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)' }}>-</button>
                        <input className="tabular" value={draft.normalValue} onChange={(e) => set({ normalValue: e.target.value.replace(/\D/g, '') })} inputMode="numeric" style={{ width: 60, textAlign: 'center', fontWeight: 600, background: 'transparent', border: 'none', outline: 'none', color: 'var(--text)' }} />
                        <button onClick={() => set({ normalValue: String((Number(draft.normalValue) || 0) + 1) })} style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)' }}>+</button>
                      </div>
                    </div>

                    {/* 每次增量步进器 */}
                    <div style={{ height: 50, borderRadius: 16, background: 'var(--canvas)', padding: '0 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span className="t-body" style={{ color: 'var(--text)' }}>每次增量</span>
                      <div className="flex items-center gap-2">
                        <button onClick={() => set({ stepValue: String(Math.max(1, (Number(draft.stepValue) || 1) - 1)) })} style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)' }}>-</button>
                        <input className="tabular" value={draft.stepValue} onChange={(e) => set({ stepValue: e.target.value.replace(/\D/g, '') })} inputMode="numeric" style={{ width: 60, textAlign: 'center', fontWeight: 600, background: 'transparent', border: 'none', outline: 'none', color: 'var(--text)' }} />
                        <button onClick={() => { const max = Math.max(1, Number(draft.normalValue) || 1); set({ stepValue: String(Math.min(max, (Number(draft.stepValue) || 0) + 1)) }) }} style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)' }}>+</button>
                      </div>
                    </div>

                    {/* 任意进度均计入打卡 */}
                    <div style={{ background: 'var(--surface-high)', borderRadius: 20, padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, border: 'none' }}>
                      <div className="min-w-0 flex-1">
                        <p className="t-body" style={{ color: 'var(--text)' }}>任意进度均计入打卡</p>
                        <p className="t-small" style={{ color: 'var(--text3)' }}>未达每日目标时，记录任意数量也算今日完成并保持连胜</p>
                      </div>
                      <button
                        onClick={() => {
                          const v = !draft.anyAmountCounts
                          set(v ? { anyAmountCounts: v, fallbackValue: '1' } : { anyAmountCounts: v })
                        }}
                        style={{ width: 46, height: 26, borderRadius: 13, background: draft.anyAmountCounts ? 'var(--primary)' : 'var(--border)', position: 'relative', flexShrink: 0 }}
                      >
                        <span style={{ position: 'absolute', top: 3, left: draft.anyAmountCounts ? 23 : 3, width: 20, height: 20, borderRadius: '50%', background: '#fff', transition: 'left 0.2s' }} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="flex flex-col gap-3">
                <p className="t-body" style={{ color: 'var(--text2)' }}>低精力 / 没时间时的最小保底动作</p>
                <input className="capsule-input" placeholder="如：只背 1 个单词" value={draft.fallbackAction} onChange={(e) => set({ fallbackAction: e.target.value })} />
                <input className="chip" style={{ width: 90, color: 'var(--text)' }} placeholder="保底数值" inputMode="numeric" value={draft.fallbackValue} onChange={(e) => set({ fallbackValue: e.target.value.replace(/\D/g, '') })} />
              </div>
            )}

            {step === 4 && (
              <div className="flex flex-col gap-3">
                <button className="chip self-start" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={runEstimate}><Sparkles size={15} strokeWidth={1.75} /> 智能测算科学总量</button>
                {estimate && <p className="t-small" style={{ color: 'var(--text3)' }}>{estimate.reason}</p>}
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="t-label" style={{ color: 'var(--text3)' }}>目标总量</span>
                    <input className="chip" style={{ color: 'var(--text)' }} inputMode="numeric" value={draft.totalTarget} onChange={(e) => set({ totalTarget: e.target.value.replace(/\D/g, '') })} />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="t-label" style={{ color: 'var(--text3)' }}>正常金币</span>
                    <input className="chip" style={{ color: 'var(--text)' }} inputMode="numeric" value={draft.normalCoins} onChange={(e) => set({ normalCoins: e.target.value.replace(/\D/g, '') })} />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="t-label" style={{ color: 'var(--text3)' }}>正常数值</span>
                    <input className="chip" style={{ color: 'var(--text)' }} inputMode="numeric" value={draft.normalValue} onChange={(e) => set({ normalValue: e.target.value.replace(/\D/g, '') })} />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="t-label" style={{ color: 'var(--text3)' }}>保底金币</span>
                    <input className="chip" style={{ color: 'var(--text)' }} inputMode="numeric" value={draft.fallbackCoins} onChange={(e) => set({ fallbackCoins: e.target.value.replace(/\D/g, '') })} />
                  </label>
                </div>
                <div className="card flex flex-col gap-1 p-4" style={{ background: 'var(--surface-high)' }}>
                  <p className="t-small" style={{ color: 'var(--text2)' }}>单次比重预览</p>
                  <p className="t-body" style={{ color: 'var(--text)' }}>正常完成：+{draft.normalValue} {draft.unit}（占总目标 {((Number(draft.normalValue) / Math.max(1, Number(draft.totalTarget))) * 100).toFixed(2)}%）· +{draft.normalCoins} 金币</p>
                  <p className="t-body" style={{ color: 'var(--text2)' }}>保底完成：+{draft.fallbackValue} {draft.unit}（占总目标 {((Number(draft.fallbackValue) / Math.max(1, Number(draft.totalTarget))) * 100).toFixed(2)}%）· +{draft.fallbackCoins} 金币</p>
                </div>
              </div>
            )}

            {/* 底部导航按钮 */}
            <div className="flex items-center gap-2" style={{ marginTop: 24 }}>
              {step > 0 && (
                <button
                  className="flex-1"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, whiteSpace: 'nowrap', height: 48, borderRadius: 24, background: 'var(--surface)', color: 'var(--text)', fontSize: 'var(--fs-body)' }}
                >
                  <ArrowLeft size={16} strokeWidth={1.75} /> 上一步
                </button>
              )}
              {step < 4 ? (
                <button
                  className="flex-1"
                  disabled={!canNext()}
                  onClick={() => setStep((s) => Math.min(4, s + 1))}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, whiteSpace: 'nowrap', height: 48, borderRadius: 24, background: canNext() ? 'var(--primary)' : 'var(--surface)', color: canNext() ? 'var(--primary-ink)' : 'var(--text3)', fontSize: 'var(--fs-body)' }}
                >
                  下一步 <ArrowRight size={16} strokeWidth={1.75} />
                </button>
              ) : (
                <button
                  className="flex-1"
                  onClick={generate}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, whiteSpace: 'nowrap', height: 48, borderRadius: 24, background: 'var(--primary)', color: 'var(--primary-ink)', fontWeight: 600, fontSize: 'var(--fs-body)' }}
                >
                  <Check size={16} strokeWidth={1.75} /> 生成习惯卡片
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {menu && (
        <LongPressMenu
          title={menu.name}
          onClose={() => setMenu(null)}
          actions={[
            { label: '编辑', onClick: () => openEdit(menu) },
            { label: '删除', danger: true, confirm: true, confirmMessage: '确认删除？将连带删除该习惯的所有排期。', onClick: () => removeHabit(menu.id) },
            { label: '批量选择', onClick: () => batch.start() },
          ]}
        />
      )}
    </PageShell>
  )
}
