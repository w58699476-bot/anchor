import React from 'react'

const pad = (n: number) => String(n).padStart(2, '0')

function WheelColumn({ label, values, value, onChange }: {
  label: string
  values: { v: string | number; t: string }[]
  value: string | number
  onChange: (v: string | number) => void
}) {
  return (
    <div className="flex flex-col items-center gap-1" style={{ flex: 1, minWidth: 0 }}>
      <span className="t-label" style={{ color: 'var(--text3)' }}>{label}</span>
      <div className="no-scroll" style={{ height: 180, overflowY: 'auto', width: '100%', borderRadius: 12, background: 'var(--surface)', position: 'relative' }}>
        <div style={{ position: 'sticky', top: 70, height: 40, borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', pointerEvents: 'none', background: 'transparent', zIndex: 1 }} />
        <div style={{ paddingTop: 70, paddingBottom: 70 }}>
          {values.map((o) => (
            <button key={o.v} onClick={() => onChange(o.v)} style={{ display: 'block', width: '100%', height: 40, textAlign: 'center', background: value === o.v ? 'var(--nav-pill)' : 'transparent', color: value === o.v ? 'var(--primary)' : 'var(--text3)', fontWeight: value === o.v ? 700 : 400, fontSize: 'var(--fs-body)', border: 'none', cursor: 'pointer' }}>
              {o.t}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function dateOptions(): { v: string; t: string }[] {
  const arr: { v: string; t: string }[] = []
  for (let i = 0; i < 30; i++) {
    const d = new Date()
    d.setDate(d.getDate() + i)
    const s = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    arr.push({ v: s, t: `${d.getMonth() + 1}月${d.getDate()}日` })
  }
  return arr
}

/** 统一时间滚轮：日期列（可选）+ 时列 + 分列 */
export function TimeWheelPicker({ date, hour, minute, onDate, onHour, onMinute, withDate }: {
  date?: string
  hour: number
  minute: number
  onDate?: (d: string) => void
  onHour: (h: number) => void
  onMinute: (m: number) => void
  withDate?: boolean
}) {
  const hours = Array.from({ length: 24 }, (_, i) => ({ v: i, t: `${pad(i)} 时` }))
  const minutes = Array.from({ length: 60 }, (_, i) => ({ v: i, t: `${pad(i)} 分` }))
  return (
    <div className="flex gap-2">
      {withDate && onDate && <WheelColumn label="日期" values={dateOptions()} value={date ?? ''} onChange={(v) => onDate(String(v))} />}
      <WheelColumn label="时" values={hours} value={hour} onChange={(v) => onHour(Number(v))} />
      <WheelColumn label="分" values={minutes} value={minute} onChange={(v) => onMinute(Number(v))} />
    </div>
  )
}

/** 把 "HH:mm" 拆成 { hour, minute } */
export function splitTime(t: string): { hour: number; minute: number } {
  const m = /(\d{1,2}):(\d{2})/.exec(t || '')
  return m ? { hour: Number(m[1]) || 0, minute: Number(m[2]) || 0 } : { hour: 0, minute: 0 }
}
