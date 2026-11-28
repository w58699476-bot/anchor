import type {
  BoredomAction,
  DockItem,
  Quadrant,
  Quote,
  Settings,
  ThemeId,
  Track,
  TrackId,
  WishItem,
} from './types'

/* ---------------- Quadrants（左侧色标） ---------------- */
export const QUADRANTS: Record<Quadrant, { label: string; color: string }> = {
  q1: { label: '高危', color: '#B3261E' },
  q2: { label: '重要', color: '#0B57D0' },
  q3: { label: '常规', color: '#146C2E' },
  q4: { label: '缓冲', color: '#9A6700' },
}

export const QUADRANT_ORDER: Quadrant[] = ['q1', 'q2', 'q3', 'q4']

/* ---------------- Themes ---------------- */
export const THEMES: Record<ThemeId, { label: string; hint: string }> = {
  system: { label: '系统', hint: '跟随系统' },
  light: { label: '浅色', hint: '纯白' },
  dark: { label: '深色', hint: '暗黑' },
  eye: { label: '设备', hint: '舒适绿' },
  custom: { label: '自定义', hint: '色相' },
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  hue: 262,
  glassOpacity: 0.5,
  fontScale: 1,
  wallpaper: '',
  deepseekKey: '',
  quickCapsules: [
    { id: 'qc1', name: '学习区', target: 'study' },
    { id: 'qc2', name: '每日必办', target: 'todos' },
  ],
}

/* ---------------- Compound tracks（复利成长） ---------------- */
export const DEFAULT_TRACKS: Record<TrackId, Track> = {
  english: {
    id: 'english',
    name: '英语 · 复利',
    subtitle: '词汇 / 精听 / 口语',
    color: '#F9AB00',
    glow: 'rgba(249,171,0,0.55)',
    defaultView: 'arc',
    progress: 0,
    stage: 0,
    daysToTipping: 60,
    streak: 0,
    checkedDays: 0,
    investLevel: 1.5,
  },
  professional: {
    id: 'professional',
    name: '专业 / AI · 复利',
    subtitle: '模型 / 工程 / 写作',
    color: '#669DF6',
    glow: 'rgba(102,157,246,0.55)',
    defaultView: 'arc',
    progress: 0,
    stage: 0,
    daysToTipping: 60,
    streak: 0,
    checkedDays: 0,
    investLevel: 1.0,
  },
  finance: {
    id: 'finance',
    name: '理财 / 储蓄 · 复利',
    subtitle: '储蓄 / 记账 / 定投',
    color: '#34A853',
    glow: 'rgba(52,168,83,0.5)',
    defaultView: 'capsule',
    progress: 0,
    stage: 0,
    daysToTipping: 60,
    streak: 0,
    checkedDays: 0,
    investLevel: 1.0,
  },
}

/* ---------------- Mobile app scheme library（学习区） ---------------- */
export const APP_LIBRARY: DockItem[] = [
  { id: 'eudic', name: '欧路词典', url: 'eudic://', glyph: 'book' },
  { id: 'anki', name: 'Anki', url: 'anki://', glyph: 'layers' },
  { id: 'bilibili', name: 'B站', url: 'bilibili://', glyph: 'play' },
  { id: 'weread', name: '微信读书', url: 'weread://', glyph: 'library' },
  { id: 'obsidian', name: 'Obsidian', url: 'obsidian://', glyph: 'brain' },
  { id: 'baicizhan', name: '百词斩', url: 'baicizhan://', glyph: 'scissors' },
  { id: 'shanbay', name: '扇贝单词', url: 'shanbay://', glyph: 'shell' },
  { id: 'quark', name: '夸克', url: 'quark://', glyph: 'atom' },
  { id: 'alipay', name: '支付宝', url: 'alipays://', glyph: 'card' },
  { id: 'feidee', name: '随手记', url: 'feidee://', glyph: 'pen' },
  { id: 'notion', name: 'Notion', url: 'notion://', glyph: 'file' },
]

export const DEFAULT_STUDY_APPS: DockItem[] = [
  { id: 'eudic', name: '欧路词典', url: 'eudic://', glyph: 'book' },
  { id: 'anki', name: 'Anki', url: 'anki://', glyph: 'layers' },
  { id: 'bilibili', name: 'B站', url: 'bilibili://', glyph: 'play' },
  { id: 'weread', name: '微信读书', url: 'weread://', glyph: 'library' },
  { id: 'obsidian', name: 'Obsidian', url: 'obsidian://', glyph: 'brain' },
  { id: 'notion', name: 'Notion', url: 'notion://', glyph: 'file' },
]

/* ---------------- Quick slices（学习最小切片） ---------------- */
export const QUICK_SLICES = ['背 20 词', '精听 1 篇', '读 5 页书', '整理 1 条笔记']

/* ---------------- Mood tags（速记/日记） ---------------- */
export const MOODS = [
  { id: 'flow', label: '心流', color: '#34A853' },
  { id: 'valley', label: '低谷蓄力', color: '#F9AB00' },
  { id: 'inspiration', label: '灵感', color: '#669DF6' },
]

/* ---------------- Quote library ---------------- */
export const QUOTE_LIBRARY: Quote[] = [
  { text: '人们高估一天能做的事，却低估一年能坚持的复利。', source: '《原子习惯》' },
  { text: '你不需要成为天才，你只需要比昨天好一点点。', source: '《原子习惯》' },
  { text: '每一个习惯，都是对你想要成为的那种身份的一次投票。', source: '《原子习惯》' },
  { text: '让新习惯小到你不可能失败。', source: '《福格行为模型》' },
  { text: '失望之谷：进步常常是滞后的，你要先熬过看不见成果的谷底。', source: '《原子习惯》' },
  { text: '庆祝每一次微小的成功，是让习惯生根的肥料。', source: '《福格行为模型》' },
  { text: '不积跬步，无以至千里；不积小流，无以成江海。', source: '《荀子·劝学》' },
  { text: '合抱之木，生于毫末；九层之台，起于累土。', source: '《道德经》' },
  { text: '我们日复一日做的事情，决定了我们是怎样的人。', source: '亚里士多德' },
]

/* ---------------- Boredom rescue（无聊急救） ---------------- */
export const BOREDOM_ACTIONS: BoredomAction[] = [
  { id: 'b1', label: '精听 3 句英文播客', minutes: 5, track: 'english' },
  { id: 'b2', label: '背 10 个新单词', minutes: 5, track: 'english' },
  { id: 'b3', label: '读 1 页技术文档', minutes: 5, track: 'professional' },
  { id: 'b4', label: '整理一条 AI 笔记', minutes: 5, track: 'professional' },
  { id: 'b5', label: '记下今日一笔开销', minutes: 3, track: 'finance' },
  { id: 'b6', label: '给明天存 10 元', minutes: 2, track: 'finance' },
  { id: 'b7', label: '写三行随笔', minutes: 4, track: 'professional' },
  { id: 'b8', label: '做 10 个深呼吸', minutes: 2, track: 'professional' },
]

/* ---------------- Wish shop presets（金币银行） ---------------- */
export const WISH_PRESETS: WishItem[] = [
  { id: 'w1', name: '一杯手冲咖啡', cost: 30, redeemed: false },
  { id: 'w2', name: '一场电影', cost: 60, redeemed: false },
  { id: 'w3', name: '一本新书', cost: 80, redeemed: false },
  { id: 'w4', name: '半天自由日', cost: 120, redeemed: false },
]

/* ---------------- AI fallback ---------------- */
export const VALLEY_STORIES: Quote[] = [
  { text: '失望之谷：你此刻的努力正在悄悄累积，只是曲线还没开始抬头。别停。', source: '《原子习惯》' },
  { text: '冰在 0°C 之前，看不出任何变化；但温度每升一点，都在为融化蓄能。', source: '复利临界点隐喻' },
  { text: '习惯的果实，总是在你几乎要放弃的那一刻之后才成熟。', source: '《福格行为模型》' },
  { text: '每天进步 1%，一年后你是原来的 37 倍。', source: '复利公式 1.01^365' },
]
