import React, { useMemo } from 'react'
import type { HabitCard } from '../types'

const N = 90
const W = 320
const H = 190
const PAD = 16
const TIPPING_IDX = Math.round(0.6 * (N - 1)) // 60% 处为北极星临界点

function buildPoints() {
  const bottom = H - PAD
  const top = PAD
  const pts: { x: number; y: number }[] = []
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1)
    const x = PAD + t * (W - 2 * PAD)
    const yNorm = Math.pow(t, 4.2)
    const y = bottom - yNorm * (bottom - top)
    pts.push({ x, y })
  }
  return pts
}

export function HabitArc({
  habit,
  onNormal,
  onFallback,
}: {
  habit: HabitCard
  onNormal?: (from: { x: number; y: number }) => void
  onFallback?: (from: { x: number; y: number }) => void
}) {
  const pts = useMemo(buildPoints, [])
  const bottom = H - PAD
  const pct = Math.min(100, (habit.currentValue / Math.max(1, habit.totalTarget)) * 100)
  const lit = Math.min(N, Math.max(0, Math.round((pct / 100) * N)))
  const north = pts[TIPPING_IDX]

  const polyWhole = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const polyLit = pts.slice(0, lit).map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const areaD = `${polyWhole} L${(W - PAD).toFixed(1)},${bottom} L${PAD},${bottom} Z`
  const glowId = `habitGlow-${habit.id}`
  const tippingUnits = Math.max(0, Math.round(habit.totalTarget * 0.6 - habit.currentValue))

  return (
    <div className="flex flex-col items-center">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="overflow-visible">
        <defs>
          <linearGradient id={glowId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={habit.color} stopOpacity="0.18" />
            <stop offset="100%" stopColor={habit.color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaD} fill={`url(#${glowId})`} />
        <path d={polyWhole} fill="none" stroke="var(--border)" strokeWidth={1} />
        <path d={polyLit} fill="none" stroke={habit.color} strokeOpacity={0.5} strokeWidth={1.6} />
        {pts.map((p, i) => {
          if (i === TIPPING_IDX) return null
          const isLit = i < lit
          const pastTipping = i >= TIPPING_IDX
          return (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={isLit ? 2.2 : 1.5}
              fill={isLit ? (pastTipping ? habit.color : '#FFC04A') : 'var(--border)'}
              style={isLit ? { filter: `drop-shadow(0 0 3px ${habit.color}55)` } : undefined}
            />
          )
        })}
        <g transform={`translate(${north.x} ${north.y})`}>
          <circle r={8} fill={habit.color} opacity={0.22} />
          <circle r={3.8} fill={habit.color} />
          <circle r={1.5} fill="#fff" />
        </g>
        <text x={north.x - 8} y={north.y - 14} fontSize="0.5625rem" style={{ fill: 'var(--text3)' }}>
          北极星 · 60%
        </text>
      </svg>

      <p className="t-body tabular" style={{ color: 'var(--text2)' }}>
        累计 {habit.currentValue} / {habit.totalTarget} {habit.unit}（进度 {pct.toFixed(2)}%）· 连续 {habit.streak} 天
      </p>
      <p className="t-small" style={{ color: 'var(--text3)' }}>
        {tippingUnits > 0 ? `距离 60% 北极星临界点还差 ${tippingUnits} ${habit.unit}` : '已跨越 60% 北极星临界点，进入高速复利区'}
      </p>

      {(onNormal || onFallback) && (
        <div className="flex gap-2" style={{ marginTop: 8 }}>
          {onNormal && (
            <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onNormal({ x: r.left + r.width / 2, y: r.top + r.height / 2 }) }}>正常打卡</button>
          )}
          {onFallback && (
            <button className="chip" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onFallback({ x: r.left + r.width / 2, y: r.top + r.height / 2 }) }}>保底打卡</button>
          )}
        </div>
      )}
    </div>
  )
}
