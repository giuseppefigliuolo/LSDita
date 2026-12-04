import { motion } from 'framer-motion'
import { APP_VERSION, useWhatsNewStore } from '../../store/useWhatsNewStore'
import { COLOR, RADIUS, SHADOW } from '../../styles/tokens'

/** The running version, as a button that opens the "Novità" history */
export default function VersionCard() {
  const openHistory = useWhatsNewStore((s) => s.openHistory)
  return (
    <motion.button
      type="button"
      onClick={openHistory}
      whileTap={{ x: 3, y: 3, boxShadow: SHADOW.pressed }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      className="flex w-full cursor-pointer items-center gap-3.5 border-[3px] border-plum bg-paper p-3.5 text-left focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet"
      style={{ borderRadius: RADIUS.card, boxShadow: SHADOW.lg }}
    >
      <span
        className="shrink-0 -rotate-3 border-[2.5px] border-plum bg-mustard px-2.5 py-1.5 font-mono text-[15px] font-bold leading-none text-plum"
        style={{ borderRadius: RADIUS.btnSm, boxShadow: SHADOW.xs }}
      >
        v{APP_VERSION}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-plum">Novità della versione</span>
        <span className="mt-0.5 block text-xs text-brown">Cosa è cambiato a ogni aggiornamento</span>
      </span>
      <svg
        aria-hidden="true"
        className="shrink-0"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke={COLOR.plumMuted}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="9 18 15 12 9 6" />
      </svg>
    </motion.button>
  )
}
