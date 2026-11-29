import React from 'react'
import { ArrowLeft, Check, Plus } from 'lucide-react'
import type { ThemeId } from '../types'
import { THEMES } from '../data'
import { useApp } from '../store'

const THEME_SQUARE: Record<ThemeId, { bg: string; letter: string; letterGradient?: boolean }> = {
  system: { bg: '#FFFFFF', letter: '#1F1F1F', letterGradient: true },
  light: { bg: '#FFFFFF', letter: '#1F1F1F' },
  dark: { bg: '#1F1F1F', letter: '#FFFFFF' },
  eye: { bg: '#E8F0E6', letter: '#1F1F1F' },
  custom: { bg: 'rainbow', letter: '#FFFFFF' },
}

const TARGET_NAMES: Record<string, string> = {
  habits: '习惯培养',
  schedule: '习惯日程',
  study: '学习区',
  todos: '每日必办',
  diary: '日记随笔',
  quotes: '金句展示',
  memos: '备忘录',
  boredom: '无聊急救',
  finance: '理财',
  monitor: '应用监控',
  bank: '愿望商店',
  growth: '复利成长',
  settings: '设置',
}

export function SettingsPage({ onBack }: { onBack: () => void }) {
  const { settings, updateSettings, resetAll } = useApp()
  const opacityPct = Math.round(settings.glassOpacity * 100)

  const resetAppearance = () => {
    updateSettings({ theme: 'system', hue: 262, glassOpacity: 0.5 })
  }

  const addCapsule = () => {
    const n = settings.quickCapsules.length + 1
    updateSettings({ quickCapsules: [...settings.quickCapsules, { id: `qc${Date.now()}`, name: `快捷${n}`, target: 'study' }] })
  }

  return (
    <div className="page">
      <header className="page-header">
        <button className="back-btn" onClick={onBack} aria-label="返回"><ArrowLeft size={20} strokeWidth={1.75} /></button>
        <span className="page-title">自定义</span>
        <button className="t-label" style={{ color: 'var(--primary)', fontWeight: 500 }} onClick={resetAppearance}>重置</button>
      </header>

      <div className="page-body no-scroll" style={{ paddingTop: 4, paddingBottom: 32 }}>
        {/* preview canvas */}
        <div
          style={{
            height: 180,
            margin: '0 -16px',
            background: '#1F1F1F',
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
          }}
        >
          <span className="t-small" style={{ color: '#fff', background: 'rgba(255,255,255,0.16)', padding: '4px 14px', borderRadius: 9999 }}>预览</span>
          <div
            style={{
              width: '72%',
              height: 44,
              borderRadius: 22,
              background: `rgba(241,243,244,${1 - settings.glassOpacity * 0.55})`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#1F1F1F',
              fontSize: 16,
              fontWeight: 500,
            }}
          >
            Anchor
          </div>
        </div>

        {/* theme */}
        <h2 className="t-h1" style={{ textAlign: 'center', marginTop: 24 }}>主题</h2>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 14 }}>
          {(Object.keys(THEMES) as ThemeId[]).map((id) => {
            const sq = THEME_SQUARE[id]
            const selected = settings.theme === id
            const rainbowBg = id === 'custom' ? 'conic-gradient(#4285F4, #EA4335, #FBBC05, #34A853, #4285F4)' : sq.bg
            return (
              <div key={id} style={{ flex: 1 }}>
                <button
                  onClick={() => updateSettings({ theme: id })}
                  style={{
                    width: '100%',
                    aspectRatio: '1',
                    borderRadius: 14,
                    background: rainbowBg,
                    border: selected ? '2.5px solid #0B57D0' : '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                    fontSize: 24,
                    fontWeight: 600,
                    color: sq.letter,
                  }}
                >
                  <span
                    style={
                      sq.letterGradient
                        ? { background: 'conic-gradient(#4285F4, #EA4335, #FBBC05, #34A853, #4285F4)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }
                        : undefined
                    }
                  >
                    A
                  </span>
                  {selected && (
                    <span
                      style={{
                        position: 'absolute',
                        bottom: 6,
                        right: 6,
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        background: '#0B57D0',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Check size={13} strokeWidth={3} />
                    </span>
                  )}
                </button>
                <p className="t-small" style={{ textAlign: 'center', color: 'var(--text2)', marginTop: 6 }}>{THEMES[id].label}</p>
              </div>
            )
          })}
        </div>

        {/* hue slider (custom only) */}
        {settings.theme === 'custom' && (
          <div className="card" style={{ background: 'var(--surface-high)', padding: 16, marginTop: 14 }}>
            <p className="t-label" style={{ color: 'var(--text2)' }}>色相 {settings.hue}°</p>
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              value={settings.hue}
              onChange={(e) => updateSettings({ hue: Number(e.target.value) })}
              className="glass-range"
              style={{ '--pct': `${(settings.hue / 360) * 100}%`, width: '100%', marginTop: 10 } as React.CSSProperties}
            />
          </div>
        )}

        {/* opacity */}
        <div className="card" style={{ background: 'var(--surface-high)', padding: 16, marginTop: 14 }}>
          <div className="flex items-center justify-between">
            <p className="t-label" style={{ color: 'var(--text)' }}>透明度</p>
            <p className="t-label tabular" style={{ color: 'var(--text3)' }}>{opacityPct}%</p>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={settings.glassOpacity}
            onChange={(e) => updateSettings({ glassOpacity: Number(e.target.value) })}
            className="glass-range"
            style={{ '--pct': `${settings.glassOpacity * 100}%`, width: '100%', marginTop: 10 } as React.CSSProperties}
          />
        </div>

        {/* shortcut management */}
        <div style={{ marginTop: 24 }}>
          <div className="flex items-center justify-between">
            <div>
              <p className="t-card" style={{ color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 6 }}>
                添加快捷方式
                <span className="t-small" style={{ background: '#D3E3FD', color: '#0B57D0', padding: '1px 8px', borderRadius: 9999, fontWeight: 600 }}>新</span>
              </p>
              <p className="t-label" style={{ color: 'var(--text3)' }}>把常用功能放到首页快捷胶囊</p>
            </div>
            <button
              onClick={addCapsule}
              style={{ width: 48, height: 48, borderRadius: 14, border: '1.5px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)', flexShrink: 0 }}
            >
              <Plus size={22} strokeWidth={1.75} />
            </button>
          </div>
          <div className="flex flex-col gap-2" style={{ marginTop: 12 }}>
            {settings.quickCapsules.map((c, i) => (
              <div key={c.id} className="task-card" style={{ padding: '10px 14px' }}>
                <span className="t-label" style={{ color: 'var(--text3)', width: 40 }}>槽 {i + 1}</span>
                <input
                  className="chip flex-1"
                  value={c.name}
                  onChange={(e) => updateSettings({ quickCapsules: settings.quickCapsules.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)) })}
                  style={{ color: 'var(--text)', height: 38 }}
                />
                <select
                  className="chip"
                  value={c.target}
                  onChange={(e) => updateSettings({ quickCapsules: settings.quickCapsules.map((x) => (x.id === c.id ? { ...x, target: e.target.value } : x)) })}
                  style={{ color: 'var(--text)', height: 38 }}
                >
                  {Object.entries(TARGET_NAMES).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                <button
                  className="t-body"
                  style={{ color: 'var(--text3)' }}
                  onClick={() => updateSettings({ quickCapsules: settings.quickCapsules.filter((x) => x.id !== c.id) })}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* save */}
        <button
          className="t-card"
          onClick={onBack}
          style={{ width: '100%', height: 48, borderRadius: 24, background: '#0B57D0', color: '#fff', fontWeight: 600, marginTop: 28, fontSize: 'var(--fs-body)' }}
        >
          保存外观
        </button>
      </div>
    </div>
  )
}
