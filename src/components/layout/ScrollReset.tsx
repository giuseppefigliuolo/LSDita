import { useLayoutEffect } from 'react'
import { NavigationType, useLocation, useNavigationType } from 'react-router-dom'

/**
 * Every page opens from its top: the window scrolls for all of them, so
 * without this a tab of the bar, or a session opened from the Home, would
 * open as far down as the page before it was scrolled. Only a change of page
 * counts: the Home's past-week arrows (?week=3) and the runner's own
 * replaces keep their place. Going back (or a reload) is left to the
 * browser, which puts the page where it was.
 */
export default function ScrollReset() {
  const { pathname } = useLocation()
  const navigationType = useNavigationType()

  useLayoutEffect(() => {
    if (navigationType !== NavigationType.Pop) window.scrollTo(0, 0)
    // A change of page only: a replace that stays on it (the runner keeping its state) mustn't jump
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  return null
}
