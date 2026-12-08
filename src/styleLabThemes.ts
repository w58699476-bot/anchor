import type React from 'react'

/**
 * 界面风格实验室 · 主题系统
 *
 * 设计约定：
 * 1. 页面结构只有一份（StyleLabPage），主题由两部分组成：
 *    - tokens：颜色 / 字体 / 字阶 / 间距 / 圆角 / 材质 / 动效，全部输出为 --lab-* CSS 变量；
 *    - layout：构图特征（trait），输出为 data-* 属性，由 CSS 按特征而非主题名切换版式。
 * 2. trait 与主题解耦：任何新主题都可以自由组合 hero / search / entries / focus / inspiration / nav / heading，
 *    以后推广到全应用时，只需把同一套 token 名与 trait 名用到其他页面即可。
 */

export type StyleLabVariant = 'apple' | 'google' | 'claude' | 'samsung'

export const STYLE_LAB_VARIANT_ORDER: StyleLabVariant[] = ['apple', 'google', 'claude', 'samsung']

export interface StyleLabLayout {
  /** 页首：ios-large 紧凑大标题 / m3-expressive 胶囊标识 / editorial 编辑纵排 / viewing-area 视觉留白区 */
  hero: 'ios-large' | 'm3-expressive' | 'editorial' | 'viewing-area'
  /** 搜索：recessed 凹陷浅底 / tonal-pill 色调胶囊 / composer 安静撰写框 / elevated-pill 微影胶囊 */
  search: 'recessed' | 'tonal-pill' | 'composer' | 'elevated-pill'
  /** 三入口：widget-tiles 实色圆标磁贴 / expressive-bento 色调拼贴 / editorial-list 目录表单 / unified-dock 合一圆角坞 */
  entries: 'widget-tiles' | 'expressive-bento' | 'editorial-list' | 'unified-dock'
  /** 今日重点：inset-grouped 内缩分组 / segmented-cards M3 分段圆角 / bordered-sheet 细框纸页 / squircle-card 大圆角整块 */
  focus: 'inset-grouped' | 'segmented-cards' | 'bordered-sheet' | 'squircle-card'
  /** 每日灵感：split-cards 分离白卡 / tonal-duo 无框双色调 / artifact-pair 题记与纸页 / unified-card 合一卡片 */
  inspiration: 'split-cards' | 'tonal-duo' | 'artifact-pair' | 'unified-card'
  /** 底部导航：frosted-bar 毛玻璃底栏 / tonal-pill-bar 色调胶囊底栏 / topline-bar 顶线滑标底栏 / floating-capsule 悬浮胶囊坞 */
  nav: 'frosted-bar' | 'tonal-pill-bar' | 'topline-bar' | 'floating-capsule'
  /** 区块标题：group-title 分组标题 / tonal-head 胶囊计数标题 / serif-head 宋体标题 / inset-label 内缩标签 */
  heading: 'group-title' | 'tonal-head' | 'serif-head' | 'inset-label'
  /** 区块顺序（CSS order），可调整阅读层级但不增删信息 */
  order: { search: number; entries: number; focus: number; inspiration: number }
}

export interface StyleLabTokens {
  // 色彩层次：底 → 表面 → 次表面 → 抬升面
  bg: string
  surface: string
  surface2: string
  surface3: string
  navBg: string
  line: string
  lineStrong: string
  text: string
  text2: string
  text3: string
  accent: string
  accentInk: string
  accentSoft: string
  checkFill: string
  checkInk: string
  /** 三入口各自的色调（日程 / 学习区 / 习惯培养） */
  tone1: string
  tone1Soft: string
  tone2: string
  tone2Soft: string
  tone3: string
  tone3Soft: string

  // 字体
  fontSans: string
  fontDisplay: string
  fontTitle: string
  fontQuote: string
  fontNum: string

  // 字阶（字号 / 字重 / 行高 / 字距）
  sizeDisplay: string
  weightDisplay: string
  lhDisplay: string
  trackDisplay: string
  sizeTitle: string
  weightTitle: string
  trackTitle: string
  sizeLabel: string
  weightLabel: string
  sizeBody: string
  weightBody: string
  sizeMeta: string
  sizeCaption: string
  sizeQuote: string
  lhQuote: string
  sizeStoryTitle: string
  /** 全页允许出现的最高字重 */
  weightStrong: string

  // 间距
  pageX: string
  pageTop: string
  pageBottom: string
  sectionGap: string
  stackGap: string
  rowMin: string
  searchH: string

  // 圆角
  rSurface: string
  rControl: string
  rChip: string
  rCheck: string

  // 材质
  shadowSurface: string
  shadowDock: string
  /** 表面上的极淡光泽层（CSS background 图层，'none' 表示无） */
  surfaceSheen: string
  /** 纸纹 / 颗粒噪点（随内容滚动的 background-image，'none' 表示无） */
  grain: string

  // 动效：每套主题有自己的「手感」
  durFast: string
  durBase: string
  durSlow: string
  /** 常规缓动（状态切换） */
  ease: string
  /** 指示器滑动 / 入场缓动（可带轻微回弹） */
  easeSpring: string
  /** 按下时的缩放与透明度 */
  pressScale: string
  pressOpacity: string
  /** 入场位移与错峰间隔 */
  riseDistance: string
  stagger: string
}

export interface StyleLabIconSpec {
  entry: number
  search: number
  nav: number
  check: number
  stroke: number
}

export interface StyleLabTheme {
  id: StyleLabVariant
  label: string
  enName: string
  principle: string
  layout: StyleLabLayout
  tokens: StyleLabTokens
  icon: StyleLabIconSpec
}

const IOS_SANS =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", system-ui, sans-serif'
const SANS =
  '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Noto Sans SC", "Source Han Sans SC", "Microsoft YaHei", system-ui, sans-serif'
const SERIF =
  '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", serif'

/**
 * 生成纸纹 / 颗粒：单色噪点，alpha = 噪声 × k（平均不透明度约 k/2）。
 * 以 background-image 铺在滚动容器上并随内容滚动，像真实纸张而非屏幕蒙层。
 */
function grain(rgb: [number, number, number], k: number): string {
  const [r, g, b] = rgb
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'>` +
    `<filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/>` +
    `<feColorMatrix values='0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${k} 0 0 0 0'/></filter>` +
    `<rect width='100%' height='100%' filter='url(#g)'/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

export const STYLE_LAB_THEMES: Record<StyleLabVariant, StyleLabTheme> = {
  // ─────────────────────────────────────────────────────────────
  // 苹果 iOS：冷灰分组底 · 实色圆标 · 内缩列表 · 毛玻璃底栏
  // ─────────────────────────────────────────────────────────────
  apple: {
    id: 'apple',
    label: '苹果',
    enName: 'iOS',
    principle: '冷灰分组底 · 实色圆标 · 内缩列表 · 毛玻璃底栏',
    layout: {
      hero: 'ios-large',
      search: 'recessed',
      entries: 'widget-tiles',
      focus: 'inset-grouped',
      inspiration: 'split-cards',
      nav: 'frosted-bar',
      heading: 'group-title',
      order: { search: 1, entries: 2, focus: 3, inspiration: 4 },
    },
    tokens: {
      bg: '#F2F2F7',
      surface: '#FFFFFF',
      surface2: '#E5E5EA',
      surface3: 'rgba(118, 118, 128, 0.11)',
      navBg: 'rgba(249, 249, 251, 0.88)',
      line: 'rgba(60, 60, 67, 0.12)',
      lineStrong: '#C7C7CC',
      text: '#1C1C1E',
      text2: '#48484A',
      text3: '#636366',
      accent: '#007AFF',
      accentInk: '#FFFFFF',
      accentSoft: 'rgba(0, 122, 255, 0.11)',
      checkFill: '#007AFF',
      checkInk: '#FFFFFF',
      tone1: '#E53935',
      tone1Soft: '#FF3B30',
      tone2: '#5856D6',
      tone2Soft: '#5856D6',
      tone3: '#EB7B0E',
      tone3Soft: '#FF9500',

      fontSans: IOS_SANS,
      fontDisplay: IOS_SANS,
      fontTitle: IOS_SANS,
      fontQuote: IOS_SANS,
      fontNum: IOS_SANS,

      sizeDisplay: '28px',
      weightDisplay: '600',
      lhDisplay: '1.25',
      trackDisplay: '-0.02em',
      sizeTitle: '17px',
      weightTitle: '600',
      trackTitle: '-0.01em',
      sizeLabel: '14px',
      weightLabel: '600',
      sizeBody: '15px',
      weightBody: '400',
      sizeMeta: '12px',
      sizeCaption: '11px',
      sizeQuote: '16px',
      lhQuote: '1.72',
      sizeStoryTitle: '15.5px',
      weightStrong: '600',

      pageX: '16px',
      pageTop: '14px',
      pageBottom: '26px',
      sectionGap: '22px',
      stackGap: '10px',
      rowMin: '54px',
      searchH: '46px',

      rSurface: '16px',
      rControl: '12px',
      rChip: '9999px',
      rCheck: '9999px',

      shadowSurface: '0 1px 2px rgba(0, 0, 0, 0.04), 0 4px 12px rgba(0, 0, 0, 0.02)',
      shadowDock: 'none',
      surfaceSheen: 'none',
      grain: 'none',

      durFast: '110ms',
      durBase: '220ms',
      durSlow: '380ms',
      ease: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
      easeSpring: 'cubic-bezier(0.32, 0.72, 0, 1)',
      pressScale: '0.97',
      pressOpacity: '0.92',
      riseDistance: '8px',
      stagger: '32ms',
    },
    icon: { entry: 18, search: 17, nav: 21, check: 13, stroke: 1.9 },
  },

  // ─────────────────────────────────────────────────────────────
  // 谷歌 Material 3：鼠尾草色调层 · 无影无框 · 胶囊搜索 · 分段圆角列表
  // ─────────────────────────────────────────────────────────────
  google: {
    id: 'google',
    label: '谷歌',
    enName: 'Material 3',
    principle: '鼠尾草色调层 · 无影无框 · 胶囊搜索 · M3 分段圆角列表',
    layout: {
      hero: 'm3-expressive',
      search: 'tonal-pill',
      entries: 'expressive-bento',
      focus: 'segmented-cards',
      inspiration: 'tonal-duo',
      nav: 'tonal-pill-bar',
      heading: 'tonal-head',
      order: { search: 1, entries: 2, focus: 3, inspiration: 4 },
    },
    tokens: {
      bg: '#F6FAF6',
      surface: '#FFFFFF',
      surface2: '#EBF2EC',
      surface3: '#E2ECE4',
      navBg: '#EDF4EE',
      line: '#D4E0D6',
      lineStrong: '#6F7B73',
      text: '#171D19',
      text2: '#404943',
      text3: '#535D56',
      accent: '#1F6A52',
      accentInk: '#FFFFFF',
      accentSoft: '#C6EBD7',
      checkFill: '#1F6A52',
      checkInk: '#FFFFFF',
      tone1: '#0D4A36',
      tone1Soft: '#D1EFE0',
      tone2: '#234B63',
      tone2Soft: '#D9E8F2',
      tone3: '#6E431E',
      tone3Soft: '#F5E3CE',

      fontSans: SANS,
      fontDisplay: SANS,
      fontTitle: SANS,
      fontQuote: SANS,
      fontNum: SANS,

      sizeDisplay: '26px',
      weightDisplay: '500',
      lhDisplay: '1.3',
      trackDisplay: '-0.01em',
      sizeTitle: '15px',
      weightTitle: '500',
      trackTitle: '0.01em',
      sizeLabel: '15px',
      weightLabel: '500',
      sizeBody: '15px',
      weightBody: '400',
      sizeMeta: '12.5px',
      sizeCaption: '11.5px',
      sizeQuote: '16.5px',
      lhQuote: '1.76',
      sizeStoryTitle: '15.5px',
      weightStrong: '600',

      pageX: '16px',
      pageTop: '16px',
      pageBottom: '26px',
      sectionGap: '24px',
      stackGap: '12px',
      rowMin: '58px',
      searchH: '56px',

      rSurface: '22px',
      rControl: '9999px',
      rChip: '9999px',
      rCheck: '6px',

      shadowSurface: 'none',
      shadowDock: 'none',
      surfaceSheen: 'none',
      grain: 'none',

      durFast: '110ms',
      durBase: '230ms',
      durSlow: '400ms',
      ease: 'cubic-bezier(0.2, 0, 0, 1)',
      easeSpring: 'cubic-bezier(0.34, 1.28, 0.64, 1)',
      pressScale: '0.98',
      pressOpacity: '1',
      riseDistance: '10px',
      stagger: '36ms',
    },
    icon: { entry: 20, search: 18, nav: 21, check: 13, stroke: 1.75 },
  },

  // ─────────────────────────────────────────────────────────────
  // Claude Anthropic：暖雪花石膏底 · 陶土红点睛 · 宋体标题 · 安静编辑卡片
  // ─────────────────────────────────────────────────────────────
  claude: {
    id: 'claude',
    label: 'Claude',
    enName: 'Anthropic',
    principle: '暖雪花石膏底 · 陶土红点睛 · 宋体标题 · 安静编辑卡片',
    layout: {
      hero: 'editorial',
      search: 'composer',
      entries: 'editorial-list',
      focus: 'bordered-sheet',
      inspiration: 'artifact-pair',
      nav: 'topline-bar',
      heading: 'serif-head',
      order: { search: 1, entries: 2, focus: 3, inspiration: 4 },
    },
    tokens: {
      bg: '#F5F4EF',
      surface: '#FFFFFF',
      surface2: '#EFECE3',
      surface3: '#EAE7DD',
      navBg: '#F5F4EF',
      line: '#E5E2D9',
      lineStrong: '#CBC7BA',
      text: '#1F1E1C',
      text2: '#4E4C46',
      text3: '#6B6860',
      accent: '#C96442',
      accentInk: '#FFFFFF',
      accentSoft: 'rgba(201, 100, 66, 0.11)',
      checkFill: '#C96442',
      checkInk: '#FFFFFF',
      tone1: '#C96442',
      tone1Soft: 'rgba(201, 100, 66, 0.11)',
      tone2: '#486856',
      tone2Soft: 'rgba(72, 104, 86, 0.11)',
      tone3: '#A46A28',
      tone3Soft: 'rgba(164, 106, 40, 0.11)',

      fontSans: SANS,
      fontDisplay: SERIF,
      fontTitle: SERIF,
      fontQuote: SERIF,
      fontNum: SANS,

      sizeDisplay: '28px',
      weightDisplay: '400',
      lhDisplay: '1.34',
      trackDisplay: '0.01em',
      sizeTitle: '16.5px',
      weightTitle: '500',
      trackTitle: '0.02em',
      sizeLabel: '15px',
      weightLabel: '500',
      sizeBody: '15px',
      weightBody: '400',
      sizeMeta: '12.5px',
      sizeCaption: '11.5px',
      sizeQuote: '17px',
      lhQuote: '1.82',
      sizeStoryTitle: '16px',
      weightStrong: '500',

      pageX: '20px',
      pageTop: '22px',
      pageBottom: '30px',
      sectionGap: '28px',
      stackGap: '12px',
      rowMin: '56px',
      searchH: '58px',

      rSurface: '16px',
      rControl: '18px',
      rChip: '8px',
      rCheck: '6px',

      shadowSurface: '0 1px 3px rgba(31, 30, 28, 0.04)',
      shadowDock: '0 2px 12px rgba(31, 30, 28, 0.06)',
      surfaceSheen: 'none',
      grain: grain([0.25, 0.22, 0.18], 0.035),

      durFast: '120ms',
      durBase: '240ms',
      durSlow: '420ms',
      ease: 'cubic-bezier(0.22, 1, 0.36, 1)',
      easeSpring: 'cubic-bezier(0.22, 1, 0.36, 1)',
      pressScale: '0.985',
      pressOpacity: '0.88',
      riseDistance: '8px',
      stagger: '38ms',
    },
    icon: { entry: 18, search: 18, nav: 20, check: 13, stroke: 1.55 },
  },

  // ─────────────────────────────────────────────────────────────
  // 三星 One UI：视觉区大留白 · 26px 大圆角整块 · 单手拇指区 · 悬浮胶囊坞
  // ─────────────────────────────────────────────────────────────
  samsung: {
    id: 'samsung',
    label: '三星',
    enName: 'One UI',
    principle: '视觉区大留白 · 26px 大圆角整块 · 单手拇指区 · 悬浮胶囊坞',
    layout: {
      hero: 'viewing-area',
      search: 'elevated-pill',
      entries: 'unified-dock',
      focus: 'squircle-card',
      inspiration: 'unified-card',
      nav: 'floating-capsule',
      heading: 'inset-label',
      order: { search: 1, entries: 2, focus: 3, inspiration: 4 },
    },
    tokens: {
      bg: '#F0F1F5',
      surface: '#FFFFFF',
      surface2: '#E7EAF2',
      surface3: '#FFFFFF',
      navBg: 'transparent',
      line: '#E6E8EF',
      lineStrong: '#C5C9D6',
      text: '#141518',
      text2: '#4A4D56',
      text3: '#60646E',
      accent: '#2F6BFF',
      accentInk: '#FFFFFF',
      accentSoft: '#EBF1FF',
      checkFill: '#2F6BFF',
      checkInk: '#FFFFFF',
      tone1: '#2F6BFF',
      tone1Soft: '#EBF1FF',
      tone2: '#139366',
      tone2Soft: '#E4F5EE',
      tone3: '#E0681E',
      tone3Soft: '#FCEEE4',

      fontSans: SANS,
      fontDisplay: SANS,
      fontTitle: SANS,
      fontQuote: SANS,
      fontNum: SANS,

      sizeDisplay: '30px',
      weightDisplay: '500',
      lhDisplay: '1.26',
      trackDisplay: '-0.02em',
      sizeTitle: '13.5px',
      weightTitle: '600',
      trackTitle: '0.02em',
      sizeLabel: '14px',
      weightLabel: '500',
      sizeBody: '15.5px',
      weightBody: '400',
      sizeMeta: '12px',
      sizeCaption: '11px',
      sizeQuote: '16px',
      lhQuote: '1.74',
      sizeStoryTitle: '15.5px',
      weightStrong: '600',

      pageX: '14px',
      pageTop: '24px',
      pageBottom: '20px',
      sectionGap: '20px',
      stackGap: '10px',
      rowMin: '60px',
      searchH: '52px',

      rSurface: '26px',
      rControl: '26px',
      rChip: '9999px',
      rCheck: '9999px',

      shadowSurface: '0 2px 10px rgba(20, 21, 24, 0.04)',
      shadowDock: '0 8px 28px rgba(20, 21, 24, 0.10), 0 0 0 1px rgba(20, 21, 24, 0.04)',
      surfaceSheen: 'none',
      grain: 'none',

      durFast: '110ms',
      durBase: '220ms',
      durSlow: '380ms',
      ease: 'cubic-bezier(0.25, 1, 0.5, 1)',
      easeSpring: 'cubic-bezier(0.28, 1.24, 0.54, 1)',
      pressScale: '0.965',
      pressOpacity: '1',
      riseDistance: '10px',
      stagger: '32ms',
    },
    icon: { entry: 20, search: 18, nav: 21, check: 13, stroke: 1.8 },
  },
}

const toKebab = (key: string) => key.replace(/[A-Z]|[0-9]+/g, (m) => `-${m.toLowerCase()}`)

/** tokens → --lab-* CSS 变量；layout.order → --lab-order-* */
export function styleLabThemeToCssVars(theme: StyleLabTheme): React.CSSProperties {
  const vars: Record<string, string | number> = {}
  for (const [key, value] of Object.entries(theme.tokens)) {
    vars[`--lab-${toKebab(key)}`] = value
  }
  for (const [key, value] of Object.entries(theme.layout.order)) {
    vars[`--lab-order-${key}`] = value
  }
  return vars as React.CSSProperties
}

/** layout trait → data-* 属性，CSS 按特征切换构图 */
export function styleLabThemeToDataAttrs(theme: StyleLabTheme): Record<string, string> {
  const { hero, search, entries, focus, inspiration, nav, heading } = theme.layout
  return {
    'data-lab-variant': theme.id,
    'data-hero': hero,
    'data-search': search,
    'data-entries': entries,
    'data-focus': focus,
    'data-inspiration': inspiration,
    'data-nav': nav,
    'data-heading': heading,
  }
}
