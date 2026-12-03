import type { DockItem, HabitCard, HabitKind, Quote, ScheduleSlot, ScheduledHabit, Task } from './types'
import { QUOTE_LIBRARY, STORY_LIBRARY } from './data'

export async function generateEncouragement(key: string, prompt: string): Promise<string> {
  if (!key) throw new Error('no key')
  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        {
          role: 'system',
          content:
            '你是 AnchorOS 的鼓励引擎。用温暖、克制、书摘/微故事风格的中文短句，鼓励正在坚持复利的人。不超过 60 字，不要客套。',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.85,
      max_tokens: 220,
      stream: false,
    }),
  })
  if (!res.ok) throw new Error(`api error ${res.status}`)
  const data = await res.json()
  const text: string | undefined = data?.choices?.[0]?.message?.content
  return text?.trim() || '继续走，火苗不会辜负你。'
}

/* ---------------- 习惯科学总量测算 ---------------- */

export interface HabitEstimate {
  totalTarget: number
  unit: string
  normalValue: number
  fallbackValue: number
  normalCoins: number
  fallbackCoins: number
  reason: string
}

function extractNumber(text: string): number | null {
  const m = text.match(/(\d+)/)
  return m ? Number(m[1]) : null
}

function pickUnit(text: string): string {
  if (/词|单词|word/i.test(text)) return '词'
  if (/页|阅读|读书|读/.test(text)) return '页'
  if (/健身|训练|运动|俯卧撑|深蹲|组|次/.test(text)) return '次'
  if (/课|节|课程|章节/.test(text)) return '节'
  if (/分钟|小时|min|hour/i.test(text)) return '分钟'
  if (/篇/.test(text)) return '篇'
  return '次'
}

const UNIT_BASE: Record<string, { normal: number; total: number }> = {
  词: { normal: 30, total: 3000 },
  页: { normal: 10, total: 300 },
  次: { normal: 1, total: 60 },
  节: { normal: 1, total: 50 },
  分钟: { normal: 30, total: 3000 },
  篇: { normal: 1, total: 100 },
}

/**
 * 科学总量与比重智能测算：配置 deepseekKey 时调用 DeepSeek 结合明确愿望测算，
 * 离线或未填 Key 时回退内置本地规则。
 */
function localEstimate(params: { name: string; wishes: string[]; normalAction: string; fallbackAction: string; kind?: HabitKind }): HabitEstimate {
  if (params.kind === 'quit') {
    return { totalTarget: 66, unit: '天', normalValue: 1, fallbackValue: 1, normalCoins: 15, fallbackCoins: 3, reason: '戒除类习惯：66 天形成稳固神经回路，单位「天」' }
  }
  if (params.kind === 'normal') {
    return { totalTarget: 60, unit: '次', normalValue: 1, fallbackValue: 1, normalCoins: 15, fallbackCoins: 3, reason: '普通类习惯：60 次形成习惯，单位「次」' }
  }
  const text = [params.name, params.normalAction, params.fallbackAction].join(' ')
  const unit = pickUnit(text)
  const base = UNIT_BASE[unit] ?? { normal: 1, total: 66 }
  const normalValue = extractNumber(params.normalAction) ?? base.normal
  const fallbackValue = extractNumber(params.fallbackAction) ?? Math.max(1, Math.round(normalValue / 10))
  const reason = `本地规则识别为「${unit}」单位，单次正常 ${normalValue} ${unit}，建议科学总量 ${base.total} ${unit}`
  return {
    totalTarget: base.total,
    unit,
    normalValue,
    fallbackValue,
    normalCoins: 15,
    fallbackCoins: 3,
    reason,
  }
}

export async function estimateHabitGoal(
  key: string,
  params: { name: string; wishes: string[]; normalAction: string; fallbackAction: string; kind?: HabitKind },
): Promise<HabitEstimate> {
  const local = localEstimate(params)
  if (!key) return local
  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          {
            role: 'system',
            content:
              '你是习惯科学总量测算器。只输出 JSON，不要多余文字。字段：totalTarget(number)、unit(string)、normalValue(number)、fallbackValue(number)、normalCoins(number)、fallbackCoins(number)。',
          },
          {
            role: 'user',
            content: `习惯名：${params.name}；明确愿望：${params.wishes.join('；')}；量化正常行为：${params.normalAction}；保底行为：${params.fallbackAction}。请给出科学总量与双档激励。`,
          },
        ],
        temperature: 0.2,
        max_tokens: 300,
        stream: false,
      }),
    })
    if (!res.ok) return local
    const data = await res.json()
    const raw: string = data?.choices?.[0]?.message?.content ?? ''
    const m = raw.match(/\{[\s\S]*\}/)
    if (!m) return local
    const obj = JSON.parse(m[0])
    return {
      totalTarget: Number(obj.totalTarget) || local.totalTarget,
      unit: String(obj.unit || local.unit),
      normalValue: Number(obj.normalValue) || local.normalValue,
      fallbackValue: Number(obj.fallbackValue) || local.fallbackValue,
      normalCoins: Number(obj.normalCoins) || local.normalCoins,
      fallbackCoins: Number(obj.fallbackCoins) || local.fallbackCoins,
      reason: 'DeepSeek 结合明确愿望测算',
    }
  } catch {
    return local
  }
}

/* ---------------- 任务智能解析 / 拆解 ---------------- */

export interface ParsedTask {
  title: string
  type: 'single' | 'periodic'
  weekdays: number[]
  parity: 'every' | 'odd' | 'even'
  execTime: string
  dayTimes: Record<number, string>
  deadline: string
  quadrant: 'q1' | 'q2' | 'q3' | 'q4'
  coins: number
}

const WEEKDAY_MAP: Record<string, number> = { 日: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 天: 0 }

function dayOffset(label: string): number {
  if (label === '今天') return 0
  if (label === '明天') return 1
  if (label === '后天') return 2
  return 0
}

function dateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function localParseTasks(text: string): ParsedTask[] {
  const segments = text.split(/[，。；;、]|\s+然后\s+/).map((s) => s.trim()).filter((s) => /[一-龥a-zA-Z0-9]/.test(s))
  if (segments.length === 0) return []
  const today = dateStr(new Date())
  const out: ParsedTask[] = []
  for (const seg of segments) {
    let type: 'single' | 'periodic' = 'single'
    let weekdays: number[] = []
    let parity: 'every' | 'odd' | 'even' = 'every'
    const weekdayMatch = seg.match(/周([一二三四五六日天])/)
    if (/每天|每日/.test(seg)) {
      type = 'periodic'
      weekdays = [0, 1, 2, 3, 4, 5, 6]
    } else if (/每周|每星期/.test(seg)) {
      type = 'periodic'
      weekdays = [1, 2, 3, 4, 5]
    } else if (weekdayMatch) {
      type = 'periodic'
      weekdays = [WEEKDAY_MAP[weekdayMatch[1]]]
    }
    if (seg.includes('单周')) parity = 'odd'
    else if (seg.includes('双周')) parity = 'even'

    let execTime = ''
    const hm = seg.match(/(\d{1,2})[:：](\d{0,2})/)
    if (hm) {
      execTime = `${String(Number(hm[1])).padStart(2, '0')}:${String(Number(hm[2] || '0')).padStart(2, '0')}`
    } else {
      const am = seg.match(/(早上|上午)(\d{1,2})点/)
      const pm = seg.match(/(晚上|下午)(\d{1,2})点/)
      if (am) execTime = `${String(Number(am[2])).padStart(2, '0')}:00`
      else if (pm) {
        let h = Number(pm[2])
        if (pm[1] === '晚上' && h < 12) h += 12
        execTime = `${String(h).padStart(2, '0')}:00`
      }
    }

    let deadline = ''
    const dl = seg.match(/(今天|明天|后天)/)
    if (dl) {
      const d = new Date()
      d.setDate(d.getDate() + dayOffset(dl[1]))
      deadline = dateStr(d)
    }
    // 单次任务缺截止日期时默认今天，保证出现在今日区
    if (type === 'single' && !deadline) deadline = today

    let quadrant: 'q1' | 'q2' | 'q3' | 'q4' = 'q3'
    let coins = 10
    if (/紧急|考试|截止|报告|马上|立刻/.test(seg)) {
      quadrant = 'q1'
      coins = 20
    } else if (/学习|背|读|复习|练习|课程|英语|单词|书|笔记|写作|写/.test(seg)) {
      quadrant = 'q2'
      coins = 15
    }

    const title = seg
      .replace(/每天|每日|每周|每星期|周[一二三四五六日天]|单周|双周/g, '')
      .replace(/(早上|上午|晚上|下午)\d{1,2}点|\d{1,2}[:：]\d{0,2}/g, '')
      .replace(/今天|明天|后天/g, '')
      .replace(/紧急|马上|立刻/g, '')
      .trim()
    if (!title) continue

    out.push({ title, type, weekdays, parity, execTime, dayTimes: {}, deadline, quadrant, coins })
  }
  return out
}

export async function parseOrSplitTasks(key: string, text: string, history?: string): Promise<ParsedTask[]> {
  if (!key) return localParseTasks(text)
  try {
    const now = new Date()
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          {
            role: 'system',
            content:
              '你是任务解析器。只输出纯 JSON 数组（禁止 Markdown 代码块），每个元素字段：title(string)、type("single"|"periodic")、weekdays(number[]，0=周日)、parity("every"|"odd"|"even")、execTime("HH:mm"或"")、dayTimes(object)、deadline("YYYY-MM-DD"或"")、quadrant("q1"|"q2"|"q3"|"q4")、coins(number)。具体任务提取为 1 条；模糊大目标拆解为 2~3 个 15 分钟内可启动的最小切片。',
          },
          {
            role: 'user',
            content: `${history ? `之前对话：${history}\n` : ''}今天是 ${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} 星期${['日', '一', '二', '三', '四', '五', '六'][now.getDay()]}。请解析或拆解：${text}`,
          },
        ],
        temperature: 0.3,
        max_tokens: 1200,
        stream: false,
      }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const raw: string = data?.choices?.[0]?.message?.content ?? ''
    const m = raw.match(/\[[\s\S]*\]/)
    if (!m) throw new Error('no array')
    const arr = JSON.parse(m[0])
    if (!Array.isArray(arr)) throw new Error('not array')
    return arr
      .map((t: any) => {
        const type = t.type === 'periodic' ? ('periodic' as const) : ('single' as const)
        const dl = String(t.deadline || '')
        return {
          title: String(t.title || '').trim(),
          type,
          weekdays: Array.isArray(t.weekdays) ? t.weekdays.map(Number) : [],
          parity: t.parity === 'odd' || t.parity === 'even' ? (t.parity as 'odd' | 'even') : ('every' as const),
          execTime: String(t.execTime || ''),
          dayTimes: t.dayTimes && typeof t.dayTimes === 'object' ? (t.dayTimes as Record<number, string>) : {},
          deadline: dl || (type === 'single' ? dateStr(new Date()) : ''),
          quadrant: (['q1', 'q2', 'q3', 'q4'].includes(t.quadrant) ? t.quadrant : 'q3') as 'q1' | 'q2' | 'q3' | 'q4',
          coins: Number(t.coins) || 10,
        }
      })
      .filter((t: ParsedTask) => t.title)
  } catch {
    return localParseTasks(text)
  }
}

/* ---------------- 定制金句 / 微故事 ---------------- */

export async function generateCustomInspiration(
  key: string,
  params: {
    kind: 'quote' | 'story'
    scene?: string
    customPrompt?: string
    habits?: { name: string; wishes: string[]; streak: number }[]
    excludeTitles?: string[]
  },
): Promise<Quote> {
  const kind = params.kind
  const habitDesc = (params.habits || []).map((h) => `${h.name}（愿望：${h.wishes.join('、')}，连续 ${h.streak} 天）`).join('；')
  const exclude = (params.excludeTitles || []).join('、')
  const system = kind === 'quote'
    ? '你是定制金句生成器。只输出纯 JSON 对象 {"title":"","text":"...","source":"..."}，禁止 Markdown 代码块。金句 25~45 字，深刻克制。'
    : '你是定制励志微故事生成器。只输出纯 JSON 对象 {"title":"...","text":"...","source":"..."}，禁止 Markdown 代码块。故事 150~220 字，取真实人物/科学实验/历史典故，标题 6~12 字。'
  const user = `用户当前习惯与愿望：${habitDesc || '无'}。所选场景：${params.scene || '通用'}。此刻心境：${params.customPrompt || ''}。请避免与这些已出现题材/人物/故事重复：${exclude || '无'}。`
  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        temperature: 0.9,
        max_tokens: 500,
        stream: false,
      }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const raw: string = data?.choices?.[0]?.message?.content ?? ''
    const m = raw.match(/\{[\s\S]*\}/)
    if (!m) throw new Error('no object')
    const obj = JSON.parse(m[0])
    return {
      id: 'ai-' + Date.now(),
      kind: params.kind,
      title: String(obj.title || ''),
      text: String(obj.text || ''),
      source: String(obj.source || 'Anchor AI 定制'),
      ai: true,
    }
  } catch {
    const fallback = kind === 'quote' ? QUOTE_LIBRARY[Math.floor(Math.random() * QUOTE_LIBRARY.length)] : STORY_LIBRARY[Math.floor(Math.random() * STORY_LIBRARY.length)]
    return { ...fallback, id: 'ai-' + Date.now(), ai: true }
  }
}

/* ---------------- AI 指挥口：意图识别与预览草拟 ---------------- */

export type CommandIntent = 'task' | 'habit' | 'schedule' | 'navigate' | 'guard' | 'chat'

export type HabitQuestionField = 'slot' | 'time' | 'weekdays' | 'unit' | 'normalValue' | 'fallbackValue'

export interface HabitQuestion {
  field: HabitQuestionField
  label: string
  hint: string
  options?: { label: string; value: string | number | number[] }[]
}

export interface HabitCommandDraft {
  name: string
  time?: string // "HH:mm"，缺省表示待用户确认
  slot?: ScheduleSlot
  weekdays?: number[] // 0=周日..6=周六（getDay() 口径）
  unit?: string
  normalValue?: number
  fallbackValue?: number
  fallbackAction?: string
  kind?: HabitKind
  stepValue?: number
  anyAmountCounts?: boolean
  totalTarget?: number
  normalCoins?: number
  fallbackCoins?: number
  wishes: string[]
  questions: HabitQuestion[]
}

export interface ScheduleOverride {
  kind: 'task' | 'habit'
  refId: string
  title: string
  date: string // 'YYYY-MM-DD' 原排期日
  action: 'skip' | 'move'
  toDate?: string
}

export type CommandResult =
  | { intent: 'task'; tasks: ParsedTask[]; local?: boolean }
  | { intent: 'schedule'; tasks: ParsedTask[]; local?: boolean; override?: ScheduleOverride }
  | { intent: 'habit'; draft: HabitCommandDraft; local?: boolean }
  | { intent: 'navigate'; target: string; launchPackage?: string }
  | { intent: 'guard'; message: string; target: string }
  | { intent: 'unknown'; message: string }
  | { intent: 'chat'; reply: string; local?: boolean }

const UNIT_ALIASES: Record<string, string> = {
  单词: '词', 词: '词', 页: '页', 次: '次', 分钟: '分钟', 小时: '小时',
  组: '组', 公里: '公里', km: '公里', 篇: '篇', 遍: '遍', 个: '次',
}

const NAV_TARGETS: { keys: string[]; target: string }[] = [
  { keys: ['应用监控', '监控'], target: 'monitor' },
  { keys: ['学习区', '学习'], target: 'study' },
  { keys: ['复利成长', '成长'], target: 'growth' },
  { keys: ['愿望商店', '商店', '银行'], target: 'bank' },
  { keys: ['习惯培养', '培养习惯'], target: 'habits' },
  { keys: ['习惯日程', '日程', '排期'], target: 'schedule' },
  { keys: ['任务清单', '必办', '待办'], target: 'todos' },
  { keys: ['金句', '故事'], target: 'quotes' },
  { keys: ['日记', '随笔'], target: 'diary' },
  { keys: ['备忘录', '速记'], target: 'memos' },
  { keys: ['无聊急救'], target: 'boredom' },
  { keys: ['设置'], target: 'settings' },
]

function matchNavigate(text: string): string | undefined {
  for (const n of NAV_TARGETS) if (n.keys.some((k) => text.includes(k))) return n.target
  return undefined
}

function localClassify(text: string): CommandIntent {
  const t = text.trim()
  // 找功能：打开/进入/前往 + 已知功能
  if (/^(打开|进入|前往|去)/.test(t) && matchNavigate(t)) return 'navigate'
  // 防沉迷改动 → 只能指引（须同时命中防沉迷语境 + 动作词，时长短语不单独触发）
  if (GUARD_CONTEXT.test(t) && GUARD_ACTION.test(t)) return 'guard'
  // 建习惯
  if (/习惯|养成|培养|戒|健身|早睡|冥想|坚持/.test(t)) return 'habit'
  // 每日重复的提醒 → 习惯
  if (/每天|每晚|每早|每周/.test(t) && /提醒|背|做|跑|读|练|写|学|运动/.test(t)) return 'habit'
  // 一次性时间提醒 → 排日程
  if (/提醒|明天|后天|晚上|早上|上午|下午|排/.test(t)) return 'schedule'
  return 'task'
}

const GUARD_CONTEXT = /抖音|王者|B站|bilibili|微博|小红书|淘宝|微信|游戏|视频|应用监控|限额|限制|拦截|屏蔽|冷静|防沉迷/
const GUARD_ACTION = /改|删|关|取消|绕过|解除|调整|设置/

function localHabitDraft(text: string): HabitCommandDraft {
  const t = text.trim()
  const isQuit = /戒|戒烟|戒酒|不刷|不玩|不熬夜/.test(t)

  let time: string | undefined
  let slot: ScheduleSlot | undefined
  const hm = t.match(/(\d{1,2})\s*[:：点]\s*(\d{0,2})/)
  if (hm) {
    let h = Number(hm[1])
    const m = Number(hm[2] || '0')
    if (/晚上|下午/.test(t) && h < 12) h += 12
    time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
    slot = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'
  } else if (/晚上|睡前/.test(t)) slot = 'evening'
  else if (/早上|早晨|上午/.test(t)) slot = 'morning'
  else if (/下午/.test(t)) slot = 'afternoon'

  // 周期（每周哪几天）
  let weekdays: number[] | undefined
  if (/每天|每日|每晚|每早/.test(t)) weekdays = [0, 1, 2, 3, 4, 5, 6]
  else if (/工作日/.test(t)) weekdays = [1, 2, 3, 4, 5]
  else if (/周末/.test(t)) weekdays = [0, 6]

  const qm = isQuit ? null : t.match(/(\d+)\s*个?\s*(单词|词|页|次|分钟|小时|组|公里|km|篇|遍|个)/)
  const unit = isQuit ? '天' : qm ? (UNIT_ALIASES[qm[2]] ?? '次') : undefined
  const normalValue = isQuit ? 1 : qm ? Number(qm[1]) : undefined
  const fallbackValue = isQuit ? 1 : undefined

  let name = t
    .replace(/每天|每日|每晚|每早|每周|每星期|工作日|周末|提醒我|提醒|帮我|创建一个|一个|养成|培养|坚持|新建|添加/g, '')
    .replace(/\d{1,2}\s*[:：点]\s*\d{0,2}/g, '')
    .replace(/\d+\s*个?\s*/g, '')
    .replace(/晚上|早上|早晨|上午|下午|睡前/g, '')
    .trim()
  if (!name) name = t
  return { name, time, slot, weekdays, unit, normalValue, fallbackValue, kind: isQuit ? 'quit' : 'quantifiable', wishes: [], questions: [] }
}

function buildQuestions(d: HabitCommandDraft): HabitQuestion[] {
  const qs: HabitQuestion[] = []
  if (!d.slot) {
    qs.push({ field: 'slot', label: '哪个时段？', hint: '例如：晚上', options: [{ label: '早晨', value: 'morning' }, { label: '下午', value: 'afternoon' }, { label: '晚上', value: 'evening' }] })
  }
  if (!d.time) {
    qs.push({ field: 'time', label: '具体几点提醒你？', hint: '例如：晚上 8 点', options: [{ label: '07:00', value: '07:00' }, { label: '12:30', value: '12:30' }, { label: '20:00', value: '20:00' }, { label: '21:30', value: '21:30' }] })
  }
  if (!d.weekdays) {
    qs.push({ field: 'weekdays', label: '每周哪几天？', hint: '例如：每天 / 工作日 / 周末', options: [{ label: '每天', value: [0, 1, 2, 3, 4, 5, 6] }, { label: '工作日', value: [1, 2, 3, 4, 5] }, { label: '周末', value: [0, 6] }] })
  }
  if (!d.unit) {
    qs.push({ field: 'unit', label: '计量单位是什么？', hint: '例如：词 / 页 / 分钟', options: [{ label: '词', value: '词' }, { label: '页', value: '页' }, { label: '分钟', value: '分钟' }, { label: '次', value: '次' }] })
  }
  if (!d.normalValue || d.normalValue <= 0) {
    qs.push({ field: 'normalValue', label: '每次做多少？', hint: '例如：30 个单词', options: [{ label: '30', value: 30 }, { label: '20', value: 20 }, { label: '10', value: 10 }, { label: '1', value: 1 }] })
  }
  if (!d.fallbackValue || d.fallbackValue <= 0) {
    qs.push({ field: 'fallbackValue', label: '保底水准做多少？', hint: '例如：实在没空时背 5 个也算', options: [{ label: '1', value: 1 }, { label: '5', value: 5 }, { label: '10', value: 10 }] })
  }
  return qs
}

async function deepseekHabitDraft(key: string, text: string, history?: string): Promise<HabitCommandDraft> {
  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        {
          role: 'system',
          content:
            '你是习惯信息提取器。只输出纯 JSON 对象，禁止 Markdown 代码块。字段：name(习惯名,string)、time(提醒时间"HH:mm"，未提及则空字符串)、slot(时段"morning"|"afternoon"|"evening"，未提及则空字符串)、weekdays(number[]，0=周日..6=周六，未提及则空数组)、unit(计量单位，如词/页/分钟/次，未提及则空字符串)、normalValue(每次正常数量,number，未提及则 0)、fallbackValue(保底数量,number，未提及则 0)、kind("normal"|"quit"|"quantifiable"，戒除类如戒烟/不刷短视频为 quit，有明确数量为 quantifiable，否则 normal)、wishes(string[]，明确愿望)。只提取用户明说的信息，缺失字段一律留空/0/[]，绝不编造时间、数量、单位或周期。',
        },
        { role: 'user', content: history ? `之前对话：${history}\n现在这句话：${text}` : text },
      ],
      temperature: 0.2,
      max_tokens: 400,
      stream: false,
    }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  const raw: string = data?.choices?.[0]?.message?.content ?? ''
  const m = raw.match(/\{[\s\S]*\}/)
  if (!m) throw new Error('no object')
  const obj = JSON.parse(m[0])
  return {
    name: String(obj.name || '').trim(),
    time: obj.time ? String(obj.time) : undefined,
    slot: obj.slot === 'morning' || obj.slot === 'afternoon' || obj.slot === 'evening' ? obj.slot : undefined,
    weekdays: Array.isArray(obj.weekdays) ? obj.weekdays.map(Number).filter((n: number) => n >= 0 && n <= 6) : undefined,
    unit: obj.unit ? String(obj.unit) : undefined,
    normalValue: Number(obj.normalValue) > 0 ? Number(obj.normalValue) : undefined,
    fallbackValue: Number(obj.fallbackValue) > 0 ? Number(obj.fallbackValue) : undefined,
    kind: obj.kind === 'normal' || obj.kind === 'quit' || obj.kind === 'quantifiable' ? obj.kind : undefined,
    wishes: Array.isArray(obj.wishes) ? obj.wishes.map(String) : [],
    questions: [],
  }
}

/**
 * AI 指挥口：一句话意图识别。
 * forceIntent 用于用户手动切换意图类型（判错时一键切换，不用重打字）。
 * 无 Key 或网络失败时回退本地规则；解析不了返回 unknown（不编造）。
 */
interface ScheduleContext {
  tasks: Task[]
  habits: HabitCard[]
  scheduledHabits: ScheduledHabit[]
  studyApps: DockItem[]
}

function localStudyLaunch(text: string, apps: DockItem[]): string | undefined {
  const m = text.match(/(?:打开|用|启动)\s*(.+?)\s*(?:学习|背单词|学习用|阅读|看看|来学习)/)
  if (!m) return undefined
  const name = m[1].trim()
  const matches = apps.filter((a) => a.packageName && (a.name.includes(name) || name.includes(a.name)))
  return matches.length === 1 ? matches[0].packageName : undefined
}

function parseDateRef(s: string, now: Date): string | undefined {
  const dl = s.match(/(今天|明天|后天)/)
  if (dl) {
    const off = dl[1] === '今天' ? 0 : dl[1] === '明天' ? 1 : 2
    return dateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() + off))
  }
  const m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`
  return undefined
}

function localScheduleOverride(text: string, ctx: ScheduleContext): ScheduleOverride | null {
  const t = text.trim()
  const isSkip = /跳过|不做|取消|停一天|休息一天/.test(t)
  const isMove = /改到|挪到|移到|调到|换到|改期|延后到|提前到/.test(t)
  if (!isSkip && !isMove) return null

  const now = new Date()
  // 先算日期，便于按日期匹配排期
  let date: string
  let toDate: string | undefined
  if (isMove) {
    const parts = t.split(/改到|挪到|移到|调到|换到|改期到|延后到|提前到/)
    date = parseDateRef(parts[0] || '', now) ?? dateStr(now)
    toDate = parseDateRef(parts[1] || '', now)
    if (!toDate) return null
  } else {
    date = parseDateRef(t, now) ?? dateStr(now)
  }
  const dateWeekday = new Date(date + 'T00:00:00').getDay()

  let kind: 'task' | 'habit' | null = null
  let refId = ''
  let title = ''
  for (const task of ctx.tasks) {
    if (t.includes(task.title)) { kind = 'task'; refId = task.id; title = task.title; break }
  }
  if (!kind) {
    for (const h of ctx.habits) {
      if (!t.includes(h.name)) continue
      // 习惯类 override 的 refId 必须是 ScheduledHabit.id（dayOverrides 以排期 id 为键）
      const schs = ctx.scheduledHabits.filter((s) => s.habitId === h.id)
      if (schs.length === 0) return null
      const picked = schs.find((s) => !s.weekdays || s.weekdays.length === 0 || s.weekdays.includes(dateWeekday)) ?? schs[0]
      kind = 'habit'
      refId = picked.id
      title = h.name
      break
    }
  }
  if (!kind) return null

  return { kind, refId, title, date, action: isMove ? 'move' : 'skip', toDate }
}

export async function parseCommand(key: string, text: string, forceIntent?: 'task' | 'habit' | 'schedule' | 'navigate' | 'guard', context?: ScheduleContext, history?: string): Promise<CommandResult> {
  const t = text.trim()
  // 无意义字符（乱打的符号）直接判 unknown，与在线路径口径一致
  if (!t || !/[一-龥a-zA-Z0-9]/.test(t)) return { intent: 'unknown', message: '没解析出来，请换一种说法' }
  // 「打开 XX 学习」→ 唯一匹配到启动坞 App 时直接启动
  if (context && context.studyApps.length > 0) {
    const launch = localStudyLaunch(t, context.studyApps)
    if (launch) return { intent: 'navigate', target: 'study', launchPackage: launch }
  }
  const intent: CommandIntent = forceIntent ?? localClassify(t)
  const local = !key
  switch (intent) {
    case 'navigate': {
      const target = matchNavigate(t)
      if (target) return { intent: 'navigate', target }
      const chat = await chatReply(key, t, history)
      return { intent: 'chat', ...chat }
    }
    case 'guard':
      return { intent: 'guard', message: '限额、拦截与冷静期属于应用监控的防沉迷设置，我不能直接帮你改，但可以带你过去。', target: 'monitor' }
    case 'habit': {
      const draft = key ? await deepseekHabitDraft(key, t, history).catch(() => null) : null
      const d = draft ?? localHabitDraft(t)
      return { intent: 'habit', draft: { ...d, questions: buildQuestions(d) }, local }
    }
    case 'schedule': {
      const ov = context ? localScheduleOverride(t, context) : null
      if (ov) return { intent: 'schedule', tasks: [], override: ov, local }
      const tasks = await parseOrSplitTasks(key, t, history)
      // 排日程统一按一次性任务预览与落库，periodic 一律转 single
      const singles = tasks.map((task) => ({ ...task, type: 'single' as const, weekdays: [], parity: 'every' as const }))
      if (singles.length) return { intent: 'schedule', tasks: singles, local }
      const chat = await chatReply(key, t, history)
      return { intent: 'chat', ...chat }
    }
    default: {
      const tasks = await parseOrSplitTasks(key, t, history)
      if (tasks.length) return { intent: 'task', tasks, local }
      const chat = await chatReply(key, t, history)
      return { intent: 'chat', ...chat }
    }
  }
}

function localChatReply(): string {
  return '我先记下了。你可以说得更具体一点，比如「明天下午 3 点提醒我开会」，我就能直接帮你安排。'
}

/** 纯聊天/问答：先像人一样回应，不强行出任务卡 */
export async function chatReply(key: string, text: string, history?: string): Promise<{ reply: string; local: boolean }> {
  if (!key) return { reply: localChatReply(), local: true }
  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: '你是 Anchor 的习惯与效率助理，用简短自然的中文回应。能落地成任务/习惯/日程的，说明你会怎么做；否则就正常聊天、给建议，或追问缺失的信息。绝不编造结果。' },
          { role: 'user', content: history ? `之前对话：${history}\n现在这句话：${text}` : text },
        ],
        temperature: 0.6,
        max_tokens: 300,
        stream: false,
      }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const reply = String(data?.choices?.[0]?.message?.content ?? '').trim()
    return reply ? { reply, local: false } : { reply: localChatReply(), local: true }
  } catch {
    return { reply: localChatReply(), local: true }
  }
}
