import React, { useEffect, useState } from 'react'
import type { Quote, TrackId } from '../types'
import { BOREDOM_ACTIONS, MOODS, QUOTE_LIBRARY, STORY_LIBRARY } from '../data'
import { Sparkles, X } from 'lucide-react'
import { useApp } from '../store'
import { generateCustomInspiration } from '../ai'
import { useEcho } from '../useEcho'
import { useLongPress } from '../useLongPress'
import { LongPressMenu } from '../components/LongPressMenu'
import { LiquidCapsule } from '../views/LiquidCapsule'
import { PageShell } from './shared'

/* ---------- 日记随笔 ---------- */
export function DiaryPage({ onBack }: { onBack: () => void }) {
  const { diary, addDiary, removeDiary } = useApp()
  const { echoLoading, echo } = useEcho()
  const [text, setText] = useState('')
  const [mood, setMood] = useState('心流')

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
            <button className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={() => echo(text)} disabled={echoLoading}>{echoLoading ? '…' : <><Sparkles size={15} strokeWidth={1.75} />听听书里的回响</>}</button>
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

/* ---------- 金句与故事 ---------- */
export function QuotesPage({ onBack, initialId }: { onBack: () => void; initialId?: string }) {
  const { savedQuotes, saveQuote, removeQuote, nextQuote, nextStory, settings, updateSettings, habits, generatedTitles, addGeneratedTitle } = useApp()
  const [mode, setMode] = useState<'quote' | 'story'>('quote')
  const [current, setCurrent] = useState<Quote>(QUOTE_LIBRARY[0])

  // 从首页卡片点进时，定位到对应的那一条（金句/故事都对得上）
  useEffect(() => {
    if (!initialId) return
    const q = QUOTE_LIBRARY.find((x) => (x.id || x.text) === initialId)
    if (q) { setCurrent(q); setMode('quote'); return }
    const s = STORY_LIBRARY.find((x) => (x.id || x.text) === initialId)
    if (s) { setCurrent(s); setMode('story'); return }
    const saved = savedQuotes.find((x) => (x.id || x.text) === initialId)
    if (saved) { setCurrent(saved); setMode(saved.kind === 'story' ? 'story' : 'quote') }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialId])
  const [scene, setScene] = useState('')
  const [mood, setMood] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [needKey, setNeedKey] = useState(false)
  const [keyInput, setKeyInput] = useState('')
  const [filter, setFilter] = useState<'all' | 'quote' | 'story'>('all')

  const SCENES = ['低谷蓄力', '对抗拖延', '戒断诱惑', '专注冲刺']

  const switchMode = (m: 'quote' | 'story') => {
    setMode(m)
    setCurrent(m === 'quote' ? QUOTE_LIBRARY[0] : STORY_LIBRARY[0])
  }

  const generate = async () => {
    if (!settings.deepseekKey) {
      setNeedKey(true)
      return
    }
    setAiLoading(true)
    setNeedKey(false)
    try {
      const q = await generateCustomInspiration(settings.deepseekKey, {
        kind: mode,
        scene,
        customPrompt: mood,
        habits: habits.map((h) => ({ name: h.name, wishes: h.wishes, streak: h.streak })),
        excludeTitles: [...savedQuotes.map((x) => x.title || x.text), ...generatedTitles, current.title || current.text].filter(Boolean),
      })
      setCurrent(q)
      addGeneratedTitle(q.title || q.text)
    } catch {
      setCurrent(mode === 'quote' ? nextQuote() : nextStory())
    } finally {
      setAiLoading(false)
    }
  }

  const saveKeyAndGenerate = () => {
    if (!keyInput.trim()) return
    updateSettings({ deepseekKey: keyInput.trim() })
    setKeyInput('')
    setNeedKey(false)
  }

  const isSaved = savedQuotes.some((x) => x.text.trim() === current.text.trim())
  const filtered = savedQuotes.filter((q) => filter === 'all' || (q.kind || 'quote') === filter)

  return (
    <PageShell title="金句与故事" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2">
        {/* 分段切换 */}
        <div className="flex items-center rounded-xl p-0.5" style={{ background: 'var(--surface)' }}>
          <button onClick={() => switchMode('quote')} style={{ flex: 1, height: 38, borderRadius: 10, background: mode === 'quote' ? 'var(--canvas)' : 'transparent', color: mode === 'quote' ? 'var(--text)' : 'var(--text3)', fontWeight: mode === 'quote' ? 600 : 400 }}>精选金句</button>
          <button onClick={() => switchMode('story')} style={{ flex: 1, height: 38, borderRadius: 10, background: mode === 'story' ? 'var(--canvas)' : 'transparent', color: mode === 'story' ? 'var(--text)' : 'var(--text3)', fontWeight: mode === 'story' ? 600 : 400 }}>励志故事</button>
        </div>

        {/* AI 定制面板 */}
        <div className="flex flex-col gap-3 p-4" style={{ background: 'var(--surface-high)', borderRadius: 20 }}>
          <div className="flex flex-wrap gap-1.5">
            {SCENES.map((s) => (
              <button key={s} className="chip" onClick={() => setScene(s)} style={scene === s ? { background: 'var(--nav-pill)', color: 'var(--primary)' } : undefined}>{s}</button>
            ))}
          </div>
          <input className="capsule-input" placeholder="输入此刻心境或关键词，如：背单词想放弃（可留空）" value={mood} onChange={(e) => setMood(e.target.value)} />
          <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={generate} disabled={aiLoading}>{aiLoading ? '生成中…' : 'AI 定制生成'}</button>
          {needKey && (
            <div className="flex items-center gap-2">
              <input type="password" className="chip flex-1" placeholder="DeepSeek API Key" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} style={{ color: 'var(--text)' }} />
              <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={saveKeyAndGenerate}>保存并生成</button>
            </div>
          )}
        </div>

        {/* 主阅读卡片 */}
        <div className="flex flex-col gap-3 p-6" style={{ background: 'var(--surface-high)', borderRadius: 24 }}>
          {current.ai && <span className="t-small self-start" style={{ background: '#D3E3FD', color: '#0B57D0', borderRadius: 9999, padding: '1px 8px', fontWeight: 600 }}>AI 定制</span>}
          {mode === 'quote' ? (
            <>
              <p className="t-h1" style={{ color: 'var(--text)', textAlign: 'center' }}>“{current.text}”</p>
              <p className="t-label" style={{ color: 'var(--text3)', textAlign: 'center' }}>—— {current.source}</p>
            </>
          ) : (
            <>
              <p className="t-card" style={{ color: 'var(--text)', fontWeight: 700 }}>{current.title}</p>
              <p className="t-body" style={{ color: 'var(--text)', lineHeight: 1.75 }}>{current.text}</p>
              <p className="t-label" style={{ color: 'var(--text3)' }}>—— {current.source}</p>
            </>
          )}
          <div className="flex items-center justify-between">
            <button className="chip" onClick={() => setCurrent(mode === 'quote' ? nextQuote() : nextStory())}>本地换一条</button>
            <button className="chip" style={{ background: isSaved ? 'var(--surface)' : 'var(--primary)', color: isSaved ? 'var(--text3)' : 'var(--primary-ink)' }} onClick={() => { if (!isSaved) saveQuote(current) }}>{isSaved ? '♥ 已收藏' : '♡ 收藏'}</button>
          </div>
        </div>

        {/* 我的收藏 */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="t-label" style={{ color: 'var(--text2)' }}>我的收藏</span>
            <div className="flex gap-1.5">
              {(['all', 'quote', 'story'] as const).map((f) => (
                <button key={f} className="chip" onClick={() => setFilter(f)} style={filter === f ? { background: 'var(--nav-pill)', color: 'var(--primary)' } : undefined}>{f === 'all' ? '全部' : f === 'quote' ? '金句' : '故事'}</button>
              ))}
            </div>
          </div>
          {filtered.map((q) => {
            const realIndex = savedQuotes.indexOf(q)
            return (
              <div key={q.id || q.text} className="task-card">
                <div className="min-w-0 flex-1" onClick={() => setCurrent(q)} style={{ cursor: 'pointer' }}>
                  <div className="flex items-center gap-2">
                    <span className="t-small" style={{ color: 'var(--text3)', background: 'var(--surface)', borderRadius: 9999, padding: '1px 8px' }}>{q.kind === 'story' ? '故事' : '金句'}</span>
                    {q.title && <span className="t-body" style={{ color: 'var(--text)', fontWeight: 600 }}>{q.title}</span>}
                  </div>
                  <div className="t-body" style={{ color: 'var(--text)' }}>{q.text}</div>
                  <div className="t-label" style={{ color: 'var(--text3)' }}>{q.source}</div>
                </div>
                <button className="t-body" style={{ color: 'var(--text3)' }} onClick={() => removeQuote(realIndex)}><X size={16} strokeWidth={1.75} /></button>
              </div>
            )
          })}
        </div>
      </div>
    </PageShell>
  )
}

/* ---------- 备忘录 ---------- */
export function MemosPage({ onBack }: { onBack: () => void }) {
  const { memos, addMemo, removeMemo, updateMemo } = useApp()
  const [memo, setMemo] = useState('')
  const [menu, setMenu] = useState<null | { id: string; text: string }>(null)
  const [editMemo, setEditMemo] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const lp = useLongPress<{ id: string; text: string }>((m) => setMenu(m))
  return (
    <PageShell title="备忘录" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2">
        <div className="flex items-center gap-2">
          <input className="capsule-input" placeholder="记一笔…" value={memo} onChange={(e) => setMemo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { addMemo(memo); setMemo('') } }} />
          <button className="back-btn" style={{ width: 48, height: 48, flexShrink: 0 }} onClick={() => { addMemo(memo); setMemo('') }}>+</button>
        </div>
        <div className="flex flex-col gap-2">
          {memos.map((m) => (
            <div key={m.id} className="task-card" onPointerDown={() => lp.start({ id: m.id, text: m.text })} onPointerUp={lp.cancel} onPointerLeave={lp.cancel}>
              {editMemo === m.id ? (
                <>
                  <input className="chip flex-1" value={editText} onChange={(e) => setEditText(e.target.value)} style={{ color: 'var(--text)' }} autoFocus />
                  <button className="chip" onClick={() => { updateMemo(m.id, editText); setEditMemo(null) }}>保存</button>
                  <button className="chip" onClick={() => setEditMemo(null)}>取消</button>
                </>
              ) : (
                <>
                  <span className="t-body flex-1 min-w-0" style={{ color: 'var(--text)' }}>{m.text}</span>
                  <span className="t-label tabular" style={{ color: 'var(--text3)' }}>{new Date(m.at).toLocaleDateString('zh-CN')}</span>
                  <button className="t-body" style={{ color: 'var(--text3)' }} onClick={() => removeMemo(m.id)}><X size={16} strokeWidth={1.75} /></button>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
      {menu && (
        <LongPressMenu
          title={menu.text}
          onClose={() => setMenu(null)}
          actions={[
            { label: '编辑', onClick: () => { setEditMemo(menu.id); setEditText(menu.text) } },
            { label: '删除', danger: true, confirm: true, onClick: () => removeMemo(menu.id) },
          ]}
        />
      )}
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
