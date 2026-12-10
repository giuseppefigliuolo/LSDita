/**
 * Giovanni Chiurazzi's logo (GC, the sun and the palm) with his name under
 * it in a small pill, in place of the LSDita logo. The Home's rays turn
 * around the logo.
 */
export default function PtWordmark({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-col items-center ${className}`} data-testid="pt-wordmark">
      <img src={`${import.meta.env.BASE_URL}icons/gc-logo.svg`} alt="" className="size-32" draggable={false} />
      <p className="mt-2.5 whitespace-nowrap rounded-full border-2 border-plum bg-mustard px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-plum shadow-[2px_2px_0_var(--color-plum)]">
        Giovanni Chiurazzi
      </p>
    </div>
  )
}
