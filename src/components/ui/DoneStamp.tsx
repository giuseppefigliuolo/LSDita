import { motion, useReducedMotion } from 'framer-motion'

/** "Fatto" stamp: pops in like an ink stamp, overhanging its slot upwards. */
export default function DoneStamp({
  className = '-left-2 -top-[30px]'
}: {
  /** Offset of the stamp inside its slot */
  className?: string
}) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.span
      aria-hidden="true"
      className={`absolute ${className} h-[54px] w-[54px] rounded-full border-2 border-line bg-mustard p-[3px] shadow-[2px_2px_0_var(--color-shadow)]`}
      initial={
        reduceMotion
          ? { opacity: 0, scale: 1, rotate: -14 }
          : { opacity: 1, scale: 0, rotate: -60 }
      }
      animate={{ opacity: 1, scale: 1, rotate: -14 }}
      exit={
        reduceMotion
          ? { opacity: 0 }
          : { opacity: 1, scale: 0, rotate: -60 }
      }
      transition={
        reduceMotion
          ? { duration: 0.2 }
          : { duration: 0.34, ease: [0.3, 1.6, 0.5, 1] }
      }
    >
      <span className="flex h-full w-full items-center justify-center whitespace-nowrap rounded-full border-[1.5px] border-dashed border-line font-poster text-[15px] leading-none text-ink">
        Fatto
      </span>
    </motion.span>
  )
}
