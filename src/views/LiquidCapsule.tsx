import React from 'react'
import type { Track } from '../types'

const W = 120
const H = 300
const TOP = 24
const BOT = 296
const X = 14
const CW = W - 28
const TIP_Y = 42

const WAVE =
  'M0 3 Q 11.5 -4 23 3 Q 34.5 10 46 3 Q 57.5 -4 69 3 Q 80.5 10 92 3 L 92 8 L 0 8 Z'

export function LiquidCapsule({ track }: { track: Track }) {
  const fillY = BOT - (track.progress / 100) * (BOT - TIP_Y - 6)
  const gradId = `liq-${track.id}`

  return (
    <div className="flex flex-col items-center">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={track.color} stopOpacity="0.95" />
            <stop offset="60%" stopColor={track.color} stopOpacity="0.55" />
            <stop offset="100%" stopColor={track.color} stopOpacity="0.25" />
          </linearGradient>
          <clipPath id={`clip-${track.id}`}>
            <rect x={X} y={TOP} width={CW} height={BOT - TOP} rx={CW / 2} />
          </clipPath>
          <filter id={`laserGlow-${track.id}`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3.5" />
          </filter>
        </defs>

        {/* outer frosted shell */}
        <rect
          x={X}
          y={TOP}
          width={CW}
          height={BOT - TOP}
          rx={CW / 2}
          fill="var(--surface)"
          stroke="var(--border)"
          strokeWidth={1.2}
        />

        {/* liquid */}
        <g clipPath={`url(#clip-${track.id})`}>
          <rect x={X} y={fillY} width={CW} height={BOT - fillY} fill={`url(#${gradId})`} />

          {/* sine wave surface (seamless horizontal loop) */}
          <g transform={`translate(${X} ${fillY})`}>
            <g>
              <animateTransform
                attributeName="transform"
                type="translate"
                from="0 0"
                to={`-${CW} 0`}
                dur="3.2s"
                repeatCount="indefinite"
              />
              <path d={WAVE} fill={track.color} opacity={0.9} />
              <path d={WAVE} fill={track.color} opacity={0.9} transform={`translate(${CW} 0)`} />
            </g>
          </g>
          {/* meniscus highlight */}
          <ellipse cx={W / 2} cy={fillY} rx={CW / 2} ry={5} fill="#ffffff" opacity={0.18} />

          {/* rising micro bubbles */}
          {track.progress > 5 && (
            <g>
              <circle cx={W / 2 - 22} cy={BOT - 10} r={2.2} fill="#ffffff" opacity={0.5}>
                <animate attributeName="cy" from={BOT - 8} to={fillY + 8} dur="2.6s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.5;0.1;0.5" dur="2.6s" repeatCount="indefinite" />
              </circle>
              <circle cx={W / 2 + 14} cy={BOT - 16} r={1.6} fill="#ffffff" opacity={0.4}>
                <animate attributeName="cy" from={BOT - 14} to={fillY + 10} dur="3.4s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.4;0.05;0.4" dur="3.4s" repeatCount="indefinite" />
              </circle>
              <circle cx={W / 2 - 4} cy={BOT - 22} r={1.2} fill="#ffffff" opacity={0.35}>
                <animate attributeName="cy" from={BOT - 20} to={fillY + 12} dur="4.1s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.35;0.05;0.35" dur="4.1s" repeatCount="indefinite" />
              </circle>
            </g>
          )}

          {/* bottom refraction glow */}
          <ellipse cx={W / 2} cy={BOT - 8} rx={CW / 2 - 4} ry={9} fill="#ffffff" opacity={0.10} />
        </g>

        {/* double highlight column (specular lensing) */}
        <path d={`M${X + 7} ${TOP + 18} V${BOT - 22}`} stroke="rgba(255,255,255,0.55)" strokeWidth={3} strokeLinecap="round" opacity={0.6} />
        <path d={`M${X + 13} ${TOP + 26} V${BOT - 30}`} stroke="rgba(255,255,255,0.28)" strokeWidth={2} strokeLinecap="round" opacity={0.45} />

        {/* laser line: tipping point with soft glow */}
        <line
          x1={X - 6}
          y1={TIP_Y}
          x2={W - X + 6}
          y2={TIP_Y}
          stroke={track.color}
          strokeWidth={5}
          opacity={0.45}
          filter={`url(#laserGlow-${track.id})`}
        />
        <line x1={X - 6} y1={TIP_Y} x2={W - X + 6} y2={TIP_Y} stroke={track.color} strokeWidth={1.4} strokeDasharray="5 4" />
        <text x={W / 2} y={TIP_Y - 9} fontSize="0.59375rem" textAnchor="middle" fill={track.color} style={{ fontFamily: 'var(--font-body)' }}>
          0°C 临界点 · 突破线
        </text>
      </svg>

      <p className="text-display mt-2 text-center text-[0.75rem] font-light" style={{ color: 'var(--text-dim)' }}>
        当前蓄能 <span style={{ color: track.color }}>{Math.round(track.progress)}%</span> · 第 {track.stage} 阶 · 预计还需{' '}
        {track.daysToTipping} 天突破
      </p>
    </div>
  )
}
