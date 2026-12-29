/**
 * Minimal educational G-code interpreter (Fanuc-style).
 *
 * Mill mode: G0/G1/G2/G3 in G17, G90/G91, F, I/J/R, drilling cycles G81/G82/G83/G73 with G98/G99/G80,
 * and a check that G43 follows every tool change.
 * Lathe mode (G-code system A): X in diameter, U/W incremental, G2/G3 with I/K or R, G96/G97/G50 and G98/G99
 * feeds, so cutting time can be estimated with constant surface speed.
 *
 * It produces toolpath segments for visualisation plus didactic warnings. Anything else is ignored on purpose.
 * The server grades G-code objectives with a C# twin (GcodeInterpreter.cs); gcode-fixtures.json keeps both in step.
 * In lathe mode points are stored as x = Z (horizontal) and y = radius (vertical); z is unused.
 */

export interface Point3 {
  x: number
  y: number
  z: number
}

export type SegmentKind = 'rapid' | 'cut'

export interface Segment {
  kind: SegmentKind
  /** Polyline for the move; arcs are discretised. */
  points: Point3[]
  /** 1-based source line. */
  line: number
  feed: number | null
  length: number
}

export interface GcodeWarning {
  line: number
  message: string
}

export interface GcodeResult {
  segments: Segment[]
  warnings: GcodeWarning[]
  cutLength: number
  rapidLength: number
  /** Estimated machining time in seconds; null when it cannot be computed (e.g. lathe feed per rev without rpm). */
  seconds: number | null
  bounds: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }
}

export type GcodeMode = 'mill' | 'lathe'

export const RAPID_FEED_MM_MIN = 10000

const distance = (a: Point3, b: Point3) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)

function stripComments(raw: string) {
  return raw.replace(/\([^)]*\)/g, '').replace(/;.*$/, '').trim().toUpperCase()
}

function parseWords(block: string) {
  const words: Record<string, number[]> = {}
  for (const match of block.matchAll(/([A-Z])\s*([+-]?\d*\.?\d+)/g)) {
    ;(words[match[1]] ??= []).push(Number(match[2]))
  }
  return words
}

const last = (values: number[] | undefined) => (values && values.length > 0 ? values[values.length - 1] : undefined)

function arcPoints(start: Point3, end: Point3, center: { x: number; y: number }, clockwise: boolean): Point3[] {
  const radius = Math.hypot(start.x - center.x, start.y - center.y)
  const a0 = Math.atan2(start.y - center.y, start.x - center.x)
  let a1 = Math.atan2(end.y - center.y, end.x - center.x)
  if (clockwise) {
    if (a1 >= a0) a1 -= Math.PI * 2
  } else if (a1 <= a0) {
    a1 += Math.PI * 2
  }
  const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 36)))
  const points: Point3[] = []
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const angle = a0 + (a1 - a0) * t
    points.push({
      x: center.x + radius * Math.cos(angle),
      y: center.y + radius * Math.sin(angle),
      z: start.z + (end.z - start.z) * t,
    })
  }
  return points
}

function radiusCenter(start: Point3, end: Point3, r: number, clockwise: boolean) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const d = Math.hypot(dx, dy)
  if (d === 0 || Math.abs(r) < d / 2 - 1e-9) return null
  const h = Math.sqrt(Math.max(0, r * r - (d / 2) ** 2))
  const sign = (clockwise ? -1 : 1) * (r > 0 ? 1 : -1)
  return { x: start.x + dx / 2 + (sign * h * -dy) / d, y: start.y + dy / 2 + (sign * h * dx) / d }
}

const DRILL_CYCLES = new Set([73, 81, 82, 83])

export function parseGcode(source: string, mode: GcodeMode = 'mill'): GcodeResult {
  const lathe = mode === 'lathe'
  const segments: Segment[] = []
  const warnings: GcodeWarning[] = []
  const warnOnce = new Set<string>()
  const warn = (line: number, message: string, key?: string) => {
    if (key) {
      if (warnOnce.has(key)) return
      warnOnce.add(key)
    }
    warnings.push({ line, message })
  }

  let position: Point3 = { x: 0, y: 0, z: 0 }
  let motion: 0 | 1 | 2 | 3 = 0
  let absolute = true
  let feed: number | null = null

  // Mill state
  let toolChanged = false
  let lengthComp = false
  let cycle: number | null = null
  let cycleR: number | null = null
  let cycleZ: number | null = null
  let returnToInitial = true
  let initialZ = 0

  // Lathe state
  let feedPerRev = lathe
  let css = false
  let surfaceSpeed = 0
  let rpm: number | null = null
  let maxRpm: number | null = null
  let seconds: number | null = 0

  const addSegment = (kind: SegmentKind, line: number, points: Point3[]) => {
    let length = 0
    let previous = position
    for (const point of points) {
      length += distance(previous, point)
      previous = point
    }
    segments.push({ kind, points: [position, ...points], line, feed: kind === 'cut' ? feed : null, length })

    if (seconds !== null) {
      if (kind === 'rapid') {
        seconds += (length / RAPID_FEED_MM_MIN) * 60
      } else if (feed && feed > 0) {
        if (!feedPerRev) {
          seconds += (length / feed) * 60
        } else {
          // Spindle speed at the mean diameter of the move (CSS recalculates rpm continuously).
          const diameter = lathe ? Math.abs(position.y + points[points.length - 1].y) : 0
          let n = css ? (1000 * surfaceSpeed) / (Math.PI * Math.max(diameter, 0.1)) : rpm
          if (n != null && maxRpm != null) n = Math.min(n, maxRpm)
          if (n == null || !Number.isFinite(n) || n <= 0) seconds = null
          else seconds += (length / (feed * n)) * 60
        }
      }
    }
    position = points[points.length - 1]
  }

  source.split(/\r?\n/).forEach((rawLine, index) => {
    const line = index + 1
    const block = stripComments(rawLine)
    if (!block || block === '%' || /^O\d+/.test(block)) return
    const words = parseWords(block)
    const gs = words.G ?? []
    const ms = words.M ?? []

    // ---- modal state
    let referenceReturn = false
    for (const g of gs) {
      if (g === 0 || g === 1 || g === 2 || g === 3) {
        motion = g
        cycle = null
      } else if (g === 28) referenceReturn = true
      else if (g === 80) cycle = null
      else if (lathe) {
        if (g === 96) css = true
        else if (g === 97) css = false
        else if (g === 98) feedPerRev = false
        else if (g === 99) feedPerRev = true
        else if (g === 50 && words.S) maxRpm = last(words.S) ?? null
      } else {
        if (g === 90) absolute = true
        else if (g === 91) absolute = false
        else if (g === 43) lengthComp = true
        else if (g === 49) lengthComp = false
        else if (g === 98) returnToInitial = true
        else if (g === 99) returnToInitial = false
        else if (DRILL_CYCLES.has(g)) {
          cycle = g
          initialZ = position.z
        }
      }
    }
    if (words.F) feed = last(words.F) ?? feed
    if (lathe && words.S && !gs.includes(50)) {
      const s = last(words.S) ?? 0
      if (css) surfaceSpeed = s
      else rpm = s
    }
    if (!lathe && ms.includes(6)) {
      toolChanged = true
      lengthComp = false
    }
    if (referenceReturn) return

    // ---- target
    let target: Point3
    if (lathe) {
      const zAbs = last(words.Z)
      const xAbs = last(words.X)
      const w = last(words.W)
      const u = last(words.U)
      if (zAbs === undefined && xAbs === undefined && w === undefined && u === undefined) return
      target = {
        x: zAbs ?? position.x + (w ?? 0),
        y: xAbs !== undefined ? xAbs / 2 : position.y + (u ?? 0) / 2,
        z: 0,
      }
    } else {
      const hasAxis = ['X', 'Y', 'Z'].some((axis) => words[axis])
      if (!hasAxis) return
      const resolve = (axis: 'X' | 'Y' | 'Z', current: number) => {
        const value = last(words[axis])
        if (value === undefined) return current
        return absolute ? value : current + value
      }
      if (cycle !== null) {
        // Drilling cycle: Z and R are the hole bottom and the approach plane (absolute in G90).
        if (words.Z) cycleZ = resolve('Z', position.z)
        if (words.R) cycleR = absolute ? (last(words.R) ?? 0) : initialZ + (last(words.R) ?? 0)
        target = { x: resolve('X', position.x), y: resolve('Y', position.y), z: position.z }
      } else {
        target = { x: resolve('X', position.x), y: resolve('Y', position.y), z: resolve('Z', position.z) }
      }
    }

    // ---- mill drilling cycle
    if (!lathe && cycle !== null) {
      if (cycleZ === null || cycleR === null) {
        warn(line, 'Ciclo de taladrado sin Z (fondo) o sin R (plano de aproximación).')
        return
      }
      if (feed === null || feed <= 0) warn(line, 'Ciclo de taladrado sin avance F.', 'drill-feed')
      if (toolChanged && !lengthComp) warn(line, 'Taladrado tras un cambio de herramienta sin G43 H: la longitud no está compensada.', 'g43')
      if (target.x !== position.x || target.y !== position.y) addSegment('rapid', line, [{ ...target, z: position.z }])
      addSegment('rapid', line, [{ ...position, z: cycleR }])
      addSegment('cut', line, [{ ...position, z: cycleZ }])
      addSegment('rapid', line, [{ ...position, z: returnToInitial ? Math.max(initialZ, cycleR) : cycleR }])
      return
    }

    // ---- warnings
    const isCut = motion !== 0
    if (isCut && (feed === null || feed <= 0)) {
      warn(line, 'Movimiento de corte sin avance F definido.')
    }
    if (!lathe) {
      if (toolChanged && !lengthComp && target.z !== position.z) {
        warn(line, 'Movimiento en Z tras un cambio de herramienta sin G43 H: el control no compensa la longitud de la herramienta.', 'g43')
      }
      if (motion === 0 && position.z < 0 && (target.x !== position.x || target.y !== position.y)) {
        warn(line, 'G00 en XY con la herramienta dentro del material (Z < 0): riesgo de colisión.')
      } else if (motion === 0 && target.z < 0 && target.z < position.z) {
        warn(line, 'G00 bajando por debajo de Z0: la entrada en el material se hace con G01.')
      }
      if (motion === 1 && target.z > 0 && position.z > 0) {
        warn(line, 'G01 por encima de la pieza (Z > 0): corte en el aire.')
      }
    } else if (isCut && css && maxRpm === null) {
      warn(line, 'G96 activo sin límite G50 S: al acercarse al centro las rpm crecerían sin límite.', 'g50')
    }

    // ---- geometry
    let points: Point3[]
    if (motion === 2 || motion === 3) {
      const clockwise = motion === 2
      let center: { x: number; y: number } | null = null
      const i = last(words.I)
      const j = last(words.J)
      const k = last(words.K)
      const r = last(words.R)
      if (lathe && (i !== undefined || k !== undefined)) {
        center = { x: position.x + (k ?? 0), y: position.y + (i ?? 0) }
      } else if (!lathe && (i !== undefined || j !== undefined)) {
        center = { x: position.x + (i ?? 0), y: position.y + (j ?? 0) }
      } else if (r !== undefined) {
        center = radiusCenter(position, target, r, clockwise)
        if (!center) warn(line, 'Radio R incompatible con los puntos inicial y final.')
      } else {
        warn(line, lathe ? 'Arco sin centro (I/K) ni radio (R).' : 'Arco sin centro (I/J) ni radio (R).')
      }
      points = center ? arcPoints(position, target, center, clockwise) : [target]
    } else {
      points = [target]
    }

    addSegment(isCut ? 'cut' : 'rapid', line, points)
  })

  let cutLength = 0
  let rapidLength = 0
  const bounds = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 }
  for (const segment of segments) {
    if (segment.kind === 'cut') cutLength += segment.length
    else rapidLength += segment.length
    for (const p of segment.points) {
      bounds.minX = Math.min(bounds.minX, p.x)
      bounds.maxX = Math.max(bounds.maxX, p.x)
      bounds.minY = Math.min(bounds.minY, p.y)
      bounds.maxY = Math.max(bounds.maxY, p.y)
      bounds.minZ = Math.min(bounds.minZ, p.z)
      bounds.maxZ = Math.max(bounds.maxZ, p.z)
    }
  }

  return { segments, warnings, cutLength, rapidLength, seconds, bounds }
}
