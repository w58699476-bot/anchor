// 原生 Android 桥接层（预留对接 Capacitor + Android UsageStatsManager / AccessibilityService）

export interface NativeUsageStat {
  packageName: string
  seconds: number
}

export interface BlockingRule {
  packageName: string
  limitMinutes: number
  rules: { label: string; enabled: boolean }[]
}

interface CapacitorLike {
  isNativePlatform?: () => boolean
  getPlatform?: () => string
}

function native(): boolean {
  const win = window as unknown as { Capacitor?: CapacitorLike }
  return typeof win.Capacitor !== 'undefined' && !!win.Capacitor?.isNativePlatform?.()
}

/**
 * 检测「使用情况访问」权限与「悬浮窗」权限。
 * 纯浏览器环境返回已授权（保证网页端可完整预览与调试）。
 */
export async function checkPermissions(): Promise<{ usage: boolean; overlay: boolean }> {
  if (!native()) return { usage: true, overlay: true }
  // TODO(APK)：接入 Capacitor 插件，读取 UsageStatsManager 与 Settings.canDrawOverlays
  return { usage: false, overlay: false }
}

/**
 * 引导用户开启权限（跳转系统设置页）。
 */
export async function requestPermissions(): Promise<void> {
  if (!native()) return
  // TODO(APK)：startActivityForResult(ACTION_USAGE_ACCESS_SETTINGS / ACTION_MANAGE_OVERLAY_PERMISSION)
}

/**
 * 读取今日系统真实前台使用时长。
 * 原生环境：UsageStatsManager.queryUsageStats；浏览器环境：回退空数组，由调用方用本地计时数据兜底。
 */
export async function getTodayUsageStats(): Promise<NativeUsageStat[]> {
  if (!native()) return []
  // TODO(APK)：queryUsageStats(INTERVAL_DAILY, 0, now)
  return []
}

/**
 * 将每日限额与应用内屏蔽规则同步给原生拦截服务（AccessibilityService）。
 */
export async function syncBlockingRules(rules: BlockingRule[]): Promise<void> {
  if (!native()) return
  // TODO(APK)：Capacitor 插件 -> 原生拦截服务
}

export interface InstalledApp {
  packageName: string
  name: string
  iconUrl?: string
}

/**
 * 读取系统已安装应用列表（含包名、应用名、原生图标 DataURL）。
 * 纯浏览器环境返回空数组，网页端由调用方用内置品牌图标兜底。
 */
export async function getInstalledApps(): Promise<InstalledApp[]> {
  if (!native()) return []
  // TODO(APK)：PackageManager.getInstalledApplications(PackageManager.GET_META_DATA)
  return []
}
