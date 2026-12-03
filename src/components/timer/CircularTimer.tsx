import { useEffect, useId } from 'react'
import { motion, useMotionValue, animate, AnimatePresence } from 'framer-motion'
import type { WorkoutPhase } from '../../types'
import { COLOR, tint } from '../../styles/tokens'

interface BlobTimerProps {
  timeRemaining: number
  totalTime: number
  phase: WorkoutPhase
  label: string
}

// All blobs: same structure M + 4×C + Z — framer-motion interpolates smoothly
const BLOBS = [
  'M 130,30 C 175,28 210,70 210,130 C 210,190 175,232 130,232 C 85,232 50,190 50,130 C 50,70 85,32 130,30 Z',
  'M 134,24 C 183,22 216,68 215,132 C 214,196 178,236 130,236 C 82,236 44,192 45,128 C 46,64 85,26 134,24 Z',
  'M 126,28 C 172,20 215,66 214,130 C 213,196 173,237 126,236 C 79,235 44,194 44,130 C 44,66 80,36 126,28 Z',
  'M 132,22 C 184,18 218,64 217,132 C 216,200 175,238 128,238 C 81,238 42,196 42,130 C 42,64 80,26 132,22 Z',
]

const VIEW = 260

// Psychedelic phase colors — vivid, saturated
const phaseColors: Record<string, {
  fill: string; bg: string; rays: string; textOnFill: string
}> = {
  countdown:         { fill: COLOR.mustard, bg: tint(COLOR.pastelButter, 8), rays: COLOR.posterRed,  textOnFill: COLOR.plum },
  hanging:           { fill: COLOR.posterRed, bg: tint(COLOR.pastelPeach, 60), rays: COLOR.mustard,  textOnFill: COLOR.paper },
  resting:           { fill: COLOR.teal, bg: tint(COLOR.pastelMint, 60), rays: COLOR.green,  textOnFill: COLOR.plum },
  set_rest:          { fill: COLOR.violet, bg: tint(COLOR.pastelLavender, 60), rays: COLOR.posterRed,  textOnFill: COLOR.paper },
  exercise_complete: { fill: COLOR.green, bg: tint(COLOR.pastelSage, 60), rays: COLOR.greenInk,  textOnFill: COLOR.paper },
  workout_complete:  { fill: COLOR.green, bg: tint(COLOR.pastelSage, 12), rays: COLOR.teal,  textOnFill: COLOR.paper },
  preview:           { fill: COLOR.plumMuted, bg: COLOR.cream, rays: COLOR.mustard,  textOnFill: COLOR.plum },
  idle:              { fill: COLOR.plumMuted, bg: COLOR.cream, rays: COLOR.mustard,  textOnFill: COLOR.plum },
  paused:            { fill: COLOR.mustard, bg: tint(COLOR.pastelButter, 8), rays: COLOR.posterRed,  textOnFill: COLOR.plum },
}


// Number of sunburst rays
const RAY_COUNT = 20

export default function CircularTimer({ timeRemaining, totalTime, phase, label }: BlobTimerProps) {
  const uid = useId().replace(/:/g, '_')
  const blobPath = useMotionValue(BLOBS[0])

  const progress = totalTime > 0 ? timeRemaining / totalTime : 1
  const fillY = VIEW * (1 - progress)
  const colors = phaseColors[phase] ?? phaseColors.idle
  const displayTime = Math.ceil(timeRemaining)
  const hideTime = phase === 'exercise_complete' || phase === 'workout_complete'
  const isComplete = phase === 'exercise_complete'
  const fillPaint = isComplete ? `url(#grad-${uid})` : colors.fill
  const bgPaint = isComplete ? `url(#gradBg-${uid})` : colors.bg

  // Continuous organic blob morphing
  useEffect(() => {
    const controls = animate(blobPath, BLOBS, {
      duration: 10,
      repeat: Infinity,
      repeatType: 'mirror',
      ease: 'easeInOut',
    })
    return () => controls.stop()
  }, [blobPath])

  // Per-element text color: each switches when the rising fill passes its vertical center
  const labelCenterY = 88
  const numberCenterY = 140
  const labelColor = labelCenterY > fillY ? colors.textOnFill : COLOR.plum
  const numberColor = numberCenterY > fillY ? colors.textOnFill : COLOR.plum

  return (
    <div className="relative flex items-center justify-center" style={{ width: VIEW, height: VIEW }}>
      <svg
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        width={VIEW}
        height={VIEW}
        style={{ overflow: 'visible' }}
      >
        <defs>
          <linearGradient id={`grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tint(COLOR.pastelSage, 70)} />
            <stop offset="50%" stopColor={COLOR.green} />
            <stop offset="100%" stopColor={COLOR.greenInk} />
          </linearGradient>
          <linearGradient id={`gradBg-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tint(COLOR.pastelSage, 8)} />
            <stop offset="100%" stopColor={tint(COLOR.pastelSage, 30)} />
          </linearGradient>
          <clipPath id={`fill-${uid}`}>
            <motion.rect
              x={0} y={0} width={VIEW} height={VIEW}
              animate={{ y: fillY }}
              transition={{ duration: 0.25, ease: 'linear' }}
            />
          </clipPath>
        </defs>

        {/* ── Sunburst rays — rotate slowly, behind blob ── */}
        <motion.g
          style={{ transformOrigin: '130px 130px' }}
          animate={{ rotate: 360 }}
          transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}
        >
          {Array.from({ length: RAY_COUNT }, (_, i) => {
            const angle = (i / RAY_COUNT) * 360
            const rad = (angle * Math.PI) / 180
            const innerR = 115
            const outerR = 145 + (i % 2 === 0 ? 12 : 0)  // alternating length
            return (
              <line
                key={i}
                x1={130 + innerR * Math.cos(rad - Math.PI / 2)}
                y1={130 + innerR * Math.sin(rad - Math.PI / 2)}
                x2={130 + outerR * Math.cos(rad - Math.PI / 2)}
                y2={130 + outerR * Math.sin(rad - Math.PI / 2)}
                stroke={colors.rays}
                strokeWidth={i % 2 === 0 ? 4 : 2.5}
                strokeLinecap="round"
                opacity={0.7}
              />
            )
          })}
        </motion.g>

        {/* ── Blob body ── */}

        {/* 1. Background tint */}
        <motion.path d={blobPath} fill={bgPaint} />

        {/* 2. Liquid fill — clipped to show "remaining" portion.
            On completion, fill the whole blob with the green gradient. */}
        {isComplete ? (
          <motion.path d={blobPath} fill={fillPaint} />
        ) : (
          <g clipPath={`url(#fill-${uid})`}>
            <motion.path d={blobPath} fill={fillPaint} />
          </g>
        )}

        {/* 3. Bold plum border — retro psychedelic sticker outline */}
        <motion.path
          d={blobPath}
          fill="none"
          stroke={COLOR.plum}
          strokeWidth={5}
        />

        {/* 4. White inner glow — the "puffy poster" highlight */}
        <motion.path
          d={blobPath}
          fill="none"
          stroke="rgba(255,255,255,0.5)"
          strokeWidth={3}
          strokeDasharray="8 4"
          strokeLinecap="round"
        />
      </svg>

      {/* ── Text overlay ── */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <AnimatePresence mode="wait">
          <motion.div
            key={phase}
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.85, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="flex flex-col items-center"
          >
            <motion.p
              className="text-xs font-bold uppercase tracking-[0.2em] mb-1"
              style={{ fontFamily: 'var(--font-display)' }}
              animate={{ color: labelColor }}
              transition={{ duration: 0.3 }}
            >
              {label}
            </motion.p>
            {!hideTime && (
              <motion.p
                className="font-timer leading-none"
                style={{ fontSize: '5rem' }}
                animate={{ color: numberColor }}
                transition={{ duration: 0.3 }}
              >
                {displayTime}
              </motion.p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
