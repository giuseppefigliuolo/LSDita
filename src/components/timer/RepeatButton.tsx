import { useEffect, useRef, type ReactNode } from 'react'
import { motion } from 'framer-motion'

/**
 * A −/+ button: a tap is one step; held down, it repeats after 400ms, faster
 * and faster. Keyboard (Enter/Space) still clicks once.
 */
export function RepeatButton({
  onStep,
  children,
  ...props
}: {
  onStep: () => void
  children: ReactNode
  className: string
  disabled: boolean
  'aria-label': string
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const byPointer = useRef(false)
  const stop = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }
  useEffect(() => stop, [])
  // A disabled button gets no pointerup: stop at the limit
  useEffect(() => {
    if (props.disabled) stop()
  }, [props.disabled])

  const repeat = (delay: number) => {
    timer.current = setTimeout(() => {
      onStep()
      repeat(Math.max(60, delay * 0.8))
    }, delay)
  }

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.88 }}
      {...props}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        byPointer.current = true
        onStep()
        stop()
        timer.current = setTimeout(() => repeat(140), 400)
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        // A pointer press already stepped on pointerdown
        if (byPointer.current) {
          byPointer.current = false
          return
        }
        onStep()
      }}
    >
      {children}
    </motion.button>
  )
}
