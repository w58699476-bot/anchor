import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type {
  DayOverride,
  DiaryEntry,
  DockItem,
  Encouragement,
  FireEvent,
  HabitCard,
  Memo,
  MonitoredApp,
  NativeStatus,
  Quote,
  ScheduledHabit,
  ScheduleSlot,
  Settings,
  Task,
  Track,
  TrackId,
  UsageLog,
  WishItem,
} from './types'
import {
  BOREDOM_ACTIONS,
  DEFAULT_SETTINGS,
  DEFAULT_STUDY_APPS,
  DEFAULT_TRACKS,
  QUOTE_LIBRARY,
  STORY_LIBRARY,
  VALLEY_STORIES,
  WISH_PRESETS,
} from './data'
import { isTaskDoneToday } from './pages/shared'
import { vibrate, scheduleReminder, cancelReminder } from './nativeMonitor'

const STORAGE_KEY = 'anchor.state.v1'

export function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

// 短震反馈：任务完成/习惯打卡/愿望兑换时触发（原生走系统 Vibrator，非原生兜底 navigator.vibrate）
function haptic(): void {
  vibrate()
}

function getFireTarget(kind: 'coins' | 'growth'): { x: number; y: number } {
  const el = typeof document !== 'undefined' ? (document.querySelector(`[data-fire-target="${kind}"]`) as HTMLElement | null) : null
  if (el) {
    const r = el.getBoundingClientRect()
    window.setTimeout(() => el.classList.add('pulse-hit'), 850)
    window.setTimeout(() => el.classList.remove('pulse-hit'), 1500)
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
}

export function dayStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// 有效限额（分钟）：基础限额 + 累计奖励加时（不再按天清零，跨天保留）
export function effectiveLimitMinutes(a: MonitoredApp, today: string = dayStr(new Date())): number {
  return a.dailyLimitMinutes + (a.bonusMinutes || 0)
}
function daysFromNow(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return dayStr(d)
}

function withCheckin(list: string[], today: string): string[] {
  return list.includes(today) ? list : [...list, today]
}

// 向下兼容：旧版 weekdays 数组数据没有 dayTimes，迁移时补齐
function migrateTask(t: Task): Task {
  return {
    ...t,
    weekdays: Array.isArray(t.weekdays) ? t.weekdays : [],
    dayTimes: t.dayTimes && typeof t.dayTimes === 'object' ? t.dayTimes : {},
    execTime: typeof t.execTime === 'string' ? t.execTime : '',
    deadline: typeof t.deadline === 'string' ? t.deadline : '',
  }
}

// 自定义主题色：根据色相计算安全的 ink（保证浅色模式下高对比度）
function inkForHue(hue: number): string {
  const s = 0.75
  const l = 0.48
  const c = (1 - Math.abs(2 * l - 1)) * s
  const h = (((hue % 360) + 360) % 360) / 60
  const x = c * (1 - Math.abs((h % 2) - 1))
  let r = 0
  let g = 0
  let b = 0
  if (h < 1) {
    r = c
    g = x
  } else if (h < 2) {
    r = x
    g = c
  } else if (h < 3) {
    g = c
    b = x
  } else if (h < 4) {
    g = x
    b = c
  } else if (h < 5) {
    r = x
    b = c
  } else {
    r = c
    b = x
  }
  const m = l - c / 2
  const lin = (val: number) => (val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4))
  const lum = 0.2126 * lin(r + m) + 0.7152 * lin(g + m) + 0.0722 * lin(b + m)
  return lum > 0.2 ? '#1F1F1F' : '#FFFFFF'
}

interface PersistedState {
  settings: Settings
  tasks: Task[]
  coins: number
  tracks: Record<TrackId, Track>
  memos: Memo[]
  diary: DiaryEntry[]
  wishes: WishItem[]
  savedQuotes: Quote[]
  seenQuoteIds: string[]
  seenStoryIds: string[]
  generatedTitles: string[]
  studyApps: DockItem[]
  studySubjects: { id: string; name: string }[]
  focusMinutes: number
  monitoredApps: MonitoredApp[]
  usageLogs: UsageLog[]
  blockFlags: Record<string, boolean>
  habits: HabitCard[]
  scheduledHabits: ScheduledHabit[]
  dayOverrides: DayOverride[]
  checkinDates: string[]
  dailyQuotePick: { date: string; id: string } | null
  dailyStoryPick: { date: string; id: string } | null
}

function seedTasks(): Task[] {
  const now = Date.now()
  return [
    { id: uid(), title: '背 20 个单词', type: 'periodic', weekdays: [1, 2, 3, 4, 5], parity: 'every', execTime: '08:00', dayTimes: {}, deadline: '', quadrant: 'q2', coins: 10, done: false, doneDays: 0, createdAt: now },
    { id: uid(), title: '精听一篇播客', type: 'periodic', weekdays: [1, 3, 5], parity: 'every', execTime: '20:00', dayTimes: {}, deadline: '', quadrant: 'q2', coins: 15, done: false, doneDays: 0, createdAt: now },
    { id: uid(), title: '整理本周学习笔记', type: 'single', weekdays: [], parity: 'every', execTime: '18:00', dayTimes: {}, deadline: daysFromNow(2), quadrant: 'q1', coins: 20, done: false, doneDays: 0, createdAt: now },
    { id: uid(), title: '存下 50 元', type: 'single', weekdays: [], parity: 'every', execTime: '21:00', dayTimes: {}, deadline: dayStr(new Date()), quadrant: 'q3', coins: 10, done: false, doneDays: 0, createdAt: now },
  ]
}

// 旧版内置占位应用的 ID，加载缓存时过滤移除
const LEGACY_PLACEHOLDER_IDS = ['app-wangzhe', 'app-douyin', 'app-bilibili', 'app-wechat', 'app-xhs']

export interface SupportedBlockApp {
  packageName: string
  name: string
  rules: { feature: string; label: string }[]
}

// 「应用内阻止」独立支持的 4 款软件，不依赖「使用限制」列表
export const SUPPORTED_BLOCK_APPS: SupportedBlockApp[] = [
  { packageName: 'com.ss.android.ugc.aweme', name: '抖音', rules: [{ feature: 'douyin.liveShop', label: '屏蔽直播/商城' }] },
  { packageName: 'tv.danmaku.bili', name: 'B站', rules: [{ feature: 'bilibili.feed', label: '屏蔽首页推荐/热门' }] },
  {
    packageName: 'com.tencent.mm',
    name: '微信',
    rules: [
      { feature: 'wechat.moments', label: '屏蔽朋友圈' },
      { feature: 'wechat.channels', label: '屏蔽视频号' },
    ],
  },
  { packageName: 'com.xingin.xhs', name: '小红书', rules: [{ feature: 'xhs.discover', label: '屏蔽发现流' }] },
]

function defaultPersisted(): PersistedState {
  return {
    settings: { ...DEFAULT_SETTINGS },
    tasks: seedTasks(),
    coins: 0,
    tracks: JSON.parse(JSON.stringify(DEFAULT_TRACKS)),
    memos: [{ id: uid(), text: '从今天开始，把目标拆成最小切片。', at: Date.now() }],
    diary: [
      { id: uid(), text: '复利最难的不是开始，而是第 20 天到第 50 天之间那段看不见回报的日子。', mood: '低谷蓄力', at: Date.now(), kind: 'diary' },
    ],
    wishes: WISH_PRESETS.map((w) => ({ ...w })),
    savedQuotes: [QUOTE_LIBRARY[0]],
    seenQuoteIds: [],
    seenStoryIds: [],
    generatedTitles: [],
    studyApps: JSON.parse(JSON.stringify(DEFAULT_STUDY_APPS)),
    studySubjects: [],
    focusMinutes: 0,
    monitoredApps: [],
    usageLogs: [],
    blockFlags: {},
    habits: [],
    scheduledHabits: [],
    dayOverrides: [],
    checkinDates: [],
    dailyQuotePick: null,
    dailyStoryPick: null,
  }
}

function load(): PersistedState {
  const base = defaultPersisted()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Partial<PersistedState>
    return {
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
      tasks: parsed.tasks ? parsed.tasks.map(migrateTask) : base.tasks,
      coins: parsed.coins ?? base.coins,
      tracks: { ...base.tracks, ...(parsed.tracks ?? {}) },
      memos: parsed.memos ?? base.memos,
      diary: parsed.diary ?? base.diary,
      wishes: parsed.wishes ?? base.wishes,
      savedQuotes: parsed.savedQuotes ?? base.savedQuotes,
      seenQuoteIds: parsed.seenQuoteIds ?? base.seenQuoteIds,
      seenStoryIds: parsed.seenStoryIds ?? base.seenStoryIds,
      generatedTitles: parsed.generatedTitles ?? base.generatedTitles,
      studyApps: parsed.studyApps ?? base.studyApps,
      studySubjects: parsed.studySubjects ?? base.studySubjects,
      focusMinutes: parsed.focusMinutes ?? base.focusMinutes,
      monitoredApps: (parsed.monitoredApps ?? base.monitoredApps).filter((a) => !LEGACY_PLACEHOLDER_IDS.includes(a.id)),
      usageLogs: parsed.usageLogs ?? base.usageLogs,
      blockFlags: parsed.blockFlags ?? base.blockFlags,
      habits: parsed.habits ?? base.habits,
      scheduledHabits: parsed.scheduledHabits ?? base.scheduledHabits,
      dayOverrides: parsed.dayOverrides ?? base.dayOverrides,
      checkinDates: parsed.checkinDates ?? base.checkinDates,
      dailyQuotePick: parsed.dailyQuotePick ?? base.dailyQuotePick,
      dailyStoryPick: parsed.dailyStoryPick ?? base.dailyStoryPick,
    }
  } catch {
    return base
  }
}

interface AppContextValue {
  settings: Settings
  tasks: Task[]
  coins: number
  tracks: Record<TrackId, Track>
  memos: Memo[]
  diary: DiaryEntry[]
  wishes: WishItem[]
  savedQuotes: Quote[]
  seenQuoteIds: string[]
  seenStoryIds: string[]
  generatedTitles: string[]
  studyApps: DockItem[]
  studySubjects: { id: string; name: string }[]
  focusMinutes: number
  monitoredApps: MonitoredApp[]
  usageLogs: UsageLog[]
  blockFlags: Record<string, boolean>
  habits: HabitCard[]
  scheduledHabits: ScheduledHabit[]
  dayOverrides: DayOverride[]
  checkinDates: string[]
  dailyQuotePick: { date: string; id: string } | null
  dailyStoryPick: { date: string; id: string } | null
  fires: FireEvent[]
  encouragement: Encouragement | null
  taskToast: { id: string; title: string } | null
  nativeStatus: NativeStatus
  setNativeStatus: (patch: Partial<NativeStatus>) => void

  updateSettings: (patch: Partial<Settings>) => void
  addTask: (data: Omit<Task, 'id' | 'done' | 'doneDays' | 'lastDoneAt' | 'createdAt'>) => void
  updateTask: (id: string, patch: Partial<Task>) => void
  completeTask: (id: string, from: { x: number; y: number }) => void
  undoTask: (id: string) => void
  removeTask: (id: string) => void

  addStudyApp: (app: DockItem) => void
  removeStudyApp: (id: string) => void
  moveStudyApp: (id: string, dir: number) => void
  addStudySubject: (name: string) => void
  removeStudySubject: (id: string) => void

  checkIn: (trackId: TrackId) => void
  setInvestLevel: (trackId: TrackId, level: number) => void
  markStudied: (trackId: TrackId) => void
  absorbStudy: (trackId: TrackId, minutes: number) => void
  deposit: (trackId: TrackId, amount: number, from: { x: number; y: number }) => void
  saveHarvest: (subject: string, note: string, subjectId?: string) => void

  addMemo: (text: string, images?: string[]) => void
  removeMemo: (id: string) => void
  updateMemo: (id: string, text: string) => void
  addMemoImages: (id: string, urls: string[]) => void
  removeMemoImage: (id: string, index: number) => void
  addDiary: (text: string, mood: string, tags?: string[]) => void
  addNote: (title: string, text: string, tags?: string[]) => void
  updateDiary: (id: string, patch: Partial<DiaryEntry>) => void
  removeDiary: (id: string) => void
  saveQuote: (q: Quote) => void
  removeQuote: (i: number) => void
  nextQuote: () => Quote
  nextStory: () => Quote
  addGeneratedTitle: (title: string) => void
  completeBoredom: (actionId: string, from: { x: number; y: number }) => void
  addWish: (name: string, cost: number) => void
  redeemWish: (id: string) => void
  removeWish: (id: string) => void
  spendCoins: (amount: number) => boolean

  addMonitoredApp: (name: string, packageName: string, dailyLimitMinutes: number, iconUrl?: string) => void
  setLimitEnabled: (id: string, enabled: boolean) => void
  setDailyLimit: (id: string, minutes: number) => void
  extendDailyLimitByPackage: (packageName: string, addedMinutes: number) => void
  grantTodayBonusById: (id: string, addedMinutes: number) => void
  setTiming: (id: string, timing: boolean) => void
  tickTimingApps: () => void
  setBlockFlag: (feature: string, enabled: boolean) => void
  removeMonitoredApp: (id: string) => void
  setAppIconUrl: (id: string, iconUrl: string) => void
  syncNativeUsage: (stats: { packageName: string; seconds: number; buckets?: number[] }[]) => void

  addHabit: (data: Omit<HabitCard, 'id' | 'currentValue' | 'streak' | 'createdAt'>) => HabitCard
  updateHabit: (id: string, patch: Partial<HabitCard>) => void
  addHabitWish: (habitId: string, wish: string) => void
  removeHabitWish: (habitId: string, index: number) => void
  removeHabit: (id: string) => void
  scheduleHabit: (habitId: string, slot: ScheduleSlot, timeTag?: string, weekdays?: number[]) => ScheduledHabit | undefined
  moveScheduledHabit: (scheduleId: string, targetSlot: ScheduleSlot, targetIndex?: number) => void
  updateScheduledTimeTag: (scheduleId: string, timeTag: string) => void
  updateScheduledWeekdays: (scheduleId: string, weekdays: number[]) => void
  removeScheduledHabit: (scheduleId: string) => void
  completeScheduledHabit: (scheduleId: string, mode: 'normal' | 'fallback', from: { x: number; y: number }) => void
  stepScheduledHabit: (scheduleId: string, from: { x: number; y: number }) => void
  undoStepScheduledHabit: (scheduleId: string) => void
  undoScheduledHabit: (scheduleId: string) => void
  rolloverStreaks: () => void

  addDayOverride: (o: Omit<DayOverride, 'id'>) => void
  clearDayOverride: (kind: 'task' | 'habit', refId: string, date: string) => void

  addSeenQuote: (id: string) => void
  addSeenStory: (id: string) => void
  setDailyQuotePick: (id: string) => void
  setDailyStoryPick: (id: string) => void

  pushFire: (f: Omit<FireEvent, 'id'>) => void
  removeFire: (id: string) => void
  showEncouragement: (e: Omit<Encouragement, 'id'>) => void
  clearEncouragement: () => void
  showTaskToast: (id: string, title: string) => void
  clearTaskToast: () => void
  hintToast: { id: string; text: string } | null
  showHint: (text: string) => void
  clearHint: () => void
  rescheduleReminders: () => void
  randomQuote: () => Quote
  randomValley: () => Quote
  resetAll: () => void
  exportJSON: () => void
  importJSON: (file: File) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => load())
  const [fires, setFires] = useState<FireEvent[]>([])
  const [encouragement, setEncouragement] = useState<Encouragement | null>(null)
  const [taskToast, setTaskToast] = useState<{ id: string; title: string } | null>(null)
  const [hintToast, setHintToast] = useState<{ id: string; text: string } | null>(null)
  const [nativeStatus, setNativeStatusState] = useState<NativeStatus>({ connected: false, error: null, syncedCount: 0 })

  const setNativeStatus = useCallback((patch: Partial<NativeStatus>) => setNativeStatusState((s) => ({ ...s, ...patch })), [])

  // 金币实时镜像：spendCoins 在连续循环消费时基于 ref 判断余额，避免闭包读到旧余额超额扣成负数
  const coinsRef = useRef(state.coins)
  useEffect(() => {
    coinsRef.current = state.coins
  }, [state.coins])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* ignore */
    }
  }, [state])

  useEffect(() => {
    const root = document.documentElement
    let resolved = state.settings.theme
    if (resolved === 'system') {
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    }
    root.setAttribute('data-theme', resolved)
    root.style.fontSize = `${state.settings.fontScale * 16}px`
    const v = state.settings.glassOpacity
    root.style.setProperty('--glass-alpha', (1 - v * 0.55).toFixed(3))
    root.style.setProperty('--glass-blur', `${6 + v * 30}px`)

    root.style.removeProperty('--primary')
    root.style.removeProperty('--primary-ink')
    root.style.removeProperty('--ring-glow')
    if (state.settings.theme === 'custom') {
      const hue = state.settings.hue
      root.style.setProperty('--primary', `hsl(${hue}, 75%, 48%)`)
      root.style.setProperty('--primary-ink', inkForHue(hue))
      root.style.setProperty('--ring-glow', `hsla(${hue}, 75%, 48%, 0.4)`)
    }
  }, [state.settings.theme, state.settings.fontScale, state.settings.glassOpacity, state.settings.hue])

  const updateSettings = (patch: Partial<Settings>) =>
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }))

  const addTask = (data: Omit<Task, 'id' | 'done' | 'doneDays' | 'lastDoneAt' | 'createdAt'>) =>
    setState((s) => ({
      ...s,
      tasks: [{ ...data, id: uid(), done: false, doneDays: 0, createdAt: Date.now() }, ...s.tasks],
    }))

  const updateTask = (id: string, patch: Partial<Task>) => {
    const t = state.tasks.find((x) => x.id === id)
    if ('reminder' in patch) {
      if (t?.reminder) cancelReminder(id)
      if (patch.reminder) scheduleReminder({ id, title: (patch.title ?? t?.title) || '任务', at: patch.reminder.at, repeat: patch.reminder.repeat, method: patch.reminder.method })
    }
    setState((s) => ({ ...s, tasks: s.tasks.map((x) => (x.id === id ? { ...x, ...patch } : x)) }))
  }

  const removeTask = (id: string) => {
    const t = state.tasks.find((x) => x.id === id)
    if (t?.reminder) cancelReminder(id)
    setState((s) => ({ ...s, tasks: s.tasks.filter((x) => x.id !== id) }))
  }

  const completeTask = (id: string, from: { x: number; y: number }) => {
    const t = state.tasks.find((x) => x.id === id)
    if (!t || isTaskDoneToday(t, new Date())) return
    setState((s) => {
      const today = dayStr(new Date())
      return {
        ...s,
        tasks: s.tasks.map((x) =>
          x.id === id
            ? x.type === 'periodic'
              ? { ...x, doneDays: x.doneDays + 1, lastDoneAt: Date.now() }
              : { ...x, done: true, doneDays: x.doneDays + 1, lastDoneAt: Date.now() }
            : x,
        ),
        checkinDates: withCheckin(s.checkinDates, today),
      }
    })
    showTaskToast(id, t.title)
    haptic()
    if (t.reminder?.repeat === 'once') cancelReminder(id)
  }

  const undoTask = (id: string) => {
    const t = state.tasks.find((x) => x.id === id)
    if (!t || !isTaskDoneToday(t, new Date())) return
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((x) =>
        x.id === id
          ? x.type === 'periodic'
            ? { ...x, doneDays: Math.max(0, x.doneDays - 1), lastDoneAt: undefined }
            : { ...x, done: false, doneDays: Math.max(0, x.doneDays - 1), lastDoneAt: undefined }
          : x,
      ),
    }))
  }

  const addStudyApp = (app: DockItem) =>
    setState((s) => {
      const dup = app.packageName
        ? s.studyApps.some((a) => a.packageName === app.packageName)
        : s.studyApps.some((a) => a.url === app.url)
      if (dup) return s
      return { ...s, studyApps: [...s.studyApps, app] }
    })

  const removeStudyApp = (id: string) =>
    setState((s) => ({ ...s, studyApps: s.studyApps.filter((a) => a.id !== id) }))

  const moveStudyApp = (id: string, dir: number) =>
    setState((s) => {
      const arr = [...s.studyApps]
      const i = arr.findIndex((a) => a.id === id)
      const j = i + dir
      if (i < 0 || j < 0 || j >= arr.length) return s
      const [x] = arr.splice(i, 1)
      arr.splice(j, 0, x)
      return { ...s, studyApps: arr }
    })

  const addStudySubject = (name: string) => {
    if (!name.trim()) return
    setState((s) => ({ ...s, studySubjects: [...s.studySubjects, { id: uid(), name: name.trim() }] }))
  }

  const removeStudySubject = (id: string) =>
    setState((s) => ({ ...s, studySubjects: s.studySubjects.filter((c) => c.id !== id) }))

  const checkIn = (trackId: TrackId) => {
    setState((s) => {
      const t = s.tracks[trackId]
      const increment = t.investLevel * 1.2
      const progress = Math.min(100, t.progress + increment)
      return {
        ...s,
        tracks: {
          ...s.tracks,
          [trackId]: {
            ...t,
            progress,
            daysToTipping: Math.max(0, Math.round((100 - progress) / (t.investLevel * 1.2))),
            stage: t.stage + 1,
            streak: t.streak + 1,
            checkedDays: Math.min(90, t.checkedDays + 1),
            lastStudiedAt: Date.now(),
          },
        },
      }
    })
    const pool = [...QUOTE_LIBRARY, ...VALLEY_STORIES]
    const q = pool[Math.floor(Math.random() * pool.length)]
    showEncouragement({ text: q.text, source: q.source, kind: 'quote' })
  }

  const setInvestLevel = (trackId: TrackId, level: number) =>
    setState((s) => ({ ...s, tracks: { ...s.tracks, [trackId]: { ...s.tracks[trackId], investLevel: level } } }))

  const markStudied = (trackId: TrackId) =>
    setState((s) => ({ ...s, tracks: { ...s.tracks, [trackId]: { ...s.tracks[trackId], lastStudiedAt: Date.now() } } }))

  const absorbStudy = (trackId: TrackId, minutes: number) => {
    const m = Math.max(0, Math.round(minutes))
    if (m < 1) {
      markStudied(trackId)
      return
    }
    setState((s) => {
      const t = s.tracks[trackId]
      const boost = Math.min(100, t.progress + m / 10)
      return {
        ...s,
        focusMinutes: s.focusMinutes + m,
        tracks: {
          ...s.tracks,
          [trackId]: {
            ...t,
            progress: boost,
            stage: t.stage + 1,
            checkedDays: Math.min(90, t.checkedDays + 1),
            daysToTipping: Math.max(0, Math.round((100 - boost) / (t.investLevel * 1.2))),
            lastStudiedAt: Date.now(),
          },
        },
      }
    })
    showEncouragement({ text: `已吸收 ${m} 分钟专注，火苗汇入复利曲线。`, source: '深度专注', kind: 'quote' })
  }

  const deposit = (trackId: TrackId, amount: number, from: { x: number; y: number }) => {
    const a = Math.max(1, Math.round(amount))
    setState((s) => {
      const t = s.tracks[trackId]
      const progress = Math.min(100, t.progress + a * 0.5)
      return {
        ...s,
        coins: s.coins + Math.round(a * 0.2),
        tracks: {
          ...s.tracks,
          [trackId]: {
            ...t,
            progress,
            stage: t.stage + 1,
            checkedDays: Math.min(90, t.checkedDays + 1),
            daysToTipping: Math.max(0, Math.round((100 - progress) / (t.investLevel * 1.2))),
            lastStudiedAt: Date.now(),
          },
        },
      }
    })
    showEncouragement({ text: `已存下 ¥${a}，能量液面正在上升。`, source: '理财 · 储蓄', kind: 'quote' })
  }

  const saveHarvest = (subject: string, note: string, subjectId?: string) => {
    if (!note.trim()) return
    const text = note.trim()
    setState((s) => ({
      ...s,
      memos: [{ id: uid(), text: `【${subject}】${text}`, at: Date.now(), subjectId }, ...s.memos],
      diary: [{ id: uid(), text, mood: subject, at: Date.now(), subjectId }, ...s.diary],
    }))
    showEncouragement({ text: '收获已沉淀进速记。', source: '知识留存', kind: 'echo' })
  }

  const addMemo = (text: string, images: string[] = []) => {
    if (!text.trim() && images.length === 0) return
    setState((s) => ({ ...s, memos: [{ id: uid(), text: text.trim(), at: Date.now(), images }, ...s.memos] }))
  }
  const removeMemo = (id: string) => setState((s) => ({ ...s, memos: s.memos.filter((m) => m.id !== id) }))
  const updateMemo = (id: string, text: string) => setState((s) => ({ ...s, memos: s.memos.map((m) => (m.id === id ? { ...m, text } : m)) }))
  const addMemoImages = (id: string, urls: string[]) => setState((s) => ({ ...s, memos: s.memos.map((m) => (m.id === id ? { ...m, images: [...(m.images || []), ...urls] } : m)) }))
  const removeMemoImage = (id: string, index: number) => setState((s) => ({ ...s, memos: s.memos.map((m) => (m.id === id ? { ...m, images: (m.images || []).filter((_, i) => i !== index) } : m)) }))

  const addDiary = (text: string, mood: string, tags: string[] = []) => {
    if (!text.trim()) return
    setState((s) => ({ ...s, diary: [{ id: uid(), text: text.trim(), mood, at: Date.now(), kind: 'diary', tags }, ...s.diary] }))
  }
  const addNote = (title: string, text: string, tags: string[] = []) => {
    if (!text.trim() && !title.trim()) return
    setState((s) => ({ ...s, diary: [{ id: uid(), text: text.trim(), mood: '', at: Date.now(), kind: 'note', title: title.trim(), tags }, ...s.diary] }))
  }
  const updateDiary = (id: string, patch: Partial<DiaryEntry>) =>
    setState((s) => ({ ...s, diary: s.diary.map((d) => (d.id === id ? { ...d, ...patch } : d)) }))
  const removeDiary = (id: string) => setState((s) => ({ ...s, diary: s.diary.filter((d) => d.id !== id) }))

  const saveQuote = (q: Quote) =>
    setState((s) => (s.savedQuotes.some((x) => x.text.trim() === q.text.trim()) ? s : { ...s, savedQuotes: [q, ...s.savedQuotes] }))

  const removeQuote = (i: number) => setState((s) => ({ ...s, savedQuotes: s.savedQuotes.filter((_, idx) => idx !== i) }))

  const nextQuote = (): Quote => {
    const seen = state.seenQuoteIds
    const unread = QUOTE_LIBRARY.filter((q) => !seen.includes(q.id || q.text))
    const pick = unread.length > 0 ? unread[Math.floor(Math.random() * unread.length)] : QUOTE_LIBRARY[Math.floor(Math.random() * QUOTE_LIBRARY.length)]
    const id = pick.id || pick.text
    const nextSeen = unread.length <= 1 ? [id] : [...seen, id]
    setState((s) => ({ ...s, seenQuoteIds: nextSeen }))
    return pick
  }

  const nextStory = (): Quote => {
    const seen = state.seenStoryIds
    const unread = STORY_LIBRARY.filter((q) => !seen.includes(q.id || q.text))
    const pick = unread.length > 0 ? unread[Math.floor(Math.random() * unread.length)] : STORY_LIBRARY[Math.floor(Math.random() * STORY_LIBRARY.length)]
    const id = pick.id || pick.text
    const nextSeen = unread.length <= 1 ? [id] : [...seen, id]
    setState((s) => ({ ...s, seenStoryIds: nextSeen }))
    return pick
  }

  const addGeneratedTitle = (title: string) => {
    const t = title.trim()
    if (!t) return
    setState((s) => {
      const next = [...s.generatedTitles.filter((x) => x !== t), t]
      return { ...s, generatedTitles: next.slice(-50) }
    })
  }

  const completeBoredom = (actionId: string, from: { x: number; y: number }) => {
    const action = BOREDOM_ACTIONS.find((a) => a.id === actionId)
    if (!action) return
    setState((s) => ({
      ...s,
      coins: s.coins + 5,
      tracks: {
        ...s.tracks,
        [action.track]: {
          ...s.tracks[action.track],
          progress: Math.min(100, s.tracks[action.track].progress + 1.5),
          stage: s.tracks[action.track].stage + 1,
          checkedDays: Math.min(90, s.tracks[action.track].checkedDays + 1),
          lastStudiedAt: Date.now(),
        },
      },
    }))
    pushFire({ from, to: { x: window.innerWidth / 2, y: window.innerHeight / 2 }, color: DEFAULT_TRACKS[action.track].color })
    showEncouragement({ text: `「${action.label}」完成，+5 金币，火苗已汇入复利曲线。`, source: '无聊急救', kind: 'quote' })
  }

  const addWish = (name: string, cost: number) => {
    if (!name.trim()) return
    setState((s) => ({ ...s, wishes: [...s.wishes, { id: uid(), name: name.trim(), cost, redeemed: false }] }))
  }
  const redeemWish = (id: string) => {
    const w = state.wishes.find((x) => x.id === id)
    if (!w || w.redeemed || state.coins < w.cost) return
    setState((s) => ({ ...s, coins: s.coins - w.cost, wishes: s.wishes.map((x) => (x.id === id ? { ...x, redeemed: true } : x)) }))
    haptic()
  }
  const removeWish = (id: string) => setState((s) => ({ ...s, wishes: s.wishes.filter((w) => w.id !== id) }))

  const spendCoins = (amount: number): boolean => {
    if (amount <= 0) return false
    if (coinsRef.current < amount) return false
    coinsRef.current -= amount
    setState((s) => ({ ...s, coins: s.coins - amount }))
    return true
  }

  const addMonitoredApp = (name: string, packageName: string, dailyLimitMinutes: number, iconUrl?: string) => {
    if (!name.trim()) return
    const pkg = packageName.trim()
    const minutes = Math.max(1, Math.round(dailyLimitMinutes) || 30)
    setState((s) => {
      const existing = s.monitoredApps.find((a) => a.packageName === pkg)
      if (existing) {
        return {
          ...s,
          monitoredApps: s.monitoredApps.map((a) =>
            a.packageName === pkg
              ? { ...a, name: name.trim(), dailyLimitMinutes: minutes, iconUrl: iconUrl || a.iconUrl, limitEnabled: true }
              : a,
          ),
        }
      }
      return {
        ...s,
        monitoredApps: [
          ...s.monitoredApps,
          {
            id: uid(),
            name: name.trim(),
            packageName: pkg,
            iconUrl: iconUrl || undefined,
            dailyLimitMinutes: minutes,
            usedSeconds: 0,
            limitEnabled: true,
            timing: false,
          },
        ],
      }
    })
  }

  const setLimitEnabled = (id: string, enabled: boolean) =>
    setState((s) => ({ ...s, monitoredApps: s.monitoredApps.map((a) => (a.id === id ? { ...a, limitEnabled: enabled } : a)) }))

  const setDailyLimit = (id: string, minutes: number) =>
    setState((s) => ({ ...s, monitoredApps: s.monitoredApps.map((a) => (a.id === id ? { ...a, dailyLimitMinutes: Math.max(1, Math.round(minutes)) } : a)) }))

  const extendDailyLimitByPackage = (packageName: string, addedMinutes: number) => {
    const today = dayStr(new Date())
    setState((s) => ({
      ...s,
      monitoredApps: s.monitoredApps.map((a) =>
        a.packageName === packageName
          ? { ...a, bonusDate: today, bonusMinutes: (a.bonusMinutes || 0) + Math.round(addedMinutes) }
          : a,
      ),
    }))
  }

  const grantTodayBonusById = (id: string, addedMinutes: number) => {
    const today = dayStr(new Date())
    setState((s) => ({
      ...s,
      monitoredApps: s.monitoredApps.map((a) =>
        a.id === id
          ? { ...a, bonusDate: today, bonusMinutes: (a.bonusMinutes || 0) + Math.round(addedMinutes) }
          : a,
      ),
    }))
  }

  const setTiming = (id: string, timing: boolean) =>
    setState((s) => ({ ...s, monitoredApps: s.monitoredApps.map((a) => (a.id === id ? { ...a, timing } : a)) }))

  const tickTimingApps = () =>
    setState((s) => {
      let changed = false
      const monitoredApps = s.monitoredApps.map((a) => {
        if (a.timing) {
          changed = true
          return { ...a, usedSeconds: a.usedSeconds + 1 }
        }
        return a
      })
      if (!changed) return s
      return { ...s, monitoredApps }
    })

  const setBlockFlag = (feature: string, enabled: boolean) =>
    setState((s) => ({ ...s, blockFlags: { ...s.blockFlags, [feature]: enabled } }))

  const removeMonitoredApp = (id: string) =>
    setState((s) => ({ ...s, monitoredApps: s.monitoredApps.filter((a) => a.id !== id) }))

  const setAppIconUrl = (id: string, iconUrl: string) =>
    setState((s) => ({ ...s, monitoredApps: s.monitoredApps.map((a) => (a.id === id ? { ...a, iconUrl: iconUrl || undefined } : a)) }))

  const syncNativeUsage = (stats: { packageName: string; seconds: number; buckets?: number[] }[]) =>
    setState((s) => {
      const apps = s.monitoredApps.map((a) => {
        const st = stats.find((x) => x.packageName === a.packageName)
        return { ...a, usedSeconds: st ? st.seconds : 0 }
      })
      let usageLogs = s.usageLogs
      const statsWithBuckets = stats.filter((x) => Array.isArray(x.buckets) && x.buckets.length === 12)
      if (statsWithBuckets.length > 0) {
        const byPackage = new Map<string, number[]>()
        statsWithBuckets.forEach((x) => byPackage.set(x.packageName, x.buckets as number[]))
        const rebuiltIds = new Set<string>()
        const rebuilt: UsageLog[] = []
        apps.forEach((a) => {
          const b = byPackage.get(a.packageName)
          if (!b) return
          rebuiltIds.add(a.id)
          for (let bi = 0; bi < 12; bi++) {
            const sec = b[bi] || 0
            const half = Math.round(sec / 2)
            rebuilt.push({ id: uid(), appId: a.id, hour: bi * 2, seconds: half })
            rebuilt.push({ id: uid(), appId: a.id, hour: bi * 2 + 1, seconds: sec - half })
          }
        })
        if (rebuilt.length) {
          usageLogs = [...s.usageLogs.filter((l) => !rebuiltIds.has(l.appId)), ...rebuilt]
        }
      }
      return { ...s, monitoredApps: apps, usageLogs }
    })

  const addHabit = (data: Omit<HabitCard, 'id' | 'currentValue' | 'streak' | 'createdAt'>): HabitCard => {
    const habit: HabitCard = { ...data, id: uid(), currentValue: 0, streak: 0, createdAt: Date.now() }
    setState((s) => ({ ...s, habits: [...s.habits, habit] }))
    return habit
  }

  const updateHabit = (id: string, patch: Partial<HabitCard>) =>
    setState((s) => ({ ...s, habits: s.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)) }))

  const addHabitWish = (habitId: string, wish: string) => {
    if (!wish.trim()) return
    setState((s) => ({ ...s, habits: s.habits.map((h) => (h.id === habitId ? { ...h, wishes: [...h.wishes, wish.trim()] } : h)) }))
  }

  const removeHabitWish = (habitId: string, index: number) =>
    setState((s) => ({ ...s, habits: s.habits.map((h) => (h.id === habitId ? { ...h, wishes: h.wishes.filter((_, i) => i !== index) } : h)) }))

  const removeHabit = (id: string) =>
    setState((s) => ({
      ...s,
      habits: s.habits.filter((h) => h.id !== id),
      scheduledHabits: s.scheduledHabits.filter((x) => x.habitId !== id),
    }))

  const scheduleHabit = (habitId: string, slot: ScheduleSlot, timeTag?: string, weekdays?: number[]): ScheduledHabit | undefined => {
    const existing = state.scheduledHabits.find((x) => x.habitId === habitId && x.slot === slot)
    if (existing) return existing
    const sch: ScheduledHabit = { id: uid(), habitId, slot, order: state.scheduledHabits.filter((x) => x.slot === slot).length, timeTag, weekdays }
    setState((s) => ({ ...s, scheduledHabits: [...s.scheduledHabits, sch] }))
    return sch
  }

  const moveScheduledHabit = (scheduleId: string, targetSlot: ScheduleSlot, targetIndex?: number) =>
    setState((s) => {
      const arr = s.scheduledHabits.map((x) => ({ ...x }))
      const idx = arr.findIndex((x) => x.id === scheduleId)
      if (idx < 0) return s
      const [moved] = arr.splice(idx, 1)
      moved.slot = targetSlot
      const slotItems = arr.filter((x) => x.slot === targetSlot).sort((a, b) => a.order - b.order)
      const insertAt = targetIndex == null ? slotItems.length : Math.max(0, Math.min(targetIndex, slotItems.length))
      slotItems.splice(insertAt, 0, moved)
      slotItems.forEach((x, i) => { x.order = i })
      const rest = arr.filter((x) => x.slot !== targetSlot)
      return { ...s, scheduledHabits: [...rest, ...slotItems] }
    })

  const updateScheduledTimeTag = (scheduleId: string, timeTag: string) =>
    setState((s) => ({ ...s, scheduledHabits: s.scheduledHabits.map((x) => (x.id === scheduleId ? { ...x, timeTag } : x)) }))

  const updateScheduledWeekdays = (scheduleId: string, weekdays: number[]) =>
    setState((s) => ({ ...s, scheduledHabits: s.scheduledHabits.map((x) => (x.id === scheduleId ? { ...x, weekdays } : x)) }))

  const removeScheduledHabit = (scheduleId: string) =>
    setState((s) => ({ ...s, scheduledHabits: s.scheduledHabits.filter((x) => x.id !== scheduleId) }))

  const addDayOverride = (o: Omit<DayOverride, 'id'>) =>
    setState((s) => ({
      ...s,
      dayOverrides: [...s.dayOverrides.filter((x) => !(x.kind === o.kind && x.refId === o.refId && x.date === o.date)), { ...o, id: uid() }],
    }))

  const clearDayOverride = (kind: 'task' | 'habit', refId: string, date: string) =>
    setState((s) => ({ ...s, dayOverrides: s.dayOverrides.filter((x) => !(x.kind === kind && x.refId === refId && x.date === date)) }))

  const addSeenQuote = (id: string) =>
    setState((s) => ({ ...s, seenQuoteIds: s.seenQuoteIds.includes(id) ? s.seenQuoteIds : [...s.seenQuoteIds, id] }))

  const addSeenStory = (id: string) =>
    setState((s) => ({ ...s, seenStoryIds: s.seenStoryIds.includes(id) ? s.seenStoryIds : [...s.seenStoryIds, id] }))

  const setDailyQuotePick = (id: string) =>
    setState((s) => ({ ...s, dailyQuotePick: { date: dayStr(new Date()), id } }))

  const setDailyStoryPick = (id: string) =>
    setState((s) => ({ ...s, dailyStoryPick: { date: dayStr(new Date()), id } }))

  const completeScheduledHabit = (scheduleId: string, mode: 'normal' | 'fallback', from: { x: number; y: number }) => {
    const today = dayStr(new Date())
    const sch = state.scheduledHabits.find((x) => x.id === scheduleId)
    if (!sch || sch.completedDate === today) return
    const habit = state.habits.find((h) => h.id === sch.habitId)
    if (!habit) return
    const coins = mode === 'normal' ? habit.normalCoins : habit.fallbackCoins
    const value = mode === 'normal' ? habit.normalValue : habit.fallbackValue
    const newValue = habit.currentValue + value
    const streak = habit.lastCompletedDate === today ? habit.streak : habit.streak + 1
    setState((s) => ({
      ...s,
      coins: s.coins + coins,
      habits: s.habits.map((h) => (h.id === habit.id ? { ...h, currentValue: newValue, streak, lastCompletedDate: today } : h)),
      scheduledHabits: s.scheduledHabits.map((x) => (x.id === scheduleId ? { ...x, completedDate: today, completedMode: mode } : x)),
      checkinDates: withCheckin(s.checkinDates, today),
    }))
    pushFire({ from, to: getFireTarget('growth'), color: habit.color })
    const pct = (newValue / Math.max(1, habit.totalTarget)) * 100
    showEncouragement({ text: `+${coins} 金币 · ${habit.name} ${newValue}/${habit.totalTarget} ${habit.unit}（${pct.toFixed(2)}%）`, source: '习惯打卡', kind: 'quote', onUndo: () => undoScheduledHabit(scheduleId) })
    haptic()
  }

  const stepScheduledHabit = (scheduleId: string, from: { x: number; y: number }) => {
    const today = dayStr(new Date())
    const sch = state.scheduledHabits.find((x) => x.id === scheduleId)
    if (!sch || sch.completedDate === today) return
    const habit = state.habits.find((h) => h.id === sch.habitId)
    if (!habit) return
    const step = habit.stepValue || habit.normalValue || 1
    const base = sch.stepDate === today ? (sch.stepProgress || 0) : 0
    const nextStep = base + step
    const done = nextStep >= habit.normalValue
    const nextStreak = done ? (habit.lastCompletedDate === today ? habit.streak : habit.streak + 1) : habit.streak
    setState((s) => ({
      ...s,
      coins: done ? s.coins + habit.normalCoins : s.coins,
      habits: s.habits.map((h) =>
        h.id === habit.id
          ? { ...h, currentValue: h.currentValue + step, streak: done ? nextStreak : h.streak, lastCompletedDate: done ? today : h.lastCompletedDate }
          : h,
      ),
      scheduledHabits: s.scheduledHabits.map((x) =>
        x.id === scheduleId
          ? { ...x, stepProgress: nextStep, stepDate: today, completedDate: done ? today : undefined, completedMode: done ? 'normal' : undefined }
          : x,
      ),
      checkinDates: done ? withCheckin(s.checkinDates, today) : s.checkinDates,
    }))
    pushFire({ from, to: getFireTarget('growth'), color: habit.color })
    if (done) {
      haptic()
      showEncouragement({ text: `已完成「${habit.name}」+${habit.normalCoins} 金币`, source: '习惯打卡', kind: 'quote', onUndo: () => undoScheduledHabit(scheduleId) })
    } else {
      showEncouragement({ text: `「${habit.name}」+${step} ${habit.unit}（${nextStep}/${habit.normalValue}）`, source: '分段打卡', kind: 'quote', onUndo: () => undoStepScheduledHabit(scheduleId) })
    }
  }

  const undoScheduledHabit = (scheduleId: string) => {
    const today = dayStr(new Date())
    const sch = state.scheduledHabits.find((x) => x.id === scheduleId)
    if (!sch || sch.completedDate !== today) return
    const habit = state.habits.find((h) => h.id === sch.habitId)
    if (!habit) return
    const coins = sch.completedMode === 'normal' ? habit.normalCoins : habit.fallbackCoins
    const value = sch.stepProgress && sch.stepProgress > 0 ? sch.stepProgress : (sch.completedMode === 'normal' ? habit.normalValue : habit.fallbackValue)
    const otherDone = state.scheduledHabits.some((x) => x.habitId === habit.id && x.id !== scheduleId && x.completedDate === today)
    const revertStreak = !otherDone && habit.lastCompletedDate === today
    setState((s) => ({
      ...s,
      coins: Math.max(0, s.coins - coins),
      habits: s.habits.map((h) =>
        h.id === habit.id
          ? {
              ...h,
              currentValue: Math.max(0, h.currentValue - value),
              streak: revertStreak ? Math.max(0, h.streak - 1) : h.streak,
              lastCompletedDate: revertStreak ? undefined : h.lastCompletedDate,
            }
          : h,
      ),
      scheduledHabits: s.scheduledHabits.map((x) => (x.id === scheduleId ? { ...x, completedDate: undefined, completedMode: undefined, stepProgress: 0, stepDate: undefined } : x)),
    }))
    showEncouragement({ text: `已回退「${habit.name}」打卡，扣除 ${coins} 金币`, source: '习惯回退', kind: 'quote' })
  }

  const undoStepScheduledHabit = (scheduleId: string) => {
    const today = dayStr(new Date())
    const sch = state.scheduledHabits.find((x) => x.id === scheduleId)
    if (!sch || sch.completedDate === today || sch.stepDate !== today) return
    const habit = state.habits.find((h) => h.id === sch.habitId)
    if (!habit) return
    const prev = sch.stepProgress || 0
    if (prev <= 0) return
    const step = habit.stepValue || habit.normalValue || 1
    const actualSub = Math.min(prev, step)
    const nextStep = prev - actualSub
    setState((s) => ({
      ...s,
      habits: s.habits.map((h) => (h.id === habit.id ? { ...h, currentValue: Math.max(0, h.currentValue - actualSub) } : h)),
      scheduledHabits: s.scheduledHabits.map((x) => (x.id === scheduleId ? { ...x, stepProgress: nextStep, stepDate: nextStep === 0 ? undefined : x.stepDate } : x)),
    }))
  }

  const pushFire = useCallback((f: Omit<FireEvent, 'id'>) => {
    const id = uid()
    setFires((fs) => [...fs, { ...f, id }])
    window.setTimeout(() => setFires((fs) => fs.filter((x) => x.id !== id)), 1600)
  }, [])

  const removeFire = useCallback((id: string) => setFires((fs) => fs.filter((x) => x.id !== id)), [])

  const showEncouragement = useCallback((e: Omit<Encouragement, 'id'>) => setEncouragement({ ...e, id: uid() }), [])

  const clearEncouragement = useCallback(() => setEncouragement(null), [])

  const showTaskToast = useCallback((id: string, title: string) => setTaskToast({ id, title }), [])
  const clearTaskToast = useCallback(() => setTaskToast(null), [])

  const showHint = useCallback((text: string) => setHintToast({ id: uid(), text }), [])
  const clearHint = useCallback(() => setHintToast(null), [])

  const rescheduleReminders = useCallback(() => {
    const now = Date.now()
    state.tasks.forEach((t) => {
      if (!t.reminder) return
      if (t.reminder.repeat !== 'once' || t.reminder.at > now) {
        scheduleReminder({ id: t.id, title: t.title, at: t.reminder.at, repeat: t.reminder.repeat, method: t.reminder.method })
      }
    })
  }, [state.tasks])

  const randomQuote = useCallback(() => QUOTE_LIBRARY[Math.floor(Math.random() * QUOTE_LIBRARY.length)], [])
  const randomValley = useCallback(() => VALLEY_STORIES[Math.floor(Math.random() * VALLEY_STORIES.length)], [])

  // 连胜断签：冷启动/切回前台时检查，仅当上次完成日既非今天也非昨天时归零连胜（静默）
  const rolloverStreaks = useCallback(() => {
    const today = dayStr(new Date())
    const y = new Date()
    y.setDate(y.getDate() - 1)
    const yesterday = dayStr(y)
    setState((s) => {
      let changed = false
      const habits = s.habits.map((h) => {
        if (!h.lastCompletedDate || h.streak <= 0) return h
        if (h.lastCompletedDate !== today && h.lastCompletedDate !== yesterday) {
          changed = true
          return { ...h, streak: 0 }
        }
        return h
      })
      return changed ? { ...s, habits } : s
    })
  }, [])

  const resetAll = () => {
    localStorage.removeItem(STORAGE_KEY)
    setState(defaultPersisted())
    setEncouragement(null)
    setFires([])
  }

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `anchor-backup-${dayStr(new Date())}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const importJSON = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<PersistedState>
        setState((cur) => ({
          ...cur,
          ...parsed,
          settings: { ...cur.settings, ...(parsed.settings ?? {}) },
          tracks: { ...cur.tracks, ...(parsed.tracks ?? {}) },
        }))
      } catch {
        /* ignore */
      }
    }
    reader.readAsText(file)
  }

  const value: AppContextValue = {
    ...state,
    fires,
    encouragement,
    taskToast,
    nativeStatus,
    setNativeStatus,
    updateSettings,
    addTask,
    updateTask,
    completeTask,
    undoTask,
    removeTask,
    addStudyApp,
    removeStudyApp,
    moveStudyApp,
    addStudySubject,
    removeStudySubject,
    checkIn,
    setInvestLevel,
    markStudied,
    absorbStudy,
    deposit,
    saveHarvest,
    addMemo,
    removeMemo,
    updateMemo,
    addMemoImages,
    removeMemoImage,
    addDiary,
    addNote,
    updateDiary,
    removeDiary,
    addWish,
    redeemWish,
    removeWish,
    spendCoins,
    saveQuote,
    removeQuote,
    nextQuote,
    nextStory,
    addGeneratedTitle,
    completeBoredom,
    addMonitoredApp,
    setLimitEnabled,
    setDailyLimit,
    extendDailyLimitByPackage,
    grantTodayBonusById,
    setTiming,
    tickTimingApps,
    setBlockFlag,
    removeMonitoredApp,
    setAppIconUrl,
    syncNativeUsage,
    addHabit,
    updateHabit,
    addHabitWish,
    removeHabitWish,
    removeHabit,
    scheduleHabit,
    moveScheduledHabit,
    updateScheduledTimeTag,
    updateScheduledWeekdays,
    removeScheduledHabit,
    completeScheduledHabit,
    stepScheduledHabit,
    undoStepScheduledHabit,
    undoScheduledHabit,
    pushFire,
    removeFire,
    showEncouragement,
    clearEncouragement,
    showTaskToast,
    clearTaskToast,
    hintToast,
    showHint,
    clearHint,
    rescheduleReminders,
    randomQuote,
    randomValley,
    rolloverStreaks,
    addDayOverride,
    clearDayOverride,
    addSeenQuote,
    addSeenStory,
    setDailyQuotePick,
    setDailyStoryPick,
    resetAll,
    exportJSON,
    importJSON,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
