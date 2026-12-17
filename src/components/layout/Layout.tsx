import { Outlet, useLocation } from 'react-router-dom'
import BottomNav from '../ui/BottomNav'
import PageSuspense from './PageLoad'
import { COLOR } from '../../styles/tokens'

export default function Layout() {
  const { pathname } = useLocation()

  return (
    <div className="flex flex-col min-h-dvh bg-page relative overflow-x-hidden">
      {/* Safe-area handling is global — see #root padding-top and body::before
          cover in index.css. Works on ALL routes (incl. WorkoutDay/ActiveWorkout
          which render outside this Layout). */}

      {/* ── Large psychedelic illustrations — fixed at screen edges ── */}
      {/* Home keeps a clean background behind its sunburst header */}
      {pathname !== '/' && <PsychedelicDecor />}

      {/* ── Page content ── */}
      {/* Room for the nav (64px tall, --nav-bottom over the screen edge) and 36px of air */}
      <main className="flex-1 pb-[calc(var(--nav-bottom)+100px)] relative z-10">
        {/* A tab's page still downloading: the bar stays, the page says so */}
        <PageSuspense>
          <Outlet />
        </PageSuspense>
      </main>

      <BottomNav />
    </div>
  )
}

/* ─── Full psychedelic illustrations ─── */
function PsychedelicDecor() {
  return (
    <div className="pointer-events-none select-none" aria-hidden="true">

      {/* ── Top-right: Large sunflower (12 outer + 8 inner petals + 3 rings) ── */}
      <svg viewBox="0 0 260 260" width={260} height={260}
        className="decor fixed -top-16 -right-16 z-0 opacity-35">
        <g transform="translate(130,130)">
          {/* Sun rays */}
          {Array.from({ length: 16 }, (_, i) => (
            <line key={`ray-${i}`}
              x1={0} y1={-75} x2={0} y2={-110}
              stroke={COLOR.mustard} strokeWidth={3} strokeLinecap="round"
              transform={`rotate(${i * 22.5})`} opacity={0.7}
            />
          ))}
          {/* Outer petals — orange */}
          {Array.from({ length: 12 }, (_, i) => (
            <ellipse key={`op-${i}`}
              cx={0} cy={-62} rx={11} ry={28}
              fill={COLOR.posterRed} transform={`rotate(${i * 30})`}
            />
          ))}
          {/* Inner petals — gold, rotated 15° offset */}
          {Array.from({ length: 12 }, (_, i) => (
            <ellipse key={`ip-${i}`}
              cx={0} cy={-50} rx={8} ry={20}
              fill={COLOR.mustard} transform={`rotate(${i * 30 + 15})`}
            />
          ))}
          {/* Center rings */}
          <circle r={32} fill={COLOR.violet} />
          <circle r={23} fill={COLOR.posterRed} />
          <circle r={14} fill={COLOR.mustard} />
          <circle r={7}  fill={COLOR.ink} />
        </g>
      </svg>

      {/* ── Bottom-left: Large cosmic flower (teal + violet) ── */}
      <svg viewBox="0 0 240 240" width={240} height={240}
        className="decor fixed bottom-14 -left-16 z-0 opacity-30">
        <g transform="translate(120,120)">
          {/* Outer petals — violet */}
          {Array.from({ length: 8 }, (_, i) => (
            <ellipse key={`vp-${i}`}
              cx={0} cy={-58} rx={14} ry={35}
              fill={COLOR.violet} transform={`rotate(${i * 45})`}
            />
          ))}
          {/* Inner petals — teal, 22.5° offset */}
          {Array.from({ length: 8 }, (_, i) => (
            <ellipse key={`tp-${i}`}
              cx={0} cy={-46} rx={9} ry={24}
              fill={COLOR.teal} transform={`rotate(${i * 45 + 22.5})`}
            />
          ))}
          <circle r={28} fill={COLOR.green} />
          <circle r={18} fill={COLOR.teal} />
          <circle r={9}  fill={COLOR.mustard} />
          <circle r={4}  fill={COLOR.ink} />
        </g>
      </svg>

      {/* ── Top-left: Peace symbol ── */}
      <svg viewBox="0 0 130 130" width={130} height={130}
        className="decor fixed -top-4 -left-4 z-0 opacity-28">
        <g transform="translate(65,65)">
          <circle cx={0} cy={0} r={52} fill={COLOR.green} opacity={0.6} />
          <circle cx={0} cy={0} r={52} fill="none" stroke={COLOR.line} strokeWidth={6} />
          <line x1={0} y1={-52} x2={0} y2={52} stroke={COLOR.line} strokeWidth={6} />
          <line x1={-45} y1={26} x2={0} y2={0} stroke={COLOR.line} strokeWidth={6} />
          <line x1={45} y1={26} x2={0} y2={0} stroke={COLOR.line} strokeWidth={6} />
          <circle cx={0} cy={0} r={42} fill={COLOR.green} opacity={0.4} />
        </g>
      </svg>

      {/* ── Mid-right: Small star flower (coral + gold) ── */}
      <svg viewBox="0 0 160 160" width={160} height={160}
        className="decor fixed top-[42%] -right-10 z-0 opacity-25">
        <g transform="translate(80,80)">
          {Array.from({ length: 6 }, (_, i) => (
            <ellipse key={`sf-${i}`}
              cx={0} cy={-35} rx={8} ry={22}
              fill={COLOR.posterRed} transform={`rotate(${i * 60})`}
            />
          ))}
          {Array.from({ length: 6 }, (_, i) => (
            <ellipse key={`sg-${i}`}
              cx={0} cy={-28} rx={5} ry={15}
              fill={COLOR.mustard} transform={`rotate(${i * 60 + 30})`}
            />
          ))}
          <circle r={16} fill={COLOR.posterRed} />
          <circle r={8}  fill={COLOR.mustard} />
        </g>
      </svg>

      {/* ── Bottom-right: Peace symbol (small) ── */}
      <svg viewBox="0 0 100 100" width={100} height={100}
        className="decor fixed bottom-24 -right-3 z-0 opacity-22">
        <g transform="translate(50,50)">
          <circle cx={0} cy={0} r={40} fill={COLOR.mustard} opacity={0.5} />
          <circle cx={0} cy={0} r={40} fill="none" stroke={COLOR.line} strokeWidth={5} />
          <line x1={0} y1={-40} x2={0} y2={40} stroke={COLOR.line} strokeWidth={5} />
          <line x1={-34.6} y1={20} x2={0} y2={0} stroke={COLOR.line} strokeWidth={5} />
          <line x1={34.6} y1={20} x2={0} y2={0} stroke={COLOR.line} strokeWidth={5} />
        </g>
      </svg>

      {/* ── Mid-left: Daisy accent ── */}
      <svg viewBox="0 0 120 120" width={120} height={120}
        className="decor fixed top-[18%] -left-8 z-0 opacity-22">
        <g transform="translate(60,60)">
          {Array.from({ length: 8 }, (_, i) => (
            <ellipse key={`da-${i}`}
              cx={0} cy={-28} rx={7} ry={18}
              fill={COLOR.mustard} transform={`rotate(${i * 45})`}
            />
          ))}
          <circle r={14} fill={COLOR.posterRed} />
          <circle r={7}  fill={COLOR.mustard} />
        </g>
      </svg>

    </div>
  )
}
