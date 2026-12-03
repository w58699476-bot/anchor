import React, { useEffect, useState } from 'react'
import { Check, Coins, Gamepad2, ShoppingBag } from 'lucide-react'
import { useApp, effectiveLimitMinutes } from '../store'
import { AppAvatar } from '../components/AppAvatar'
import { useLongPress } from '../useLongPress'
import { LongPressMenu } from '../components/LongPressMenu'
import { BatchBar, useBatchSelect } from '../components/BatchBar'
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

const REDEEM_OPTIONS = [
  { label: '+15 分钟 · 30 金币', minutes: 15, coins: 30 },
  { label: '+30 分钟 · 60 金币', minutes: 30, coins: 60 },
  { label: '+60 分钟 · 120 金币', minutes: 60, coins: 120 },
]

export function BankPage({ onBack }: { onBack: () => void }) {
  const { coins, wishes, addWish, redeemWish, removeWish, monitoredApps, grantTodayBonusById, spendCoins } = useApp()
  const [name, setName] = useState('')
  const [cost, setCost] = useState('50')
  const [countdown, setCountdown] = useState(countdownToMidnight())
  const [tab, setTab] = useState<'shop' | 'fun'>('shop')
  const [menu, setMenu] = useState<null | { id: string; name: string }>(null)
  const lp = useLongPress<{ id: string; name: string }>((w) => setMenu(w))
  const batch = useBatchSelect(wishes.map((w) => w.id))

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(countdownToMidnight()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const funApps = monitoredApps

  return (
    <PageShell title="个人银行" onBack={onBack}>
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

        {/* 双区切换 */}
        <div className="flex items-center rounded-xl p-0.5" style={{ background: 'var(--surface)' }}>
          <button onClick={() => setTab('shop')} className="flex flex-1 items-center justify-center gap-2" style={{ height: 38, borderRadius: 10, background: tab === 'shop' ? 'var(--canvas)' : 'transparent', color: tab === 'shop' ? 'var(--text)' : 'var(--text3)' }}>
            <ShoppingBag size={16} strokeWidth={1.75} /> 购物商店
          </button>
          <button onClick={() => setTab('fun')} className="flex flex-1 items-center justify-center gap-2" style={{ height: 38, borderRadius: 10, background: tab === 'fun' ? 'var(--canvas)' : 'transparent', color: tab === 'fun' ? 'var(--text)' : 'var(--text3)' }}>
            <Gamepad2 size={16} strokeWidth={1.75} /> 娱乐时间
          </button>
        </div>

        {tab === 'shop' ? (
          <div className="flex flex-col gap-3">
            <h2 className="t-h1">愿望商店</h2>
            {batch.active && (
              <BatchBar count={batch.selected.size} allSelected={batch.allSelected} onToggleAll={batch.toggleAll} onDelete={() => { batch.selected.forEach((id) => removeWish(id)); batch.cancel() }} onCancel={batch.cancel} />
            )}
            <div className="flex items-center gap-2">
              <input className="chip flex-1" placeholder="奖励名称" value={name} onChange={(e) => setName(e.target.value)} style={{ color: 'var(--text)' }} />
              <input className="chip" style={{ width: 80 }} placeholder="金币" value={cost} onChange={(e) => setCost(e.target.value.replace(/\D/g, ''))} inputMode="numeric" />
              <button className="chip" style={{ background: 'var(--primary)', color: 'var(--primary-ink)' }} onClick={() => { addWish(name, Number(cost) || 0); setName('') }}>添加</button>
            </div>
            <div className="flex flex-col gap-2">
              {wishes.map((w) => (
                <div key={w.id} className="task-card" style={{ outline: batch.active ? (batch.selected.has(w.id) ? '2px solid var(--primary)' : '1px solid var(--border)') : undefined }} onClick={() => batch.active && batch.toggle(w.id)} onPointerDown={() => !batch.active && lp.start({ id: w.id, name: w.name })} onPointerUp={lp.cancel} onPointerLeave={lp.cancel}>
                  {batch.active && (
                    <span style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid', borderColor: batch.selected.has(w.id) ? 'var(--primary)' : 'var(--border)', background: batch.selected.has(w.id) ? 'var(--primary)' : 'transparent', color: batch.selected.has(w.id) ? 'var(--primary-ink)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {batch.selected.has(w.id) && <Check size={12} strokeWidth={2.5} />}
                    </span>
                  )}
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
        ) : (
          <div className="flex flex-col gap-3">
            <h2 className="t-h1">娱乐时间</h2>
            {funApps.length === 0 ? (
              <div className="card flex flex-col items-center gap-2 p-8" style={{ background: 'var(--surface-high)' }}>
                <Gamepad2 size={26} strokeWidth={1.75} style={{ color: 'var(--text3)' }} />
                <p className="t-body" style={{ color: 'var(--text2)' }}>暂无可兑换的受限制游戏 / 短视频应用。</p>
              </div>
            ) : (
              funApps.map((app) => {
                const usedMin = Math.floor(app.usedSeconds / 60)
                const remainMin = Math.max(0, effectiveLimitMinutes(app) - usedMin)
                return (
                  <div key={app.id} className="card flex flex-col gap-2 p-4">
                    <div className="flex items-center gap-3">
                      <AppAvatar app={app} size={40} />
                      <div className="min-w-0 flex-1">
                        <span className="t-body" style={{ color: 'var(--text)' }}>{app.name}</span>
                        <p className="t-small tabular" style={{ color: 'var(--text3)' }}>今日剩余 {remainMin} 分钟</p>
                      </div>
                    </div>
                    <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
                      {REDEEM_OPTIONS.map((r) => (
                        <button
                          key={r.minutes}
                          className="chip"
                          disabled={coins < r.coins}
                          style={{ flex: '1 1 auto', minWidth: 0, opacity: coins < r.coins ? 0.4 : 1, background: coins >= r.coins ? 'var(--primary)' : 'var(--surface)', color: coins >= r.coins ? 'var(--primary-ink)' : 'var(--text3)', fontSize: 'var(--fs-label)', whiteSpace: 'nowrap' }}
                          onClick={() => { if (spendCoins(r.coins)) grantTodayBonusById(app.id, r.minutes) }}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>

      {menu && (
        <LongPressMenu
          title={menu.name}
          onClose={() => setMenu(null)}
          actions={[{ label: '删除', danger: true, confirm: true, onClick: () => removeWish(menu.id) }, { label: '批量选择', onClick: () => batch.start() }]}
        />
      )}
    </PageShell>
  )
}
