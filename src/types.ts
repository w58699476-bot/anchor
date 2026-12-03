export type TrackId = 'english' | 'professional' | 'finance'
export type ViewMode = 'arc' | 'capsule'

export interface Track {
  id: TrackId
  name: string
  subtitle: string
  color: string
  glow: string
  defaultView: ViewMode
  progress: number
  stage: number
  daysToTipping: number
  streak: number
  checkedDays: number
  investLevel: number
  lastStudiedAt?: number
}

export type TaskType = 'single' | 'periodic'
export type WeekParity = 'every' | 'odd' | 'even'
export type Quadrant = 'q1' | 'q2' | 'q3' | 'q4'

export interface TaskReminder {
  at: number // 提醒时间戳（毫秒）
  repeat: 'once' | 'daily' | 'weekly'
  method: 'notification' | 'alarm'
}

export interface Task {
  id: string
  title: string
  type: TaskType
  weekdays: number[] // 0=Sun .. 6=Sat
  parity: WeekParity
  execTime: string // "HH:mm" 统一默认执行时间
  dayTimes: Record<number, string> // 逐日时间表 {星期: "HH:mm"}，缺省继承 execTime
  deadline: string // "YYYY-MM-DD" 截止日期（空 = 无）
  quadrant: Quadrant
  coins: number // 完成奖励金币
  done: boolean
  doneDays: number
  lastDoneAt?: number
  createdAt: number
  color?: string // 任务颜色池 id（空/缺省 = 无色）
  reminder?: TaskReminder
}

export type ThemeId = 'system' | 'light' | 'dark' | 'eye' | 'custom'

export interface QuickCapsule {
  id: string
  name: string
  target: string
}

export interface Settings {
  theme: ThemeId
  hue: number // 自定义主题色相 0-360
  glassOpacity: number
  fontScale: number
  wallpaper: string
  deepseekKey: string
  quickCapsules: QuickCapsule[]
  studyDnd: boolean
}

export interface DockItem {
  id: string
  name: string
  url: string
  glyph: string
  packageName?: string
  icon?: string
}

export interface Quote {
  id?: string
  kind?: 'quote' | 'story'
  title?: string
  text: string
  source: string
  ai?: boolean
}

export interface Memo {
  id: string
  text: string
  at: number
  subjectId?: string
  images?: string[]
}

export interface DiaryEntry {
  id: string
  text: string
  mood: string
  at: number
  subjectId?: string
  kind?: 'diary' | 'note'
  title?: string
  tags?: string[]
}

export interface WishItem {
  id: string
  name: string
  cost: number
  redeemed: boolean
}

export interface BoredomAction {
  id: string
  label: string
  minutes: number
  track: TrackId
}

export interface MonitoredApp {
  id: string
  name: string
  packageName: string
  iconUrl?: string
  dailyLimitMinutes: number
  bonusDate?: string
  bonusMinutes?: number
  usedSeconds: number
  limitEnabled: boolean
  timing: boolean
}

export interface UsageLog {
  id: string
  appId: string
  hour: number // 0-23
  seconds: number
}

export interface FireEvent {
  id: string
  from: { x: number; y: number }
  to: { x: number; y: number }
  color: string
}

export interface Encouragement {
  id: string
  text: string
  source: string
  kind: 'quote' | 'ai' | 'echo'
  onUndo?: () => void
}

export interface NativeStatus {
  connected: boolean
  error: string | null
  syncedCount: number
}

export type ScheduleSlot = 'morning' | 'afternoon' | 'evening'

export type HabitKind = 'normal' | 'quit' | 'quantifiable'

export interface HabitCard {
  id: string
  name: string
  wishes: string[]
  normalAction: string
  fallbackAction: string
  unit: string
  totalTarget: number
  normalValue: number
  fallbackValue: number
  currentValue: number
  normalCoins: number
  fallbackCoins: number
  streak: number
  lastCompletedDate?: string
  color: string
  createdAt: number
  kind?: HabitKind
  stepValue?: number
  anyAmountCounts?: boolean
}

export interface ScheduledHabit {
  id: string
  habitId: string
  slot: ScheduleSlot
  order: number
  timeTag?: string
  weekdays?: number[] // 0=周日..6=周六；缺省或空 = 每天
  completedDate?: string
  completedMode?: 'normal' | 'fallback'
  stepProgress?: number
  stepDate?: string
}

export interface DayOverride {
  id: string
  date: string // 'YYYY-MM-DD'（原日期）
  kind: 'task' | 'habit'
  refId: string // 任务 id 或 ScheduledHabit id
  action: 'skip' | 'move'
  toDate?: string // 'YYYY-MM-DD'（move 时目标日期）
}
