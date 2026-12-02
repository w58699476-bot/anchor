import React from 'react'
import { useApp } from '../store'
import { GrowthCurve } from '../views/GrowthCurve'
import { PageShell } from './shared'

export function GrowthPage({ onBack }: { onBack: () => void }) {
  const { checkinDates } = useApp()

  return (
    <PageShell title="复利成长" onBack={onBack}>
      <div className="flex flex-col gap-4 pt-2">
        {/* 全局复利成长线（主角） */}
        <GrowthCurve checkinDates={checkinDates} />
      </div>
    </PageShell>
  )
}
