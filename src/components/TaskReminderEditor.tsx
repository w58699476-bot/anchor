import React, { useState } from 'react'
import { useApp } from '../store'
import { canScheduleExactAlarms, requestExactAlarmPermission } from '../nativeMonitor'

function toLocalInput(ts: number): string {
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export function TaskReminderEditor({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { tasks, updateTask } = useApp()
  const first = tasks.find((t) => t.id === ids[0])
  const [at, setAt] = useState(() => first?.reminder?.at ? toLocalInput(first.reminder.at) : toLocalInput(Date.now() + 3600000))
  const [repeat, setRepeat] = useState<'once' | 'daily' | 'weekly'>(first?.reminder?.repeat ?? 'once')
  const [method, setMethod] = useState<'notification' | 'alarm'>(first?.reminder?.method ?? 'notification')
  const [hint, setHint] = useState<string | null>(null)

  const save = async () => {
    let m = method
    if (method === 'alarm') {
      const can = await canScheduleExactAlarms()
      if (!can) {
        await requestExactAlarmPermission()
        const can2 = await canScheduleExactAlarms()
        if (!can2) {
          setMethod('notification')
          setHint('未获得精确闹钟权限，已降级为通知提醒')
          return
        }
      }
    }
    const ts = new Date(at).getTime()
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
          <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} className="capsule-input" style={{ color: 'var(--text)' }} />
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
            <button key={m} className="chip" style={{ textAlign: 'left', background: method === m ? 'var(--nav-pill)' : undefined, color: method === m ? 'var(--primary)' : undefined }} onClick={() => { setMethod(m); setHint(null) }}>
              {label}
            </button>
          ))}
          {hint && <p className="t-small" style={{ color: '#8D5B00' }}>{hint}</p>}
        </div>

        <button className="chip self-start" style={{ color: '#B3261E', marginTop: 22 }} onClick={clear}>移除提醒</button>
      </div>
    </div>
  )
}
