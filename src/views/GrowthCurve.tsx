import React from 'react'

/** 距今天数的绝对天数（负数=未来） */
function daysAgo(dateStr: string, now: Date): number {
  const d = new Date(dateStr + 'T00:00:00')
  return Math.floor((now.getTime() - d.getTime()) / 86400000)
}

/**
 * 复利成长线（全局一条）：
 * - 实线 = 真正攒下的累积量（来自 checkinDates 真实记录，只增不减）
 * - 虚线 = 照当前节奏继续下去的预估（先平后陡，示意，非承诺）
 * - 「你在这里」标在当前点
 */
export function GrowthCurve({ checkinDates }: { checkinDates: string[] }) {
  const now = new Date()
  const dates = Array.from(new Set(checkinDates)).sort()
  const total = dates.length
  const weekNew = dates.filter((d) => daysAgo(d, now) >= 0 && daysAgo(d, now) < 7).length
  const persistence = total
    ? Math.floor((now.getTime() - new Date(dates[0] + 'T00:00:00').getTime()) / 86400000) + 1
    : 0

  // 累积序列：每一天 = +1
  const pts = dates.map((_, i) => ({ x: i, y: i + 1 }))
  const lastX = Math.max(0, total - 1)
  const lastY = Math.max(0, total)

  // 预估：近 7 天节奏为斜率，叠加复利加速度（先平后陡）
  const pace = weekNew / 7
  const horizon = 14
  const accel = 0.02

  const W = 360
  const H = 280
  const PAD = 28
  const projEndY = lastY + pace * horizon + 0.5 * accel * horizon * horizon
  const maxY = Math.max(1, Math.ceil(Math.max(lastY, projEndY) * 1.12))
  const maxX = Math.max(1, lastX + horizon)

  const px = (x: number) => PAD + (x / maxX) * (W - PAD * 2)
  const py = (y: number) => H - PAD - (y / maxY) * (H - PAD * 2)

  const solidPath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(' ')
  const areaPath = pts.length >= 2
    ? `${solidPath} L${px(lastX).toFixed(1)},${py(0).toFixed(1)} L${px(0).toFixed(1)},${py(0).toFixed(1)} Z`
    : ''

  // 预估虚线：按曲线采样（先平后陡）
  const N = 24
  const projPts: { x: number; y: number }[] = []
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * horizon
    projPts.push({ x: lastX + t, y: lastY + pace * t + 0.5 * accel * t * t })
  }
  const projPath = `M ${px(lastX).toFixed(1)},${py(lastY).toFixed(1)} ` + projPts.slice(1).map((p) => `L ${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(' ')

  const markerX = px(lastX)
  const markerY = py(lastY)

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', background: 'linear-gradient(180deg, #FFFFFF 0%, #F7FAFF 60%, #EDF4FF 100%)', borderRadius: 24 }}>
      <div className="flex items-center justify-between" style={{ padding: '16px 20px 4px' }}>
        <span className="t-card" style={{ fontWeight: 700 }}>攒下的成长线</span>
        <span className="t-small" style={{ color: 'var(--text3)' }}>只增不减 · 断签只是变平</span>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }}>
        <defs>
          <linearGradient id="gcFill" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1E6FD9" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#1E6FD9" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* 基线 */}
        <line x1={PAD} y1={py(0)} x2={W - PAD} y2={py(0)} stroke="#E3E9F4" strokeWidth="1" />

        {/* 实线下淡蓝渐变填充（越往右越淡） */}
        {areaPath && <path d={areaPath} fill="url(#gcFill)" />}

        {/* 实线 */}
        {pts.length >= 2 ? (
          <path d={solidPath} fill="none" stroke="#1E6FD9" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        ) : null}

        {/* 预估虚线（先平后陡） */}
        {pts.length >= 1 && (
          <path d={projPath} fill="none" stroke="#9DBBDF" strokeWidth="1.8" strokeDasharray="5 5" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {/* 你在这里 */}
        {pts.length >= 1 && (
          <>
            <circle cx={markerX} cy={markerY} r={5.5} fill="#FF6D3F" stroke="#fff" strokeWidth="2" />
            <text x={markerX} y={markerY - 14} textAnchor="middle" fontSize="11" fontWeight={700} fill="#B34A28">
              你在这里
            </text>
          </>
        )}
      </svg>

      {/* 三个数 */}
      <div className="grid grid-cols-3" style={{ borderTop: '1px solid #E9EFF8', padding: '14px 8px' }}>
        <div className="flex flex-col items-center gap-1">
          <span className="t-brand tabular" style={{ color: '#0B57D0' }}>{total}</span>
          <span className="t-label" style={{ color: 'var(--text3)' }}>已攒总量</span>
        </div>
        <div className="flex flex-col items-center gap-1" style={{ borderLeft: '1px solid #E9EFF8', borderRight: '1px solid #E9EFF8' }}>
          <span className="t-brand tabular" style={{ color: '#0B57D0' }}>{persistence}</span>
          <span className="t-label" style={{ color: 'var(--text3)' }}>旅程第 {persistence} 天</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="t-brand tabular" style={{ color: '#0B57D0' }}>{weekNew}</span>
          <span className="t-label" style={{ color: 'var(--text3)' }}>本周新增</span>
        </div>
      </div>

      {/* 平台期文案 + 诚实说明 */}
      <div className="flex flex-col gap-2" style={{ padding: '2px 20px 18px' }}>
        <p className="t-body" style={{ color: 'var(--text)' }}>
          效果最不明显的一段，是大多数人放弃的一段。
        </p>
        <p className="t-label" style={{ color: 'var(--text3)' }}>
          实线是你一天天真正攒下的；虚线只是「照当前节奏继续」的示意，不是承诺。
        </p>
      </div>
    </div>
  )
}
