import React, { useState } from 'react'
import { Check } from 'lucide-react'
import { TASK_COLORS } from '../data'

export function TaskColorPicker({ current, onConfirm, onClose }: { current?: string; onConfirm: (id?: string) => void; onClose: () => void }) {
  const [pick, setPick] = useState<string | undefined>(current)
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 75 }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.3)' }} />
      <div className="card flex flex-col gap-4" style={{ position: 'fixed', bottom: 0, left: 0, right: 0, margin: '0 auto', maxWidth: 430, background: 'var(--canvas)', borderRadius: '28px 28px 0 0', padding: '16px 20px 28px' }}>
        <div style={{ width: 32, height: 4, borderRadius: 2, background: 'var(--border)', margin: '0 auto 12px' }} />
        <p className="t-body" style={{ fontWeight: 600 }}>任务颜色</p>
        <div className="flex items-center gap-3">
          <button onClick={() => setPick(undefined)} className="flex flex-col items-center gap-1">
            <span style={{ width: 42, height: 42, borderRadius: '50%', border: '2px solid var(--border)', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {pick === undefined && <Check size={18} strokeWidth={2.5} style={{ color: 'var(--text2)' }} />}
            </span>
            <span className="t-small" style={{ color: 'var(--text2)' }}>无色</span>
          </button>
          {TASK_COLORS.map((c) => (
            <button key={c.id} onClick={() => setPick(c.id)} className="flex flex-col items-center gap-1">
              <span style={{ width: 42, height: 42, borderRadius: '50%', background: c.bar, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {pick === c.id && <Check size={18} strokeWidth={2.5} style={{ color: '#fff' }} />}
              </span>
              <span className="t-small" style={{ color: 'var(--text2)' }}>{c.label}</span>
            </button>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <button className="chip" onClick={onClose}>取消</button>
          <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => onConfirm(pick)}>确定</button>
        </div>
      </div>
    </div>
  )
}
