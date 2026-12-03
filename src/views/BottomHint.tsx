import React, { useEffect, useState } from 'react'
import { useApp } from '../store'

/** 底部全宽横条提示（如降级提示），2.8 秒自动消失，贴底部、文字横排 */
export function BottomHint() {
  const { hintToast, clearHint } = useApp()
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (!hintToast) return
    setShow(false)
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setShow(true)))
    const hide = window.setTimeout(() => setShow(false), 2600)
    const clear = window.setTimeout(() => clearHint(), 2800)
    return () => { cancelAnimationFrame(raf); window.clearTimeout(hide); window.clearTimeout(clear) }
  }, [hintToast, clearHint])

  if (!hintToast) return null

  return (
    <div className="pointer-events-none fixed left-4 right-4 z-[66]" style={{ bottom: 80 }}>
      <div
        className="pointer-events-auto flex items-center gap-2 rounded-2xl px-4 py-3"
        style={{
          background: 'var(--surface-high)',
          boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
          width: '100%',
          opacity: show ? 1 : 0,
          transform: show ? 'translateY(0)' : 'translateY(16px)',
          transition: 'opacity 0.22s ease-out, transform 0.22s ease-out',
        }}
      >
        <span className="t-body" style={{ color: '#8D5B00', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{hintToast.text}</span>
      </div>
    </div>
  )
}
