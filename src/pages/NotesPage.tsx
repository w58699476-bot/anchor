import React, { useState } from 'react'
import { Image as ImageIcon, Sparkles, X } from 'lucide-react'
import { MOODS } from '../data'
import { useApp } from '../store'
import { useEcho } from '../useEcho'
import { PageShell } from './shared'
import { pickImages } from './ModulePages'
import { useLongPress } from '../useLongPress'
import { LongPressMenu } from '../components/LongPressMenu'

export function NotesPage({ onBack }: { onBack: () => void }) {
  const { memos, addMemo, removeMemo, updateMemo, addMemoImages, addDiary, removeDiary } = useApp()
  const { echoLoading, echo } = useEcho()
  const [memo, setMemo] = useState('')
  const [newImages, setNewImages] = useState<string[]>([])
  const [menu, setMenu] = useState<null | { id: string; text: string }>(null)
  const [editMemo, setEditMemo] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const lp = useLongPress<{ id: string; text: string }>((m) => setMenu(m))
  const [text, setText] = useState('')
  const [mood, setMood] = useState('心流')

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
            <button className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={() => echo(text)} disabled={echoLoading}>
              {echoLoading ? '…' : <><Sparkles size={15} strokeWidth={1.75} />听听书里的回响</>}
            </button>
            <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => { if (text.trim()) addDiary(text, mood); setText('') }}>保存随笔</button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="t-section" style={{ color: 'var(--text2)' }}>备忘录</h2>
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <input className="capsule-input" placeholder="记一笔…" value={memo} onChange={(e) => setMemo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { addMemo(memo, newImages); setMemo(''); setNewImages([]) } }} />
              <button className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }} onClick={() => pickImages((urls) => setNewImages((p) => [...p, ...urls]))}><ImageIcon size={15} strokeWidth={1.75} />图片</button>
              <button className="back-btn" style={{ width: 48, height: 48, flexShrink: 0, fontSize: 22 }} onClick={() => { addMemo(memo, newImages); setMemo(''); setNewImages([]) }}>+</button>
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
                <div key={m.id} className="task-card" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }} onPointerDown={() => lp.start({ id: m.id, text: m.text })} onPointerUp={lp.cancel} onPointerLeave={lp.cancel}>
                  <div className="flex items-center gap-2">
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
                        <img key={i} src={u} alt="" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 12, background: 'var(--surface)' }} />
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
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
