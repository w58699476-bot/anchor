import React, { useState } from 'react'
import { Sparkles, X } from 'lucide-react'
import { MOODS } from '../data'
import { useApp } from '../store'
import { generateEncouragement } from '../ai'
import { PageShell } from './shared'

export function NotesPage({ onBack }: { onBack: () => void }) {
  const { memos, diary, addMemo, removeMemo, addDiary, removeDiary, settings, showEncouragement, randomValley } = useApp()
  const [memo, setMemo] = useState('')
  const [text, setText] = useState('')
  const [mood, setMood] = useState('心流')
  const [echoLoading, setEchoLoading] = useState(false)

  const echo = async () => {
    setEchoLoading(true)
    try {
      if (settings.deepseekKey) {
        const t = await generateEncouragement(settings.deepseekKey, `读者写下：「${text || diary[0]?.text || '复利'}」。请用一句文学/哲学典故回应。`)
        showEncouragement({ text: t, source: '书里的回响', kind: 'echo' })
      } else {
        const q = randomValley()
        showEncouragement({ text: q.text, source: q.source, kind: 'echo' })
      }
    } catch {
      const q = randomValley()
      showEncouragement({ text: q.text, source: q.source, kind: 'echo' })
    } finally {
      setEchoLoading(false)
    }
  }

  return (
    <PageShell title="速记" onBack={onBack}>
      <div className="flex flex-col gap-5 pt-2">
        <div className="card flex flex-col gap-3 p-5" style={{ background: 'var(--surface-high)' }}>
          <div className="flex flex-wrap items-center gap-1.5">
            {MOODS.map((m) => (
              <button key={m.id} className="chip" onClick={() => setMood(m.label)} style={mood === m.label ? { background: m.color, color: '#fff' } : undefined}>
                {m.label}
              </button>
            ))}
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="写下今天…"
            className="t-body"
            style={{ padding: 14, width: '100%', resize: 'none', outline: 'none', color: 'var(--text)', background: 'var(--surface)', borderRadius: 16, border: 'none' }}
          />
          <div className="flex justify-end gap-2">
            <button className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={echo} disabled={echoLoading}>
              {echoLoading ? '…' : <><Sparkles size={15} strokeWidth={1.75} />听听书里的回响</>}
            </button>
            <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => { if (text.trim()) addDiary(text, mood); setText('') }}>保存随笔</button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="t-section" style={{ color: 'var(--text2)' }}>备忘录</h2>
          <div className="flex items-center gap-2">
            <input className="capsule-input" placeholder="记一笔…" value={memo} onChange={(e) => setMemo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { addMemo(memo); setMemo('') } }} />
            <button className="back-btn" style={{ width: 48, height: 48, flexShrink: 0, fontSize: 22 }} onClick={() => { addMemo(memo); setMemo('') }}>+</button>
          </div>
          <div className="flex flex-col gap-2">
            {memos.map((m) => (
              <div key={m.id} className="task-card">
                <span className="t-body flex-1 min-w-0" style={{ color: 'var(--text)' }}>{m.text}</span>
                <span className="t-label tabular" style={{ color: 'var(--text3)' }}>{new Date(m.at).toLocaleDateString('zh-CN')}</span>
                <button className="t-body" style={{ color: 'var(--text3)' }} onClick={() => removeMemo(m.id)}><X size={16} strokeWidth={1.75} /></button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageShell>
  )
}
