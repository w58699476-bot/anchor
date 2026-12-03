import React, { useEffect, useState } from 'react'
import type { DiaryEntry, Quote, TrackId } from '../types'
import { BOREDOM_ACTIONS, QUOTE_LIBRARY, STORY_LIBRARY } from '../data'
import { Check, Image as ImageIcon, X } from 'lucide-react'
import { useApp } from '../store'
import { generateCustomInspiration } from '../ai'
import { useLongPress } from '../useLongPress'
import { LongPressMenu } from '../components/LongPressMenu'
import { BatchBar, useBatchSelect } from '../components/BatchBar'
import { LiquidCapsule } from '../views/LiquidCapsule'
import { PageShell, dayStr } from './shared'

/* ---------- 日记随笔 ---------- */
function TagBar({ tags, allTags, onAdd, onRemove }: { tags: string[]; allTags: string[]; onAdd: (t: string) => void; onRemove: (t: string) => void }) {
  const [input, setInput] = useState('')
  const add = () => {
    const t = input.trim()
    if (t && !tags.includes(t)) onAdd(t)
    setInput('')
  }
  const candidates = allTags.filter((t) => !tags.includes(t))
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <span key={t} className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'var(--primary)', color: 'var(--primary-ink)' }}>
            {t}
            <button onClick={() => onRemove(t)} style={{ color: 'inherit', display: 'inline-flex' }}><X size={13} strokeWidth={1.75} /></button>
          </span>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input className="chip flex-1" placeholder="输入标签，回车添加" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} style={{ color: 'var(--text)' }} />
        <button className="chip" onClick={add}>添加</button>
      </div>
      {candidates.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {candidates.map((t) => (
            <button key={t} className="chip" onClick={() => onAdd(t)}>{t}</button>
          ))}
        </div>
      )}
    </div>
  )
}

export function DiaryPage({ onBack }: { onBack: () => void }) {
  const { diary, addDiary, addNote, removeDiary, updateDiary } = useApp()
  const [tab, setTab] = useState<'diary' | 'note'>('diary')

  // 日记（可一天多篇）
  const [diaryText, setDiaryText] = useState('')
  const [diaryTags, setDiaryTags] = useState<string[]>([])
  // 随笔（带标题）
  const [noteTitle, setNoteTitle] = useState('')
  const [noteText, setNoteText] = useState('')
  const [noteTags, setNoteTags] = useState<string[]>([])

  const [filterTag, setFilterTag] = useState<string | null>(null)
  const [menu, setMenu] = useState<DiaryEntry | null>(null)
  const [edit, setEdit] = useState<DiaryEntry | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editText, setEditText] = useState('')
  const [editTags, setEditTags] = useState<string[]>([])

  const lp = useLongPress<DiaryEntry>((d) => setMenu(d))

  const diaryEntries = diary.filter((d) => (d.kind || 'note') === 'diary')
  const noteEntries = diary.filter((d) => (d.kind || 'note') === 'note')
  const allTags = Array.from(new Set(diary.flatMap((d) => d.tags || []).filter(Boolean)))

  const today = dayStr(new Date())

  const saveDiary = () => {
    if (!diaryText.trim()) return
    addDiary(diaryText, '', diaryTags)
    setDiaryText('')
    setDiaryTags([])
  }

  const saveNote = () => {
    if (!noteText.trim() && !noteTitle.trim()) return
    addNote(noteTitle, noteText, noteTags)
    setNoteTitle('')
    setNoteText('')
    setNoteTags([])
  }

  const openEdit = (d: DiaryEntry) => {
    setEdit(d)
    setEditTitle(d.title || '')
    setEditText(d.text)
    setEditTags(d.tags || [])
  }

  const saveEdit = () => {
    if (!edit) return
    const isNote = (edit.kind || 'note') === 'note'
    if (isNote && !editText.trim() && !editTitle.trim()) return
    if (!isNote && !editText.trim()) return
    updateDiary(edit.id, isNote ? { title: editTitle.trim(), text: editText.trim(), tags: editTags } : { text: editText.trim(), tags: editTags })
    setEdit(null)
  }

  const shownNotes = filterTag ? noteEntries.filter((d) => (d.tags || []).includes(filterTag)) : noteEntries
  const shownDiary = filterTag ? diaryEntries.filter((d) => (d.tags || []).includes(filterTag)) : diaryEntries
  const batch = useBatchSelect((tab === 'diary' ? shownDiary : shownNotes).map((d) => d.id))

  const fmt = (at: number) => new Date(at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

  const groupMap = new Map<string, DiaryEntry[]>()
  for (const d of shownDiary) {
    const k = dayStr(new Date(d.at))
    const arr = groupMap.get(k) || []
    arr.push(d)
    groupMap.set(k, arr)
  }
  const diaryGroups = Array.from(groupMap.entries())

  return (
    <PageShell title="日记随笔" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2">
        {/* 页签切换 */}
        <div className="flex items-center rounded-xl p-0.5" style={{ background: 'var(--surface)' }}>
          <button onClick={() => { setTab('diary'); setFilterTag(null) }} style={{ flex: 1, height: 38, borderRadius: 10, background: tab === 'diary' ? 'var(--canvas)' : 'transparent', color: tab === 'diary' ? 'var(--text)' : 'var(--text3)', fontWeight: tab === 'diary' ? 600 : 400 }}>日记</button>
          <button onClick={() => { setTab('note'); setFilterTag(null) }} style={{ flex: 1, height: 38, borderRadius: 10, background: tab === 'note' ? 'var(--canvas)' : 'transparent', color: tab === 'note' ? 'var(--text)' : 'var(--text3)', fontWeight: tab === 'note' ? 600 : 400 }}>随笔</button>
        </div>

        {/* 标签筛选 */}
        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button className="chip" onClick={() => setFilterTag(null)} style={!filterTag ? { background: 'var(--primary)', color: 'var(--primary-ink)' } : undefined}>全部</button>
            {allTags.map((t) => (
              <button key={t} className="chip" onClick={() => setFilterTag(filterTag === t ? null : t)} style={filterTag === t ? { background: 'var(--primary)', color: 'var(--primary-ink)' } : undefined}>{t}</button>
            ))}
          </div>
        )}

        {batch.active && (
          <BatchBar count={batch.selected.size} allSelected={batch.allSelected} onToggleAll={batch.toggleAll} onDelete={() => { batch.selected.forEach((id) => removeDiary(id)); batch.cancel() }} onCancel={batch.cancel} />
        )}

        {tab === 'diary' ? (
          <>
            <div className="card flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between">
                <span className="t-label" style={{ color: 'var(--text2)' }}>今天 · {today}</span>
              </div>
              <textarea
                value={diaryText}
                onChange={(e) => setDiaryText(e.target.value)}
                rows={4}
                placeholder="写下今天…"
                className="card t-body"
                style={{ padding: 14, width: '100%', resize: 'none', outline: 'none', color: 'var(--text)', background: 'var(--surface)', borderRadius: 16 }}
              />
              <TagBar tags={diaryTags} allTags={allTags} onAdd={(t) => setDiaryTags((p) => (p.includes(t) ? p : [...p, t]))} onRemove={(t) => setDiaryTags((p) => p.filter((x) => x !== t))} />
              <div className="flex justify-end">
                <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={saveDiary}>保存今日</button>
              </div>
            </div>
            <div className="flex flex-col gap-3">
              {diaryGroups.map(([date, entries]) => (
                <div key={date} className="flex flex-col gap-2">
                  <span className="t-label" style={{ color: 'var(--text2)' }}>{date}</span>
                  {entries.map((d) => (
                    <div key={d.id} className="task-card" style={{ outline: batch.active ? (batch.selected.has(d.id) ? '2px solid var(--primary)' : '1px solid var(--border)') : undefined }} onClick={() => batch.active && batch.toggle(d.id)} onPointerDown={() => !batch.active && lp.start(d)} onPointerUp={lp.cancel} onPointerLeave={lp.cancel}>
                      {batch.active && (
                        <span style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid', borderColor: batch.selected.has(d.id) ? 'var(--primary)' : 'var(--border)', background: batch.selected.has(d.id) ? 'var(--primary)' : 'transparent', color: batch.selected.has(d.id) ? 'var(--primary-ink)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          {batch.selected.has(d.id) && <Check size={12} strokeWidth={2.5} />}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="t-body" style={{ color: 'var(--text)' }}>{d.text}</div>
                        <div className="t-label" style={{ color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                          {d.mood && <span>{d.mood} · </span>}
                          <span>{fmt(d.at)}</span>
                          {(d.tags || []).map((t) => <span key={t} className="t-small" style={{ background: 'var(--surface)', color: 'var(--text2)', borderRadius: 9999, padding: '1px 8px' }}>{t}</span>)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="card flex flex-col gap-3 p-5">
              <input className="capsule-input" placeholder="标题（可留空）" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} />
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                rows={3}
                placeholder="写一段随笔…"
                className="card t-body"
                style={{ padding: 14, width: '100%', resize: 'none', outline: 'none', color: 'var(--text)', background: 'var(--surface)', borderRadius: 16 }}
              />
              <TagBar tags={noteTags} allTags={allTags} onAdd={(t) => setNoteTags((p) => (p.includes(t) ? p : [...p, t]))} onRemove={(t) => setNoteTags((p) => p.filter((x) => x !== t))} />
              <div className="flex justify-end">
                <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={saveNote}>保存随笔</button>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {shownNotes.map((d) => (
                <div key={d.id} className="task-card" style={{ outline: batch.active ? (batch.selected.has(d.id) ? '2px solid var(--primary)' : '1px solid var(--border)') : undefined }} onClick={() => batch.active && batch.toggle(d.id)} onPointerDown={() => !batch.active && lp.start(d)} onPointerUp={lp.cancel} onPointerLeave={lp.cancel}>
                  {batch.active && (
                    <span style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid', borderColor: batch.selected.has(d.id) ? 'var(--primary)' : 'var(--border)', background: batch.selected.has(d.id) ? 'var(--primary)' : 'transparent', color: batch.selected.has(d.id) ? 'var(--primary-ink)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {batch.selected.has(d.id) && <Check size={12} strokeWidth={2.5} />}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    {d.title && <div className="t-card" style={{ color: 'var(--text)' }}>{d.title}</div>}
                    <div className="t-body" style={{ color: 'var(--text)' }}>{d.text}</div>
                    <div className="t-label" style={{ color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                      <span>{fmt(d.at)}</span>
                      {(d.tags || []).map((t) => <span key={t} className="t-small" style={{ background: 'var(--surface)', color: 'var(--text2)', borderRadius: 9999, padding: '1px 8px' }}>{t}</span>)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {menu && (
        <LongPressMenu
          title={menu.title || menu.text}
          onClose={() => setMenu(null)}
          actions={[
            { label: '编辑', onClick: () => openEdit(menu) },
            { label: '删除', danger: true, confirm: true, onClick: () => removeDiary(menu.id) },
            { label: '批量选择', onClick: () => batch.start() },
          ]}
        />
      )}

      {edit && (
        <div className="rise-in" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'var(--canvas)', overflowY: 'auto', padding: 16 }}>
          <div className="flex flex-col gap-3" style={{ maxWidth: 560, margin: '0 auto' }}>
            <div className="flex items-center justify-between">
              <span className="t-h1">编辑{(edit.kind || 'note') === 'note' ? '随笔' : '日记'}</span>
              <button className="chip" onClick={() => setEdit(null)}>关闭</button>
            </div>
            {(edit.kind || 'note') === 'note' && (
              <input className="capsule-input" placeholder="标题" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
            )}
            <textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              rows={5}
              className="card t-body"
              style={{ padding: 14, width: '100%', resize: 'none', outline: 'none', color: 'var(--text)', background: 'var(--surface)', borderRadius: 16 }}
            />
            <TagBar tags={editTags} allTags={allTags} onAdd={(t) => setEditTags((p) => (p.includes(t) ? p : [...p, t]))} onRemove={(t) => setEditTags((p) => p.filter((x) => x !== t))} />
            <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)', alignSelf: 'flex-end' }} onClick={saveEdit}>保存</button>
          </div>
        </div>
      )}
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
  const [quoteMenu, setQuoteMenu] = useState<{ index: number; text: string } | null>(null)
  const qlp = useLongPress<{ index: number; text: string }>((p) => setQuoteMenu(p))
  const qbatch = useBatchSelect(filtered.map((q) => q.id || q.text))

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
          {qbatch.active && (
            <BatchBar count={qbatch.selected.size} allSelected={qbatch.allSelected} onToggleAll={qbatch.toggleAll} onDelete={() => { const ids = qbatch.selected; const idxs: number[] = []; savedQuotes.forEach((q, i) => { if (ids.has(q.id || q.text)) idxs.push(i) }); idxs.sort((a, b) => b - a).forEach((i) => removeQuote(i)); qbatch.cancel() }} onCancel={qbatch.cancel} />
          )}
          {filtered.map((q) => {
            const realIndex = savedQuotes.indexOf(q)
            return (
              <div key={q.id || q.text} className="task-card" style={{ outline: qbatch.active ? (qbatch.selected.has(q.id || q.text) ? '2px solid var(--primary)' : '1px solid var(--border)') : undefined }} onClick={() => qbatch.active && qbatch.toggle(q.id || q.text)} onPointerDown={() => !qbatch.active && qlp.start({ index: realIndex, text: q.text })} onPointerUp={qlp.cancel} onPointerLeave={qlp.cancel}>
                {qbatch.active && (
                  <span style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid', borderColor: qbatch.selected.has(q.id || q.text) ? 'var(--primary)' : 'var(--border)', background: qbatch.selected.has(q.id || q.text) ? 'var(--primary)' : 'transparent', color: qbatch.selected.has(q.id || q.text) ? 'var(--primary-ink)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {qbatch.selected.has(q.id || q.text) && <Check size={12} strokeWidth={2.5} />}
                  </span>
                )}
                <div className="min-w-0 flex-1" onClick={() => setCurrent(q)} style={{ cursor: 'pointer' }}>
                  <div className="flex items-center gap-2">
                    <span className="t-small" style={{ color: 'var(--text3)', background: 'var(--surface)', borderRadius: 9999, padding: '1px 8px' }}>{q.kind === 'story' ? '故事' : '金句'}</span>
                    {q.title && <span className="t-body" style={{ color: 'var(--text)', fontWeight: 600 }}>{q.title}</span>}
                  </div>
                  <div className="t-body" style={{ color: 'var(--text)' }}>{q.text}</div>
                  <div className="t-label" style={{ color: 'var(--text3)' }}>{q.source}</div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {quoteMenu && (
        <LongPressMenu
          title={quoteMenu.text}
          onClose={() => setQuoteMenu(null)}
          actions={[{ label: '删除', danger: true, confirm: true, onClick: () => removeQuote(quoteMenu.index) }, { label: '批量选择', onClick: () => qbatch.start() }]}
        />
      )}
    </PageShell>
  )
}

/* ---------- 图片压缩 ---------- */
export async function fileToCompressedDataUrl(file: File, maxSide = 1024, maxBytes = 250 * 1024): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(new Error('read failed'))
    r.readAsDataURL(file)
  })
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = () => reject(new Error('decode failed'))
    i.src = dataUrl
  })
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
  const w = Math.max(1, Math.round(img.width * scale))
  const h = Math.max(1, Math.round(img.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return dataUrl
  ctx.drawImage(img, 0, 0, w, h)
  let quality = 0.85
  let out = canvas.toDataURL('image/jpeg', quality)
  while (out.length > maxBytes && quality > 0.35) {
    quality -= 0.1
    out = canvas.toDataURL('image/jpeg', quality)
  }
  return out
}

export function pickImages(onDone: (urls: string[]) => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.multiple = true
  input.onchange = async () => {
    const files = Array.from(input.files || [])
    const urls: string[] = []
    for (const f of files) {
      try {
        urls.push(await fileToCompressedDataUrl(f))
      } catch {
        /* 跳过无法读取的图片 */
      }
    }
    onDone(urls)
  }
  input.click()
}

/* ---------- 备忘录 ---------- */
export function MemosPage({ onBack }: { onBack: () => void }) {
  const { memos, addMemo, removeMemo, updateMemo, addMemoImages, removeMemoImage } = useApp()
  const [memo, setMemo] = useState('')
  const [newImages, setNewImages] = useState<string[]>([])
  const [menu, setMenu] = useState<null | { id: string; text: string }>(null)
  const [editMemo, setEditMemo] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [viewer, setViewer] = useState<string | null>(null)
  const lp = useLongPress<{ id: string; text: string }>((m) => setMenu(m))
  const imgLp = useLongPress<{ memoId: string; index: number }>((p) => removeMemoImage(p.memoId, p.index))
  const batch = useBatchSelect(memos.map((m) => m.id))

  return (
    <PageShell title="备忘录" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2">
        {batch.active && (
          <BatchBar count={batch.selected.size} allSelected={batch.allSelected} onToggleAll={batch.toggleAll} onDelete={() => { batch.selected.forEach((id) => removeMemo(id)); batch.cancel() }} onCancel={batch.cancel} />
        )}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <input className="capsule-input" placeholder="记一笔…" value={memo} onChange={(e) => setMemo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { addMemo(memo, newImages); setMemo(''); setNewImages([]) } }} />
            <button className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }} onClick={() => pickImages((urls) => setNewImages((p) => [...p, ...urls]))}><ImageIcon size={15} strokeWidth={1.75} />图片</button>
            <button className="back-btn" style={{ width: 48, height: 48, flexShrink: 0 }} onClick={() => { addMemo(memo, newImages); setMemo(''); setNewImages([]) }}>+</button>
          </div>
          {newImages.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {newImages.map((u, i) => (
                <img key={i} src={u} alt="" onClick={() => setNewImages((p) => p.filter((_, j) => j !== i))} style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 12, cursor: 'pointer', background: 'var(--surface)' }} />
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2">
          {memos.map((m) => {
            const imgs = m.images || []
            return (
              <div key={m.id} className="task-card" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8, outline: batch.active ? (batch.selected.has(m.id) ? '2px solid var(--primary)' : '1px solid var(--border)') : undefined }} onClick={() => batch.active && batch.toggle(m.id)} onPointerDown={() => !batch.active && lp.start({ id: m.id, text: m.text })} onPointerUp={lp.cancel} onPointerLeave={lp.cancel}>
                <div className="flex items-center gap-2" style={{ width: '100%' }}>
                  {batch.active && (
                    <span style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid', borderColor: batch.selected.has(m.id) ? 'var(--primary)' : 'var(--border)', background: batch.selected.has(m.id) ? 'var(--primary)' : 'transparent', color: batch.selected.has(m.id) ? 'var(--primary-ink)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {batch.selected.has(m.id) && <Check size={12} strokeWidth={2.5} />}
                    </span>
                  )}
                  {editMemo === m.id ? (
                    <>
                      <input className="chip flex-1" value={editText} onChange={(e) => setEditText(e.target.value)} style={{ color: 'var(--text)' }} autoFocus />
                      <button className="chip" onClick={() => { updateMemo(m.id, editText); setEditMemo(null) }}>保存</button>
                      <button className="chip" onClick={() => setEditMemo(null)}>取消</button>
                    </>
                  ) : (
                    <>
                      <span className="t-body flex-1 min-w-0" style={{ color: 'var(--text)' }}>{m.text}</span>
                      <button className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={(e) => { e.stopPropagation(); pickImages((urls) => addMemoImages(m.id, urls)) }}><ImageIcon size={15} strokeWidth={1.75} />图片</button>
                      <span className="t-label tabular" style={{ color: 'var(--text3)' }}>{new Date(m.at).toLocaleDateString('zh-CN')}</span>
                    </>
                  )}
                </div>
                {imgs.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {imgs.map((u, i) => (
                      <img
                        key={i}
                        src={u}
                        alt=""
                        onClick={() => setViewer(u)}
                        onPointerDown={(e) => { e.stopPropagation(); imgLp.start({ memoId: m.id, index: i }) }}
                        onPointerUp={imgLp.cancel}
                        onPointerLeave={imgLp.cancel}
                        style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 12, cursor: 'pointer', background: 'var(--surface)' }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
      {menu && (
        <LongPressMenu
          title={menu.text}
          onClose={() => setMenu(null)}
          actions={[
            { label: '编辑', onClick: () => { setEditMemo(menu.id); setEditText(menu.text) } },
            { label: '删除', danger: true, confirm: true, onClick: () => removeMemo(menu.id) },
            { label: '批量选择', onClick: () => batch.start() },
          ]}
        />
      )}
      {viewer && (
        <div className="rise-in" onClick={() => setViewer(null)} style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <img src={viewer} alt="" style={{ maxWidth: '100%', maxHeight: '100%', borderRadius: 16 }} />
          <button onClick={() => setViewer(null)} style={{ position: 'absolute', top: 20, right: 20, color: '#fff' }}><X size={26} strokeWidth={1.75} /></button>
        </div>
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
