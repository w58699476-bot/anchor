import React, { useState } from 'react'

export interface MenuAction {
  label: string
  danger?: boolean
  confirm?: boolean
  confirmMessage?: string
  onClick: () => void
}

export function LongPressMenu({ title, actions, onClose }: { title: string; actions: MenuAction[]; onClose: () => void }) {
  const [confirming, setConfirming] = useState<string | null>(null)
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 72 }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.3)' }} />
      <div className="card flex flex-col gap-2" style={{ position: 'fixed', bottom: 0, left: 0, right: 0, margin: '0 auto', maxWidth: 430, background: 'var(--canvas)', borderRadius: '28px 28px 0 0', padding: '16px 20px 28px' }}>
        <div style={{ width: 32, height: 4, borderRadius: 2, background: 'var(--border)', margin: '0 auto 12px' }} />
        <p className="t-body" style={{ color: 'var(--text)', fontWeight: 600 }}>{title}</p>
        {actions.map((a) =>
          a.confirm ? (
            confirming === a.label ? (
              <div key={a.label} className="flex items-center gap-2">
                <span className="t-small" style={{ color: '#B3261E' }}>{a.confirmMessage ?? '确认删除？'}</span>
                <button className="chip" style={{ background: '#B3261E', color: '#fff' }} onClick={() => { a.onClick(); onClose() }}>确认删除</button>
                <button className="chip" onClick={() => setConfirming(null)}>取消</button>
              </div>
            ) : (
              <button key={a.label} className="chip" style={{ color: a.danger ? '#B3261E' : undefined }} onClick={() => setConfirming(a.label)}>{a.label}</button>
            )
          ) : (
            <button key={a.label} className="chip" style={{ color: a.danger ? '#B3261E' : undefined }} onClick={() => { a.onClick(); onClose() }}>{a.label}</button>
          ),
        )}
        <button className="chip" onClick={onClose}>取消</button>
      </div>
    </div>
  )
}
