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

export type StyleLabVariant = 'ledger' | 'paper' | 'basalt'

export const STYLE_LAB_VARIANT_ORDER: StyleLabVariant[] = ['ledger', 'paper', 'basalt']

export interface StyleLabLayout {
  /** 页首：masthead 报头横线 / editorial 杂志式大标题 / compact 紧凑 */
  hero: 'masthead' | 'editorial' | 'compact'
  /** 搜索：field 直角输入框 / underline 下划线 / capsule 实体胶囊 */
  search: 'field' | 'underline' | 'capsule'
  /** 三入口：table 三栏表格 / index 目录式列表 / bento 拼贴 */
  entries: 'table' | 'index' | 'bento'
  /** 今日重点：ledger 时间轴表格 / airy 留白列表 / panel 单层面板 */
  focus: 'ledger' | 'airy' | 'panel'
  /** 每日灵感：ruled 线框引文 / epigraph 题记 / tiles 双瓦片 */
  inspiration: 'ruled' | 'epigraph' | 'tiles'
  /** 底部导航：ruled 分栏刻度 / text 纯文字 / dock 悬浮坞 */
  nav: 'ruled' | 'text' | 'dock'
  /** 区块标题：indexed 编号 / serif 宋体 / plain 无装饰 */
  heading: 'indexed' | 'serif' | 'plain'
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
  /** 纸纹 / 颗粒噪点（随内容滚动的 background-image） */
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

const SANS =
  '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Noto Sans SC", "Source Han Sans SC", "Microsoft YaHei", system-ui, sans-serif'
const SERIF =
  '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", serif'
const MONO = '"JetBrains Mono", "SF Mono", ui-monospace, Menlo, Consolas, monospace'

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
  // 刻度 Ledger：全直角、网格秩序、墨线 + 铁锈红信号
  // ─────────────────────────────────────────────────────────────
  ledger: {
    id: 'ledger',
    label: '刻度',
    enName: 'Ledger',
    principle: '全直角网格 · 墨线定结构 · 等宽数字 · 铁锈红只做信号',
    layout: {
      hero: 'masthead',
      search: 'field',
      entries: 'table',
      focus: 'ledger',
      inspiration: 'ruled',
      nav: 'ruled',
      heading: 'indexed',
      order: { search: 1, entries: 2, focus: 3, inspiration: 4 },
    },
    tokens: {
      bg: '#E8E6E0',
      surface: '#F3F1EB',
      surface2: '#DEDBD3',
      surface3: '#F3F1EB',
      navBg: '#F3F1EB',
      line: '#CCC8BE',
      lineStrong: '#1F2022',
      text: '#1F2022',
      text2: '#4C4D50',
      text3: '#63625C',
      accent: '#B4441F',
      accentInk: '#F6F3EC',
      accentSoft: 'rgba(180, 68, 31, 0.10)',
      checkFill: '#1F2022',
      checkInk: '#F3F1EB',
      tone1: '#1F2022',
      tone1Soft: 'transparent',
      tone2: '#1F2022',
      tone2Soft: 'transparent',
      tone3: '#1F2022',
      tone3Soft: 'transparent',

      fontSans: SANS,
      fontDisplay: SANS,
      fontTitle: SANS,
      fontQuote: SANS,
      fontNum: MONO,

      sizeDisplay: '22px',
      weightDisplay: '500',
      lhDisplay: '1.36',
      trackDisplay: '0',
      sizeTitle: '13px',
      weightTitle: '600',
      trackTitle: '0.12em',
      sizeLabel: '15px',
      weightLabel: '600',
      sizeBody: '15px',
      weightBody: '500',
      sizeMeta: '12px',
      sizeCaption: '11px',
      sizeQuote: '16px',
      lhQuote: '1.72',
      sizeStoryTitle: '15px',
      weightStrong: '600',

      pageX: '20px',
      pageTop: '16px',
      pageBottom: '32px',
      sectionGap: '28px',
      stackGap: '12px',
      rowMin: '56px',
      searchH: '52px',

      rSurface: '0px',
      rControl: '0px',
      rChip: '0px',
      rCheck: '0px',

      shadowSurface: 'none',
      shadowDock: 'none',
      surfaceSheen: 'none',
      grain: grain([0.12, 0.12, 0.13], 0.09),

      // 干脆、机械：短时长，无回弹，按下靠底色反转
      durFast: '90ms',
      durBase: '160ms',
      durSlow: '320ms',
      ease: 'cubic-bezier(0.2, 0, 0, 1)',
      easeSpring: 'cubic-bezier(0.2, 0, 0, 1)',
      pressScale: '1',
      pressOpacity: '1',
      riseDistance: '4px',
      stagger: '35ms',
    },
    icon: { entry: 20, search: 18, nav: 20, check: 13, stroke: 1.5 },
  },

  // ─────────────────────────────────────────────────────────────
  // 素笺 Paper：无框、留白、宋体标题、松烟墨绿
  // ─────────────────────────────────────────────────────────────
  paper: {
    id: 'paper',
    label: '素笺',
    enName: 'Paper',
    principle: '不画框只排字 · 宋体做标题 · 大留白分层 · 纯文字导航',
    layout: {
      hero: 'editorial',
      search: 'underline',
      entries: 'index',
      focus: 'airy',
      inspiration: 'epigraph',
      nav: 'text',
      heading: 'serif',
      order: { search: 1, entries: 3, focus: 2, inspiration: 4 },
    },
    tokens: {
      bg: '#F5F2EA',
      surface: 'transparent',
      surface2: '#EDE8DD',
      surface3: '#EDE8DD',
      navBg: '#F5F2EA',
      line: '#DED8CB',
      lineStrong: '#B9B1A1',
      text: '#25231F',
      text2: '#58544C',
      text3: '#6E695F',
      accent: '#3E5C4B',
      accentInk: '#F5F2EA',
      accentSoft: 'rgba(62, 92, 75, 0.08)',
      checkFill: '#3E5C4B',
      checkInk: '#F5F2EA',
      tone1: '#58544C',
      tone1Soft: 'transparent',
      tone2: '#58544C',
      tone2Soft: 'transparent',
      tone3: '#58544C',
      tone3Soft: 'transparent',

      fontSans: SANS,
      fontDisplay: SERIF,
      fontTitle: SERIF,
      fontQuote: SERIF,
      fontNum: '"Iowan Old Style", Georgia, ' + SERIF,

      sizeDisplay: '30px',
      weightDisplay: '400',
      lhDisplay: '1.34',
      trackDisplay: '0.02em',
      sizeTitle: '17px',
      weightTitle: '500',
      trackTitle: '0.04em',
      sizeLabel: '16px',
      weightLabel: '400',
      sizeBody: '16px',
      weightBody: '400',
      sizeMeta: '13px',
      sizeCaption: '12px',
      sizeQuote: '19px',
      lhQuote: '1.82',
      sizeStoryTitle: '17px',
      weightStrong: '500',

      pageX: '28px',
      pageTop: '36px',
      pageBottom: '40px',
      sectionGap: '44px',
      stackGap: '16px',
      rowMin: '60px',
      searchH: '52px',

      rSurface: '0px',
      rControl: '0px',
      rChip: '0px',
      rCheck: '9999px',

      shadowSurface: 'none',
      shadowDock: 'none',
      surfaceSheen: 'none',
      grain: grain([0.2, 0.17, 0.12], 0.13),

      // 舒缓、像翻纸：较长时长，柔和减速，按下靠墨色变淡
      durFast: '140ms',
      durBase: '280ms',
      durSlow: '520ms',
      ease: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
      easeSpring: 'cubic-bezier(0.22, 1, 0.36, 1)',
      pressScale: '1',
      pressOpacity: '0.55',
      riseDistance: '10px',
      stagger: '60ms',
    },
    icon: { entry: 18, search: 18, nav: 18, check: 12, stroke: 1.3 },
  },

  // ─────────────────────────────────────────────────────────────
  // 暮岩 Basalt：暖深色分层、黄铜点睛、拼贴入口、悬浮坞
  // ─────────────────────────────────────────────────────────────
  basalt: {
    id: 'basalt',
    label: '暮岩',
    enName: 'Basalt',
    principle: '暖深色四级表面 · 黄铜点睛 · 拼贴入口 · 悬浮坞导航',
    layout: {
      hero: 'compact',
      search: 'capsule',
      entries: 'bento',
      focus: 'panel',
      inspiration: 'tiles',
      nav: 'dock',
      heading: 'plain',
      order: { search: 1, entries: 2, focus: 3, inspiration: 4 },
    },
    tokens: {
      bg: '#161513',
      surface: '#211F1C',
      surface2: '#2A2723',
      surface3: '#2E2B26',
      navBg: 'transparent',
      line: 'rgba(237, 225, 205, 0.08)',
      lineStrong: 'rgba(237, 225, 205, 0.22)',
      text: '#EEE8DD',
      text2: '#B9B0A2',
      text3: '#91897D',
      accent: '#D4A866',
      accentInk: '#1D1812',
      accentSoft: 'rgba(212, 168, 102, 0.14)',
      checkFill: '#D4A866',
      checkInk: '#1D1812',
      tone1: '#D4A866',
      tone1Soft: 'rgba(212, 168, 102, 0.14)',
      tone2: '#A3B89C',
      tone2Soft: 'rgba(163, 184, 156, 0.14)',
      tone3: '#D69377',
      tone3Soft: 'rgba(214, 147, 119, 0.14)',

      fontSans: SANS,
      fontDisplay: SANS,
      fontTitle: SANS,
      fontQuote: SERIF,
      fontNum: SANS,

      sizeDisplay: '26px',
      weightDisplay: '500',
      lhDisplay: '1.3',
      trackDisplay: '-0.01em',
      sizeTitle: '15px',
      weightTitle: '500',
      trackTitle: '0.02em',
      sizeLabel: '16px',
      weightLabel: '500',
      sizeBody: '15px',
      weightBody: '400',
      sizeMeta: '13px',
      sizeCaption: '12px',
      sizeQuote: '17px',
      lhQuote: '1.78',
      sizeStoryTitle: '16px',
      weightStrong: '600',

      pageX: '16px',
      pageTop: '20px',
      pageBottom: '24px',
      sectionGap: '24px',
      stackGap: '12px',
      rowMin: '56px',
      searchH: '56px',

      rSurface: '20px',
      rControl: '18px',
      rChip: '9999px',
      rCheck: '7px',

      shadowSurface: 'inset 0 1px 0 rgba(255, 244, 226, 0.05), 0 1px 2px rgba(0, 0, 0, 0.35)',
      shadowDock: 'inset 0 1px 0 rgba(255, 244, 226, 0.06), 0 12px 32px rgba(0, 0, 0, 0.5)',
      surfaceSheen: 'linear-gradient(180deg, rgba(255, 244, 226, 0.035) 0%, rgba(255, 244, 226, 0) 55%)',
      grain: grain([1, 0.96, 0.9], 0.05),

      // 实体、有弹性：按下微缩，指示器带轻微回弹
      durFast: '110ms',
      durBase: '220ms',
      durSlow: '420ms',
      ease: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      easeSpring: 'cubic-bezier(0.34, 1.32, 0.64, 1)',
      pressScale: '0.97',
      pressOpacity: '1',
      riseDistance: '12px',
      stagger: '45ms',
    },
    icon: { entry: 20, search: 18, nav: 20, check: 13, stroke: 1.6 },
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
