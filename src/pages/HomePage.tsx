import React, { useMemo, useRef, useState } from 'react'
import { CalendarDays, GraduationCap, RefreshCw, Sparkles } from 'lucide-react'
import type { ScheduleSlot, ScheduledHabit, Quote as QuoteType } from '../types'
import { QUOTE_LIBRARY, STORY_LIBRARY } from '../data'
import { useApp } from '../store'
import { Brand } from '../icons'
import { dayStr, isDueToday, sortTasks } from './shared'
import { ChatPage } from './ChatPage'
import type { Msg } from './ChatPage'

const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六']

function weekdayPhrase(weekdays?: number[]): string {
  if (!weekdays || weekdays.length === 0 || weekdays.length === 7) return '每天'
  return '每周' + [...weekdays].sort((a, b) => a - b).map((w) => WEEKDAY_NAMES[w]).join('/')
}

function hashDate(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

function dailyPick(pool: QuoteType[], seen: string[], date: string): QuoteType {
  if (pool.length === 0) return { text: '继续走，火苗不会辜负你。', source: 'Anchor' }
  const unseen = pool.filter((q) => !seen.includes(q.id || q.text))
  const candidates = unseen.length > 0 ? unseen : pool
  return candidates[hashDate(date) % candidates.length]
}

function resolveDaily(pool: QuoteType[], seen: string[], pick: { date: string; id: string } | null, date: string): QuoteType {
  if (pick && pick.date === date) {
    const found = pool.find((q) => (q.id || q.text) === pick.id)
    if (found) return found
  }
  return dailyPick(pool, seen, date)
}

export function HomePage({ onNavigate, chatMessages, setChatMessages }: { onNavigate: (t: string, focusId?: string) => void; chatMessages: Msg[]; setChatMessages: React.Dispatch<React.SetStateAction<Msg[]>> }) {
  const { tasks, scheduledHabits, dayOverrides, seenQuoteIds, seenStoryIds, dailyQuotePick, dailyStoryPick, addSeenQuote, addSeenStory, setDailyQuotePick, setDailyStoryPick } = useApp()
  const [chatOpen, setChatOpen] = useState(false)
  const [chatMounted, setChatMounted] = useState(false)
  const [origin, setOrigin] = useState({ ox: 0, oy: 0, tx: 0, ty: 0, sx: 1, sy: 1 })
  const pillRef = useRef<HTMLButtonElement | null>(null)
  const [storyExpanded, setStoryExpanded] = useState(false)

  const todayStr = dayStr(new Date())
  const overrideFor = (kind: 'task' | 'habit', refId: string, date: string) => dayOverrides.find((o) => o.kind === kind && o.refId === refId && o.date === date)
  const movedHereToday = (kind: 'task' | 'habit', refId: string) => dayOverrides.some((o) => o.kind === kind && o.refId === refId && o.action === 'move' && o.toDate === todayStr)
  const habitDueToday = (sch: ScheduledHabit): boolean => {
    const ov = overrideFor('habit', sch.id, todayStr)
    if (ov && (ov.action === 'skip' || ov.action === 'move')) return false
    if (sch.weekdays && sch.weekdays.length > 0 && !sch.weekdays.includes(new Date().getDay())) return movedHereToday('habit', sch.id)
    return true
  }

  const todayOpen = useMemo(() => sortTasks(tasks.filter((t) => {
    const ov = overrideFor('task', t.id, todayStr)
    if (ov && (ov.action === 'skip' || ov.action === 'move')) return false
    if (isDueToday(t, new Date())) return true
    return movedHereToday('task', t.id)
  })), [tasks, dayOverrides, todayStr])

  const dailyQuote = useMemo(() => resolveDaily(QUOTE_LIBRARY, seenQuoteIds, dailyQuotePick, todayStr), [seenQuoteIds, dailyQuotePick, todayStr])
  const dailyStory = useMemo(() => resolveDaily(STORY_LIBRARY, seenStoryIds, dailyStoryPick, todayStr), [seenStoryIds, dailyStoryPick, todayStr])
  const badgeCount = todayOpen.length + scheduledHabits.filter((sch) => habitDueToday(sch) && sch.completedDate !== todayStr).length

  const refreshDaily = (kind: 'quote' | 'story') => {
    if (kind === 'quote') {
      const curId = dailyQuote.id || dailyQuote.text
      addSeenQuote(curId)
      const nextSeen = seenQuoteIds.includes(curId) ? seenQuoteIds : [...seenQuoteIds, curId]
      const unseen = QUOTE_LIBRARY.filter((q) => !nextSeen.includes(q.id || q.text))
      const next = (unseen.length > 0 ? unseen : QUOTE_LIBRARY)[0]
      setDailyQuotePick(next.id || next.text)
    } else {
      const curId = dailyStory.id || dailyStory.text
      addSeenStory(curId)
      const nextSeen = seenStoryIds.includes(curId) ? seenStoryIds : [...seenStoryIds, curId]
      const unseen = STORY_LIBRARY.filter((q) => !nextSeen.includes(q.id || q.text))
      const next = (unseen.length > 0 ? unseen : STORY_LIBRARY)[0]
      setDailyStoryPick(next.id || next.text)
    }
  }

  const openChat = () => {
    const el = pillRef.current
    if (!el) { setChatMounted(true); setChatOpen(true); return }
    const r = el.getBoundingClientRect()
    const sx = Math.max(r.width, 1) / window.innerWidth
    const sy = Math.max(r.height, 1) / window.innerHeight
    const tx = (r.left + r.width / 2) - window.innerWidth / 2
    const ty = (r.top + r.height / 2) - window.innerHeight / 2
    setOrigin({ ox: r.left + r.width / 2, oy: r.top + r.height / 2, tx, ty, sx, sy })
    setChatMounted(true)
    setChatOpen(false)
    requestAnimationFrame(() => requestAnimationFrame(() => setChatOpen(true)))
  }

  const closeChat = () => {
    setChatOpen(false)
    window.setTimeout(() => setChatMounted(false), 300)
  }

  return (
    <div className="page">
      <div className="page-body no-scroll" style={{ paddingTop: 44, paddingBottom: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Brand />
        </div>

        {/* AI 指挥口入口（大药丸） */}
        <button
          ref={pillRef}
          onClick={openChat}
          style={{ marginTop: 24, width: '100%', height: 60, borderRadius: 30, background: 'var(--surface)', display: 'flex', alignItems: 'center', gap: 10, padding: '0 20px', border: 'none', cursor: 'pointer' }}
        >
          <Sparkles size={22} strokeWidth={1.75} style={{ color: 'var(--primary)' }} />
          <span className="t-body" style={{ color: 'var(--text3)' }}>告诉 AI 你想做什么…</span>
        </button>

        {/* 三个区域入口 */}
        <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          <button
            onClick={() => onNavigate('calendar')}
            style={{ position: 'relative', height: 56, borderRadius: 28, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--text)', fontSize: 'var(--fs-body)', fontWeight: 500, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}
          >
            <CalendarDays size={18} strokeWidth={1.75} />
            <span>日程</span>
            {badgeCount > 0 && (
              <span style={{ position: 'absolute', top: 6, right: 8, minWidth: 16, height: 16, padding: '0 4px', borderRadius: 8, background: '#B3261E', color: '#fff', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>
                {badgeCount > 99 ? '99+' : badgeCount}
              </span>
            )}
          </button>
          <button
            onClick={() => onNavigate('study')}
            style={{ height: 56, borderRadius: 28, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--text)', fontSize: 'var(--fs-body)', fontWeight: 500, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}
          >
            <GraduationCap size={18} strokeWidth={1.75} />
            <span>学习区</span>
          </button>
          <button
            onClick={() => onNavigate('habits')}
            data-fire-target="coins"
            style={{ height: 56, borderRadius: 28, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--text)', minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}
          >
            <Sparkles size={18} strokeWidth={1.75} />
            <span style={{ fontSize: 'var(--fs-body)', fontWeight: 500 }}>习惯培养</span>
          </button>
        </div>

        {/* 每日金句 */}
        <div className="card flex flex-col gap-2 p-5" style={{ marginTop: 20, background: 'var(--surface-high)', cursor: 'pointer', position: 'relative' }} onClick={() => onNavigate('quotes', dailyQuote.id || dailyQuote.text)}>
          <div className="flex items-center justify-between">
            <span className="t-label" style={{ color: 'var(--text3)' }}>每日金句</span>
            <button onClick={(e) => { e.stopPropagation(); refreshDaily('quote') }} aria-label="换一条" style={{ color: 'var(--text3)', opacity: 0.7, display: 'flex', padding: 2 }}><RefreshCw size={15} strokeWidth={1.75} /></button>
          </div>
          <p className="t-body" style={{ color: 'var(--text)', lineHeight: 1.6 }}>“{dailyQuote.text}”</p>
          <p className="t-small" style={{ color: 'var(--text3)' }}>—— {dailyQuote.source}</p>
        </div>

        {/* 每日小故事 */}
        <div className="card flex flex-col gap-2 p-5" style={{ marginTop: 12, background: 'var(--surface-high)', cursor: 'pointer', position: 'relative' }} onClick={() => onNavigate('quotes', dailyStory.id || dailyStory.text)}>
          <div className="flex items-center justify-between">
            <span className="t-label" style={{ color: 'var(--text3)' }}>每日小故事</span>
            <button onClick={(e) => { e.stopPropagation(); refreshDaily('story') }} aria-label="换一条" style={{ color: 'var(--text3)', opacity: 0.7, display: 'flex', padding: 2 }}><RefreshCw size={15} strokeWidth={1.75} /></button>
          </div>
          <p className="t-card" style={{ color: 'var(--text)', fontWeight: 700 }}>{dailyStory.title}</p>
          <p className="t-body" style={storyExpanded ? { color: 'var(--text)', lineHeight: 1.6 } : { color: 'var(--text)', lineHeight: 1.6, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } as React.CSSProperties}>{dailyStory.text}</p>
          <button className="chip self-start" style={{ fontSize: 12, padding: '3px 10px' }} onClick={(e) => { e.stopPropagation(); setStoryExpanded((v) => !v) }}>{storyExpanded ? '收起' : '展开'}</button>
        </div>
      </div>

      {chatMounted && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 80, transformOrigin: `${origin.ox}px ${origin.oy}px`, transform: chatOpen ? 'none' : `translate(${origin.tx}px, ${origin.ty}px) scale(${origin.sx}, ${origin.sy})`, borderRadius: chatOpen ? 0 : 30, overflow: 'hidden', transition: 'transform 300ms ease-out, border-radius 300ms ease-out' }}>
          <ChatPage onClose={closeChat} onNavigate={onNavigate} messages={chatMessages} setMessages={setChatMessages} />
        </div>
      )}
    </div>
  )
}
