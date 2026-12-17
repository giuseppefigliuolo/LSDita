import { useEffect, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import './ticket.css'

/** The ticket's own size; on narrower screens it is scaled down whole */
const WIDTH = 330
const HEIGHT = 210

export type TicketSide = 'front' | 'back'

interface TicketProps {
  side: TicketSide
  /** Swaying (the email step); still otherwise */
  sway: boolean
  /** "N° 0017": the ticket's number */
  number: string
  /** "INTESTATO A …", in capitals on the back */
  holder: string
  /** The digits typed, as many as are showing yet */
  digits: string
  /** The box the next digit goes in has the orange ring */
  activeBox: number | null
  /** The boxes bob while the code is being checked */
  checking: boolean
  /** Restarts the boxes' shake on each wrong code (odd/even alternate the animation) */
  shake: number
  /** The AMMESSO stamp, with the date */
  stamped: string | null
  /** The real code field, laid over the boxes (the only part not aria-hidden) */
  codeField?: ReactNode
}

function useTicketScale() {
  const read = () => Math.min(WIDTH, (typeof window === 'undefined' ? WIDTH + 60 : window.innerWidth) - 60) / WIDTH
  const [scale, setScale] = useState(read)
  useEffect(() => {
    const onResize = () => setScale(read())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return scale
}

const SPARKS = [0, 60, 120, 180, 240, 300]

/**
 * The admission ticket of the login screen: falls in, sways with a
 * holographic light in phase with it, follows the finger, flips over for
 * the code and takes the AMMESSO stamp. Decoration only: everything it says
 * is also in the page's texts and fields.
 */
export default function Ticket({
  side,
  sway,
  number,
  holder,
  digits,
  activeBox,
  checking,
  shake,
  stamped,
  codeField,
}: TicketProps) {
  const scale = useTicketScale()
  const [tilt, setTilt] = useState<{ x: number; y: number } | null>(null)

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    setTilt({ x: (0.5 - py) * 16, y: (px - 0.5) * 20 })
  }
  const release = () => setTilt(null)

  const mode = tilt ? 'tk-tilting' : sway ? 'tk-swaying' : ''
  const tiltStyle: CSSProperties | undefined = tilt
    ? { transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }
    : undefined
  const light = { '--tk-light': `${tilt ? 50 - tilt.y * 2.6 : 70}%` } as CSSProperties

  const light2 = (
    <>
      <div className="tk-sheen" />
      <div className="tk-foil" />
    </>
  )

  return (
    <div className="tk-frame" style={{ width: WIDTH * scale, height: HEIGHT * scale }} data-testid="ticket">
      <div className="tk-scale" style={{ transform: `scale(${scale})` }}>
        <div
          className={`tk-stage ${mode} ${stamped ? 'tk-thud' : ''}`}
          style={light}
          onPointerMove={onPointerMove}
          onPointerLeave={release}
          onPointerUp={release}
          onPointerCancel={release}
        >
          <div className="tk-tilt" style={tiltStyle}>
            <div className="tk-flipper" data-flipped={side === 'back'}>
              <div className="tk-face tk-front" aria-hidden="true">
                <div className="tk-main">
                  <p className="tk-mono">Ingresso riservato · N° {number}</p>
                  <img className="tk-logo" src={`${import.meta.env.BASE_URL}icons/logo-straight.png`} alt="" draggable={false} />
                  <p className="tk-tour">Beta Tour '26</p>
                  <p className="tk-mono">1 scalatore · non cedibile</p>
                </div>
                <div className="tk-stub">
                  <span className="tk-hole tk-hole-top" />
                  <span className="tk-stub-text">AMMESSO ✦ 1</span>
                  <span className="tk-hole tk-hole-bottom" />
                </div>
                {light2}
              </div>

              <div className="tk-face tk-back" data-testid="ticket-back">
                <div className="tk-main">
                  <p className="tk-mono" aria-hidden="true">Codice d'ingresso</p>
                  <div
                    className={`tk-boxes ${checking ? 'tk-checking' : ''} ${shake ? (shake % 2 ? 'tk-shake-a' : 'tk-shake-b') : ''}`}
                  >
                    {Array.from({ length: 6 }, (_, i) => (
                      <span key={i} className="tk-box" data-active={activeBox === i} aria-hidden="true" data-testid="code-box">
                        {digits[i] && (
                          <span key={digits[i] + i} className="tk-digit">
                            {digits[i]}
                          </span>
                        )}
                      </span>
                    ))}
                    {codeField}
                  </div>
                  <p className="tk-mono" aria-hidden="true" style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    Intestato a {holder}
                  </p>
                </div>
                <div className="tk-stub" aria-hidden="true">
                  <span className="tk-hole tk-hole-top" />
                  <span className="tk-stub-text">BETA ✦ '26</span>
                  <span className="tk-hole tk-hole-bottom" />
                </div>
                {stamped && (
                  <div className="tk-stamp" aria-hidden="true" data-testid="stamp">
                    <span className="tk-stamp-word">Ammesso</span>
                    <span className="tk-stamp-date">{stamped}</span>
                    {SPARKS.map((a) => (
                      <span key={a} className="tk-spark" style={{ '--a': `${a}deg` } as CSSProperties}>
                        ✦
                      </span>
                    ))}
                  </div>
                )}
                {light2}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
