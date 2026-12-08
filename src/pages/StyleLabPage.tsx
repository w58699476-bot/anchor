import React, { useCallback, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  Flame,
  GraduationCap,
  PenLine,
  Settings,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  STYLE_LAB_THEMES,
  STYLE_LAB_VARIANT_ORDER,
  styleLabThemeToCssVars,
  styleLabThemeToDataAttrs,
} from '../styleLabThemes'
import type { StyleLabVariant } from '../styleLabThemes'
import './StyleLabPage.css'

interface MockEntry {
  id: string
  label: string
  meta: string
  badge?: number
  icon: LucideIcon
}

interface MockFocusItem {
  id: string
  title: string
  time: string
  tag: string
  initialDone: boolean
}

interface MockNavItem {
  id: string
  label: string
  icon: LucideIcon
}

const MOCK_HEADER = {
  brand: 'Anchor',
  dateLabel: '12月6日 · 周日',
  greeting: '早安，专注当下',
}

const MOCK_SEARCH = {
  placeholder: '告诉 AI 你想做什么…',
  action: '问 AI',
}

const MOCK_ENTRIES: MockEntry[] = [
  { id: 'schedule', label: '日程', meta: '3 项待办', badge: 3, icon: CalendarDays },
  { id: 'study', label: '学习区', meta: '专注 45m', icon: GraduationCap },
  { id: 'habits', label: '习惯培养', meta: '连胜 12 天', icon: Flame },
]

const MOCK_FOCUS_ITEMS: MockFocusItem[] = [
  { id: 'f1', title: '完成英语精读第 4 篇', time: '09:30', tag: '学习', initialDone: true },
  { id: 'f2', title: '整理本周复盘与下周计划', time: '14:00', tag: '日程', initialDone: false },
  { id: 'f3', title: '睡前阅读 20 分钟', time: '21:00', tag: '习惯', initialDone: false },
]

const MOCK_QUOTE = {
  kicker: '每日金句',
  text: '复利不是某一天突然爆发，而是你在无人看见的每一天，依然把最小的一步走稳。',
  source: 'Anchor 每日锚点',
}

const MOCK_STORY = {
  kicker: '每日小故事',
  title: '一厘米的坚持',
  text: '日本木工匠人每天开工前只做一件事：把刨刀磨到能削出蝉翼般的木花。他说，真正拉开十年差距的，不是某次冲刺，而是每天多校准的那一毫米。',
}

const MOCK_NAV_ITEMS: MockNavItem[] = [
  { id: 'today', label: '今日', icon: CalendarDays },
  { id: 'note', label: '速记', icon: PenLine },
  { id: 'growth', label: '复利成长', icon: TrendingUp },
  { id: 'settings', label: '设置', icon: Settings },
]

/** 自绘对勾：用描边动画「画」出来，而不是瞬间出现 */
function CheckMark({ size }: { size: number }) {
  return (
    <svg className="lab-check-mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} />
    </svg>
  )
}

export function StyleLabPage({ onBack }: { onBack: () => void }) {
  const [variant, setVariant] = useState<StyleLabVariant>('apple')
  const [doneIds, setDoneIds] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(MOCK_FOCUS_ITEMS.map((item) => [item.id, item.initialDone])),
  )
  const [storyExpanded, setStoryExpanded] = useState(false)
  const [activeNavId, setActiveNavId] = useState('today')
  const [storyHeights, setStoryHeights] = useState<{ collapsed: number; full: number } | null>(null)
  const storyRef = useRef<HTMLParagraphElement>(null)

  const theme = STYLE_LAB_THEMES[variant]
  const themeVars = styleLabThemeToCssVars(theme)
  const themeAttrs = styleLabThemeToDataAttrs(theme)
  const icon = theme.icon
  const completedCount = MOCK_FOCUS_ITEMS.filter((item) => doneIds[item.id]).length
  const variantIndex = STYLE_LAB_VARIANT_ORDER.indexOf(variant)
  const navIndex = Math.max(0, MOCK_NAV_ITEMS.findIndex((item) => item.id === activeNavId))

  const toggleFocus = (id: string) => {
    setDoneIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  // 故事展开：测量两行高度与全文高度，用 max-height 做真实的高度过渡
  const measureStory = useCallback(() => {
    const el = storyRef.current
    if (!el) return
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 24
    const next = { collapsed: Math.round(lineHeight * 2), full: el.scrollHeight }
    setStoryHeights((prev) =>
      prev && prev.collapsed === next.collapsed && prev.full === next.full ? prev : next,
    )
  }, [])

  useLayoutEffect(() => {
    measureStory()
    const container = storyRef.current?.closest('.lab-scroll')
    if (!container || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measureStory)
    observer.observe(container)
    return () => observer.disconnect()
  }, [variant, measureStory])

  const storyStyle: React.CSSProperties | undefined = storyHeights
    ? { maxHeight: storyExpanded ? storyHeights.full : storyHeights.collapsed }
    : undefined

  return (
    <div className="lab-page">
      {/* 实验室顶部切换栏 */}
      <header className="lab-topbar">
        <div className="lab-topbar-row">
          <button className="lab-back-btn" onClick={onBack} aria-label="返回设置">
            <ArrowLeft size={18} strokeWidth={1.75} />
          </button>
          <div className="lab-title-group">
            <span className="lab-title">界面风格实验室</span>
            <span className="lab-tag-temp">临时样机</span>
          </div>
        </div>

        <div
          className="lab-switcher"
          role="tablist"
          aria-label="界面风格切换"
          style={
            {
              '--lab-switch-count': STYLE_LAB_VARIANT_ORDER.length,
              '--lab-switch-index': variantIndex,
            } as React.CSSProperties
          }
        >
          <span className="lab-switch-indicator" aria-hidden="true" />
          {STYLE_LAB_VARIANT_ORDER.map((id) => {
            const item = STYLE_LAB_THEMES[id]
            const active = variant === id
            return (
              <button
                key={id}
                role="tab"
                aria-selected={active}
                className={`lab-switch-btn ${active ? 'is-active' : ''}`}
                onClick={() => setVariant(id)}
              >
                <span className="lab-switch-name">{item.label}</span>
                <span className="lab-switch-en">{item.enName}</span>
              </button>
            )
          })}
        </div>

        <div className="lab-summary-strip" key={variant}>
          {theme.principle}
        </div>
      </header>

      {/* 共用同一套样机结构：tokens → CSS 变量，layout trait → data-* 属性 */}
      <div className="lab-mockup" {...themeAttrs} style={themeVars}>
        {/* key 绑定主题：切换时回到顶部并重放错峰入场 */}
        <div className="lab-scroll no-scroll" key={variant}>
          {/* 顶部问候 */}
          <div className="lab-hero">
            <div className="lab-hero-meta">
              <span className="lab-hero-brand">{MOCK_HEADER.brand}</span>
              <span className="lab-hero-date">{MOCK_HEADER.dateLabel}</span>
            </div>
            <h1 className="lab-hero-title">{MOCK_HEADER.greeting}</h1>
          </div>

          {/* AI 搜索框 */}
          <button type="button" className="lab-search" aria-label={MOCK_SEARCH.placeholder}>
            <span className="lab-search-icon">
              <Sparkles size={icon.search} strokeWidth={icon.stroke} />
            </span>
            <span className="lab-search-placeholder">{MOCK_SEARCH.placeholder}</span>
            <span className="lab-search-action">{MOCK_SEARCH.action}</span>
          </button>

          {/* 三个入口：日程 / 学习区 / 习惯培养 */}
          <div className="lab-entries-grid">
            {MOCK_ENTRIES.map((entry) => {
              const Icon = entry.icon
              return (
                <button key={entry.id} type="button" className="lab-entry">
                  <span className="lab-entry-icon">
                    <Icon size={icon.entry} strokeWidth={icon.stroke} />
                  </span>
                  <span className="lab-entry-text">
                    <span className="lab-entry-title-row">
                      <span className="lab-entry-title">{entry.label}</span>
                      {entry.badge !== undefined && (
                        <span className="lab-entry-badge" aria-label={`${entry.badge} 项待办`}>
                          {entry.badge}
                        </span>
                      )}
                    </span>
                    <span className="lab-entry-meta">{entry.meta}</span>
                  </span>
                </button>
              )
            })}
          </div>

          {/* 今日重点 */}
          <section className="lab-section lab-section--focus">
            <div className="lab-section-head">
              <h2 className="lab-section-title">今日重点</h2>
              <span className="lab-section-meta">
                {completedCount} / {MOCK_FOCUS_ITEMS.length} 已完成
              </span>
            </div>

            <div className="lab-focus-list">
              {MOCK_FOCUS_ITEMS.map((item) => {
                const done = !!doneIds[item.id]
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`lab-focus-row ${done ? 'is-done' : ''}`}
                    aria-pressed={done}
                    onClick={() => toggleFocus(item.id)}
                  >
                    <span className="lab-focus-check">
                      <CheckMark size={icon.check} />
                    </span>
                    <span className="lab-focus-content">
                      <span className="lab-focus-title">
                        <span className="lab-focus-title-text">{item.title}</span>
                      </span>
                      <span className="lab-focus-time">{item.time}</span>
                    </span>
                    <span className="lab-focus-tag">{item.tag}</span>
                  </button>
                )
              })}
            </div>
          </section>

          {/* 金句 / 故事区域 */}
          <section className="lab-section lab-section--inspiration">
            <div className="lab-section-head">
              <h2 className="lab-section-title">每日灵感</h2>
              <span className="lab-section-meta">金句与故事</span>
            </div>

            <div className="lab-quote-stack">
              <div className="lab-quote">
                <div className="lab-quote-kicker-row">
                  <span className="lab-quote-kicker">{MOCK_QUOTE.kicker}</span>
                </div>
                <p className="lab-quote-text">“{MOCK_QUOTE.text}”</p>
                <p className="lab-quote-source">—— {MOCK_QUOTE.source}</p>
              </div>

              <div className="lab-story">
                <div className="lab-quote-kicker-row">
                  <span className="lab-quote-kicker">{MOCK_STORY.kicker}</span>
                </div>
                <p className="lab-story-title">{MOCK_STORY.title}</p>
                <p
                  ref={storyRef}
                  className={`lab-story-text ${storyExpanded ? 'is-expanded' : 'is-clamped'}`}
                  style={storyStyle}
                >
                  {MOCK_STORY.text}
                </p>
                <button
                  type="button"
                  className={`lab-story-toggle ${storyExpanded ? 'is-expanded' : ''}`}
                  aria-expanded={storyExpanded}
                  onClick={() => setStoryExpanded((v) => !v)}
                >
                  {storyExpanded ? '收起' : '展开'}
                  <ChevronDown className="lab-story-chevron" size={14} strokeWidth={icon.stroke + 0.2} />
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* 底部导航示意：一个共享指示器在各项之间滑动 */}
        <nav
          className="lab-bottom-nav"
          aria-label="底部导航示意"
          style={{ '--lab-nav-index': navIndex } as React.CSSProperties}
        >
          <span className="lab-nav-indicator" aria-hidden="true" />
          {MOCK_NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = activeNavId === item.id
            return (
              <button
                key={item.id}
                type="button"
                className={`lab-nav-item ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveNavId(item.id)}
              >
                <span className="lab-nav-icon">
                  <Icon size={icon.nav} strokeWidth={icon.stroke} />
                </span>
                <span className="lab-nav-label">{item.label}</span>
              </button>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
