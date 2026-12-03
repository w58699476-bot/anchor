import React, { useState } from 'react'
import { useApp } from '../store'
import { canScheduleExactAlarms, requestExactAlarmPermission } from '../nativeMonitor'

const pad = (n: number) => String(n).padStart(2, '0')
function toDateStr(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function TaskReminderEditor({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { tasks, updateTask, showEncouragement } = useApp()
  const first = tasks.find((t) => t.id === ids[0])
  const defaultTs = first?.reminder?.at ?? Date.now() + 3600000
  const d0 = new Date(defaultTs)
  const [date, setDate] = useState(() => toDateStr(defaultTs))
  const [hour, setHour] = useState(() => d0.getHours())
  const [minute, setMinute] = useState(() => d0.getMinutes())
  const [repeat, setRepeat] = useState<'once' | 'daily' | 'weekly'>(first?.reminder?.repeat ?? 'once')
  const [method, setMethod] = useState<'notification' | 'alarm'>(first?.reminder?.method ?? 'notification')

  const dateOptions = Array.from({ length: 30 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() + i)
    return toDateStr(d.getTime())
  })

  const save = async () => {
    let m = method
    if (method === 'alarm') {
      const can = await canScheduleExactAlarms()
      if (!can) {
        await requestExactAlarmPermission()
        const can2 = await canScheduleExactAlarms()
        if (!can2) {
          m = 'notification'
          showEncouragement({ text: '未获得精确闹钟权限，已降级为通知提醒', source: '任务提醒', kind: 'echo' })
        }
      }
    }
    const ts = new Date(`${date}T${pad(hour)}:${pad(minute)}`).getTime()
    ids.forEach((id) => updateTask(id, { reminder: { at: ts, repeat, method: m } }))
    onClose()
  }

  const clear = () => {
    ids.forEach((id) => updateTask(id, { reminder: undefined }))
    onClose()
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 81, background: 'var(--canvas)', display: 'flex', flexDirection: 'column' }}>
      <header className="page-header">
        <button className="back-btn" onClick={onClose} aria-label="取消"><span className="t-body" style={{ color: 'var(--text2)' }}>取消</span></button>
        <span className="page-title">任务提醒</span>
        <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={save}>完成</button>
      </header>

      <div className="page-body no-scroll" style={{ padding: 20 }}>
        <div className="flex flex-col gap-2">
          <span className="t-label" style={{ color: 'var(--text2)' }}>提醒时间</span>
          <div className="flex gap-2">
            <select className="chip flex-1" value={date} onChange={(e) => setDate(e.target.value)} style={{ color: 'var(--text)' }}>
              {dateOptions.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <select className="chip" value={hour} onChange={(e) => setHour(Number(e.target.value))} style={{ color: 'var(--text)' }}>
              {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{pad(i)} 时</option>)}
            </select>
            <select className="chip" value={minute} onChange={(e) => setMinute(Number(e.target.value))} style={{ color: 'var(--text)' }}>
              {Array.from({ length: 60 }, (_, i) => <option key={i} value={i}>{pad(i)} 分</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-2" style={{ marginTop: 22 }}>
          <span className="t-label" style={{ color: 'var(--text2)' }}>重复</span>
          <div className="flex gap-2">
            {(['once', 'daily', 'weekly'] as const).map((r) => (
              <button key={r} className="chip" style={repeat === r ? { background: 'var(--primary)', color: 'var(--primary-ink)' } : undefined} onClick={() => setRepeat(r)}>
                {r === 'once' ? '仅一次' : r === 'daily' ? '每天' : '每周'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2" style={{ marginTop: 22 }}>
          <span className="t-label" style={{ color: 'var(--text2)' }}>提醒方式</span>
          {([['notification', '通知提醒'], ['alarm', '闹钟提醒']] as const).map(([m, label]) => (
            <button key={m} className="chip" style={{ textAlign: 'left', background: method === m ? 'var(--nav-pill)' : undefined, color: method === m ? 'var(--primary)' : undefined }} onClick={() => setMethod(m)}>
              {label}
            </button>
          ))}
        </div>

        <button className="chip self-start" style={{ color: '#B3261E', marginTop: 22 }} onClick={clear}>移除提醒</button>
      </div>
    </div>
  )
}
