// 原生 Android 桥接层（对接 Capacitor 插件 com.anchor.habit.AppMonitorPlugin）

import { Capacitor, registerPlugin } from '@capacitor/core'
import type { PluginListenerHandle } from '@capacitor/core'

export interface InstalledApp {
  packageName: string
  name: string
  iconUrl?: string
}

export interface NativeUsageStat {
  packageName: string
  seconds: number
  buckets?: number[] // 12 个 2 小时槽位，单位秒
  lastForegroundAt?: number
}

export interface NativePermissionStatus {
  usageAccess: boolean
  overlay: boolean
  accessibility: boolean
  batteryOptimization: boolean
}

export interface BlockingRule {
  packageName: string
  name: string
  limitSeconds: number
  limitEnabled: boolean
  /** 应用内阻止特征表，如 { 'douyin.liveShop': true, 'wechat.moments': false } */
  blocks: Record<string, boolean>
}

export interface PendingAdjustment {
  packageName: string
  addedMinutes: number
  spentCoins: number
}

interface AppMonitorNative {
  checkPermissions(): Promise<{ usage: boolean; overlay: boolean }>
  checkAllPermissions(): Promise<NativePermissionStatus>
  requestPermissions(): Promise<void>
  openUsageAccessSettings(): Promise<void>
  openOverlaySettings(): Promise<void>
  openAccessibilitySettings(): Promise<void>
  openAppDetailsSettings(): Promise<void>
  getInstalledApps(): Promise<{ apps: InstalledApp[] }>
  getTodayUsageStats(): Promise<{ usage: NativeUsageStat[] }>
  startMonitoring(options: { rules: BlockingRule[]; quote: string; coins: number }): Promise<void>
  syncBlockingRules(options: { rules: BlockingRule[]; quote: string; coins: number }): Promise<void>
  consumePendingAdjustments(): Promise<{ adjustments: PendingAdjustment[] }>
  canRequestPackageInstalls(): Promise<{ canRequest: boolean }>
  openInstallUnknownAppsSettings(): Promise<void>
  vibrate(): Promise<void>
  launchApp(options: { packageName: string }): Promise<{ launched: boolean }>
  checkDndAccess(): Promise<{ granted: boolean }>
  openDndSettings(): Promise<void>
  setDnd(options: { enabled: boolean }): Promise<{ applied: boolean }>
  downloadAndInstallApk(options: { url: string }): Promise<void>
  addListener(eventName: 'apkDownloadProgress', listenerFunc: (data: { percent: number }) => void): Promise<PluginListenerHandle>
  fetchUrl(options: { url: string }): Promise<{ body: string }>
  scheduleReminder(options: { id: string; title: string; at: number; repeat: string; method: string }): Promise<{ ok: boolean }>
  cancelReminder(options: { id: string }): Promise<{ ok: boolean }>
  canScheduleExactAlarms(): Promise<{ can: boolean }>
  requestExactAlarmPermission(): Promise<void>
}

const AppMonitor = registerPlugin<AppMonitorNative>('AppMonitor')

/** 是否运行在 Capacitor 原生环境 */
export function isNative(): boolean {
  return Capacitor.isNativePlatform()
}

/** 检测使用情况访问 + 悬浮窗权限（浏览器环境返回已授权） */
export async function checkPermissions(): Promise<{ usage: boolean; overlay: boolean }> {
  if (!isNative()) return { usage: true, overlay: true }
  return AppMonitor.checkPermissions()
}

/** 4 项权限状态实时检测 */
export async function checkAllPermissions(): Promise<NativePermissionStatus> {
  if (!isNative()) return { usageAccess: true, overlay: true, accessibility: true, batteryOptimization: true }
  return AppMonitor.checkAllPermissions()
}

/** 引导开启使用情况访问 / 悬浮窗权限 */
export async function requestPermissions(): Promise<void> {
  if (!isNative()) return
  await AppMonitor.requestPermissions()
}

/** 直达「使用情况访问」设置页 */
export async function openUsageAccessSettings(): Promise<void> {
  if (!isNative()) return
  await AppMonitor.openUsageAccessSettings()
}

/** 直达「悬浮窗」设置页 */
export async function openOverlaySettings(): Promise<void> {
  if (!isNative()) return
  await AppMonitor.openOverlaySettings()
}

/** 直达「无障碍」设置页 */
export async function openAccessibilitySettings(): Promise<void> {
  if (!isNative()) return
  await AppMonitor.openAccessibilitySettings()
}

/** 直达应用信息页（方便开启自启动/后台弹出界面/电池无限制） */
export async function openAppDetailsSettings(): Promise<void> {
  if (!isNative()) return
  await AppMonitor.openAppDetailsSettings()
}

/** 读取系统已安装应用（含原生图标 Base64，96×96） */
export async function getInstalledApps(): Promise<InstalledApp[]> {
  if (!isNative()) return []
  const r = await AppMonitor.getInstalledApps()
  return r.apps ?? []
}

/** 读取今日真实前台使用时长（UsageEvents 精准统计，浏览器回退空数组） */
export async function getTodayUsageStats(): Promise<NativeUsageStat[]> {
  if (!isNative()) return []
  const r = await AppMonitor.getTodayUsageStats()
  return r.usage ?? []
}

/** 启动前台守护监控服务 */
export async function startMonitoring(rules: BlockingRule[], quote: string, coins: number): Promise<void> {
  if (!isNative()) return
  await AppMonitor.startMonitoring({ rules, quote, coins })
}

/** 同步每日限额 + 应用内阻止规则 + 清醒金句给守护/无障碍服务 */
export async function syncBlockingRules(rules: BlockingRule[], quote: string, coins: number): Promise<void> {
  if (!isNative()) return
  await AppMonitor.syncBlockingRules({ rules, quote, coins })
}

/** 读取并清空原生拦截页发生的金币购买续时，供前端同步扣减金币与延长限额 */
export async function consumePendingAdjustments(): Promise<PendingAdjustment[]> {
  if (!isNative()) return []
  const r = await AppMonitor.consumePendingAdjustments()
  return r.adjustments ?? []
}

/** 检测是否已授权「安装未知应用」 */
export async function canRequestPackageInstalls(): Promise<boolean> {
  if (!isNative()) return true
  const r = await AppMonitor.canRequestPackageInstalls()
  return r.canRequest
}

/** 跳转系统「安装未知应用」授权页 */
export async function openInstallUnknownAppsSettings(): Promise<void> {
  if (!isNative()) return
  await AppMonitor.openInstallUnknownAppsSettings()
}

/** 触发短振（原生走系统 Vibrator，非原生环境兜底 navigator.vibrate） */
export function vibrate(): void {
  if (isNative()) {
    AppMonitor.vibrate().catch(() => { /* ignore */ })
    return
  }
  try {
    navigator.vibrate?.(35)
  } catch {
    /* ignore */
  }
}

/** 通过 PackageManager 拉起已安装应用（无启动入口时返回 false） */
export async function launchApp(packageName: string): Promise<boolean> {
  if (!isNative()) return false
  try {
    const r = await AppMonitor.launchApp({ packageName })
    return r.launched
  } catch {
    return false
  }
}

/** 是否已授予勿扰（通知策略）权限 */
export async function checkDndAccess(): Promise<boolean> {
  if (!isNative()) return false
  try {
    const r = await AppMonitor.checkDndAccess()
    return r.granted
  } catch {
    return false
  }
}

/** 跳转系统勿扰授权页 */
export async function openDndSettings(): Promise<void> {
  if (!isNative()) return
  await AppMonitor.openDndSettings()
}

/** 进入/退出勿扰（返回是否成功应用） */
export async function setDnd(enabled: boolean): Promise<boolean> {
  if (!isNative()) return false
  try {
    const r = await AppMonitor.setDnd({ enabled })
    return r.applied
  } catch {
    return false
  }
}

/** 下载 APK 并唤起系统安装器，实时回传下载百分比 */
export async function downloadAndInstallApk(url: string, onProgress?: (percent: number) => void): Promise<void> {
  if (!isNative()) return
  const handle = onProgress ? await AppMonitor.addListener('apkDownloadProgress', (d) => onProgress(d.percent)) : undefined
  try {
    await AppMonitor.downloadAndInstallApk({ url })
  } finally {
    if (handle) await handle.remove()
  }
}

/** 通过原生 HttpURLConnection 请求远程文本（绕过 WebView 重定向 CORS 限制），浏览器环境回退 fetch */
export async function fetchRemoteText(url: string): Promise<string> {
  if (!isNative()) {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.text()
  }
  const r = await AppMonitor.fetchUrl({ url })
  return r.body
}

/** 安排任务提醒（原生 AlarmManager + 通知 / 精确闹钟） */
export async function scheduleReminder(opts: { id: string; title: string; at: number; repeat: 'once' | 'daily' | 'weekly'; method: 'notification' | 'alarm' }): Promise<boolean> {
  if (!isNative()) return false
  try {
    const r = await AppMonitor.scheduleReminder({ id: opts.id, title: opts.title, at: opts.at, repeat: opts.repeat, method: opts.method })
    return r.ok
  } catch {
    return false
  }
}

/** 取消任务提醒 */
export async function cancelReminder(id: string): Promise<boolean> {
  if (!isNative()) return false
  try {
    const r = await AppMonitor.cancelReminder({ id })
    return r.ok
  } catch {
    return false
  }
}

/** 是否可排精确闹钟（Android 12+ 需 SCHEDULE_EXACT_ALARM） */
export async function canScheduleExactAlarms(): Promise<boolean> {
  if (!isNative()) return true
  try {
    const r = await AppMonitor.canScheduleExactAlarms()
    return r.can
  } catch {
    return true
  }
}

/** 打开系统精确闹钟授权页 */
export async function requestExactAlarmPermission(): Promise<void> {
  if (!isNative()) return
  try {
    await AppMonitor.requestExactAlarmPermission()
  } catch {
    /* ignore */
  }
}
