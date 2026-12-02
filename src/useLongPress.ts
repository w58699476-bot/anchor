import { useRef } from 'react'
import { vibrate } from './nativeMonitor'

/** 长按触发：按住约 ms 毫秒后回调（含短振），移动/抬起/离开则取消 */
export function useLongPress<T>(onLongPress: (payload: T) => void, ms = 500) {
  const timer = useRef<number | null>(null)
  const start = (payload: T) => {
    if (timer.current != null) clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      vibrate()
      onLongPress(payload)
    }, ms)
  }
  const cancel = () => {
    if (timer.current != null) {
      clearTimeout(timer.current)
      timer.current = null
    }
  }
  return { start, cancel }
}
