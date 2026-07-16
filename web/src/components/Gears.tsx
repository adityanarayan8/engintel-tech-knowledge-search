type Props = { size?: number; className?: string }

function teeth(count: number, radius: number, length: number, width: number) {
  return Array.from({ length: count }, (_, i) => (
    <rect
      key={i}
      x={-width / 2}
      y={-(radius + length)}
      width={width}
      height={length + 2}
      rx={0.7}
      transform={`rotate(${(360 / count) * i})`}
    />
  ))
}

type GearProps = { cx: number; cy: number; r: number; count: number; spin?: 'cw' | 'ccw' }

function Gear({ cx, cy, r, count, spin }: GearProps) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <g className={spin ? `spin ${spin}` : undefined}>
        <g fill="currentColor">{teeth(count, r, r * 0.26, r * 0.3)}</g>
        <circle r={r} fill="currentColor" />
        <circle r={r * 0.42} fill="var(--bg)" />
      </g>
    </g>
  )
}

export function GearMark({ size = 22, className }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <Gear cx={9} cy={9} r={5.4} count={8} />
      <Gear cx={17.5} cy={17} r={3.8} count={7} />
    </svg>
  )
}

export function GearsPanel({ size = 190 }: Props) {
  return (
    <svg width={size} height={size * 0.72} viewBox="0 0 200 144" className="gearsart" aria-hidden="true">
      {/* Centre distances equal the sum of the two pitch radii, so the teeth
          actually mesh instead of floating near each other. */}
      <Gear cx={84} cy={62} r={34} count={12} spin="cw" />
      <Gear cx={135} cy={86} r={22} count={9} spin="ccw" />
      <Gear cx={124} cy={34} r={15} count={8} spin="ccw" />
      <g stroke="currentColor" strokeWidth="1" fill="none" opacity="0.55">
        <line x1="14" y1="130" x2="186" y2="130" />
        <line x1="14" y1="126" x2="14" y2="134" />
        <line x1="186" y1="126" x2="186" y2="134" />
      </g>
    </svg>
  )
}
