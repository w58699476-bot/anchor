import React, { useEffect, useState } from 'react'
import { Coins } from 'lucide-react'
import { useApp } from '../store'
import { PageShell } from './shared'

function countdownToMidnight(): string {
  const now = new Date()
  const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0)
  const diff = Math.max(0, mid.getTime() - now.getTime())
  const h = Math.floor(diff / 3600000)
  const m = Math.floor((diff % 3600000) / 60000)
  const s = Math.floor((diff % 60000) / 1000)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function BankPage({ onBack }: { onBack: () => void }) {
  const { coins, wishes, addWish, redeemWish } = useApp()
  const [name, setName] = useState('')
  const [cost, setCost] = useState('50')
  const [countdown, setCountdown] = useState(countdownToMidnight())

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(countdownToMidnight()), 1000)
    return () => window.clearInterval(id)
  }, [])

  return (
    <PageShell title="金币银行" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2">
        <div className="card flex flex-col items-center gap-2 p-8">
          <Coins size={44} strokeWidth={1.75} style={{ color: 'var(--text)' }} />
          <div className="t-brand tabular" style={{ color: 'var(--text)' }}>{coins}</div>
          <p className="t-body" style={{ color: 'var(--text2)' }}>累计金币</p>
        </div>

        <div className="card flex items-center justify-between p-4">
          <span className="t-body" style={{ color: 'var(--text2)' }}>距今日奖励重置</span>
          <span className="t-card tabular" style={{ fontWeight: 700 }}>{countdown}</span>
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="t-h1">愿望商店</h2>
          <div className="flex items-center gap-2">
            <input className="chip flex-1" placeholder="奖励名称" value={name} onChange={(e) => setName(e.target.value)} style={{ color: 'var(--text)' }} />
            <input className="chip" style={{ width: 80 }} placeholder="金币" value={cost} onChange={(e) => setCost(e.target.value.replace(/\D/g, ''))} inputMode="numeric" />
            <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => { addWish(name, Number(cost) || 0); setName('') }}>添加</button>
          </div>
          <div className="flex flex-col gap-2">
            {wishes.map((w) => (
              <div key={w.id} className="task-card">
                <span className="t-body flex-1 min-w-0" style={{ textDecoration: w.redeemed ? 'line-through' : 'none', opacity: w.redeemed ? 0.55 : 1 }}>{w.name}</span>
                <span className="t-label tabular" style={{ color: '#E8A33D', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>{w.cost} <Coins size={14} strokeWidth={1.75} /></span>
                <button
                  className="chip"
                  disabled={w.redeemed || coins < w.cost}
                  style={{ opacity: w.redeemed || coins < w.cost ? 0.4 : 1, background: w.redeemed ? undefined : 'var(--primary)', color: w.redeemed ? undefined : 'var(--primary-ink)' }}
                  onClick={() => redeemWish(w.id)}
                >
                  {w.redeemed ? '已兑换' : '兑换'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageShell>
  )
}
