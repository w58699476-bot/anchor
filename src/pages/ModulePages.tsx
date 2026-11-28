import React, { useState } from 'react'
import type { TrackId } from '../types'
import { BOREDOM_ACTIONS, MOODS, QUOTE_LIBRARY } from '../data'
import { Dices, Sparkles, X } from 'lucide-react'
import { useApp } from '../store'
import { generateEncouragement } from '../ai'
import { LiquidCapsule } from '../views/LiquidCapsule'
import { PageShell } from './shared'

/* ---------- 日记随笔 ---------- */
export function DiaryPage({ onBack }: { onBack: () => void }) {
  const { diary, addDiary, removeDiary, settings, showEncouragement, randomValley } = useApp()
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
    <PageShell title="日记随笔" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2">
        <div className="card flex flex-col gap-3 p-5">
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
            className="card t-body"
            style={{ padding: 14, width: '100%', resize: 'none', outline: 'none', color: 'var(--text)', background: 'var(--surface)', borderRadius: 16 }}
          />
          <div className="flex justify-end gap-2">
            <button className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={echo} disabled={echoLoading}>{echoLoading ? '…' : <><Sparkles size={15} strokeWidth={1.75} />听听书里的回响</>}</button>
            <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => { if (text.trim()) addDiary(text, mood); setText('') }}>保存随笔</button>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          {diary.map((d) => (
            <div key={d.id} className="task-card">
              <div className="min-w-0 flex-1">
                <div className="t-body" style={{ color: 'var(--text)' }}>{d.text}</div>
                <div className="t-label" style={{ color: 'var(--text3)' }}>{d.mood} · {new Date(d.at).toLocaleString('zh-CN', { hour12: false })}</div>
              </div>
              <button className="t-body" style={{ color: 'var(--text3)' }} onClick={() => removeDiary(d.id)}><X size={16} strokeWidth={1.75} /></button>
            </div>
          ))}
        </div>
      </div>
    </PageShell>
  )
}

/* ---------- 金句展示 ---------- */
export function QuotesPage({ onBack }: { onBack: () => void }) {
  const { savedQuotes, saveQuote, removeQuote, randomQuote } = useApp()
  const [current, setCurrent] = useState(QUOTE_LIBRARY[0])
  return (
    <PageShell title="金句展示" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2">
        <div className="card flex flex-col items-center gap-2 p-6 text-center">
          <p className="t-h1" style={{ color: 'var(--text)' }}>“{current.text}”</p>
          <p className="t-label" style={{ color: 'var(--text3)' }}>—— {current.source}</p>
        </div>
        <div className="flex justify-center gap-2">
          <button className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={() => setCurrent(randomQuote())}><Dices size={15} strokeWidth={1.75} />AI 书海盲盒</button>
          <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => saveQuote(current)}>♥ 收藏</button>
        </div>
        <div className="flex flex-col gap-2">
          {savedQuotes.map((q, i) => (
            <div key={i} className="task-card">
              <span className="t-body min-w-0 flex-1" style={{ color: 'var(--text)' }}>{q.text}</span>
              <span className="t-label" style={{ color: 'var(--text3)' }}>{q.source}</span>
              <button className="t-body" style={{ color: 'var(--text3)' }} onClick={() => removeQuote(i)}><X size={16} strokeWidth={1.75} /></button>
            </div>
          ))}
        </div>
      </div>
    </PageShell>
  )
}

/* ---------- 备忘录 ---------- */
export function MemosPage({ onBack }: { onBack: () => void }) {
  const { memos, addMemo, removeMemo } = useApp()
  const [memo, setMemo] = useState('')
  return (
    <PageShell title="备忘录" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2">
        <div className="flex items-center gap-2">
          <input className="capsule-input" placeholder="记一笔…" value={memo} onChange={(e) => setMemo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { addMemo(memo); setMemo('') } }} />
          <button className="back-btn" style={{ width: 48, height: 48, flexShrink: 0 }} onClick={() => { addMemo(memo); setMemo('') }}>+</button>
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
    </PageShell>
  )
}

/* ---------- 无聊急救 ---------- */
export function BoredomPage({ onBack }: { onBack: () => void }) {
  const { completeBoredom } = useApp()
  const name = (t: TrackId) => (t === 'english' ? '英语' : t === 'professional' ? '专业·AI' : '理财')
  return (
    <PageShell title="无聊急救" onBack={onBack}>
      <div className="flex flex-col gap-3 pt-2">
        <p className="t-body" style={{ color: 'var(--text2)' }}>抽一个 5 分钟碎片微行动，完成后火苗飞向对应复利曲线。</p>
        <div className="grid grid-cols-2 gap-3">
          {BOREDOM_ACTIONS.map((a) => (
            <button
              key={a.id}
              className="card flex flex-col items-start gap-1 p-4 transition-all hover:scale-[1.02] active:scale-95"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                completeBoredom(a.id, { x: r.left + r.width / 2, y: r.top + r.height / 2 })
              }}
            >
              <span className="t-card" style={{ color: 'var(--text)' }}>{a.label}</span>
              <span className="t-label" style={{ color: 'var(--text3)' }}>{a.minutes} 分钟 · {name(a.track)}</span>
            </button>
          ))}
        </div>
      </div>
    </PageShell>
  )
}

/* ---------- 理财 ---------- */
export function FinancePage({ onBack }: { onBack: () => void }) {
  const { tracks, deposit, pushFire } = useApp()
  const t = tracks.finance
  const [amount, setAmount] = useState('50')
  return (
    <PageShell title="理财" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2">
        <div className="card flex flex-col items-center gap-2 p-5">
          <LiquidCapsule track={t} />
        </div>
        <div className="card flex items-center gap-2 p-4">
          <input className="chip" style={{ width: 90, color: 'var(--text)' }} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} />
          <button
            className="chip"
            style={{ background: t.color, color: '#1F1F1F', fontWeight: 700 }}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              pushFire({ from: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, to: { x: window.innerWidth / 2, y: window.innerHeight / 2 }, color: t.color })
              deposit('finance', Number(amount) || 0, { x: r.left + r.width / 2, y: r.top + r.height / 2 })
            }}
          >
            存下一笔
          </button>
        </div>
      </div>
    </PageShell>
  )
}
