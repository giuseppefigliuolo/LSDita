/* eslint-disable react-refresh/only-export-components -- the module's API is a lookup record of illustration components */
import { COLOR } from '../../styles/tokens'

/*
 * Gym (bodybuilding) exercise illustrations, in the same style as the climbing
 * ones in ExerciseIllustration.tsx: 80×80 stick figures, plum body at 1.5px,
 * equipment in accents. Frames, benches and machines are mustard, cables teal,
 * loads (bars, plates, dumbbells, handles) poster red.
 */

type IllustrationProps = { size: number }

const FRAME = COLOR.mustard
const CABLE = COLOR.teal
const LOAD = COLOR.posterRed

function SvgWrap({ children, size }: { children: React.ReactNode; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      {children}
    </svg>
  )
}

/** A body segment chain (plum, 1.5px, round caps and joins) */
function Body({ points }: { points: string }) {
  return (
    <polyline
      points={points}
      stroke={COLOR.line}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  )
}

function Head({ x, y, r = 5 }: { x: number; y: number; r?: number }) {
  return <circle cx={x} cy={y} r={r} stroke={COLOR.line} strokeWidth="1.5" />
}

function Floor({ y, x1 = 10, x2 = 70 }: { y: number; x1?: number; x2?: number }) {
  return <line x1={x1} y1={y} x2={x2} y2={y} stroke={COLOR.inkMuted} strokeWidth="1" strokeDasharray="3 2" />
}

/** Equipment line: frames, benches, bars, cables */
function Gear({ points, color = FRAME, width = 2 }: { points: string; color?: string; width?: number }) {
  return (
    <polyline
      points={points}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  )
}

/** A dumbbell centred on (x, y), its handle along `angle` degrees */
function Dumbbell({ x, y, angle = 0 }: { x: number; y: number; angle?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <line x1="-3" y1="0" x2="3" y2="0" stroke={LOAD} strokeWidth="2" strokeLinecap="round" />
      <rect x="-6.5" y="-3.5" width="3.5" height="7" rx="1" fill={LOAD} />
      <rect x="3" y="-3.5" width="3.5" height="7" rx="1" fill={LOAD} />
    </g>
  )
}

/** A dumbbell seen end-on (handle pointing at the viewer) */
function DumbbellEnd({ x, y }: { x: number; y: number }) {
  return <rect x={x - 2.5} y={y - 4} width="5" height="8" rx="1.5" fill={LOAD} />
}

/** A barbell seen from the side: a plate with the bar end at its centre */
function Plate({ x, y, r = 6 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} stroke={LOAD} strokeWidth="2" />
      <circle cx={x} cy={y} r="1.3" fill={LOAD} />
    </g>
  )
}

/** A cable pulley wheel */
function Pulley({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r="2.5" stroke={FRAME} strokeWidth="1.5" fill={COLOR.mustard} fillOpacity="0.35" />
}

/** A cable handle / grip at (x, y) */
function Grip({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r="2" fill={LOAD} />
}

/** A motion arrow: a path plus a head at `tip` pointing along `angle` degrees */
function Arrow({ d, tip, angle }: { d: string; tip: [number, number]; angle: number }) {
  return (
    <g>
      <path d={d} stroke={LOAD} strokeWidth="1.2" strokeLinecap="round" fill="none" />
      <polygon points="1,0 -4,-2.6 -4,2.6" transform={`translate(${tip[0]} ${tip[1]}) rotate(${angle})`} fill={LOAD} />
    </g>
  )
}

// ── Shoulders ──

function DbShoulderPress({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      {/* bench: backrest behind the torso, seat, legs */}
      <rect x="33" y="12" width="14" height="38" rx="3" stroke={FRAME} strokeWidth="2" />
      <Gear points="22 50 58 50" width={2.5} />
      <Gear points="25 50 25 70" />
      <Gear points="55 50 55 70" />
      <Head x={40} y={20} />
      <Body points="40 25 40 48" />
      <Body points="26 10 28 24 40 29 52 24 54 10" />
      <Body points="31 70 32 55 40 48 48 55 49 70" />
      <Dumbbell x={26} y={9} />
      <Dumbbell x={54} y={9} />
    </SvgWrap>
  )
}

function RearDeltFly({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      {/* front view, bent over: the back rises behind a lowered head */}
      <path d="M29 37 Q40 21 51 37" stroke={COLOR.line} strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <Head x={40} y={40} />
      {/* arms spread wide to the sides */}
      <Body points="13 35 22 39 31 37 49 37 58 39 67 35" />
      {/* soft knees */}
      <Body points="36 68 33 57 37 46" />
      <Body points="44 68 47 57 43 46" />
      <DumbbellEnd x={12} y={35} />
      <DumbbellEnd x={68} y={35} />
      <Arrow d="M20 50 Q13 48 11 42" tip={[11, 42]} angle={-110} />
      <Arrow d="M60 50 Q67 48 69 42" tip={[69, 42]} angle={-70} />
    </SvgWrap>
  )
}

function LateralRaise({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Head x={40} y={14} />
      <Body points="40 19 40 46" />
      <Body points="17 24 29 26 40 24 51 26 63 24" />
      <Body points="34 68 40 46 46 68" />
      <DumbbellEnd x={16} y={24} />
      <DumbbellEnd x={64} y={24} />
      <Arrow d="M22 44 Q16 38 17 31" tip={[17, 31]} angle={-80} />
      <Arrow d="M58 44 Q64 38 63 31" tip={[63, 31]} angle={-100} />
    </SvgWrap>
  )
}

function WallLateralRaise({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="10 8 10 70" width={3} />
      <Head x={40} y={14} />
      {/* body leaning away from the wall */}
      <Body points="39 19 32 46" />
      <Body points="26 68 32 46 34 68" />
      {/* near hand on the wall, far arm raising the dumbbell */}
      <Body points="12 28 24 28 37 24 49 22 61 17" />
      <DumbbellEnd x={62} y={17} />
      <Arrow d="M50 38 Q60 34 63 26" tip={[63, 26]} angle={-70} />
    </SvgWrap>
  )
}

function CableLateralRaise({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="10 4 10 70" width={3} />
      <Pulley x={14} y={66} />
      {/* cable crossing in front of the body to the far hand */}
      <Gear points="14 66 58 23" color={CABLE} width={1.2} />
      <Head x={36} y={14} />
      <Body points="36 19 36 46" />
      <Body points="12 30 24 28 36 24 47 25 58 23" />
      <Body points="31 68 36 46 41 68" />
      <Grip x={58} y={23} />
      <Arrow d="M62 42 Q68 36 66 28" tip={[66, 28]} angle={-100} />
    </SvgWrap>
  )
}

// ── Arms ──

function OverheadCableCurl({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="70 4 70 70" width={3} />
      <Pulley x={66} y={8} />
      <Gear points="40 12 66 8" color={CABLE} width={1.2} />
      <Head x={31} y={16} />
      <Body points="31 21 31 46" />
      {/* upper arm raised toward the pulley, forearm curled to the forehead */}
      <Body points="31 25 45 20 40 12" />
      <Body points="27 68 31 46 36 68" />
      <Grip x={40} y={12} />
    </SvgWrap>
  )
}

function TricepsPushdown({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="62 4 62 70" width={3} />
      <Pulley x={58} y={8} />
      <Gear points="46 44 58 8" color={CABLE} width={1.2} />
      <Head x={33} y={14} />
      <Body points="33 19 33 46" />
      {/* elbow pinned at the side, forearm pressing down */}
      <Body points="33 24 35 36 46 44" />
      <Body points="29 68 33 46 37 68" />
      <Gear points="42 44 50 44" color={LOAD} width={2.5} />
      <Arrow d="M51 28 L51 40" tip={[51, 40]} angle={90} />
    </SvgWrap>
  )
}

function SingleArmPushdown({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Gear points="44 3 62 3" width={2.5} />
      <Pulley x={53} y={6} />
      <Gear points="53 9 53 45" color={CABLE} width={1.2} />
      <Head x={40} y={16} />
      <Body points="40 21 40 48" />
      {/* working arm: elbow in, forearm down to the handle */}
      <Body points="40 26 46 36 53 46" />
      {/* free hand on the hip */}
      <Body points="40 26 29 34 37 45" />
      <Body points="35 68 40 48 45 68" />
      <Gear points="50 47 56 47" color={LOAD} width={2.5} />
      <Arrow d="M62 30 L62 44" tip={[62, 44]} angle={90} />
    </SvgWrap>
  )
}

function RopeCableCurl({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="68 4 68 70" width={3} />
      <Pulley x={65} y={66} />
      <Gear points="49 37 65 66" color={CABLE} width={1.2} />
      <Head x={31} y={14} />
      <Body points="31 19 31 46" />
      {/* elbow at the side, forearm curling the rope up */}
      <Body points="31 24 33 36 44 29" />
      <Body points="27 68 31 46 35 68" />
      {/* rope: knotted end in the hand, down to the clip */}
      <Gear points="44 29 49 37" color={LOAD} width={2.5} />
      <circle cx="44" cy="29" r="2" fill={LOAD} />
      <Arrow d="M48 22 Q44 16 38 18" tip={[38, 18]} angle={165} />
    </SvgWrap>
  )
}

// ── Chest / back ──

function BenchPress({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={66} />
      <Gear points="14 50 54 50" width={3} />
      <Gear points="18 50 18 66" />
      <Gear points="50 50 50 66" />
      <Head x={17} y={44} />
      <Body points="22 45 48 45" />
      <Body points="48 45 61 47 62 65" />
      {/* arms up, bar over the chest */}
      <Body points="28 45 29 24" />
      <Plate x={29} y={21} r={7} />
    </SvgWrap>
  )
}

function DbBenchPress({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={66} />
      <Gear points="14 50 54 50" width={3} />
      <Gear points="18 50 18 66" />
      <Gear points="50 50 50 66" />
      <Head x={17} y={44} />
      <Body points="22 45 48 45" />
      <Body points="48 45 61 47 62 65" />
      {/* arms up, a dumbbell in each hand over the chest */}
      <Body points="28 45 29 24" />
      <Dumbbell x={29} y={21} />
      <Arrow d="M40 38 L40 26" tip={[40, 24]} angle={-90} />
    </SvgWrap>
  )
}

function SmithInclinePress({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={68} />
      {/* Smith rail behind the bar */}
      <Gear points="40 4 40 68" width={2} />
      {/* bench inclined ~15° */}
      <Gear points="19 44 58 54.5" width={3} />
      <Gear points="24 45.3 24 68" />
      <Gear points="54 53.4 54 68" />
      <Head x={24} y={39} />
      <Body points="29 41 52 48" />
      <Body points="52 48 63 50 64 67" />
      <Body points="32 42 34 22" />
      <Plate x={34} y={19} />
    </SvgWrap>
  )
}

function DbPullover({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={66} />
      <Gear points="24 50 58 50" width={3} />
      <Gear points="28 50 28 66" />
      <Gear points="54 50 54 66" />
      <Head x={22} y={44} />
      <Body points="27 45 54 45" />
      <Body points="54 45 64 44 65 65" />
      {/* long arms reaching back past the head, one dumbbell in both hands */}
      <Body points="31 45 21 36 13 30" />
      <Dumbbell x={9} y={27} angle={37} />
      <Arrow d="M18 20 Q30 12 40 30" tip={[40, 30]} angle={60} />
    </SvgWrap>
  )
}

function LatPulldown({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      {/* machine: upright, top beam with pulley, thigh pad, seat */}
      <Gear points="66 70 66 4 36 4" width={2.5} />
      <Pulley x={37} y={7} />
      <Gear points="66 42 44 42" />
      <circle cx="43" cy="43" r="3" fill={FRAME} />
      <Gear points="18 53 36 53" width={3} />
      <Gear points="27 53 27 70" />
      <Gear points="37 10 37 29" color={CABLE} width={1.2} />
      <Head x={25} y={20} />
      <Body points="26 25 30 51" />
      <Body points="30 51 44 48 46 68" />
      {/* elbows driven down, wide bar at the upper chest */}
      <Body points="27 30 26 42 36 30" />
      <Gear points="31 32 43 27" color={LOAD} width={2.5} />
    </SvgWrap>
  )
}

function SeatedCableRow({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="70 28 70 70" width={3} />
      <Pulley x={67} y={46} />
      <Gear points="34 46 67 46" color={CABLE} width={1.2} />
      {/* foot platform and seat */}
      <Gear points="58 49 62 64" width={2.5} />
      <Gear points="12 58 46 58" width={3} />
      <Gear points="16 58 16 70" />
      <Gear points="42 58 42 70" />
      <Head x={28} y={26} />
      <Body points="28 31 28 56" />
      <Body points="28 56 44 51 59 57" />
      {/* handles pulled to the belly, elbows behind */}
      <Body points="28 35 18 44 32 46" />
      <Grip x={33} y={46} />
    </SvgWrap>
  )
}

// ── Posterior chain ──

function RomanianDeadlift({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Head x={31} y={30} />
      {/* shins vertical, soft knees, hips pushed back, flat back */}
      <Body points="45 69 46 52 58 36 37 31" />
      {/* arms hanging straight down to the bar in front of the shins */}
      <Body points="38 32 38 51" />
      <Plate x={38} y={53} r={4.5} />
    </SvgWrap>
  )
}

function Hyperextension({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      {/* 45° bench: base, post, hip pad, ankle roller, foot plate */}
      <Gear points="36 70 74 70" width={2.5} />
      <Gear points="47 55 54 70" />
      <Gear points="43 51 50 58" width={4} />
      <circle cx="67" cy="61" r="2.5" fill={FRAME} />
      <Gear points="67 61 70 70" />
      <Head x={28} y={30} />
      {/* straight line from heels to head */}
      <Body points="32 34 46 48 64 66" />
      {/* arms crossed holding a plate on the chest */}
      <Body points="33 35 31 42 37 45" />
      <Gear points="32 40 38 46" color={LOAD} width={4} />
      <Arrow d="M22 48 Q14 42 16 32" tip={[16, 32]} angle={-80} />
    </SvgWrap>
  )
}

// ── Legs ──

function SmithReverseLunge({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      {/* Smith rail behind the bar */}
      <Gear points="51 4 51 70" width={2} />
      <Head x={39} y={18} />
      <Body points="39 23 40 50" />
      {/* front shin vertical, back knee near the floor */}
      <Body points="26 69 26 54 40 50 44 64 58 68" />
      <Body points="40 29 48 37 47 30" />
      <Plate x={47} y={29} r={5} />
    </SvgWrap>
  )
}

function SmithBulgarianSquat({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="51 4 51 70" width={2} />
      {/* bench behind, rear foot on it */}
      <Gear points="56 53 74 53" width={3} />
      <Gear points="60 53 60 70" />
      <Gear points="71 53 71 70" />
      <Head x={39} y={18} />
      <Body points="39 23 40 48" />
      <Body points="27 69 27 52 40 48 46 62 60 52" />
      <Body points="40 29 48 37 47 30" />
      <Plate x={47} y={29} r={5} />
    </SvgWrap>
  )
}

// ── Bodybuilding machines, benches and cables ──

function SmithHighInclinePress({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={68} />
      <Gear points="46 4 46 68" />
      {/* bench at 45° */}
      <Gear points="15 32 38 55 52 55" width={3} />
      <Gear points="34 55 34 68" />
      <Gear points="48 55 48 68" />
      <Head x={18} y={25} />
      <Body points="23 29 41 50 56 47 58 67" />
      <Body points="28 34 40 30 45 17" />
      <Plate x={46} y={14} r={6} />
    </SvgWrap>
  )
}

function DbInclinePress({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={68} />
      {/* bench at 30° */}
      <Gear points="12 40 42 56 54 56" width={3} />
      <Gear points="22 46 22 68" />
      <Gear points="48 56 48 68" />
      <Head x={16} y={33} />
      <Body points="21 37 44 51 58 48 60 67" />
      <Body points="28 41 31 20" />
      <Dumbbell x={31} y={17} angle={0} />
      <Arrow d="M42 34 L42 21" tip={[42, 20]} angle={-90} />
    </SvgWrap>
  )
}

function DbFly({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      {/* seen from the feet: the bench under the back, arms opening wide */}
      <rect x="31" y="46" width="18" height="6" rx="2" stroke={FRAME} strokeWidth="2" />
      <Gear points="40 52 40 70" />
      <Head x={40} y={38} />
      <Body points="12 30 22 40 34 44 46 44 58 40 68 30" />
      <DumbbellEnd x={11} y={27} />
      <DumbbellEnd x={69} y={27} />
      <Arrow d="M18 20 Q24 10 33 9" tip={[33, 9]} angle={-5} />
      <Arrow d="M62 20 Q56 10 47 9" tip={[47, 9]} angle={185} />
    </SvgWrap>
  )
}

function PecDeckFly({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={72} />
      {/* backrest, seat, the two pads the forearms push together */}
      <rect x="33" y="14" width="14" height="38" rx="3" stroke={FRAME} strokeWidth="2" />
      <Gear points="26 53 54 53" width={3} />
      <Gear points="40 53 40 72" />
      <Head x={40} y={20} />
      <Body points="40 25 40 50" />
      <Body points="20 20 20 34 40 30 60 34 60 20" />
      <Body points="31 71 31 55 40 50 49 55 49 71" />
      <Gear points="25 18 25 34" width={4} />
      <Gear points="55 18 55 34" width={4} />
      <Arrow d="M8 28 L14 28" tip={[15, 28]} angle={0} />
      <Arrow d="M72 28 L66 28" tip={[65, 28]} angle={180} />
    </SvgWrap>
  )
}

function ChestPressMachine({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="16 18 22 54" width={3.5} />
      <Gear points="18 55 42 55" width={3} />
      <Gear points="28 55 28 70" />
      <Gear points="66 6 66 70" width={2.5} />
      <Head x={27} y={17} />
      <Body points="27 22 29 52" />
      <Body points="29 52 47 51 49 69" />
      <Body points="28 28 38 36 52 31" />
      <Gear points="52 25 52 37" color={LOAD} width={2.5} />
      <Gear points="52 31 66 20" />
      <Arrow d="M56 44 L63 44" tip={[64, 44]} angle={0} />
    </SvgWrap>
  )
}

function SmithShoulderPress({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="47 4 47 70" />
      {/* backrest at 75° */}
      <Gear points="22 26 29 55 45 55" width={3} />
      <Gear points="36 55 36 70" />
      <Head x={30} y={21} />
      <Body points="30 26 34 52 50 51 51 69" />
      <Body points="31 31 43 32 46 15" />
      <Plate x={47} y={12} r={6} />
    </SvgWrap>
  )
}

function CableRearDelt({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="8 4 8 70" width={2.5} />
      <Gear points="72 4 72 70" width={2.5} />
      <Pulley x={12} y={8} />
      <Pulley x={68} y={8} />
      {/* the cables cross: each hand pulls the opposite one */}
      <Gear points="68 8 17 30" color={CABLE} width={1.2} />
      <Gear points="12 8 63 30" color={CABLE} width={1.2} />
      <Head x={40} y={16} />
      <Body points="40 21 40 47" />
      <Body points="17 30 28 29 40 27 52 29 63 30" />
      <Body points="34 69 40 47 46 69" />
      <Grip x={17} y={30} />
      <Grip x={63} y={30} />
      <Arrow d="M22 42 L15 42" tip={[14, 42]} angle={180} />
      <Arrow d="M58 42 L65 42" tip={[66, 42]} angle={0} />
    </SvgWrap>
  )
}

function RearDeltMachine({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={72} />
      {/* facing the pad: chest on it, arms opening behind */}
      <Head x={40} y={16} />
      <Body points="40 21 40 50" />
      <rect x="33" y="28" width="14" height="22" rx="3" stroke={FRAME} strokeWidth="2" />
      <Gear points="26 53 54 53" width={3} />
      <Gear points="40 53 40 72" />
      <Body points="12 28 25 30 40 26 55 30 68 28" />
      <Body points="31 71 31 55 40 50 49 55 49 71" />
      <Grip x={12} y={28} />
      <Grip x={68} y={28} />
      <Arrow d="M26 40 Q17 41 13 36" tip={[13, 36]} angle={-120} />
      <Arrow d="M54 40 Q63 41 67 36" tip={[67, 36]} angle={-60} />
    </SvgWrap>
  )
}

function CableUprightRow({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="70 34 70 70" width={2.5} />
      <Pulley x={66} y={66} />
      <Gear points="42 32 66 66" color={CABLE} width={1.2} />
      <Head x={36} y={14} />
      <Body points="36 19 36 46" />
      {/* elbows high and out, hands at the chest */}
      <Body points="36 24 26 24 38 32" />
      <Body points="36 24 48 23 44 32" />
      <Body points="31 69 36 46 41 69" />
      <Gear points="36 32 46 32" color={LOAD} width={2.5} />
      <Arrow d="M54 40 L54 28" tip={[54, 27]} angle={-90} />
    </SvgWrap>
  )
}

function CableFrontRaise({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="10 34 10 70" width={2.5} />
      <Pulley x={14} y={66} />
      <Gear points="14 66 58 25" color={CABLE} width={1.2} />
      <Head x={32} y={14} />
      <Body points="32 19 32 46" />
      <Body points="32 25 45 26 58 25" />
      <Body points="28 69 32 46 37 69" />
      <Grip x={58} y={25} />
      <Arrow d="M61 42 Q66 36 64 29" tip={[64, 29]} angle={-100} />
    </SvgWrap>
  )
}

function WeightedCrunch({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={64} />
      {/* shoulders off the floor, a plate on the chest */}
      <Body points="24 45 33 55 46 60" />
      <Body points="46 60 56 44 64 62" />
      <Head x={19} y={41} />
      <Body points="26 47 33 44" />
      <Plate x={35} y={42} r={5.5} />
      <Arrow d="M15 30 Q22 23 31 27" tip={[31, 27]} angle={25} />
    </SvgWrap>
  )
}

function Plank({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={64} />
      <Head x={14} y={38} />
      <Body points="19 41 40 47 66 58 67 63" />
      <Body points="23 43 24 62 13 62" />
    </SvgWrap>
  )
}

function TBarRow({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      {/* chest pad and the bar on its pivot */}
      <Gear points="26 38 44 30" width={4} />
      <Gear points="36 35 40 70" />
      <Gear points="68 66 24 58" color={LOAD} width={2.5} />
      <circle cx="68" cy="66" r="3" fill={FRAME} />
      <Head x={22} y={27} />
      <Body points="27 31 48 41" />
      <Body points="48 41 46 55 52 69" />
      <Body points="30 33 36 46 30 57" />
      <Plate x={22} y={58} r={5.5} />
      <Arrow d="M14 52 L14 40" tip={[14, 39]} angle={-90} />
    </SvgWrap>
  )
}

function StraightArmPulldown({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="66 4 66 70" width={3} />
      <Pulley x={62} y={8} />
      <Gear points="50 40 62 8" color={CABLE} width={1.2} />
      <Head x={27} y={19} />
      {/* slight hinge, arms long from the pulley down to the thighs */}
      <Body points="29 24 35 47" />
      <Body points="30 29 50 40" />
      <Body points="34 69 37 58 35 47" />
      <Body points="28 69 32 58 35 47" />
      <Gear points="47 43 53 37" color={LOAD} width={2.5} />
      <Arrow d="M58 34 Q59 46 50 54" tip={[50, 54]} angle={140} />
    </SvgWrap>
  )
}

function DbRomanianDeadlift({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Head x={31} y={30} />
      <Body points="45 69 46 52 58 36 37 31" />
      <Body points="38 32 38 50" />
      <Dumbbell x={38} y={53} angle={0} />
      <Arrow d="M22 44 L22 56" tip={[22, 57]} angle={90} />
    </SvgWrap>
  )
}

function SeatedLegCurl({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={72} />
      <Gear points="17 20 21 48" width={3.5} />
      <Gear points="18 49 42 49" width={3} />
      <Gear points="28 49 28 72" />
      <Head x={26} y={16} />
      <Body points="26 21 28 46" />
      <Body points="27 27 36 38 40 44" />
      {/* knees over the edge, heels pulled under the seat */}
      <Body points="28 46 48 45 42 63" />
      <circle cx="39" cy="62" r="3" fill={FRAME} />
      <Gear points="48 48 39 62" />
      <Arrow d="M62 48 Q62 62 51 66" tip={[51, 66]} angle={165} />
    </SvgWrap>
  )
}

function LyingLegCurl({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={68} />
      <Gear points="12 48 56 48" width={3} />
      <Gear points="18 48 18 68" />
      <Gear points="50 48 50 68" />
      <Head x={12} y={40} />
      <Body points="17 43 40 44 54 44" />
      <Body points="20 43 18 54" />
      {/* face down, heels curled to the glutes */}
      <Body points="54 44 57 24" />
      <circle cx="53" cy="25" r="3" fill={FRAME} />
      <Gear points="54 48 53 25" />
      <Arrow d="M71 40 Q72 26 63 20" tip={[63, 20]} angle={205} />
    </SvgWrap>
  )
}

function InclineDbCurl({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={68} />
      <Gear points="16 28 34 54 48 54" width={3} />
      <Gear points="30 54 30 68" />
      <Gear points="44 54 44 68" />
      <Head x={23} y={19} />
      <Body points="26 24 38 50 54 48 56 67" />
      {/* the arm hangs behind the body, the forearm curls */}
      <Body points="28 29 29 45 40 36" />
      <Dumbbell x={42} y={34} angle={50} />
      <Arrow d="M46 48 Q53 42 50 32" tip={[50, 32]} angle={-110} />
    </SvgWrap>
  )
}

function EzBarCurl({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Head x={34} y={14} />
      <Body points="34 19 34 46" />
      <Body points="34 24 35 37 48 30" />
      <Body points="30 69 34 46 38 69" />
      <Plate x={50} y={29} r={5.5} />
      <Arrow d="M56 46 Q63 40 61 30" tip={[61, 30]} angle={-100} />
    </SvgWrap>
  )
}

function FrenchPress({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={66} />
      <Gear points="18 50 58 50" width={3} />
      <Gear points="22 50 22 66" />
      <Gear points="54 50 54 66" />
      <Head x={23} y={44} />
      <Body points="28 45 52 45" />
      <Body points="52 45 64 46 65 65" />
      {/* upper arm still, the bar comes down behind the forehead */}
      <Body points="33 45 30 26 17 31" />
      <Plate x={14} y={32} r={5.5} />
      <Arrow d="M16 21 Q21 13 29 14" tip={[29, 14]} angle={10} />
    </SvgWrap>
  )
}

function OverheadTricepsExtension({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      <Gear points="10 4 10 70" width={3} />
      <Pulley x={14} y={62} />
      <Gear points="26 25 14 62" color={CABLE} width={1.2} />
      <Head x={40} y={20} />
      <Body points="39 25 39 48" />
      {/* elbow up by the ear, the hand behind the head */}
      <Body points="39 29 36 8 26 23" />
      <Body points="39 29 48 37 41 45" />
      <Body points="34 69 39 48 45 69" />
      <Grip x={26} y={24} />
      <Arrow d="M20 18 Q21 8 29 4" tip={[29, 4]} angle={-20} />
    </SvgWrap>
  )
}

function BarbellSquat({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={70} />
      {/* heels on a wedge, bar on the upper back */}
      <polygon points="30,70 42,70 30,65" fill={FRAME} />
      <Head x={42} y={20} />
      <Body points="39 25 27 46" />
      <Body points="27 46 46 48 36 65 45 69" />
      <Body points="38 29 46 34 40 26" />
      <Plate x={35} y={27} r={6.5} />
      <Arrow d="M62 34 L62 50" tip={[62, 51]} angle={90} />
    </SvgWrap>
  )
}

function LegPress({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={72} />
      {/* back low on the pad, feet on the sled of the 45° rail */}
      <Gear points="8 40 26 62 40 62" width={3.5} />
      <Gear points="32 62 32 72" />
      <Gear points="46 68 74 22" width={2} />
      <Gear points="49 31 63 40" width={3.5} />
      <Head x={11} y={34} />
      <Body points="16 38 30 57" />
      <Body points="30 57 38 38 54 37" />
      <Body points="19 42 30 48 34 58" />
      <Plate x={65} y={30} r={6} />
      <Arrow d="M44 22 L51 14" tip={[52, 13]} angle={-49} />
    </SvgWrap>
  )
}

function HackSquat({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={72} />
      {/* back on the sliding pad of the inclined rail, feet on the plate */}
      <Gear points="16 6 50 68" width={2} />
      <Gear points="19 21 33 46" width={4} />
      <Gear points="46 70 68 58" width={3.5} />
      <Head x={24} y={14} />
      <Body points="28 19 38 42" />
      <Body points="38 42 56 41 56 63" />
      <Body points="29 23 37 24 30 17" />
      <Plate x={20} y={26} r={5.5} />
      <Arrow d="M64 30 L70 41" tip={[70.5, 42]} angle={61} />
    </SvgWrap>
  )
}

function LegExtension({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Floor y={72} />
      <Gear points="17 20 21 48" width={3.5} />
      <Gear points="18 49 42 49" width={3} />
      <Gear points="28 49 28 72" />
      <Head x={26} y={16} />
      <Body points="26 21 28 46" />
      <Body points="27 27 34 38 38 46" />
      <Body points="28 46 47 45 66 38" />
      <circle cx="65" cy="34" r="3" fill={FRAME} />
      <Gear points="46 49 62 41" />
      <Arrow d="M66 60 Q74 54 73 45" tip={[73, 45]} angle={-95} />
    </SvgWrap>
  )
}

function Treadmill({ size }: IllustrationProps) {
  return (
    <SvgWrap size={size}>
      <Gear points="10 68 66 62" width={4} />
      <Gear points="62 62 68 26 58 24" width={2.5} />
      <Head x={38} y={14} />
      <Body points="38 19 37 42" />
      <Body points="38 25 46 33 53 29" />
      <Body points="38 25 30 33 33 41" />
      <Body points="37 42 46 52 47 63" />
      <Body points="37 42 32 54 22 60" />
    </SvgWrap>
  )
}

export const gymIllustrations: Record<string, React.FC<{ size: number }>> = {
  'db-shoulder-press': DbShoulderPress,
  'rear-delt-fly': RearDeltFly,
  'lateral-raise': LateralRaise,
  'overhead-cable-curl': OverheadCableCurl,
  'triceps-pushdown': TricepsPushdown,
  'smith-reverse-lunge': SmithReverseLunge,
  'bench-press': BenchPress,
  'db-bench-press': DbBenchPress,
  'lat-pulldown': LatPulldown,
  'db-pullover': DbPullover,
  'cable-lateral-raise': CableLateralRaise,
  'romanian-deadlift': RomanianDeadlift,
  'hyperextension': Hyperextension,
  'rope-cable-curl': RopeCableCurl,
  'single-arm-pushdown': SingleArmPushdown,
  'smith-incline-press': SmithInclinePress,
  'seated-cable-row': SeatedCableRow,
  'wall-lateral-raise': WallLateralRaise,
  'smith-bulgarian-squat': SmithBulgarianSquat,
  'smith-high-incline-press': SmithHighInclinePress,
  'db-incline-press': DbInclinePress,
  'db-fly': DbFly,
  'pec-deck-fly': PecDeckFly,
  'chest-press-machine': ChestPressMachine,
  'smith-shoulder-press': SmithShoulderPress,
  'cable-rear-delt': CableRearDelt,
  'rear-delt-machine': RearDeltMachine,
  'cable-upright-row': CableUprightRow,
  'cable-front-raise': CableFrontRaise,
  'weighted-crunch': WeightedCrunch,
  'plank': Plank,
  'tbar-row': TBarRow,
  'straight-arm-pulldown': StraightArmPulldown,
  'db-romanian-deadlift': DbRomanianDeadlift,
  'seated-leg-curl': SeatedLegCurl,
  'lying-leg-curl': LyingLegCurl,
  'incline-db-curl': InclineDbCurl,
  'ez-bar-curl': EzBarCurl,
  'french-press': FrenchPress,
  'overhead-triceps-extension': OverheadTricepsExtension,
  'barbell-squat': BarbellSquat,
  'leg-press': LegPress,
  'hack-squat': HackSquat,
  'leg-extension': LegExtension,
  'treadmill': Treadmill,
}
