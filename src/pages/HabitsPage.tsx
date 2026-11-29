import React, { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Clock, Plus, Sparkles, Trash2, X } from 'lucide-react'
import type { HabitCard, ScheduleSlot } from '../types'
import { useApp } from '../store'
import { estimateHabitGoal } from '../ai'
import type { HabitEstimate } from '../ai'
import { PageShell } from './shared'

const STEPS = ['习惯名称', '明确愿望', '量化正常行为', '设置保底行为', '科学总量与双档激励']
const ORDINALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二']
const PALETTE = ['#0B57D0', '#146C2E', '#B3261E', '#9A6700', '#02638E', '#6E41E2', '#00838F']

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

export function HabitsPage({ onBack }: { onBack: () => void }) {
  const { habits, settings, addHabit, addHabitWish, removeHabitWish, removeHabit, scheduleHabit } = useApp()
  const [wizard, setWizard] = useState(false)
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState({
    name: '',
    wishes: [] as string[],
    normalAction: '',
    normalValue: '30',
    unit: '词',
    fallbackAction: '',
    fallbackValue: '1',
    totalTarget: '3000',
    normalCoins: '15',
    fallbackCoins: '3',
  })
  const [wishInput, setWishInput] = useState('')
  const [estimate, setEstimate] = useState<HabitEstimate | null>(null)
  const [scheduleFor, setScheduleFor] = useState<string | null>(null)
  const [addingWishFor, setAddingWishFor] = useState<string | null>(null)
  const [wishText, setWishText] = useState('')

  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }))

  const runEstimate = async () => {
    const r = await estimateHabitGoal(settings.deepseekKey, { name: draft.name, wishes: draft.wishes, normalAction: draft.normalAction, fallbackAction: draft.fallbackAction })
    setEstimate(r)
    set({ normalValue: String(r.normalValue), unit: r.unit, fallbackValue: String(r.fallbackValue), totalTarget: String(r.totalTarget), normalCoins: String(r.normalCoins), fallbackCoins: String(r.fallbackCoins) })
  }

  const openWizard = () => {
    setWizard(true)
    setStep(0)
    setDraft({ name: '', wishes: [], normalAction: '', normalValue: '30', unit: '词', fallbackAction: '', fallbackValue: '1', totalTarget: '3000', normalCoins: '15', fallbackCoins: '3' })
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
    addHabit({
      name: draft.name.trim(),
      wishes: draft.wishes,
      normalAction: draft.normalAction.trim(),
      fallbackAction: draft.fallbackAction.trim(),
      unit: draft.unit || '次',
      totalTarget: Math.max(1, Number(draft.totalTarget) || 1),
      normalValue: Math.max(1, Number(draft.normalValue) || 1),
      fallbackValue: Math.max(1, Number(draft.fallbackValue) || 1),
      normalCoins: Math.max(0, Number(draft.normalCoins) || 0),
      fallbackCoins: Math.max(0, Number(draft.fallbackCoins) || 0),
      color: PALETTE[habits.length % PALETTE.length],
    })
    setWizard(false)
  }

  const addWish = () => {
    if (!wishInput.trim()) return
    setDraft((d) => ({ ...d, wishes: [...d.wishes, wishInput.trim()] }))
    setWishInput('')
  }

  return (
    <PageShell title="习惯培养" onBack={onBack} actions={<button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)', whiteSpace: 'nowrap' }} onClick={openWizard}><Plus size={16} strokeWidth={1.75} /> 培养新习惯</button>}>
      <div className="flex flex-col gap-4 pt-2">
        {habits.length === 0 ? (
          <div className="card flex flex-col items-center gap-3 p-8" style={{ background: 'var(--surface-high)' }}>
            <Sparkles size={28} strokeWidth={1.75} style={{ color: 'var(--text3)' }} />
            <p className="t-body" style={{ color: 'var(--text2)' }}>还没有习惯卡片，从五步向导开始培养一个吧。</p>
            <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={openWizard}>+ 培养新习惯</button>
          </div>
        ) : (
          habits.map((h) => (
            <div key={h.id} className="card flex flex-col gap-3 p-5">
              <div className="flex items-center gap-3">
                <span style={{ width: 12, height: 12, borderRadius: 4, background: h.color, flexShrink: 0 }} />
                <div className="min-w-0 flex-1">
                  <h3 className="t-card" style={{ fontWeight: 600 }}>{h.name}</h3>
                  <p className="t-label" style={{ color: 'var(--text3)' }}>{h.normalAction} / {h.fallbackAction}</p>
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
                <button className="chip" style={{ color: '#B3261E' }} onClick={() => removeHabit(h.id)}><Trash2 size={15} strokeWidth={1.75} /></button>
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
                <div className="flex items-center gap-2">
                  <input className="capsule-input flex-1" placeholder="如：能读懂原版书" value={wishInput} onChange={(e) => setWishInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addWish()} />
                  <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={addWish}>+ 添加一条愿望</button>
                </div>
                <button className="chip self-start" onClick={() => setStep(2)}>暂时跳过，以后再想</button>
              </div>
            )}

            {step === 2 && (
              <div className="flex flex-col gap-3">
                <p className="t-body" style={{ color: 'var(--text2)' }}>量化正常行为</p>
                <input className="capsule-input" placeholder="如：每天学习一节课并背 30 个单词" value={draft.normalAction} onChange={(e) => set({ normalAction: e.target.value })} />
                <div className="flex items-center gap-2">
                  <input className="chip" style={{ width: 90, color: 'var(--text)' }} placeholder="数值" inputMode="numeric" value={draft.normalValue} onChange={(e) => set({ normalValue: e.target.value.replace(/\D/g, '') })} />
                  <input className="chip" style={{ width: 90, color: 'var(--text)' }} placeholder="单位" value={draft.unit} onChange={(e) => set({ unit: e.target.value })} />
                </div>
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
              {step > 0 && <button className="chip flex-1" onClick={() => setStep((s) => Math.max(0, s - 1))}><ArrowLeft size={16} strokeWidth={1.75} /> 上一步</button>}
              {step < 4 ? (
                <button className="chip flex-1" disabled={!canNext()} style={{ background: canNext() ? 'var(--primary)' : 'var(--surface)', color: canNext() ? 'var(--primary-ink)' : 'var(--text3)' }} onClick={() => setStep((s) => Math.min(4, s + 1))}>下一步 <ArrowRight size={16} strokeWidth={1.75} /></button>
              ) : (
                <button className="chip flex-1" style={{ background: 'var(--primary)', color: 'var(--primary-ink)', fontWeight: 600 }} onClick={generate}><Check size={16} strokeWidth={1.75} /> 生成习惯卡片</button>
              )}
            </div>
          </div>
        </div>
      )}
    </PageShell>
  )
}
