import type { HabitKind } from './types'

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
