import React, { useState } from 'react'

/** 批量选择状态：进入批量模式、勾选、全选、退出 */
export function useBatchSelect(ids: string[]) {
  const [active, setActive] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const allSelected = ids.length > 0 && selected.size === ids.length
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(ids))
  const start = () => { setActive(true); setSelected(new Set()) }
  const cancel = () => { setActive(false); setSelected(new Set()) }
  return { active, selected, allSelected, toggle, toggleAll, start, cancel }
}

/** 批量模式顶栏：已选 N 项 / 全选 / 删除（二次确认）/ 取消 */
export function BatchBar({ count, allSelected, onToggleAll, onDelete, onCancel }: {
  count: number
  allSelected: boolean
  onToggleAll: () => void
  onDelete: () => void
  onCancel: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="card flex items-center gap-2 p-3" style={{ background: 'var(--surface-high)' }}>
      <span className="t-body flex-1" style={{ fontWeight: 600 }}>已选 {count} 项</span>
      <button className="chip" onClick={onToggleAll}>{allSelected ? '全不选' : '全选'}</button>
      {confirming ? (
        <div className="flex items-center gap-1.5">
          <span className="t-small" style={{ color: '#B3261E' }}>删除 {count} 项？</span>
          <button className="chip" style={{ background: '#B3261E', color: '#fff' }} onClick={() => { onDelete(); setConfirming(false) }}>确认</button>
          <button className="chip" onClick={() => setConfirming(false)}>取消</button>
        </div>
      ) : (
        <button className="chip" style={{ color: '#B3261E', opacity: count === 0 ? 0.4 : 1 }} disabled={count === 0} onClick={() => setConfirming(true)}>删除</button>
      )}
      <button className="chip" onClick={onCancel}>取消</button>
    </div>
  )
}
