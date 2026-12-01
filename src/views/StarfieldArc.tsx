import React, { useMemo } from 'react'
import type { Track } from '../types'

const N = 90
const W = 320
const H = 200
const PAD = 16
const TIPPING_IDX = Math.round(0.6 * (N - 1)) // 60% 临界点起飞拐点

function buildPoints() {
  const bottom = H - PAD
  const top = PAD
  const pts: { x: number; y: number }[] = []
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1)
    const x = PAD + t * (W - 2 * PAD)
    // 前 60% 几乎贴着底部平缓潜伏（潜能蓄积期 / 失望之谷），后 40% 陡然垂直飙升冲顶
    const yNorm = Math.pow(t, 4.2)
    const y = bottom - yNorm * (bottom - top)
    pts.push({ x, y })
  }
  return pts
}

export function StarfieldArc({ track }: { track: Track }) {
  const pts = useMemo(buildPoints, [])
  const bottom = H - PAD
  const lit = Math.min(N, Math.max(0, track.checkedDays))
  const current = lit > 0 ? lit - 1 : -1
  const north = pts[TIPPING_IDX]
  const endStar = pts[N - 1]
  const toTipping = Math.max(0, TIPPING_IDX + 1 - track.checkedDays)

  const polyWhole = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const polyLit = pts
    .slice(0, lit)
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ')
  const areaD = `${polyWhole} L${(W - PAD).toFixed(1)},${bottom} L${PAD},${bottom} Z`

  return (
    <div className="flex flex-col items-center">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="overflow-visible">
        <defs>
          <radialGradient id="arcGlow" cx="50%" cy="88%" r="72%">
            <stop offset="0%" stopColor="#FFB020" stopOpacity="0.18" />
            <stop offset="55%" stopColor="#FFB020" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#FFB020" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* amber glow area below the curve */}
        <path d={areaD} fill="url(#arcGlow)" />

        {/* exponential curve */}
        <path d={polyWhole} fill="none" stroke="var(--border)" strokeWidth={1} />
        <path d={polyLit} fill="none" stroke={track.color} strokeOpacity={0.35} strokeWidth={1.4} />

        {pts.map((p, i) => {
          if (i === TIPPING_IDX || i === N - 1) return null // drawn separately as markers
          const isLit = i < lit
          const isCurrent = i === current
          const pastTipping = i >= TIPPING_IDX
          return (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={isCurrent ? 4 : isLit ? 2.4 : 1.5}
              fill={isLit ? (pastTipping ? track.color : '#FFC04A') : 'var(--border)'}
              className={isCurrent ? 'flicker' : undefined}
              style={
                isLit
                  ? { filter: `drop-shadow(0 0 4px ${isCurrent ? '#FFD27A' : pastTipping ? track.glow : 'rgba(255,176,32,0.6)'})` }
                  : undefined
              }
            />
          )
        })}

        {/* north star / tipping point (第 60 颗星 · 起飞拐点) */}
        <g transform={`translate(${north.x} ${north.y})`}>
          <circle r={9} fill={track.color} opacity={0.25} />
          <circle r={4.2} fill={track.color} style={{ filter: `drop-shadow(0 0 10px ${track.glow})` }} />
          <circle r={1.6} fill="#fff" />
          <path d="M0 -12 L0 12 M-12 0 L12 0" stroke={track.color} strokeOpacity={0.8} strokeWidth={0.9} />
        </g>
        <text x={north.x - 8} y={north.y - 16} fontSize="0.5625rem" style={{ fill: 'var(--text2)' }}>
          北极星 · 临界点
        </text>

        {/* terminal star (第 90 颗星 · 终点) */}
        <g transform={`translate(${endStar.x} ${endStar.y})`}>
          <circle r={4} fill={track.color} opacity={0.2} />
          <circle r={2} fill={track.color} opacity={0.9} />
        </g>
        <text x={endStar.x - 22} y={endStar.y - 8} fontSize="0.5625rem" style={{ fill: 'var(--text3)' }}>
          终点
        </text>
      </svg>

      <p className="text-display mt-2 text-center text-[0.75rem] font-light" style={{ color: 'var(--text2)' }}>
        当前累计势能：第 <span style={{ color: track.color }}>{track.stage}</span> 阶 ·{' '}
        {toTipping > 0 ? (
          <>
            距起飞拐点还差 <span style={{ color: track.color }}>{toTipping}</span> 点热度 · 预计还需 {track.daysToTipping} 天
          </>
        ) : (
          <span style={{ color: track.color }}>已跨越临界点，进入高速复利爆发区</span>
        )}
      </p>
    </div>
  )
}
