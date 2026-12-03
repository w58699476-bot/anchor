import React, { useState } from 'react'
import { Bell, MoreHorizontal, Palette, Trash2 } from 'lucide-react'

export function TaskBatchBar({
  count,
  unfinishedCount,
  allSelected,
  onToggleAll,
  onCancel,
  onColor,
  onRemind,
  onDelete,
  onEdit,
  onMarkDone,
  onMarkUndone,
  onEditDeadline,
  hideDelete,
}: {
  count: number
  unfinishedCount: number
  allSelected: boolean
  onToggleAll: () => void
  onCancel: () => void
  onColor: () => void
  onRemind: () => void
  onDelete: () => void
  onEdit?: () => void
  onMarkDone: () => void
  onMarkUndone: () => void
  onEditDeadline: (date: string) => void
  hideDelete?: boolean
}) {
  const [confirming, setConfirming] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [date, setDate] = useState('')
  const canColorRemind = unfinishedCount > 0

  return (
    <>
      <div className="card flex items-center gap-2 p-3" style={{ background: 'var(--surface-high)' }}>
        <button className="chip" onClick={onToggleAll}>{allSelected ? '全不选' : '全选'}</button>
        <span className="t-body flex-1" style={{ fontWeight: 600 }}>已选择 {count} 项</span>
        <button className="chip" onClick={onCancel}>取消</button>
      </div>

      <div className="flex items-center gap-2" style={{ position: 'fixed', left: 16, right: 16, bottom: 80, zIndex: 65, background: '#fff', borderRadius: 9999, padding: '8px 12px', boxShadow: '0 4px 20px rgba(0,0,0,0.16)' }}>
        <button onClick={onColor} disabled={!canColorRemind} className="flex flex-col items-center gap-0.5" style={{ flex: 1, opacity: canColorRemind ? 1 : 0.35, background: 'none', border: 'none', cursor: canColorRemind ? 'pointer' : 'default' }}>
          <span style={{ width: 18, height: 18, borderRadius: '50%', background: 'conic-gradient(#EA4335, #FBBC05, #34A853, #4285F4, #9C27B0, #EA4335)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#fff' }} />
          </span>
          <span className="t-small" style={{ color: 'var(--text2)' }}>颜色</span>
        </button>
        <button onClick={onRemind} disabled={!canColorRemind} className="flex flex-col items-center gap-0.5" style={{ flex: 1, opacity: canColorRemind ? 1 : 0.35, background: 'none', border: 'none', cursor: canColorRemind ? 'pointer' : 'default' }}>
          <Bell size={18} strokeWidth={1.75} style={{ color: 'var(--text2)' }} />
          <span className="t-small" style={{ color: 'var(--text2)' }}>提醒</span>
        </button>
        {!hideDelete && (
          <button onClick={() => setConfirming(true)} disabled={count === 0} className="flex flex-col items-center gap-0.5" style={{ flex: 1, opacity: count === 0 ? 0.35 : 1, background: 'none', border: 'none' }}>
            <Trash2 size={18} strokeWidth={1.75} style={{ color: '#B3261E' }} />
            <span className="t-small" style={{ color: '#B3261E' }}>删除</span>
          </button>
        )}
        <button onClick={() => setMoreOpen(true)} disabled={count === 0} className="flex flex-col items-center gap-0.5" style={{ flex: 1, opacity: count === 0 ? 0.35 : 1, background: 'none', border: 'none' }}>
          <MoreHorizontal size={18} strokeWidth={1.75} style={{ color: 'var(--text2)' }} />
          <span className="t-small" style={{ color: 'var(--text2)' }}>更多</span>
        </button>
      </div>

      {count > 0 && unfinishedCount > 0 && unfinishedCount < count && (
        <p className="t-small" style={{ color: 'var(--text3)', padding: '0 4px' }}>颜色与提醒仅作用于 {unfinishedCount} 个未完成任务</p>
      )}

      {confirming && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 77 }}>
          <div onClick={() => setConfirming(false)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.3)' }} />
          <div className="card flex flex-col gap-2" style={{ position: 'fixed', bottom: 0, left: 0, right: 0, margin: '0 auto', maxWidth: 430, background: 'var(--canvas)', borderRadius: '28px 28px 0 0', padding: '16px 20px 28px' }}>
            <p className="t-body" style={{ fontWeight: 600 }}>删除 {count} 项任务？</p>
            <div className="flex justify-end gap-2">
              <button className="chip" onClick={() => setConfirming(false)}>取消</button>
              <button className="chip" style={{ background: '#B3261E', color: '#fff' }} onClick={() => { onDelete(); setConfirming(false) }}>确认删除</button>
            </div>
          </div>
        </div>
      )}

      {moreOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 77 }}>
          <div onClick={() => setMoreOpen(false)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.3)' }} />
          <div className="card flex flex-col gap-2" style={{ position: 'fixed', bottom: 0, left: 0, right: 0, margin: '0 auto', maxWidth: 430, background: 'var(--canvas)', borderRadius: '28px 28px 0 0', padding: '16px 20px 28px' }}>
            <div style={{ width: 32, height: 4, borderRadius: 2, background: 'var(--border)', margin: '0 auto 12px' }} />
            <p className="t-body" style={{ fontWeight: 600 }}>更多操作</p>
            {onEdit && count === 1 && (
              <button className="chip" onClick={() => { onEdit(); setMoreOpen(false) }}>编辑</button>
            )}
            <div className="flex items-center gap-2">
              <input type="date" className="chip flex-1" value={date} onChange={(e) => setDate(e.target.value)} style={{ color: 'var(--text)' }} />
              <button className="chip" disabled={!date} style={{ background: date ? 'var(--primary)' : 'var(--surface)', color: date ? 'var(--primary-ink)' : 'var(--text3)' }} onClick={() => { onEditDeadline(date); setMoreOpen(false); setDate('') }}>改截止日期</button>
            </div>
            <button className="chip" onClick={() => { onMarkDone(); setMoreOpen(false) }}>标记完成</button>
            <button className="chip" onClick={() => { onMarkUndone(); setMoreOpen(false) }}>取消完成</button>
            <button className="chip" onClick={() => setMoreOpen(false)}>取消</button>
          </div>
        </div>
      )}
    </>
  )
}
