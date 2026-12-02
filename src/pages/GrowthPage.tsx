import React, { useState } from 'react'
import { Flame } from 'lucide-react'
import type { TrackId, ViewMode } from '../types'
import { useApp } from '../store'
import { StarfieldArc } from '../views/StarfieldArc'
import { LiquidCapsule } from '../views/LiquidCapsule'
import { HabitArc } from '../views/HabitArc'
import { GrowthCurve } from '../views/GrowthCurve'
import { PageShell, dayStr } from './shared'

const LEVELS = [
  { label: '保底', x: 1.0 },
  { label: '标准', x: 1.5 },
  { label: '超额', x: 2.0 },
]

export function GrowthPage({ onBack }: { onBack: () => void }) {
  const { tracks, checkIn, setInvestLevel, pushFire, deposit, habits, scheduledHabits, scheduleHabit, completeScheduledHabit, checkinDates } = useApp()
  const [views, setViews] = useState<Record<TrackId, ViewMode>>({
    english: 'arc',
    professional: 'arc',
    finance: 'capsule',
  })
  const [showTracks, setShowTracks] = useState(false)
  const [amount, setAmount] = useState('50')

  const trackList: TrackId[] = ['english', 'professional', 'finance']

  const checkInTrack = (id: TrackId, el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    pushFire({ from: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, to: { x: window.innerWidth / 2, y: window.innerHeight / 2 }, color: tracks[id].color })
    checkIn(id)
  }

  const doComplete = (habitId: string, mode: 'normal' | 'fallback', from: { x: number; y: number }) => {
    const today = dayStr(new Date())
    let sch = scheduledHabits.find((x) => x.habitId === habitId && x.completedDate !== today)
    if (!sch) sch = scheduleHabit(habitId, 'morning')
    if (sch) completeScheduledHabit(sch.id, mode, from)
  }

  const renderTrack = (id: TrackId) => {
    const t = tracks[id]
    return (
      <div key={id} className="card flex flex-col gap-3 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="t-card" style={{ fontWeight: 600 }}>{t.name}</h3>
            <p className="t-label" style={{ color: 'var(--text3)' }}>{t.subtitle} · 连续 {t.streak} 天</p>
          </div>
          <div className="flex items-center gap-1">
            {(['arc', 'capsule'] as ViewMode[]).map((v) => (
              <button
                key={v}
                onClick={() => setViews((p) => ({ ...p, [id]: v }))}
                className="chip"
                style={{ padding: '6px 12px', background: views[id] === v ? 'var(--primary)' : undefined, color: views[id] === v ? 'var(--primary-ink)' : undefined }}
              >
                {v === 'arc' ? '星空' : '胶囊'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-center">{views[id] === 'arc' ? <StarfieldArc track={t} /> : <LiquidCapsule track={t} />}</div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {LEVELS.map((l) => (
              <button
                key={l.x}
                onClick={() => setInvestLevel(id, l.x)}
                className="chip"
                style={{ padding: '6px 12px', background: t.investLevel === l.x ? 'var(--primary)' : undefined, color: t.investLevel === l.x ? 'var(--primary-ink)' : undefined }}
              >
                {l.label} {l.x}×
              </button>
            ))}
          </div>
          <button
            className="chip"
            style={{ background: t.color, color: '#1F1F1F', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            onClick={(e) => checkInTrack(id, e.currentTarget)}
          >
            <Flame size={16} strokeWidth={1.75} />
            打卡
          </button>
        </div>

        {id === 'finance' && (
          <div className="flex items-center gap-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <input className="chip" style={{ width: 90, color: 'var(--text)' }} inputMode="numeric" placeholder="金额" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} />
            <button
              className="chip flex-1"
              style={{ background: t.color, color: '#1F1F1F', fontWeight: 700 }}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                const from = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
                pushFire({ from, to: { x: window.innerWidth / 2, y: window.innerHeight / 2 }, color: t.color })
                deposit('finance', Number(amount) || 0, from)
              }}
            >
              存下一笔
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <PageShell title="复利成长" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2">
        {/* 全局复利成长线（主角） */}
        <GrowthCurve checkinDates={checkinDates} />

        <p className="t-body" style={{ color: 'var(--text2)' }}>
          每次长期技能学习打卡积攒 <span style={{ color: '#FF6D3F', display: 'inline-flex', alignItems: 'center', gap: 3 }}><Flame size={16} strokeWidth={1.75} />火苗</span>，驱动复利曲线攀升。
        </p>

        {/* 习惯复利（置顶） */}
        {habits.length > 0 && (
          <>
            <h2 className="t-section" style={{ color: 'var(--text2)' }}>习惯复利</h2>
            {habits.map((h) => (
              <div key={h.id} className="card flex flex-col gap-2 p-5">
                <div className="flex items-center gap-2">
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: h.color }} />
                  <h3 className="t-card" style={{ fontWeight: 600 }}>{h.name}</h3>
                </div>
                <HabitArc habit={h} onNormal={(from) => doComplete(h.id, 'normal', from)} onFallback={(from) => doComplete(h.id, 'fallback', from)} />
              </div>
            ))}
          </>
        )}

        {/* 内置示范轨道 */}
        {habits.length > 0 ? (
          <div>
            <button className="chip" style={{ width: '100%' }} onClick={() => setShowTracks((v) => !v)}>
              内置示范轨道 {showTracks ? '▲ 收起' : '▼ 展开'}
            </button>
            {showTracks && <div className="flex flex-col gap-4" style={{ marginTop: 12 }}>{trackList.map(renderTrack)}</div>}
          </div>
        ) : (
          trackList.map(renderTrack)
        )}
      </div>
    </PageShell>
  )
}
