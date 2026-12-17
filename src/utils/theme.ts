/**
 * Day or night theme. The choice lives in localStorage under `lsdita-theme`
 * (a device setting, not part of the backup): 'system' follows the phone's
 * prefers-color-scheme, 'light' and 'dark' pin it. <html data-theme> carries
 * the resolved theme for the CSS (src/index.css); the inline script in
 * index.html sets it before the bundle loads, so a night start never flashes
 * cream. Keep that script's logic in step with resolveTheme below.
 */

export type ThemeChoice = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

export const THEME_KEY = 'lsdita-theme'

/** Status bar colour per theme (<meta name="theme-color">) */
export const THEME_COLOR: Record<Theme, string> = { light: '#101018', dark: '#1a0d20' }

const DARK_QUERY = '(prefers-color-scheme: dark)'

export function readThemeChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

export function resolveTheme(choice: ThemeChoice): Theme {
  if (choice !== 'system') return choice
  return typeof matchMedia === 'function' && matchMedia(DARK_QUERY).matches ? 'dark' : 'light'
}

/**
 * Puts the theme on <html>. Colours switch at once: every transition is held
 * off for the frame of the switch, so buttons with transition-colors don't fade.
 */
export function applyTheme(theme: Theme) {
  const root = document.documentElement
  if (root.dataset.theme === theme) return
  root.classList.add('theme-switching')
  root.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')))
}

export function saveThemeChoice(choice: ThemeChoice) {
  try {
    if (choice === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, choice)
  } catch {
    // Private mode or blocked storage: the choice holds until the app closes
  }
  applyTheme(resolveTheme(choice))
}

/** Follows the phone's light/dark switch while the choice is 'system' */
export function watchSystemTheme() {
  if (typeof matchMedia !== 'function') return () => {}
  const mq = matchMedia(DARK_QUERY)
  const onChange = () => {
    if (readThemeChoice() === 'system') applyTheme(mq.matches ? 'dark' : 'light')
  }
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}
