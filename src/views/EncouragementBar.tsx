import React, { useEffect, useState } from 'react'
import { Sparkles, RotateCcw, X } from 'lucide-react'
import { useApp } from '../store'
import { generateEncouragement } from '../ai'

export function EncouragementBar() {
  const { encouragement, clearEncouragement, settings, randomValley, showEncouragement } = useApp()
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!encouragement) return
    const t = window.setTimeout(() => clearEncouragement(), 7000)
    return () => window.clearTimeout(t)
  }, [encouragement, clearEncouragement])

  if (!encouragement) return null

  const onSparkle = async () => {
    setLoading(true)
    try {
      if (settings.deepseekKey) {
        const text = await generateEncouragement(
          settings.deepseekKey,
          `用户当前状态：${encouragement.text}。请给一句针对性的书摘/微故事式鼓励。`,
        )
        showEncouragement({ text, source: 'DeepSeek', kind: 'ai' })
      } else {
        const q = randomValley()
        showEncouragement({ text: q.text, source: q.source, kind: 'ai' })
      }
    } catch {
      const q = randomValley()
      showEncouragement({ text: q.text, source: q.source + '（离线兜底）', kind: 'ai' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="pointer-events-none fixed bottom-8 left-1/2 z-[60] -translate-x-1/2">
      <div className="glass-deep rise-in pointer-events-auto flex max-w-[560px] items-center gap-3 rounded-2xl px-5 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-quote text-[0.875rem] leading-relaxed" style={{ color: 'var(--text)' }}>
            {encouragement.text}
          </p>
          <p className="text-display mt-0.5 text-[0.6875rem] font-light" style={{ color: 'var(--text-faint)' }}>
            {encouragement.source}
          </p>
        </div>
        <button
          onClick={onSparkle}
          disabled={loading}
          className="glass-chip flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[0.9375rem] transition-all hover:scale-110 active:scale-95 disabled:opacity-50"
          style={{ color: 'var(--text-dim)' }}
        >
          {loading ? '…' : <Sparkles size={15} strokeWidth={1.75} />}
        </button>
        {encouragement.onUndo && (
          <button
            onClick={() => { encouragement.onUndo?.(); clearEncouragement() }}
            className="flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5"
            style={{ background: 'var(--primary)', color: 'var(--primary-ink)', fontSize: 'var(--fs-label)', fontWeight: 600 }}
          >
            <RotateCcw size={14} strokeWidth={1.75} /> 回退
          </button>
        )}
        <button
          onClick={clearEncouragement}
          className="text-[1rem] font-light"
          style={{ color: 'var(--text-faint)' }}
        >
          <X size={16} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  )
}
