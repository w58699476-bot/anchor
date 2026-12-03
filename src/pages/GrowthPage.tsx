import React, { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { QUOTE_LIBRARY } from '../data'
import { useApp } from '../store'
import { GrowthCurve } from '../views/GrowthCurve'
import { PageShell } from './shared'

export function GrowthPage({ onBack }: { onBack: () => void }) {
  const { checkinDates, seenQuoteIds, addSeenQuote } = useApp()
  const [quote, setQuote] = useState(QUOTE_LIBRARY[0])

  const cycleQuote = () => {
    const curId = quote.id || quote.text
    addSeenQuote(curId)
    const seen = seenQuoteIds.includes(curId) ? seenQuoteIds : [...seenQuoteIds, curId]
    const unseen = QUOTE_LIBRARY.filter((q) => !seen.includes(q.id || q.text))
    setQuote((unseen.length > 0 ? unseen : QUOTE_LIBRARY)[0])
  }

  return (
    <PageShell title="复利成长" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2">
        {/* 全局复利成长线（主角） */}
        <GrowthCurve checkinDates={checkinDates} />

        {/* 一条可切换的励志语录 */}
        <div className="card flex flex-col gap-2 p-5" style={{ background: 'var(--surface-high)' }}>
          <div className="flex items-center justify-between">
            <span className="t-label" style={{ color: 'var(--text3)' }}>励志语录</span>
            <button onClick={cycleQuote} aria-label="换一条" style={{ color: 'var(--text3)', opacity: 0.7, display: 'flex', padding: 2 }}><RefreshCw size={15} strokeWidth={1.75} /></button>
          </div>
          <p className="t-body" style={{ color: 'var(--text)', lineHeight: 1.6 }}>“{quote.text}”</p>
          <p className="t-small" style={{ color: 'var(--text3)' }}>—— {quote.source}</p>
        </div>
      </div>
    </PageShell>
  )
}
