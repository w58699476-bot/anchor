import React from 'react'
import {
  BookOpen,
  CalendarClock,
  Gift,
  GraduationCap,
  ListChecks,
  Quote,
  Settings,
  ShieldCheck,
  Sparkles,
  StickyNote,
  TrendingUp,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

const ITEMS: { name: string; target: string; icon: LucideIcon; bg: string; fg: string }[] = [
  { name: '习惯培养', target: 'habits', icon: Sparkles, bg: '#E6F4EA', fg: '#137333' },
  { name: '习惯日程', target: 'schedule', icon: CalendarClock, bg: '#E8F0FE', fg: '#0B57D0' },
  { name: '学习区', target: 'study', icon: GraduationCap, bg: '#E8F0FE', fg: '#0B57D0' },
  { name: '每日必办', target: 'todos', icon: ListChecks, bg: '#E6F4EA', fg: '#137333' },
  { name: '日记随笔', target: 'diary', icon: BookOpen, bg: '#FCE8E6', fg: '#B3261E' },
  { name: '金句与故事', target: 'quotes', icon: Quote, bg: '#F3E8FD', fg: '#6E41E2' },
  { name: '备忘录', target: 'memos', icon: StickyNote, bg: '#FEF7E0', fg: '#8D5B00' },
  { name: '无聊急救', target: 'boredom', icon: Zap, bg: '#FBE9E7', fg: '#BF360C' },
  { name: '应用监控', target: 'monitor', icon: ShieldCheck, bg: '#E8F0FE', fg: '#0B57D0' },
  { name: '理财', target: 'finance', icon: Wallet, bg: '#E0F2FE', fg: '#02638E' },
  { name: '愿望商店', target: 'bank', icon: Gift, bg: '#FCE4EC', fg: '#B0004C' },
  { name: '复利成长', target: 'growth', icon: TrendingUp, bg: '#E0F7FA', fg: '#00838F' },
  { name: '设置', target: 'settings', icon: Settings, bg: '#ECEFF1', fg: '#455A64' },
]

export function MenuGrid({ onNavigate, onClose }: { onNavigate: (t: string) => void; onClose: () => void }) {
  return (
    <div className="overlay-shell rise-in" style={{ zIndex: 60 }}>
      <header className="page-header">
        <span className="page-title">全部功能</span>
        <button className="back-btn" onClick={onClose} aria-label="关闭">
          <X size={20} strokeWidth={1.75} />
        </button>
      </header>
      <div className="page-body no-scroll">
        <div className="grid grid-cols-3 gap-3">
          {ITEMS.map((it) => (
            <button
              key={it.target}
              className="flex flex-col items-center gap-3 p-5 transition-all hover:scale-[1.03] active:scale-95"
              style={{ background: 'var(--surface-high)', border: '1px solid var(--border)', borderRadius: 20 }}
              onClick={() => onNavigate(it.target)}
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: it.bg, color: it.fg }}>
                <it.icon size={24} strokeWidth={1.75} />
              </span>
              <span className="t-label" style={{ color: 'var(--text)' }}>{it.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
