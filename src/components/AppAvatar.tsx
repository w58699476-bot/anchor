import React from 'react'

export interface AppAvatarSource {
  name: string
  packageName: string
  iconUrl?: string
}

interface BrandDef {
  bg: string
  fg: string
  glyph: string
  match: string[]
}

const BRANDS: BrandDef[] = [
  { bg: '#3B2A17', fg: '#F6C453', glyph: '王', match: ['sgame', '王者', '荣耀', 'tmgp'] },
  { bg: '#111111', fg: '#FFFFFF', glyph: '抖', match: ['aweme', '抖音', 'douyin'] },
  { bg: '#FB7299', fg: '#FFFFFF', glyph: 'B', match: ['bili', '哔哩', 'b站'] },
  { bg: '#FF2442', fg: '#FFFFFF', glyph: '小', match: ['xhs', 'xingin', '小红书'] },
  { bg: '#FF6A00', fg: '#FFFFFF', glyph: '淘', match: ['taobao', '淘宝'] },
  { bg: '#FF6A00', fg: '#FFFFFF', glyph: '1688', match: ['alibaba', '1688'] },
  { bg: '#07C160', fg: '#FFFFFF', glyph: '微', match: ['wechat', '微信', 'mm'] },
  { bg: '#0084FF', fg: '#FFFFFF', glyph: '知', match: ['zhihu', '知乎'] },
  { bg: '#E6162D', fg: '#FFFFFF', glyph: '博', match: ['weibo', '微博', 'sina'] },
  { bg: '#FF5E1F', fg: '#FFFFFF', glyph: '快', match: ['gifshow', '快手', 'kuaishou'] },
  { bg: '#1B2A5E', fg: '#FFD76E', glyph: '原', match: ['yuanshen', '原神', 'mihoyo', 'miyoushe'] },
  { bg: '#2A2A2A', fg: '#F7A800', glyph: '鸡', match: ['pubgm', '和平精英', 'pubg', 'gameforpeace'] },
]

const PASTEL = ['#FCE8E6', '#E8F0FE', '#E6F4EA', '#FEF7E0', '#F3E8FD', '#E0F2FE', '#FCE4EC']

function findBrand(name: string, pkg: string): BrandDef | undefined {
  const n = name.toLowerCase()
  const p = pkg.toLowerCase()
  return BRANDS.find((b) => b.match.some((m) => p.includes(m) || n.includes(m)))
}

function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997
  return h
}

export function AppAvatar({ app, size = 42 }: { app: AppAvatarSource; size?: number }) {
  const radius = Math.max(8, Math.round(size * 0.285))
  const border = '1px solid rgba(0,0,0,0.06)'
  const name = String(app?.name || app?.packageName || '?')
  const pkg = String(app?.packageName || app?.name || '')

  if (app?.iconUrl) {
    return (
      <img
        src={app.iconUrl}
        alt={name}
        style={{ width: size, height: size, borderRadius: radius, border, objectFit: 'cover', flexShrink: 0 }}
      />
    )
  }

  const brand = findBrand(name, pkg)
  const bg = brand ? brand.bg : PASTEL[hash(name) % PASTEL.length]
  const fg = brand ? brand.fg : '#444746'
  const glyph = brand ? brand.glyph : name.slice(0, 1)
  const fontSize = glyph.length > 2 ? Math.round(size * 0.2) : Math.round(size * 0.4)

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: bg,
        border,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        overflow: 'hidden',
      }}
    >
      <span style={{ color: fg, fontSize, fontWeight: 600, lineHeight: 1, whiteSpace: 'nowrap' }}>{glyph}</span>
    </div>
  )
}
