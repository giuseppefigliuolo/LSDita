import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useLocation, useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button'
import Ticket from '../components/login/Ticket'
import { stampDate, ticketNumber } from '../components/login/ticketText'
import { markLoginSkipped } from '../cloud/config'
import { sendCode, verifyCode, type AuthError } from '../cloud/auth'
import { startCloudSync } from '../cloud/cloudSync'
import { COLOR } from '../styles/tokens'

const MESSAGES: Record<AuthError, string> = {
  notInvited: 'Questa email non è abilitata alla beta. Puoi continuare senza account.',
  badCode: 'Codice sbagliato o scaduto. Controlla l’ultima mail.',
  tooMany: 'Troppi tentativi: riprova tra qualche minuto.',
  offline: 'Sei offline. Riprova appena torna la connessione.',
  unknown: 'Qualcosa non ha funzionato. Riprova tra poco.',
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const CODE_LENGTH = 6
/** The flip's length: the code field takes the focus after it, not halfway */
const FLIP_MS = 900
/** A code pasted or suggested by iOS still shows one digit at a time */
const DIGIT_MS = 70
/** The boxes bob at least this long while the code is checked */
const MIN_CHECK_MS = 600
const RESEND_AFTER_S = 60

type Step = 'email' | 'code' | 'verifying' | 'done'

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** One of a step's texts, rising in after the ones before it */
function rise(index: number, done: boolean): CSSProperties {
  return { animationDelay: `${done ? 800 + index * 150 : index * 120}ms` }
}

/**
 * Sign in with a code sent by email (a link would open Safari, not the app
 * added to the Home screen, whose storage is its own). The '70s admission
 * ticket (Ticket) flips over for the code and gets the AMMESSO stamp.
 * "Salta" keeps the app as it always was: the screen doesn't come back at
 * launch, Impostazioni › Account has the way in.
 */
export default function LoginPage() {
  const navigate = useNavigate()
  const fromSettings = (useLocation().state as { from?: string } | null)?.from === 'settings'
  const reduceMotion = useReducedMotion() ?? false

  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [shown, setShown] = useState(0)
  const [verified, setVerified] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<AuthError | null>(null)
  const [formShake, setFormShake] = useState(0)
  const [boxShake, setBoxShake] = useState(0)
  const [cooldown, setCooldown] = useState(0)
  const [codeFocused, setCodeFocused] = useState(false)
  const codeRef = useRef<HTMLInputElement>(null)
  const ticketRef = useRef<HTMLDivElement>(null)
  // The sun turns around the ticket, wherever the layout puts it
  const [sunY, setSunY] = useState(250)
  const measureSun = () => {
    const r = ticketRef.current?.getBoundingClientRect()
    if (r) setSunY(Math.round(r.top + r.height / 2 + window.scrollY))
  }
  useEffect(() => {
    window.addEventListener('resize', measureSun)
    return () => window.removeEventListener('resize', measureSun)
  }, [])
  const lastTicketTop = useRef<number | null>(null)


  // The digits appear one at a time, whatever arrived at once
  const visible = reduceMotion ? code.length : Math.min(shown, code.length)
  useEffect(() => {
    if (reduceMotion || shown >= code.length) return
    const timer = setTimeout(() => setShown((n) => n + 1), DIGIT_MS)
    return () => clearTimeout(timer)
  }, [code, shown, reduceMotion])

  // The stamp waits for both: the code accepted and all its digits showing
  const phase: Step = step === 'verifying' && verified && visible >= CODE_LENGTH ? 'done' : step

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  const focusCode = (delay: number) => setTimeout(() => codeRef.current?.focus(), delay)

  const leave = () => {
    if (fromSettings) {
      navigate(-1)
    } else {
      markLoginSkipped()
      navigate('/', { replace: true })
    }
  }

  function fail(result: AuthError) {
    setError(result)
    setFormShake((n) => n + 1)
  }

  async function submitEmail(e?: FormEvent) {
    e?.preventDefault()
    const address = email.trim().toLowerCase()
    if (!EMAIL.test(address) || sending) return
    setSending(true)
    setError(null)
    const result = await sendCode(address)
    setSending(false)
    if (result) return fail(result)
    setEmail(address)
    setStep('code')
    setCooldown(RESEND_AFTER_S)
    focusCode(reduceMotion ? 0 : FLIP_MS)
  }

  async function resend() {
    if (cooldown > 0 || sending) return
    setSending(true)
    const result = await sendCode(email)
    setSending(false)
    if (result) return fail(result)
    setError(null)
    setCooldown(RESEND_AFTER_S)
  }

  function changeEmail() {
    setStep('email')
    setCode('')
    setShown(0)
    setError(null)
    setCooldown(0)
  }

  async function verify(token: string) {
    setStep('verifying')
    setError(null)
    const started = Date.now()
    const result = await verifyCode(email, token)
    await sleep(Math.max(0, MIN_CHECK_MS - (Date.now() - started)))
    if (result) {
      setStep('code')
      setCode('')
      setShown(0)
      setError(result)
      setBoxShake((n) => n + 1)
      focusCode(0)
      return
    }
    setVerified(true)
    // The first sync starts now, not on "Entra": a question waits on the Home
    void startCloudSync()
  }

  function typeCode(value: string) {
    const digits = value.replace(/\D/g, '').slice(0, CODE_LENGTH)
    setCode(digits)
    if (error) setError(null)
    if (digits.length === CODE_LENGTH && step === 'code') void verify(digits)
  }

  const onBack = step !== 'email'
  const done = phase === 'done'
  const textKey = phase === 'verifying' ? 'code' : phase

  // Ticket and texts are centred anew on each step: the ticket glides to
  // its new place (while it flips) instead of jumping, and the sun follows
  useLayoutEffect(() => {
    const el = ticketRef.current
    if (!el) return
    el.style.transition = 'none'
    el.style.transform = ''
    const top = el.getBoundingClientRect().top
    measureSun()
    const prev = lastTicketTop.current
    lastTicketTop.current = top
    if (prev == null || prev === top || reduceMotion) return
    el.style.transform = `translateY(${prev - top}px)`
    void el.offsetHeight
    el.style.transition = 'transform 0.6s cubic-bezier(0.2, 0.9, 0.3, 1)'
    el.style.transform = ''
  }, [textKey, error, reduceMotion])

  const codeField =
    phase === 'code' || phase === 'verifying' ? (
      <>
        <label htmlFor="login-code" className="sr-only">
          Codice di 6 cifre
        </label>
        <input
          id="login-code"
          ref={codeRef}
          className="tk-code-input"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={CODE_LENGTH}
          value={code}
          readOnly={step === 'verifying'}
          onChange={(e) => typeCode(e.target.value)}
          onFocus={() => setCodeFocused(true)}
          onBlur={() => setCodeFocused(false)}
        />
      </>
    ) : undefined

  return (
    <div data-testid="login-page" className="lsd-login flex-1 flex flex-col w-full max-w-lg mx-auto px-6 pb-safe-[20px] text-ink">
      <div className="tk-sky" aria-hidden="true">
        <div className="tk-sun-pos" style={{ '--sun-y': `${sunY}px` } as CSSProperties}>
          <div className="tk-sun" />
          <div className="tk-halo" />
          <div className="tk-fade" />
        </div>
      </div>

      <p className="pt-5 text-center font-mono text-[12px] font-bold uppercase tracking-[0.2em]">LSDita · Beta Tour Inverno '26</p>

      {/* Ticket and texts centred in the room between the header and "Salta" */}
      <main className="flex-1 flex flex-col justify-center py-[clamp(20px,4dvh,40px)]">
        <div ref={ticketRef}>
          <Ticket
            side={onBack ? 'back' : 'front'}
            sway={step === 'email'}
            number={ticketNumber(onBack ? email : '')}
            holder={email.toUpperCase()}
            digits={code.slice(0, visible)}
            activeBox={step === 'code' && codeFocused && code.length < CODE_LENGTH ? code.length : null}
            checking={phase === 'verifying' && !verified}
            shake={boxShake}
            stamped={done ? stampDate() : null}
            codeField={codeField}
          />
        </div>

        <div key={textKey} className="mt-[clamp(32px,7dvh,64px)]">
          {phase === 'email' && (
            <form onSubmit={submitEmail} noValidate className={formShake ? (formShake % 2 ? 'tk-shake-a' : 'tk-shake-b') : ''}>
              <h1 className="tk-rise font-poster text-[30px] leading-[1.1]" style={rise(0, false)}>
                Il tuo biglietto per la beta
              </h1>
              <p className="tk-rise mt-2 text-[15px] font-semibold leading-snug text-ink-soft" style={rise(1, false)}>
                Scrivi la mail con cui sei stato invitato: ti mando il codice d'ingresso.
              </p>
              <div className="tk-rise mt-5" style={rise(2, false)}>
                <label htmlFor="login-email" className="block font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                  La tua email
                </label>
                <input
                  id="login-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="send"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@email.it"
                  className="mt-1.5 block w-full rounded-xl border-[2.5px] border-line bg-surface px-3.5 py-3 text-base text-ink placeholder:text-ink-muted"
                />
                <div className="mt-4">
                  <Button size="lg" fullWidth disabled={!EMAIL.test(email.trim()) || sending} onClick={() => void submitEmail()}>
                    {sending ? 'Invio…' : 'Inviami il codice'}
                  </Button>
                </div>
              </div>
            </form>
          )}

          {(phase === 'code' || phase === 'verifying') && (
            <div>
              <h1 className="tk-rise font-poster text-[30px] leading-[1.1]" style={rise(0, false)}>
                Gira il biglietto
              </h1>
              <p className="tk-rise mt-2 text-[15px] font-semibold leading-snug text-ink-soft" style={rise(1, false)}>
                Il codice d'ingresso è nella mail che ti ho mandato a <b className="text-ink">{email}</b>. Scrivilo sul biglietto.
              </p>
              <div className="tk-rise mt-4 flex justify-between gap-3 font-mono text-[12px]" style={rise(2, false)}>
                <button type="button" className="underline underline-offset-2 disabled:opacity-50" disabled={cooldown > 0 || sending} onClick={() => void resend()}>
                  {cooldown > 0 ? `Rimanda il codice (${cooldown}s)` : 'Rimanda il codice'}
                </button>
                <button type="button" className="underline underline-offset-2" onClick={changeEmail}>
                  Cambia email
                </button>
              </div>
            </div>
          )}

          {done && (
            <div>
              <h1 className="tk-rise font-poster text-[30px] leading-[1.1]" style={rise(0, true)}>
                Si entra.
              </h1>
              <p className="tk-rise mt-2 text-[15px] font-semibold leading-snug text-ink-soft" style={rise(1, true)}>
                Da ora i tuoi allenamenti si salvano da soli nel cloud, e li ritrovi su qualsiasi telefono.
              </p>
              <div className="tk-rise mt-5" style={rise(2, true)}>
                <Button size="lg" fullWidth onClick={() => navigate(fromSettings ? '/settings' : '/', { replace: true })}>
                  Entra
                </Button>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-4 text-sm font-bold" style={{ color: COLOR.danger }}>
              {MESSAGES[error]}
            </p>
          )}
        </div>
      </main>

      <div className="pt-2 text-center" style={done ? { visibility: 'hidden' } : undefined}>
        <button type="button" className="tk-skip" onClick={leave}>
          {fromSettings ? 'Non ora' : 'Salta, usa l’app senza account'}
        </button>
      </div>
    </div>
  )
}
