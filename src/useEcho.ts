import { useCallback, useState } from 'react'
import { useApp } from './store'
import { generateEncouragement } from './ai'

/** 「书里的回响」：AI / 本地回退一句文学或哲学典故回应，供速记页与日记页共用 */
export function useEcho() {
  const { settings, diary, showEncouragement, randomValley } = useApp()
  const [echoLoading, setEchoLoading] = useState(false)

  const echo = useCallback(
    async (text: string) => {
      setEchoLoading(true)
      try {
        if (settings.deepseekKey) {
          const t = await generateEncouragement(settings.deepseekKey, `读者写下：「${text || diary[0]?.text || '复利'}」。请用一句文学/哲学典故回应。`)
          showEncouragement({ text: t, source: '书里的回响', kind: 'echo' })
        } else {
          const q = randomValley()
          showEncouragement({ text: q.text, source: q.source, kind: 'echo' })
        }
      } catch {
        const q = randomValley()
        showEncouragement({ text: q.text, source: q.source, kind: 'echo' })
      } finally {
        setEchoLoading(false)
      }
    },
    [settings.deepseekKey, diary, showEncouragement, randomValley],
  )

  return { echoLoading, echo }
}
