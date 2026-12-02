import React from 'react'

/** 距今天数的绝对天数（负数=未来） */
function daysAgo(dateStr: string, now: Date): number {
  const d = new Date(dateStr + 'T00:00:00')
  return Math.floor((now.getTime() - d.getTime()) / 86400000)
}

/**
 * 复利成长线（全局一条）：
 * - 实线 = 真正攒下的累积量（来自 checkinDates 真实完成记录，只增不减）
 * - 虚线 = 照当前节奏继续下去的预估（示意，非承诺）
 * - 「你在这里」标在当前点，配平台期文案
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

  // 当前节奏：近 7 天每天平均新增
  const pace = weekNew / 7
  const horizon = 14
  const lastX = Math.max(0, total - 1)
  const lastY = Math.max(0, total)

  const W = 320
  const H = 150
  const PAD = 22
  const maxY = Math.max(1, Math.ceil(lastY + pace * horizon))
  const maxX = Math.max(1, lastX + horizon)

  const px = (x: number) => PAD + (x / maxX) * (W - PAD * 2)
  const py = (y: number) => H - PAD - (y / maxY) * (H - PAD * 2)

  const solidPath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(' ')
  const areaPath = pts.length >= 2
    ? `${solidPath} L${px(lastX).toFixed(1)},${py(0).toFixed(1)} L${px(0).toFixed(1)},${py(0).toFixed(1)} Z`
    : ''

  const dashX1 = px(lastX)
  const dashY1 = py(lastY)
  const dashX2 = px(lastX + horizon)
  const dashY2 = py(lastY + pace * horizon)

  const markerX = px(lastX)
  const markerY = py(lastY)

  return (
    <div className="flex flex-col gap-4">
      {/* 曲线画布：近白底 + 底部极淡蓝晕染 */}
      <div
        className="card"
        style={{
          padding: 0,
          overflow: 'hidden',
          background: 'linear-gradient(180deg, #FFFFFF 0%, #F7FAFF 62%, #EDF4FF 100%)',
          borderRadius: 24,
        }}
      >
        <div className="flex items-center justify-between" style={{ padding: '16px 20px 0' }}>
          <span className="t-card" style={{ fontWeight: 700 }}>攒下的成长线</span>
          <span className="t-small" style={{ color: 'var(--text3)' }}>只增不减 · 断签只是变平</span>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }}>
          <defs>
            <linearGradient id="gcFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E6FD9" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#1E6FD9" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* 基线 */}
          <line x1={PAD} y1={py(0)} x2={W - PAD} y2={py(0)} stroke="#E3E9F4" strokeWidth="1" />

          {areaPath && <path d={areaPath} fill="url(#gcFill)" />}

          {pts.length >= 2 ? (
            <path d={solidPath} fill="none" stroke="#1E6FD9" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          ) : pts.length === 1 ? (
            <circle cx={markerX} cy={markerY} r={3.5} fill="#1E6FD9" />
          ) : null}

          {/* 预估虚线 */}
          {pts.length >= 1 && (
            <line x1={dashX1} y1={dashY1} x2={dashX2} y2={dashY2} stroke="#9DBBDF" strokeWidth="1.8" strokeDasharray="5 5" strokeLinecap="round" />
          )}

          {/* 你在这里 */}
          {pts.length >= 1 && (
            <>
              <circle cx={markerX} cy={markerY} r={5} fill="#FF6D3F" stroke="#fff" strokeWidth="2" />
              <text x={markerX} y={markerY - 12} textAnchor="middle" fontSize="11" fontWeight={700} fill="#B34A28">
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
      </div>

      {/* 平台期文案 + 诚实说明 */}
      <div className="flex flex-col gap-2" style={{ padding: '0 6px' }}>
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
