import React, { useRef, useState } from 'react'

function daysAgo(dateStr: string, now: Date): number {
  const d = new Date(dateStr + 'T00:00:00')
  return Math.floor((now.getTime() - d.getTime()) / 86400000)
}

const HORIZON_DAYS = 365 // 外推以一年为上限

export function GrowthCurve({ checkinDates }: { checkinDates: string[] }) {
  const now = new Date()
  const dates = Array.from(new Set(checkinDates)).sort()
  const total = dates.length
  const weekNew = dates.filter((d) => daysAgo(d, now) >= 0 && daysAgo(d, now) < 7).length
  const persistence = total
    ? Math.floor((now.getTime() - new Date(dates[0] + 'T00:00:00').getTime()) / 86400000) + 1
    : 0

  const W = 360
  const H = 260
  const PAD = 30
  const maxY = HORIZON_DAYS
  const px = (x: number) => PAD + (x / HORIZON_DAYS) * (W - PAD * 2)
  const py = (y: number) => H - PAD - (y / maxY) * (H - PAD * 2)

  // 实线：checkinDates 按天走台阶（真实比例，x = 已走天数/365）
  const solidSteps: string[] = []
  for (let i = 0; i < total; i++) {
    const x0 = px(i)
    const x1 = px(i + 1)
    const y = py(i + 1)
    if (i === 0) {
      solidSteps.push(`M${x0.toFixed(1)},${py(1).toFixed(1)}`)
      solidSteps.push(`L${x0.toFixed(1)},${y.toFixed(1)}`)
    } else {
      solidSteps.push(`L${x0.toFixed(1)},${py(i).toFixed(1)}`)
      solidSteps.push(`L${x0.toFixed(1)},${y.toFixed(1)}`)
    }
    solidSteps.push(`L${x1.toFixed(1)},${y.toFixed(1)}`)
  }

  // 虚线：单一平滑指数曲线，f=0.70 处约 15% 高，之后近竖直冲高并冲出顶部
  const K = 7.5
  const v70 = (Math.exp(K * 0.7) - 1) / (Math.exp(K) - 1)
  const amp = (0.15 * (H - PAD * 2)) / v70
  const dashStartX = px(total)
  const dashStartY = py(total)
  const PROJ_N = 40
  let dashPath = ''
  for (let i = 0; i <= PROJ_N; i++) {
    const f = i / PROJ_N
    const v = (Math.exp(K * f) - 1) / (Math.exp(K) - 1)
    const x = PAD + ((total + f * HORIZON_DAYS) / HORIZON_DAYS) * (W - PAD * 2)
    const y = dashStartY - amp * v
    dashPath += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
  }

  const redX = PAD + ((total + 0.7 * HORIZON_DAYS) / HORIZON_DAYS) * (W - PAD * 2)
  const redY = dashStartY - amp * v70

  const [scale, setScale] = useState(1)
  const [tx, setTx] = useState(0)
  const [ty, setTy] = useState(0)
  const dragRef = useRef<{ x: number; y: number } | null>(null)
  const pinchRef = useRef<{ d: number; scale: number } | null>(null)

  const resetView = () => { setScale(1); setTx(0); setTy(0) }

  return (
    <div className="card" style={{ width: '100%', padding: 0, overflow: 'hidden', background: 'linear-gradient(180deg, #FFFFFF 0%, #F7FAFF 60%, #EDF4FF 100%)', borderRadius: 24 }}>
      <div style={{ padding: '8px 16px 0', display: 'flex', justifyContent: 'flex-end' }}>
        <button className="chip" onClick={resetView}>重置视图</button>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        style={{ display: 'block', touchAction: 'none' }}
        onWheel={(e) => { e.preventDefault(); setScale((s) => Math.min(4, Math.max(1, s * (e.deltaY < 0 ? 1.08 : 0.92)))) }}
        onPointerDown={(e) => { dragRef.current = { x: e.clientX, y: e.clientY } }}
        onPointerMove={(e) => {
          if (dragRef.current) {
            const dx = e.clientX - dragRef.current.x
            const dy = e.clientY - dragRef.current.y
            dragRef.current = { x: e.clientX, y: e.clientY }
            setTx((v) => v + dx)
            setTy((v) => v + dy)
          }
        }}
        onPointerUp={() => { dragRef.current = null }}
        onDoubleClick={resetView}
      >
        <g transform={`translate(${tx},${ty}) scale(${scale})`}>
          {/* 坐标轴 */}
          <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="var(--text2)" strokeWidth="1.5" />
          <line x1={PAD} y1={H - PAD} x2={PAD} y2={PAD} stroke="var(--text2)" strokeWidth="1.5" />
          {/* 纵轴箭头（收益向上） */}
          <path d={`M${PAD},${PAD} L${PAD - 4},${PAD + 8} M${PAD},${PAD} L${PAD + 4},${PAD + 8}`} stroke="var(--text2)" strokeWidth="1.5" fill="none" />
          {/* 横轴箭头（时间向右） */}
          <path d={`M${W - PAD},${H - PAD} L${W - PAD - 8},${H - PAD - 4} M${W - PAD},${H - PAD} L${W - PAD - 8},${H - PAD + 4}`} stroke="var(--text2)" strokeWidth="1.5" fill="none" />
          <text x={PAD + 12} y={PAD + 2} fontSize="11" fill="var(--text3)">收益</text>
          <text x={W - PAD - 34} y={H - PAD - 10} fontSize="11" fill="var(--text3)">时间</text>

          {/* 实线台阶 */}
          {solidSteps.length > 0 && <path d={solidSteps.join(' ')} fill="none" stroke="#1E6FD9" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}

          {/* 虚线指数曲线 */}
          {total >= 0 && <path d={dashPath} fill="none" stroke="#9DBBDF" strokeWidth="1.8" strokeDasharray="5 5" strokeLinecap="round" strokeLinejoin="round" />}

          {/* 红点（f=0.70） */}
          <circle cx={redX} cy={redY} r={4} fill="#D93025" />

          {/* 当前点（小圆点，不配字） */}
          {total >= 0 && <circle cx={dashStartX} cy={dashStartY} r={3} fill="#1E6FD9" />}
        </g>
      </svg>

      {/* 三个数：旅程第 X 天 / 已攒总量 / 本周新增 */}
      <div className="grid grid-cols-3" style={{ borderTop: '1px solid #E9EFF8', padding: '14px 8px', alignItems: 'end' }}>
        <div className="flex flex-col items-center gap-1">
          <span className="t-body tabular" style={{ color: 'var(--text)' }}>{persistence}</span>
          <span className="t-label" style={{ color: 'var(--text3)' }}>旅程第 {persistence} 天</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="t-brand tabular" style={{ color: '#0B57D0', fontWeight: 700, fontSize: 'var(--fs-h1)' }}>{total}</span>
          <span className="t-label" style={{ color: 'var(--text3)' }}>已攒总量</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="t-small tabular" style={{ color: '#137333', fontWeight: 600 }}>+{weekNew}</span>
          <span className="t-label" style={{ color: 'var(--text3)' }}>本周新增</span>
        </div>
      </div>
    </div>
  )
}
