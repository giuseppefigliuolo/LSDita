import { useEffect, useState } from 'react'
import { getTodayString } from '../utils/dateUtils'

/**
 * Today (YYYY-MM-DD), kept current: a page left open overnight, or the app
 * back from the background in the morning, renders again on the new day, so
 * the week, the day's status and the next session move with it.
 */
export function useToday(): string {
  const [today, setToday] = useState(getTodayString)
  useEffect(() => {
    const check = () => setToday(getTodayString())
    let timer: ReturnType<typeof setTimeout>
    const atMidnight = () => {
      const now = new Date()
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1)
      timer = setTimeout(() => {
        check()
        atMidnight()
      }, next.getTime() - now.getTime())
    }
    atMidnight()
    // A phone asleep or an app in the background holds its timers: check on the way back
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    window.addEventListener('pageshow', check)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
      window.removeEventListener('pageshow', check)
    }
  }, [])
  return today
}
