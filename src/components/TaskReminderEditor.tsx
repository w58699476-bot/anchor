import React, { useState } from 'react'
import { useApp } from '../store'
import { canScheduleExactAlarms, requestExactAlarmPermission } from '../nativeMonitor'
import { TimeWheelPicker } from './TimeWheelPicker'

const pad = (n: number) => String(n).padStart(2, '0')
function toDateStr(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function TaskReminderEditor({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { tasks, updateTask, showHint } = useApp()
  const first = tasks.find((t) => t.id === ids[0])
  const defaultTs = first?.reminder?.at ?? Date.now() + 3600000
  const d0 = new Date(defaultTs)
  const [date, setDate] = useState(() => toDateStr(defaultTs))
  const [hour, setHour] = useState(() => d0.getHours())
  const [minute, setMinute] = useState(() => d0.getMinutes())
  const [repeat, setRepeat] = useState<'once' | 'daily' | 'weekly'>(first?.reminder?.repeat ?? 'once')
  const [method, setMethod] = useState<'notification' | 'alarm'>(first?.reminder?.method ?? 'notification')

  const save = async () => {
    let m = method
    if (method === 'alarm') {
      const can = await canScheduleExactAlarms()
      if (!can) {
        await requestExactAlarmPermission()
        const can2 = await canScheduleExactAlarms()
        if (!can2) {
          m = 'notification'
          showHint('未获得精确闹钟权限，已降级为通知提醒')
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

      <div className="page-body no-scroll" style={{ padding: 16 }}>
        <div className="card flex flex-col gap-3 p-4">
          <span className="t-label" style={{ color: 'var(--text2)' }}>提醒时间</span>
          <TimeWheelPicker
            withDate
            date={date}
            hour={hour}
            minute={minute}
            onDate={setDate}
            onHour={setHour}
            onMinute={setMinute}
          />
        </div>

        <div className="card flex flex-col gap-2 p-4" style={{ marginTop: 14 }}>
          <span className="t-label" style={{ color: 'var(--text2)' }}>重复</span>
          <div className="flex items-center rounded-xl p-0.5" style={{ background: 'var(--surface)' }}>
            {(['once', 'daily', 'weekly'] as const).map((r) => (
              <button key={r} onClick={() => setRepeat(r)} style={{ flex: 1, height: 38, borderRadius: 10, background: repeat === r ? 'var(--canvas)' : 'transparent', color: repeat === r ? 'var(--text)' : 'var(--text3)', fontWeight: repeat === r ? 700 : 500, fontSize: 'var(--fs-label)' }}>
                {r === 'once' ? '仅一次' : r === 'daily' ? '每天' : '每周'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2" style={{ marginTop: 14 }}>
          <span className="t-label" style={{ color: 'var(--text2)' }}>提醒方式</span>
          {([['notification', '通知提醒', '到点弹系统通知'], ['alarm', '闹钟提醒', '全屏强提醒，锁屏亮起']] as const).map(([m, label, hint]) => (
            <button key={m} onClick={() => setMethod(m)} className="card flex items-center gap-3 p-4" style={{ textAlign: 'left', background: method === m ? 'var(--nav-pill)' : 'var(--surface-high)', outline: method === m ? '1.5px solid var(--primary)' : 'none' }}>
              <span style={{ width: 22, height: 22, borderRadius: '50%', border: '2px solid', borderColor: method === m ? 'var(--primary)' : 'var(--border)', background: method === m ? 'var(--primary)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {method === m && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }} />}
              </span>
              <div className="min-w-0 flex-1">
                <span className="t-body" style={{ color: 'var(--text)' }}>{label}</span>
                <p className="t-small" style={{ color: 'var(--text3)' }}>{hint}</p>
              </div>
            </button>
          ))}
        </div>

        <button className="chip" style={{ color: '#B3261E', marginTop: 22, width: '100%' }} onClick={clear}>移除提醒</button>
      </div>
    </div>
  )
}
