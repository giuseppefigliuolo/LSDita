import { useState, useRef, useCallback, useEffect } from 'react'

interface UseTimerReturn {
  timeRemaining: number
  /** Length of the timer last started, in seconds */
  duration: number
  isRunning: boolean
  progress: number
  start: (duration: number) => void
  pause: () => void
  resume: () => void
  stop: () => void
  reset: (duration: number) => void
  /** Lengthens the running (or paused) timer by `seconds`, keeping the time already spent */
  addTime: (seconds: number) => void
  /**
   * Seconds the timer last started has actually run: pauses left out, never
   * more than its length. Read at any moment (running, paused, stopped, ended).
   */
  elapsed: () => number
}

/**
 * The timer after `seconds` are added to it: the whole length grows and so
 * does what is left, so the hourglass and the seconds stay in step.
 */
export function extendTimer(duration: number, elapsed: number, seconds: number) {
  const nextDuration = duration + seconds
  return { duration: nextDuration, remaining: Math.max(0, nextDuration - elapsed) }
}

/** Seconds a timer started at `startedAt` has run by `now` (ms), within 0 and its length */
export function timerElapsed(startedAt: number, now: number, duration: number) {
  return Math.min(duration, Math.max(0, (now - startedAt) / 1000))
}

export function useTimer(onComplete: () => void): UseTimerReturn {
  const [timeRemaining, setTimeRemaining] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [totalDuration, setTotalDuration] = useState(0)

  const startTimeRef = useRef(0)
  /** When the clock last stopped (pause, stop or end): what a timer that isn't running reads */
  const stoppedAtRef = useRef(0)
  const durationRef = useRef(0)
  const rafRef = useRef<number>(0)
  const onCompleteRef = useRef(onComplete)
  const isRunningRef = useRef(false)

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  const tick = useCallback(() => {
    const loop = () => {
      const elapsed = (performance.now() - startTimeRef.current) / 1000
      const remaining = Math.max(0, durationRef.current - elapsed)

      setTimeRemaining(remaining)

      if (remaining <= 0) {
        // It ran its whole length, not the frame's overshoot
        stoppedAtRef.current = startTimeRef.current + durationRef.current * 1000
        isRunningRef.current = false
        setIsRunning(false)
        setTimeRemaining(0)
        onCompleteRef.current()
        return
      }

      rafRef.current = requestAnimationFrame(loop)
    }
    loop()
  }, [])

  const start = useCallback((duration: number) => {
    cancelAnimationFrame(rafRef.current)
    durationRef.current = duration
    setTotalDuration(duration)
    setTimeRemaining(duration)
    startTimeRef.current = performance.now()
    isRunningRef.current = true
    setIsRunning(true)
    rafRef.current = requestAnimationFrame(tick)
  }, [tick])

  const pause = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    stoppedAtRef.current = performance.now()
    // What is left at the pause, not at the last frame: a second can run out in
    // between, and "+30″" while paused counts from here
    setTimeRemaining(Math.max(0, durationRef.current - (stoppedAtRef.current - startTimeRef.current) / 1000))
    isRunningRef.current = false
    setIsRunning(false)
  }, [])

  const resume = useCallback(() => {
    const pausedDuration = performance.now() - stoppedAtRef.current
    startTimeRef.current += pausedDuration
    isRunningRef.current = true
    setIsRunning(true)
    rafRef.current = requestAnimationFrame(tick)
  }, [tick])

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    // A paused timer keeps the moment it was paused
    if (isRunningRef.current) stoppedAtRef.current = performance.now()
    isRunningRef.current = false
    setIsRunning(false)
    setTimeRemaining(0)
  }, [])

  const reset = useCallback((duration: number) => {
    cancelAnimationFrame(rafRef.current)
    durationRef.current = duration
    setTotalDuration(duration)
    setTimeRemaining(duration)
    startTimeRef.current = stoppedAtRef.current = performance.now()
    isRunningRef.current = false
    setIsRunning(false)
  }, [])

  const addTime = useCallback((seconds: number) => {
    // While paused the clock stopped at stoppedAt, not now
    const now = isRunningRef.current ? performance.now() : stoppedAtRef.current
    const elapsed = (now - startTimeRef.current) / 1000
    const next = extendTimer(durationRef.current, elapsed, seconds)
    durationRef.current = next.duration
    setTotalDuration(next.duration)
    setTimeRemaining(next.remaining)
  }, [])

  const elapsed = useCallback(() => {
    const now = isRunningRef.current ? performance.now() : stoppedAtRef.current
    return timerElapsed(startTimeRef.current, now, durationRef.current)
  }, [])

  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current)
  }, [])

  const progress = totalDuration > 0 ? timeRemaining / totalDuration : 1

  return { timeRemaining, duration: totalDuration, isRunning, progress, start, pause, resume, stop, reset, addTime, elapsed }
}
