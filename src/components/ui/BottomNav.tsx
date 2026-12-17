import { useRef, useLayoutEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { COLOR, gloss, RADIUS, SHADOW } from '../../styles/tokens'
import { useSettingsStore } from '../../store/useSettingsStore'

const INACTIVE_COLOR = COLOR.inkMuted

const ALL_TABS = [
  { path: '/', label: 'Home', icon: HomeIcon },
  { path: '/timer', label: 'Timer', icon: TimerIcon },
  { path: '/logbook', label: 'Logbook', icon: MountainIcon },
  { path: '/progress', label: 'Progressi', icon: ChartIcon },
  { path: '/settings', label: 'Impostazioni', icon: SettingsIcon }
] as const

export default function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()
  const ptMode = useSettingsStore((s) => s.ptMode)
  // PT mode is a gym app: no climbing logbook
  const tabs = ptMode ? ALL_TABS.filter((t) => t.path !== '/logbook') : ALL_TABS
  const activeIndex = tabs.findIndex(t => t.path === location.pathname)
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([])
  // Tabs are as wide as their label (plus an even share of the spare room),
  // so the pill follows the active tab's place and width
  const [blob, setBlob] = useState<{ left: number; width: number } | null>(null)

  useLayoutEffect(() => {
    const measure = () => {
      const btn = buttonRefs.current[activeIndex]
      setBlob(btn ? { left: btn.offsetLeft, width: btn.offsetWidth } : null)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    // The tabs change size with the screen and when the web font arrives
    const observer = new ResizeObserver(measure)
    buttonRefs.current.forEach((btn) => btn && observer.observe(btn))
    return () => observer.disconnect()
    // ptMode: the Logbook tab comes and goes, so the tabs move
  }, [activeIndex, ptMode])

  return (
    <nav className="fixed bottom-(--nav-bottom) left-3 right-3 z-50">
      <div
        className="relative flex items-center h-16 max-w-lg mx-auto px-2 border-[3px]"
        style={{
          backgroundColor: COLOR.surface,
          borderColor: COLOR.line,
          borderRadius: RADIUS.nav,
          boxShadow: SHADOW.lg,
        }}
      >
        {blob !== null && (
          <motion.div
            className="fill-scope absolute inset-y-1 border-2 pointer-events-none"
            animate={{ left: blob.left, width: blob.width }}
            transition={{ type: 'spring', stiffness: 500, damping: 35 }}
            style={{
              backgroundColor: COLOR.mustard,
              borderColor: COLOR.line,
              borderRadius: RADIUS.navIndicator,
              boxShadow: `inset 0 1px 0 ${gloss(50)}`,
            }}
          />
        )}
        {tabs.map((tab, i) => {
          const isActive = location.pathname === tab.path
          const Icon = tab.icon
          return (
            <button
              key={tab.path}
              ref={el => { buttonRefs.current[i] = el }}
              onClick={() => navigate(tab.path)}
              aria-label={tab.label}
              aria-current={isActive ? 'page' : undefined}
              className="relative flex min-w-11 flex-auto flex-col items-center justify-center gap-0.5 h-full px-1 cursor-pointer"
            >
              <div className="relative z-10">
                <Icon active={isActive} />
              </div>
              <span
                className="relative z-10 whitespace-nowrap text-[11px] font-bold transition-colors"
                style={{ color: isActive ? COLOR.onFill : INACTIVE_COLOR }}
              >
                {tab.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}

function HomeIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke={active ? COLOR.onFill : INACTIVE_COLOR}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  )
}

function TimerIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke={active ? COLOR.onFill : INACTIVE_COLOR}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2 2" />
      <path d="M9 2h6" />
      <path d="M12 2v2" />
    </svg>
  )
}

function MountainIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill={active ? COLOR.onFill : 'none'}
      stroke={active ? COLOR.onFill : INACTIVE_COLOR}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14 6l-3.75 5 2.85 3.8-1.6 1.2C9.81 13.75 7 10 7 10l-6 8h22L14 6z" />
    </svg>
  )
}

function ChartIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke={active ? COLOR.onFill : INACTIVE_COLOR}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  )
}

function SettingsIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke={active ? COLOR.onFill : INACTIVE_COLOR}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
    </svg>
  )
}
