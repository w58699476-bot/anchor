import React, { useEffect, useState } from 'react'
import { Check, RotateCcw } from 'lucide-react'
import { useApp } from '../store'

/** 任务完成提示：底部小横条（贴底部导航上方），一行内容 + 回退图标 */
export function TaskDoneToast() {
  const { taskToast, clearTaskToast, undoTask } = useApp()
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (!taskToast) return
    setShow(false)
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setShow(true)))
    const hide = window.setTimeout(() => setShow(false), 2300)
    const clear = window.setTimeout(() => clearTaskToast(), 2550)
    return () => { cancelAnimationFrame(raf); window.clearTimeout(hide); window.clearTimeout(clear) }
  }, [taskToast, clearTaskToast])

  if (!taskToast) return null

  return (
    <div className="pointer-events-none fixed left-4 right-4 z-[61]" style={{ bottom: 80 }}>
      <div
        className="pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3"
        style={{
          background: 'var(--surface-high)',
          boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
          width: '100%',
          opacity: show ? 1 : 0,
          transform: show ? 'translateY(0)' : 'translateY(16px)',
          transition: 'opacity 0.22s ease-out, transform 0.22s ease-out',
        }}
      >
        <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#137333', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Check size={14} strokeWidth={3} />
        </span>
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="t-body" style={{ color: 'var(--text)', fontWeight: 600, flexShrink: 0 }}>已完成</span>
          <span className="t-body" style={{ color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{taskToast.title}</span>
        </div>
        <button
          onClick={() => { undoTask(taskToast.id); clearTaskToast() }}
          aria-label="回退"
          style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--surface)', color: 'var(--text2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
        >
          <RotateCcw size={15} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  )
}
