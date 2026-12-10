import type { ReactNode, SVGProps } from 'react'

/**
 * A few Lucide icons (lucide.dev, ISC), drawn inline like the app's other
 * icons rather than pulled in as a package. Decorative: hidden from screen
 * readers, sized by `className`, coloured by `currentColor`.
 */
type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'>

function Lucide({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  )
}

/** lucide `flame` */
export function FlameIcon(props: IconProps) {
  return (
    <Lucide {...props}>
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </Lucide>
  )
}

/** lucide `arrow-left-right` */
export function ArrowLeftRightIcon(props: IconProps) {
  return (
    <Lucide {...props}>
      <path d="M8 3 4 7l4 4" />
      <path d="M4 7h16" />
      <path d="m16 21 4-4-4-4" />
      <path d="M20 17H4" />
    </Lucide>
  )
}

/** lucide `play`, filled */
export function PlayIcon(props: IconProps) {
  return (
    <Lucide fill="currentColor" {...props}>
      <polygon points="6 3 20 12 6 21 6 3" />
    </Lucide>
  )
}
