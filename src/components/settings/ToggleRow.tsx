import type { ReactNode } from 'react'
import Card from '../ui/Card'
import Switch from '../ui/Switch'

export default function ToggleRow({
  label,
  description,
  enabled,
  onToggle,
  children,
}: {
  label: string
  description: string
  enabled: boolean
  onToggle: () => void
  /** Extra small print under the description */
  children?: ReactNode
}) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-plum">{label}</p>
          <p className="text-xs text-brown">{description}</p>
          {children}
        </div>
        <Switch checked={enabled} onChange={onToggle} label={label} />
      </div>
    </Card>
  )
}
