import { COLOR } from '../../styles/tokens'

/** "Giovanni Chiurazzi · Personal Trainer" in the poster style, in place of the LSDita logo */
export default function PtWordmark({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-col items-center ${className}`} data-testid="pt-wordmark">
      <p
        className="font-poster text-[40px] leading-[0.95] text-poster-red"
        style={{ WebkitTextStroke: `2px ${COLOR.plum}`, textShadow: `4px 4px 0 ${COLOR.plum}` }}
      >
        Giovanni
        <br />
        Chiurazzi
      </p>
      <p className="mt-2.5 rounded-full border-2 border-plum bg-mustard px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-plum shadow-[2px_2px_0_var(--color-plum)]">
        Personal Trainer
      </p>
    </div>
  )
}
