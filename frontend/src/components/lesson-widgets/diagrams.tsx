import type { ReactNode } from 'react'

/**
 * Didactic diagrams for the lessons, inserted with a `diagram` widget whose payload is the key:
 *
 *     ```widget
 *     diagram
 *     mill-axes
 *     ```
 *
 * They are inline SVG drawn with the platform palette, so they scale with the page and need no image files.
 * Colours follow the G-code viewer: cyan = cut/tool path, amber = material or feed, grey dashed = rapid.
 */

const C = {
  cyan: '#22d3ee',
  amber: '#fbbf24',
  emerald: '#34d399',
  rose: '#fb7185',
  violet: '#a78bfa',
  grey: '#8592ab',
  text: '#e7edf7',
  muted: '#a7b4c9',
  line: '#2a3852',
  metal: '#1c273b',
  metalLight: '#2a3852',
  panel: '#0f1623',
}

// ---------------------------------------------------------------- primitives

function Arrow({
  x1,
  y1,
  x2,
  y2,
  color = C.muted,
  width = 2,
  dashed = false,
  head = 9,
}: {
  x1: number
  y1: number
  x2: number
  y2: number
  color?: string
  width?: number
  dashed?: boolean
  head?: number
}) {
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const bx = x2 - head * Math.cos(angle)
  const by = y2 - head * Math.sin(angle)
  const nx = (head / 2) * Math.sin(angle)
  const ny = (head / 2) * Math.cos(angle)
  return (
    <g>
      <line x1={x1} y1={y1} x2={bx} y2={by} stroke={color} strokeWidth={width} strokeDasharray={dashed ? '6 5' : undefined} />
      <polygon points={`${x2},${y2} ${bx + nx},${by - ny} ${bx - nx},${by + ny}`} fill={color} />
    </g>
  )
}

function T({
  x,
  y,
  children,
  color = C.muted,
  size = 13,
  anchor = 'start',
  weight = 400,
}: {
  x: number
  y: number
  children: ReactNode
  color?: string
  size?: number
  anchor?: 'start' | 'middle' | 'end'
  weight?: number
}) {
  return (
    <text x={x} y={y} fill={color} fontSize={size} textAnchor={anchor} fontWeight={weight}>
      {children}
    </text>
  )
}

/** Arrowhead for the end of an SVG arc, pointing along `angle` (radians, screen coordinates). */
function Head({ x, y, angle, color, size = 9 }: { x: number; y: number; angle: number; color: string; size?: number }) {
  const bx = x - size * Math.cos(angle)
  const by = y - size * Math.sin(angle)
  const nx = (size / 2) * Math.sin(angle)
  const ny = (size / 2) * Math.cos(angle)
  return <polygon points={`${x},${y} ${bx + nx},${by - ny} ${bx - nx},${by + ny}`} fill={color} />
}

/** Machine (M) or workpiece (W) zero symbol: a circle with two filled opposite quadrants. */
function ZeroSymbol({ x, y, color }: { x: number; y: number; color: string }) {
  const r = 9
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={C.panel} stroke={color} strokeWidth={2} />
      <path d={`M${x},${y} L${x + r},${y} A${r},${r} 0 0 1 ${x},${y + r} Z`} fill={color} />
      <path d={`M${x},${y} L${x - r},${y} A${r},${r} 0 0 1 ${x},${y - r} Z`} fill={color} />
    </g>
  )
}

function Legend({ x, y, items }: { x: number; y: number; items: { color: string; label: string; dashed?: boolean }[] }) {
  return (
    <g>
      {items.map((item, i) => (
        <g key={item.label} transform={`translate(${x}, ${y + i * 20})`}>
          <line x1={0} y1={-4} x2={22} y2={-4} stroke={item.color} strokeWidth={3} strokeDasharray={item.dashed ? '5 4' : undefined} />
          <T x={30} y={0} size={12}>
            {item.label}
          </T>
        </g>
      ))}
    </g>
  )
}

// ---------------------------------------------------------------- diagrams

export function MillAxes() {
  // Oblique projection: X to the right, Y into the page, Z up.
  const ox = 90
  const oy = 262
  const p = (x: number, y: number, z: number): [number, number] => [ox + x + 0.6 * y, oy - z - 0.35 * y]
  const pts = (...list: [number, number, number][]) => list.map((q) => p(...q).join(',')).join(' ')
  const zero = p(60, 15, 50)
  const tip = p(150, 45, 80)

  return (
    <>
      {/* column and arm */}
      <rect x={400} y={24} width={34} height={214} rx={4} fill={C.metal} stroke={C.line} />
      <rect x={258} y={44} width={150} height={24} rx={3} fill={C.metal} stroke={C.line} />
      {/* table */}
      <polygon points={pts([0, 0, 0], [260, 0, 0], [260, 90, 0], [0, 90, 0])} fill={C.metalLight} stroke={C.grey} />
      <polygon points={pts([0, 0, 0], [260, 0, 0], [260, 0, -18], [0, 0, -18])} fill={C.metal} stroke={C.grey} />
      <polygon points={pts([260, 0, 0], [260, 90, 0], [260, 90, -18], [260, 0, -18])} fill={C.metal} stroke={C.grey} />
      {/* workpiece */}
      <polygon points={pts([60, 15, 0], [200, 15, 0], [200, 15, 50], [60, 15, 50])} fill="#3b3320" stroke={C.amber} />
      <polygon points={pts([200, 15, 0], [200, 75, 0], [200, 75, 50], [200, 15, 50])} fill="#2c2718" stroke={C.amber} />
      <polygon points={pts([60, 15, 50], [200, 15, 50], [200, 75, 50], [60, 75, 50])} fill="#4a3f22" stroke={C.amber} />
      {/* spindle and tool */}
      <rect x={tip[0] - 26} y={34} width={52} height={50} rx={4} fill={C.metal} stroke={C.grey} />
      <rect x={tip[0] - 7} y={84} width={14} height={tip[1] - 84} fill={C.grey} />
      <polygon points={`${tip[0] - 7},${tip[1]} ${tip[0] + 7},${tip[1]} ${tip[0]},${tip[1] + 8}`} fill={C.grey} />
      <Arrow x1={tip[0] + 34} y1={140} x2={tip[0] + 34} y2={96} color={C.cyan} width={2} />
      <T x={tip[0] + 42} y={124} color={C.cyan} size={12}>
        Z+ up: moves away
      </T>
      <T x={tip[0] + 42} y={139} color={C.cyan} size={12}>
        from the part
      </T>
      {/* axis triad at the work zero */}
      <Arrow x1={zero[0]} y1={zero[1]} x2={zero[0] + 78} y2={zero[1]} color={C.rose} width={3} />
      <Arrow x1={zero[0]} y1={zero[1]} x2={zero[0] + 47} y2={zero[1] - 27} color={C.emerald} width={3} />
      <Arrow x1={zero[0]} y1={zero[1]} x2={zero[0]} y2={zero[1] - 72} color={C.cyan} width={3} />
      <T x={zero[0] + 66} y={zero[1] + 17} color={C.rose} weight={700}>
        X+
      </T>
      <T x={zero[0] + 50} y={zero[1] - 30} color={C.emerald} weight={700}>
        Y+
      </T>
      <T x={zero[0] - 8} y={zero[1] - 78} color={C.cyan} weight={700}>
        Z+
      </T>
      <ZeroSymbol x={zero[0]} y={zero[1]} color={C.amber} />
      <line x1={zero[0] - 12} y1={zero[1]} x2={14} y2={zero[1]} stroke={C.amber} strokeDasharray="3 3" />
      <T x={12} y={zero[1] - 22} color={C.amber} size={12}>
        Work zero
      </T>
      <T x={12} y={zero[1] - 8} color={C.amber} size={12}>
        (G54) · Z0
      </T>
      <T x={12} y={zero[1] + 30} size={12}>
        Z negativa =
      </T>
      <T x={12} y={zero[1] + 45} size={12}>
        inside the
      </T>
      <T x={12} y={zero[1] + 60} size={12}>
        material
      </T>
      {/* right-hand rule */}
      <g transform="translate(468, 190)">
        <T x={0} y={-118} color={C.text} size={12} weight={600}>
          Right hand
        </T>
        <Arrow x1={0} y1={0} x2={58} y2={0} color={C.rose} width={3} />
        <Arrow x1={0} y1={0} x2={36} y2={-22} color={C.emerald} width={3} />
        <Arrow x1={0} y1={0} x2={0} y2={-66} color={C.cyan} width={3} />
        <T x={0} y={22} color={C.rose} size={12}>
          thumb X+
        </T>
        <T x={40} y={-28} color={C.emerald} size={12}>
          index Y+
        </T>
        <T x={6} y={-74} color={C.cyan} size={12}>
          middle Z+
        </T>
      </g>
    </>
  )
}

export function LatheAxes() {
  const cy = 150
  return (
    <>
      {/* chuck */}
      <rect x={24} y={62} width={56} height={176} rx={6} fill={C.metal} stroke={C.grey} />
      <rect x={80} y={92} width={22} height={18} fill={C.metalLight} stroke={C.grey} />
      <rect x={80} y={190} width={22} height={18} fill={C.metalLight} stroke={C.grey} />
      <T x={52} y={256} anchor="middle" size={12}>
        Chuck
      </T>
      {/* workpiece */}
      <rect x={80} y={110} width={300} height={80} fill="#3b3320" stroke={C.amber} />
      <line x1={14} y1={cy} x2={420} y2={cy} stroke={C.grey} strokeDasharray="14 4 3 4" />
      {/* diameter and radius */}
      <Arrow x1={180} y1={150} x2={180} y2={111} color={C.text} width={1.5} head={7} />
      <Arrow x1={180} y1={150} x2={180} y2={189} color={C.text} width={1.5} head={7} />
      <T x={188} y={176} color={C.text} size={12}>
        Ø40
      </T>
      <Arrow x1={270} y1={150} x2={270} y2={111} color={C.emerald} width={1.5} head={7} />
      <T x={278} y={136} color={C.emerald} size={12}>
        radius 20
      </T>
      {/* tool */}
      <rect x={322} y={22} width={30} height={60} fill={C.metal} stroke={C.grey} />
      <polygon points="312,108 326,72 352,82" fill={C.grey} stroke={C.text} strokeWidth={0.5} />
      <T x={360} y={50} size={12}>
        Tool
      </T>
      {/* axes */}
      <Arrow x1={380} y1={cy} x2={520} y2={cy} color={C.rose} width={3} />
      <Arrow x1={380} y1={cy} x2={380} y2={58} color={C.cyan} width={3} />
      <T x={508} y={cy - 10} color={C.rose} weight={700} anchor="end">
        Z+
      </T>
      <T x={430} y={cy + 20} color={C.rose} size={12}>
        away from the chuck
      </T>
      <T x={390} y={74} color={C.cyan} weight={700}>
        X+
      </T>
      <T x={390} y={90} color={C.cyan} size={12}>
        away from the axis
      </T>
      <ZeroSymbol x={380} y={cy} color={C.amber} />
      <T x={380} y={214} color={C.amber} size={12} anchor="middle">
        Z0 at the face
      </T>
      <T x={14} y={286} size={12}>
        X is programmed in diameter: X40. is Ø40. Going from X40 to X36 removes 2 mm on the radius.
      </T>
    </>
  )
}

export function MachineWorkZero() {
  const m = { x: 500, y: 44 }
  const w = { x: 140, y: 214 }
  const scale = 360 / 312.5
  const p = { x: w.x + 40 * scale, y: w.y - 30 * scale }
  return (
    <>
      <rect x={30} y={22} width={500} height={232} rx={8} fill={C.panel} stroke={C.line} />
      <T x={516} y={244} size={12} anchor="end">
        Machine table (top view)
      </T>
      <rect x={w.x} y={w.y - 82} width={170} height={82} fill="#3b3320" stroke={C.amber} />
      <T x={w.x + 160} y={w.y - 66} color={C.amber} size={12} anchor="end">
        Part
      </T>
      {/* offset vectors */}
      <Arrow x1={m.x} y1={m.y} x2={w.x} y2={m.y} color={C.violet} width={2} dashed />
      <Arrow x1={w.x} y1={m.y} x2={w.x} y2={w.y - 12} color={C.violet} width={2} dashed />
      <T x={(m.x + w.x) / 2} y={m.y - 8} color={C.violet} size={12} anchor="middle">
        G54 X−312.500
      </T>
      <T x={w.x - 8} y={(m.y + w.y) / 2} color={C.violet} size={12} anchor="end">
        Y−150.000
      </T>
      {/* programmed move */}
      <Arrow x1={w.x} y1={w.y} x2={p.x} y2={p.y} color={C.cyan} width={2.5} />
      <circle cx={p.x} cy={p.y} r={4} fill={C.cyan} />
      <T x={p.x + 8} y={p.y - 6} color={C.cyan} size={12}>
        program: X40. Y30.
      </T>
      <ZeroSymbol x={m.x} y={m.y} color={C.text} />
      <T x={m.x - 14} y={m.y + 26} color={C.text} size={12} anchor="end">
        Machine zero
      </T>
      <ZeroSymbol x={w.x} y={w.y} color={C.amber} />
      <T x={w.x - 12} y={w.y + 22} color={C.amber} size={12}>
        Work zero (W)
      </T>
      <T x={30} y={282} color={C.text} size={12}>
        Machine position = offset + programmed value: X = −312.5 + 40 = −272.5
      </T>
    </>
  )
}

export function RadiusCompensation() {
  const r = 18
  const part = { x: 170, y: 86, w: 210, h: 140 }
  const path = { x: part.x - r, y: part.y - r, w: part.w + 2 * r, h: part.h + 2 * r }
  return (
    <>
      <rect x={part.x} y={part.y} width={part.w} height={part.h} fill="#3b3320" />
      <rect x={part.x} y={part.y} width={part.w} height={part.h} fill="none" stroke={C.text} strokeWidth={2} strokeDasharray="8 4" />
      <rect x={path.x} y={path.y} width={path.w} height={path.h} rx={r} fill="none" stroke={C.cyan} strokeWidth={2.5} />
      {/* feed direction: clockwise around the outside */}
      <Head x={part.x + part.w / 2 + 14} y={path.y} angle={0} color={C.cyan} size={12} />
      <Head x={path.x + path.w} y={part.y + part.h / 2 + 14} angle={Math.PI / 2} color={C.cyan} size={12} />
      <Head x={part.x + part.w / 2 - 14} y={path.y + path.h} angle={Math.PI} color={C.cyan} size={12} />
      {/* tool positions */}
      <circle cx={part.x + 60} cy={path.y} r={r} fill="rgba(34,211,238,0.12)" stroke={C.cyan} />
      <circle cx={part.x + 60} cy={path.y} r={2.5} fill={C.cyan} />
      <circle cx={path.x} cy={part.y + 90} r={r} fill="rgba(34,211,238,0.12)" stroke={C.cyan} />
      <circle cx={path.x} cy={part.y + 90} r={2.5} fill={C.cyan} />
      {/* radius */}
      <Arrow x1={path.x + path.w} y1={part.y + 40} x2={part.x + part.w + 1} y2={part.y + 40} color={C.amber} width={1.5} head={6} />
      <T x={path.x + path.w + 6} y={part.y + 44} color={C.amber} size={12}>
        r
      </T>
      {/* lead-in */}
      <Arrow x1={70} y1={18} x2={part.x + 30} y2={path.y - 2} color={C.emerald} width={2} />
      <T x={20} y={36} color={C.emerald} size={12}>
        linear lead-in
      </T>
      <T x={20} y={51} color={C.emerald} size={12}>
        with G41 D1
      </T>
      <T x={part.x + part.w / 2} y={part.y + part.h / 2} color={C.amber} size={12} anchor="middle">
        Part
      </T>
      <Legend
        x={428}
        y={110}
        items={[
          { color: C.text, label: 'contour', dashed: true },
          { color: C.cyan, label: 'cutter centre' },
        ]}
      />
      <T x={428} y={170} color={C.text} size={12} weight={600}>
        G41: to the left
      </T>
      <T x={428} y={186} size={12}>
        of the feed
      </T>
      <T x={428} y={212} color={C.text} size={12} weight={600}>
        G42: to the right
      </T>
      <T x={428} y={238} size={12}>
        G40 cancels
      </T>
      <T x={20} y={290} size={12}>
        You program the part contour; the control offsets the toolpath by the radius stored in D.
      </T>
    </>
  )
}

export function ClimbConventional() {
  const panel = (dx: number, climb: boolean) => {
    const cx = dx + 150
    const cy = 120
    const r = 50
    // Previous tooth pass shifted by the feed per tooth (exaggerated): the chip lies between both circles.
    const chip = `M ${cx + 54} 150 A ${r} ${r} 0 0 1 ${cx + 7} 169.5 A ${r} ${r} 0 0 0 ${cx + 40} 150 Z`
    const entry = climb ? { x: cx + 40, y: 150 } : { x: cx + 7, y: 169.5 }
    const arcStart = { x: cx - 52, y: cy - 30 }
    const arcEnd = { x: cx + 52, y: cy - 30 }
    return (
      <g>
        <T x={cx} y={24} color={C.text} anchor="middle" weight={600}>
          {climb ? 'Climb milling' : 'Conventional milling'}
        </T>
        {/* workpiece: machined on the left, still to cut on the right */}
        <path d={`M ${dx + 20} 170 L ${cx} 170 L ${cx + 40} 150 L ${dx + 270} 150 L ${dx + 270} 230 L ${dx + 20} 230 Z`} fill="#3b3320" stroke={C.amber} />
        <circle cx={cx} cy={cy} r={r} fill="rgba(34,211,238,0.10)" stroke={C.cyan} strokeWidth={2} />
        <circle cx={cx} cy={cy} r={3} fill={C.cyan} />
        <path d={chip} fill={C.amber} stroke={C.amber} />
        {/* rotation */}
        <path
          d={climb ? `M ${arcStart.x} ${arcStart.y} A 60 60 0 0 1 ${arcEnd.x} ${arcEnd.y}` : `M ${arcEnd.x} ${arcEnd.y} A 60 60 0 0 0 ${arcStart.x} ${arcStart.y}`}
          fill="none"
          stroke={C.cyan}
          strokeWidth={2}
        />
        <Head
          x={climb ? arcEnd.x : arcStart.x}
          y={arcEnd.y}
          angle={climb ? Math.PI / 3 : (2 * Math.PI) / 3}
          color={C.cyan}
        />
        {/* feed */}
        <Arrow x1={dx + 40} y1={58} x2={dx + 92} y2={58} color={C.emerald} width={2.5} />
        <T x={dx + 40} y={48} color={C.emerald} size={12}>
          feed
        </T>
        <circle cx={entry.x} cy={entry.y} r={5} fill="none" stroke={C.rose} strokeWidth={2} />
        <T x={dx + 20} y={252} color={C.text} size={12}>
          {climb ? 'The edge enters thick and exits thin' : 'The edge enters thin and rubs'}
        </T>
        <T x={dx + 20} y={268} size={12}>
          {climb ? 'Better finish and longer life' : 'For hard scale or backlash'}
        </T>
      </g>
    )
  }
  return (
    <>
      {panel(0, true)}
      {panel(280, false)}
      <line x1={280} y1={34} x2={280} y2={270} stroke={C.line} />
      <circle cx={30} cy={290} r={5} fill="none" stroke={C.rose} strokeWidth={2} />
      <T x={42} y={294} size={12}>
        edge entry · amber = chip (exaggerated) · with M03, G41 gives climb milling
      </T>
    </>
  )
}

export function DrillCycle() {
  const zInitial = 66
  const zR = 148
  const z0 = 170
  const zBottom = 230
  const holes = [160, 280, 450]
  const rapid = (d: string) => <path d={d} fill="none" stroke={C.grey} strokeWidth={2} strokeDasharray="6 5" />
  const feed = (x: number) => <Arrow x1={x} y1={zR} x2={x} y2={zBottom} color={C.amber} width={3} head={8} />
  return (
    <>
      <rect x={110} y={z0} width={430} height={84} fill="#3b3320" stroke={C.amber} />
      {holes.map((x) => (
        <rect key={x} x={x - 7} y={z0} width={14} height={zBottom - z0} fill={C.panel} />
      ))}
      {/* clamp between the second and third holes */}
      <rect x={340} y={110} width={58} height={60} rx={4} fill={C.metalLight} stroke={C.grey} />
      <T x={369} y={104} anchor="middle" size={12}>
        Clamp
      </T>
      {/* reference planes */}
      {[
        { y: zInitial, label: 'Initial plane (Z20)', color: C.text },
        { y: zR, label: 'R plane (Z2)', color: C.emerald },
        { y: z0, label: 'Face Z0', color: C.amber },
        { y: zBottom, label: 'Bottom Z−12', color: C.amber },
      ].map((plane) => (
        <g key={plane.label}>
          <line x1={104} y1={plane.y} x2={548} y2={plane.y} stroke={plane.color} strokeWidth={1} strokeDasharray="2 4" opacity={0.6} />
          <T x={98} y={plane.y + 4} color={plane.color} size={12} anchor="end">
            {plane.label}
          </T>
        </g>
      ))}
      {/* hole 1: approach, drill, G99 back to R */}
      {rapid(`M ${holes[0]} ${zInitial} L ${holes[0]} ${zR}`)}
      {feed(holes[0])}
      {rapid(`M ${holes[0] + 6} ${zBottom} L ${holes[0] + 6} ${zR} L ${holes[1]} ${zR}`)}
      {/* hole 2: drill, G98 back to the initial plane to clear the clamp */}
      {feed(holes[1])}
      {rapid(`M ${holes[1] + 6} ${zBottom} L ${holes[1] + 6} ${zInitial} L ${holes[2]} ${zInitial} L ${holes[2]} ${zR}`)}
      {feed(holes[2])}
      {rapid(`M ${holes[2] + 6} ${zBottom} L ${holes[2] + 6} ${zInitial}`)}
      <T x={(holes[0] + holes[1]) / 2} y={zR - 10} color={C.emerald} size={12} anchor="middle">
        G99: only up to R
      </T>
      <T x={(holes[1] + holes[2]) / 2 + 30} y={zInitial - 10} color={C.text} size={12} anchor="middle">
        G98: returns to the initial plane and clears the clamp
      </T>
      <Legend
        x={110}
        y={276}
        items={[
          { color: C.grey, label: 'rapid (G00)', dashed: true },
        ]}
      />
      <line x1={260} y1={272} x2={282} y2={272} stroke={C.amber} strokeWidth={3} />
      <T x={290} y={276} size={12}>
        feed F (drilling)
      </T>
      <T x={110} y={298} size={12}>
        G81 X… Y… Z−12. R2. F100. · each new XY position repeats the cycle until G80
      </T>
    </>
  )
}

export function LatheRoughing() {
  // Z horizontal (Z0 at x = 470), radius vertical (axis at y = 250); 8 px per mm.
  const z = (value: number) => 470 + value * 8
  const rad = (value: number) => 250 - value * 8
  const profile: [number, number][] = [
    [0, 13],
    [-2, 15],
    [-25, 15],
    [-35, 18],
    [-35, 21],
  ]
  const profilePoints = profile.map(([zz, rr]) => `${z(zz)},${rad(rr)}`).join(' ')
  const passes = [
    { r: 19, end: -35 + 0.1 },
    { r: 17, end: -25 - ((17.2 - 15) / 3) * 10 },
    { r: 15.2, end: -25 - (0.2 / 3) * 10 - 0.1 },
  ]
  return (
    <>
      <line x1={110} y1={250} x2={540} y2={250} stroke={C.grey} strokeDasharray="14 4 3 4" />
      {/* bar stock */}
      <rect x={z(-45)} y={rad(21)} width={z(0) - z(-45)} height={250 - rad(21)} fill="rgba(251,191,36,0.04)" stroke={C.amber} strokeDasharray="5 4" />
      <T x={z(-12)} y={rad(19.6)} color={C.amber} size={11} anchor="middle">
        material to remove
      </T>
      {/* finished part */}
      <polygon points={`${z(-45)},250 ${z(-45)},${rad(21)} ${[...profile].reverse().map(([zz, rr]) => `${z(zz)},${rad(rr)}`).join(' ')} ${z(0)},250`} fill="#4a3f22" />
      <polyline points={profilePoints} fill="none" stroke={C.emerald} strokeWidth={7} strokeOpacity={0.35} strokeLinejoin="round" />
      <polyline points={profilePoints} fill="none" stroke={C.cyan} strokeWidth={2.5} strokeLinejoin="round" />
      {/* roughing passes */}
      {passes.map((pass) => (
        <g key={pass.r}>
          <Arrow x1={z(2)} y1={rad(pass.r)} x2={z(pass.end)} y2={rad(pass.r)} color={C.amber} width={2.5} head={8} />
          <line x1={z(pass.end)} y1={rad(pass.r)} x2={z(pass.end) + 6} y2={rad(pass.r) - 6} stroke={C.amber} strokeWidth={2} />
        </g>
      ))}
      <path d={`M ${z(2)} ${rad(21)} L ${z(2)} ${rad(15.2)}`} stroke={C.grey} strokeWidth={1.5} strokeDasharray="5 4" />
      <circle cx={z(2)} cy={rad(21)} r={4} fill={C.text} />
      <T x={z(2) - 8} y={rad(21) - 10} color={C.text} size={12} anchor="end">
        cycle start: X42. Z2.
      </T>
      {/* depth per pass */}
      <Arrow x1={z(2) + 16} y1={rad(19)} x2={z(2) + 16} y2={rad(17)} color={C.text} width={1.2} head={6} />
      <Arrow x1={z(2) + 16} y1={rad(17)} x2={z(2) + 16} y2={rad(19)} color={C.text} width={1.2} head={6} />
      <T x={z(2) + 22} y={rad(18) + 4} color={C.text} size={12}>
        U2.
      </T>
      <T x={z(-30)} y={40} color={C.amber} size={12} anchor="middle">
        G71: roughing passes
      </T>
      <Arrow x1={z(-30)} y1={46} x2={z(-30)} y2={rad(19) - 6} color={C.amber} width={1.2} head={6} />
      <T x={120} y={rad(14)} color={C.cyan} size={12}>
        G70: finishing
      </T>
      <T x={120} y={rad(14) + 15} color={C.cyan} size={12}>
        along the profile
      </T>
      <T x={120} y={rad(14) + 30} color={C.cyan} size={12}>
        N10…N20
      </T>
      <T x={300} y={278} color={C.emerald} size={12} anchor="middle">
        green band = finishing stock (U0.4 on diameter, W0.1 in Z)
      </T>
      <T x={300} y={296} size={12} anchor="middle">
        U2. = depth per pass (radius) · Z horizontal, radius vertical
      </T>
    </>
  )
}

export function PlcScan() {
  const steps = [
    { label: 'Read inputs', sub: 'process image', color: C.cyan },
    { label: 'Execute', sub: 'the program', color: C.text },
    { label: 'Write', sub: 'outputs', color: C.emerald },
    { label: 'Diagnostics', sub: 'and comms', color: C.muted },
  ]
  const scan = (x: number, n: string) => (
    <g>
      <rect x={x} y={214} width={52} height={26} fill="rgba(34,211,238,0.25)" stroke={C.cyan} />
      <rect x={x + 52} y={214} width={143} height={26} fill={C.metal} stroke={C.grey} />
      <rect x={x + 195} y={214} width={65} height={26} fill="rgba(52,211,153,0.25)" stroke={C.emerald} />
      <T x={x + 26} y={232} anchor="middle" size={11} color={C.cyan}>
        read
      </T>
      <T x={x + 123} y={232} anchor="middle" size={11}>
        execute
      </T>
      <T x={x + 227} y={232} anchor="middle" size={11} color={C.emerald}>
        write
      </T>
      <T x={x + 130} y={258} anchor="middle" size={11}>
        {n}
      </T>
    </g>
  )
  return (
    <>
      {steps.map((step, i) => {
        const x = 12 + i * 138
        return (
          <g key={step.label}>
            <rect x={x} y={22} width={118} height={56} rx={10} fill={C.panel} stroke={step.color} strokeWidth={1.5} />
            <T x={x + 59} y={46} anchor="middle" color={step.color} weight={600}>
              {`${i + 1}. ${step.label}`}
            </T>
            <T x={x + 59} y={64} anchor="middle" size={12}>
              {step.sub}
            </T>
            {i < 3 ? <Arrow x1={x + 120} y1={50} x2={x + 136} y2={50} color={C.grey} width={2} head={7} /> : null}
          </g>
        )
      })}
      <path d="M 485 78 L 485 100 L 71 100 L 71 86" fill="none" stroke={C.grey} strokeWidth={2} />
      <Head x={71} y={80} angle={-Math.PI / 2} color={C.grey} />
      <T x={278} y={120} anchor="middle" size={12}>
        repeats forever · one cycle takes a few milliseconds
      </T>
      <T x={20} y={170} color={C.text} size={12} weight={600}>
        Worst-case response
      </T>
      {scan(20, 'cycle n')}
      {scan(280, 'cycle n + 1')}
      <line x1={77} y1={194} x2={77} y2={246} stroke={C.rose} strokeWidth={2} />
      <T x={84} y={202} color={C.rose} size={11}>
        the input changes right after it is read
      </T>
      <line x1={540} y1={194} x2={540} y2={246} stroke={C.emerald} strokeWidth={2} />
      <T x={534} y={202} color={C.emerald} size={11} anchor="end">
        output updated
      </T>
      <Arrow x1={77} y1={276} x2={540} y2={276} color={C.text} width={1.2} head={7} />
      <Arrow x1={540} y1={276} x2={77} y2={276} color={C.text} width={1.2} head={7} />
      <T x={308} y={296} anchor="middle" color={C.text} size={12}>
        ≈ 2 scan cycles + input filter
      </T>
    </>
  )
}

export function Isa95() {
  const levels = [
    { n: 4, label: 'ERP', time: 'months · weeks · days', color: C.violet },
    { n: 3, label: 'MES · OEE · WMS', time: 'shifts · hours · minutes', color: C.amber },
    { n: 2, label: 'SCADA · PLC · CNC', time: 'minutes · seconds', color: C.cyan },
    { n: 1, label: 'Sensors and actuators', time: 'seconds · milliseconds', color: C.emerald },
    { n: 0, label: 'Physical process', time: 'the machine and the part', color: C.grey },
  ]
  const top = 20
  const h = 52
  const hw = (y: number) => 34 + (150 * (y - top)) / (h * levels.length)
  const cx = 200
  return (
    <>
      {levels.map((level, i) => {
        const y0 = top + i * h
        const y1 = y0 + h
        return (
          <g key={level.n}>
            <polygon
              points={`${cx - hw(y0)},${y0} ${cx + hw(y0)},${y0} ${cx + hw(y1)},${y1} ${cx - hw(y1)},${y1}`}
              fill={C.panel}
              stroke={level.color}
              strokeWidth={1.5}
            />
            <T x={cx} y={y0 + 31} anchor="middle" color={level.color} weight={600} size={i === 0 ? 12 : 13}>
              {`${level.n} · ${level.label}`}
            </T>
            <line x1={cx + hw(y0 + h / 2) + 6} y1={y0 + h / 2} x2={392} y2={y0 + h / 2} stroke={C.line} strokeDasharray="2 3" />
            <T x={398} y={y0 + h / 2 + 4} size={12}>
              {level.time}
            </T>
          </g>
        )
      })}
      <T x={398} y={14} color={C.text} size={12} weight={600}>
        Decision horizon
      </T>
    </>
  )
}

export function OeeTimes() {
  const scale = 240 / 6600
  const x0 = 180
  const rows = [
    { label: 'Shift window', value: 7200, loss: 0, lossLabel: '', color: C.grey, ratio: '' },
    { label: 'Planned time', value: 6600, loss: 600, lossLabel: 'planned stop', color: C.text, ratio: '' },
    { label: 'Operating time', value: 6000, loss: 600, lossLabel: 'stops', color: C.cyan, ratio: 'A = 90.9 %' },
    { label: 'Ideal cycle × parts', value: 5400, loss: 600, lossLabel: 'slowness', color: C.amber, ratio: 'P = 90 %' },
    { label: 'Good parts', value: 5238, loss: 162, lossLabel: 'scrap', color: C.emerald, ratio: 'Q = 97 %' },
  ]
  return (
    <>
      {rows.map((row, i) => {
        const y = 22 + i * 46
        const width = row.value * scale
        return (
          <g key={row.label}>
            <T x={x0 - 10} y={y + 18} anchor="end" color={C.text} size={12}>
              {row.label}
            </T>
            <rect x={x0} y={y} width={width} height={26} rx={3} fill={row.color} fillOpacity={0.25} stroke={row.color} />
            <T x={x0 + 8} y={y + 18} size={11} color={C.text}>
              {`${row.value.toLocaleString('en-US')} s`}
            </T>
            {row.loss > 0 ? (
              <g>
                <rect x={x0 + width} y={y} width={row.loss * scale} height={26} fill="url(#oee-hatch)" stroke={C.rose} strokeOpacity={0.6} />
                <T x={x0 + width + row.loss * scale + 6} y={y + 18} size={11} color={C.rose}>
                  {row.lossLabel}
                </T>
              </g>
            ) : null}
            {row.ratio ? (
              <T x={548} y={y + 18} anchor="end" color={row.color} size={12} weight={600}>
                {row.ratio}
              </T>
            ) : null}
          </g>
        )
      })}
      <defs>
        <pattern id="oee-hatch" width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={6} height={6} fill="rgba(251,113,133,0.12)" />
          <line x1={0} y1={0} x2={0} y2={6} stroke={C.rose} strokeWidth={2} strokeOpacity={0.6} />
        </pattern>
      </defs>
      <T x={x0} y={262} color={C.text} size={13} weight={600}>
        OEE = 0.909 × 0.90 × 0.97 ≈ 79.4 %
      </T>
      <T x={x0} y={282} size={12}>
        Each bar is the previous one minus a loss (lesson example)
      </T>
    </>
  )
}

export function FitsDiagram() {
  const zero = 160
  const um = (value: number) => zero - value * 3
  const zones = [
    { x: 110, label: 'H7', sub: 'hole', hi: 21, lo: 0, color: C.cyan, kind: '' },
    { x: 240, label: 'g6', sub: 'shaft', hi: -7, lo: -20, color: C.emerald, kind: 'clearance' },
    { x: 340, label: 'k6', sub: 'shaft', hi: 15, lo: 2, color: C.amber, kind: 'transition' },
    { x: 440, label: 'p6', sub: 'shaft', hi: 35, lo: 22, color: C.rose, kind: 'interference' },
  ]
  return (
    <>
      {[30, 20, 10, 0, -10, -20].map((tick) => (
        <g key={tick}>
          <line x1={64} y1={um(tick)} x2={70} y2={um(tick)} stroke={C.grey} />
          <T x={58} y={um(tick) + 4} anchor="end" size={11}>
            {tick > 0 ? `+${tick}` : `${tick}`}
          </T>
        </g>
      ))}
      <line x1={70} y1={um(32)} x2={70} y2={um(-24)} stroke={C.grey} />
      <T x={12} y={22} size={11}>
        µm
      </T>
      <line x1={70} y1={zero} x2={548} y2={zero} stroke={C.text} strokeWidth={1.5} />
      <T x={548} y={zero + 18} anchor="end" color={C.text} size={12}>
        línea cero = Ø20 nominal
      </T>
      <line x1={70} y1={um(21)} x2={548} y2={um(21)} stroke={C.cyan} strokeDasharray="3 4" opacity={0.6} />
      {zones.map((zone) => (
        <g key={zone.label}>
          <rect x={zone.x} y={um(zone.hi)} width={64} height={(zone.hi - zone.lo) * 3} fill={zone.color} fillOpacity={0.22} stroke={zone.color} strokeWidth={1.5} />
          <T x={zone.x + 32} y={um(zone.hi) + ((zone.hi - zone.lo) * 3) / 2 + 5} anchor="middle" color={zone.color} weight={700}>
            {zone.label}
          </T>
          <T x={zone.x + 32} y={240} anchor="middle" size={12}>
            {`${zone.sub} ${zone.lo >= 0 ? '+' : ''}${zone.lo}/${zone.hi >= 0 ? '+' : ''}${zone.hi}`}
          </T>
          {zone.kind ? (
            <T x={zone.x + 32} y={258} anchor="middle" color={zone.color} size={12} weight={600}>
              {zone.kind}
            </T>
          ) : null}
        </g>
      ))}
      <T x={70} y={290} size={12}>
        With H7: g6 always sits below (clearance) and p6 always above (interference).
      </T>
    </>
  )
}

export function MqttPubSub() {
  const publishers = ['mill-01', 'mill-02', 'lathe-01']
  const subscribers = [
    { label: 'API', topic: 'cnc/+/events' },
    { label: 'Lab', topic: 'cnc/#' },
  ]
  return (
    <>
      {publishers.map((name, i) => {
        const y = 40 + i * 70
        return (
          <g key={name}>
            <rect x={14} y={y} width={100} height={40} rx={8} fill={C.panel} stroke={C.amber} />
            <T x={64} y={y + 25} anchor="middle" color={C.amber} weight={600}>
              {name}
            </T>
            <Arrow x1={116} y1={y + 20} x2={226} y2={140} color={C.amber} width={1.5} head={7} />
            <T x={18} y={y + 54} size={11}>
              {`cnc/${name}/events`}
            </T>
          </g>
        )
      })}
      <rect x={228} y={100} width={110} height={80} rx={12} fill={C.panel} stroke={C.cyan} strokeWidth={2} />
      <T x={283} y={136} anchor="middle" color={C.cyan} weight={700}>
        Broker
      </T>
      <T x={283} y={154} anchor="middle" size={11}>
        filters and delivers
      </T>
      {subscribers.map((sub, i) => {
        const y = 66 + i * 104
        return (
          <g key={sub.label}>
            <Arrow x1={340} y1={140} x2={424} y2={y + 20} color={C.cyan} width={1.5} head={7} />
            <rect x={426} y={y} width={120} height={40} rx={8} fill={C.panel} stroke={C.emerald} />
            <T x={486} y={y + 18} anchor="middle" color={C.emerald} weight={600} size={12}>
              {sub.label}
            </T>
            <T x={486} y={y + 33} anchor="middle" size={11}>
              {sub.topic}
            </T>
          </g>
        )
      })}
      <T x={14} y={262} size={12}>
        Publishers and subscribers do not know each other: only the broker knows who wants each topic.
      </T>
    </>
  )
}

export function LadderStartStop() {
  const left = 30
  const right = 530
  const y1 = 70
  const y2 = 130
  const contact = (x: number, y: number, label: string, nc = false, color = C.text) => (
    <g>
      <line x1={x} y1={y - 14} x2={x} y2={y + 14} stroke={color} strokeWidth={2} />
      <line x1={x + 16} y1={y - 14} x2={x + 16} y2={y + 14} stroke={color} strokeWidth={2} />
      {nc ? <line x1={x - 2} y1={y + 12} x2={x + 18} y2={y - 12} stroke={color} strokeWidth={2} /> : null}
      <T x={x + 8} y={y - 22} anchor="middle" color={color} size={11}>
        {label}
      </T>
    </g>
  )
  return (
    <>
      <line x1={left} y1={30} x2={left} y2={170} stroke={C.grey} strokeWidth={3} />
      <line x1={right} y1={30} x2={right} y2={170} stroke={C.grey} strokeWidth={3} />
      {/* main rung */}
      <line x1={left} y1={y1} x2={90} y2={y1} stroke={C.grey} strokeWidth={2} />
      {contact(90, y1, 'START')}
      <line x1={106} y1={y1} x2={200} y2={y1} stroke={C.grey} strokeWidth={2} />
      {contact(200, y1, 'STOP', true, C.rose)}
      <line x1={216} y1={y1} x2={300} y2={y1} stroke={C.grey} strokeWidth={2} />
      {contact(300, y1, 'DOOR_OK', false, C.emerald)}
      <line x1={316} y1={y1} x2={430} y2={y1} stroke={C.grey} strokeWidth={2} />
      <path d={`M 444 ${y1 - 14} A 14 14 0 0 0 444 ${y1 + 14}`} fill="none" stroke={C.amber} strokeWidth={2} />
      <path d={`M 456 ${y1 - 14} A 14 14 0 0 1 456 ${y1 + 14}`} fill="none" stroke={C.amber} strokeWidth={2} />
      <line x1={430} y1={y1} x2={442} y2={y1} stroke={C.grey} strokeWidth={2} />
      <line x1={458} y1={y1} x2={right} y2={y1} stroke={C.grey} strokeWidth={2} />
      <T x={450} y={y1 - 22} anchor="middle" color={C.amber} size={11}>
        MOTOR
      </T>
      {/* self-holding branch */}
      <line x1={60} y1={y1} x2={60} y2={y2} stroke={C.cyan} strokeWidth={2} />
      <line x1={60} y1={y2} x2={90} y2={y2} stroke={C.cyan} strokeWidth={2} />
      {contact(90, y2, 'MOTOR', false, C.cyan)}
      <line x1={106} y1={y2} x2={150} y2={y2} stroke={C.cyan} strokeWidth={2} />
      <line x1={150} y1={y2} x2={150} y2={y1} stroke={C.cyan} strokeWidth={2} />
      <T x={170} y={y2 + 5} color={C.cyan} size={12}>
        latch: MOTOR keeps the rung on when START is released
      </T>
      {/* symbols */}
      <g transform="translate(30, 210)">
        {contact(0, 0, '')}
        <T x={26} y={5} size={12}>
          NO contact: passes if the variable is 1
        </T>
        {contact(280, 0, '', true, C.rose)}
        <T x={306} y={5} size={12}>
          NC contact: passes if it is 0
        </T>
      </g>
      <g transform="translate(30, 256)">
        <path d="M 6 -14 A 14 14 0 0 0 6 14" fill="none" stroke={C.amber} strokeWidth={2} />
        <path d="M 18 -14 A 14 14 0 0 1 18 14" fill="none" stroke={C.amber} strokeWidth={2} />
        <T x={40} y={5} size={12}>
          coil: writes 1 to the variable if “current” reaches it from the left
        </T>
      </g>
    </>
  )
}

export function FiveAxis() {
  return (
    <>
      {/* rotary axes on the triad */}
      <g transform="translate(120, 170)">
        <Arrow x1={0} y1={0} x2={110} y2={0} color={C.rose} width={3} />
        <Arrow x1={0} y1={0} x2={62} y2={-40} color={C.emerald} width={3} />
        <Arrow x1={0} y1={0} x2={0} y2={-110} color={C.cyan} width={3} />
        <T x={114} y={18} color={C.rose} weight={700}>
          X
        </T>
        <T x={66} y={-46} color={C.emerald} weight={700}>
          Y
        </T>
        <T x={8} y={-112} color={C.cyan} weight={700}>
          Z
        </T>
        <ellipse cx={78} cy={0} rx={8} ry={22} fill="none" stroke={C.rose} strokeWidth={2} />
        <Head x={78} y={-22} angle={0} color={C.rose} size={8} />
        <T x={90} y={-26} color={C.rose} size={12} weight={600}>
          A turns around X
        </T>
        <ellipse cx={42} cy={-27} rx={16} ry={9} fill="none" stroke={C.emerald} strokeWidth={2} transform="rotate(-33 42 -27)" />
        <T x={-104} y={-40} color={C.emerald} size={12} weight={600}>
          B turns around Y
        </T>
        <line x1={-30} y1={-40} x2={28} y2={-32} stroke={C.emerald} strokeDasharray="2 3" />
        <ellipse cx={0} cy={-78} rx={22} ry={7} fill="none" stroke={C.cyan} strokeWidth={2} />
        <Head x={22} y={-78} angle={Math.PI / 2} color={C.cyan} size={8} />
        <T x={28} y={-84} color={C.cyan} size={12} weight={600}>
          C turns around Z
        </T>
      </g>
      {/* trunnion table: A tilts the cradle, C turns the table */}
      <g transform="translate(330, 0)">
        <rect x={60} y={20} width={50} height={40} rx={4} fill={C.metal} stroke={C.grey} />
        <rect x={80} y={60} width={10} height={44} fill={C.grey} />
        <path d="M 10 210 L 10 130 L 30 130 L 30 190 L 140 190 L 140 130 L 160 130 L 160 210 Z" fill={C.metalLight} stroke={C.grey} />
        <ellipse cx={85} cy={176} rx={56} ry={13} fill={C.metal} stroke={C.cyan} strokeWidth={1.5} />
        <rect x={62} y={124} width={46} height={46} fill="#3b3320" stroke={C.amber} />
        <ellipse cx={85} cy={196} rx={66} ry={10} fill="none" stroke={C.cyan} strokeDasharray="4 3" />
        <Head x={151} y={196} angle={Math.PI / 2} color={C.cyan} size={8} />
        <T x={160} y={202} color={C.cyan} size={12} weight={600}>
          C
        </T>
        <line x1={-14} y1={140} x2={184} y2={140} stroke={C.rose} strokeDasharray="6 4" opacity={0.7} />
        <path d="M -6 150 A 30 30 0 0 1 -6 200" fill="none" stroke={C.rose} strokeWidth={2} />
        <Head x={-6} y={200} angle={Math.PI * 0.6} color={C.rose} size={8} />
        <T x={-24} y={180} color={C.rose} size={12} weight={600} anchor="end">
          A
        </T>
        <T x={85} y={238} anchor="middle" size={12}>
          Trunnion table (A + C)
        </T>
      </g>
      <T x={14} y={286} size={12}>
        3+2: A and C are locked and cutting is 3-axis · continuous 5-axis: all five move at once (TCP)
      </T>
    </>
  )
}
