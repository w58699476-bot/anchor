// 原生 Android 桥接层（对接 Capacitor 插件 com.anchor.habit.AppMonitorPlugin）

import { Capacitor, registerPlugin } from '@capacitor/core'

export interface InstalledApp {
  packageName: string
  name: string
  iconUrl?: string
}

export interface NativeUsageStat {
  packageName: string
  seconds: number
}

export interface BlockingRule {
  packageName: string
  limitSeconds: number
}

interface AppMonitorNative {
  checkPermissions(): Promise<{ usage: boolean; overlay: boolean }>
  requestPermissions(): Promise<void>
  getInstalledApps(): Promise<{ apps: InstalledApp[] }>
  getTodayUsageStats(): Promise<{ usage: NativeUsageStat[] }>
  startMonitoring(options: { rules: BlockingRule[] }): Promise<void>
  syncBlockingRules(options: { rules: BlockingRule[] }): Promise<void>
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

/** 引导开启使用情况访问 / 悬浮窗权限 */
export async function requestPermissions(): Promise<void> {
  if (!isNative()) return
  await AppMonitor.requestPermissions()
}

/** 读取系统已安装应用（含原生图标 Base64） */
export async function getInstalledApps(): Promise<InstalledApp[]> {
  if (!isNative()) return []
  const r = await AppMonitor.getInstalledApps()
  return r.apps ?? []
}

/** 读取今日真实前台使用时长（浏览器回退空数组） */
export async function getTodayUsageStats(): Promise<NativeUsageStat[]> {
  if (!isNative()) return []
  const r = await AppMonitor.getTodayUsageStats()
  return r.usage ?? []
}

/** 启动前台守护监控服务 */
export async function startMonitoring(rules: BlockingRule[]): Promise<void> {
  if (!isNative()) return
  await AppMonitor.startMonitoring({ rules })
}

/** 同步每日限额与屏蔽规则给后台守护服务 */
export async function syncBlockingRules(rules: BlockingRule[]): Promise<void> {
  if (!isNative()) return
  await AppMonitor.syncBlockingRules({ rules })
}
