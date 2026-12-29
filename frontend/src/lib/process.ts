/**
 * Planning helpers that mirror the backend cutting-process model (CncAcademy.Domain.Machines.CuttingProcess).
 * The machine's ideal cycle is defined at the catalogue's maximum speed and feed; only the cutting share of the
 * cycle scales, with 1/(Vc·f).
 */

export const PCT_OPTIONS = [70, 85, 100, 115, 130] as const
export const SPEED_OPTIONS = PCT_OPTIONS
export const SIMULATION_SPEEDS = [1, 2, 5, 10] as const
export const NOMINAL_PCT = 100
export const NOMINAL_SPEED_PCT = NOMINAL_PCT
export const MAX_PCT = 130
const CUTTING_SHARE = 0.65
const NOMINAL_RA = 2.0
export const RA_LIMIT = 3.2

const clamp = (pct: number) => Math.min(MAX_PCT, Math.max(70, pct)) / NOMINAL_PCT

export function realCycleSeconds(idealCycleSeconds: number, speedPct: number, feedPct = NOMINAL_PCT) {
  const top = MAX_PCT / NOMINAL_PCT
  return idealCycleSeconds * (1 - CUTTING_SHARE + (CUTTING_SHARE * top * top) / (clamp(speedPct) * clamp(feedPct)))
}

/** Performance at a given speed and feed with no stops: ideal cycle / real cycle. */
export function performanceAt(speedPct: number, feedPct = NOMINAL_PCT) {
  return 1 / realCycleSeconds(1, speedPct, feedPct)
}

/** Relative tool wear per part (extended Taylor: wear ∝ Vc³·f), 1 at nominal speed and feed. */
export function relativeWear(speedPct: number, feedPct = NOMINAL_PCT) {
  return clamp(speedPct) ** 3 * clamp(feedPct)
}

/** Expected roughness Ra (µm): ∝ f², 2.0 µm at nominal feed; the drawing allows 3.2 µm. */
export function roughnessAt(feedPct: number) {
  return NOMINAL_RA * clamp(feedPct) ** 2
}

/** ISO 10816-1 / 20816-1, class I (small machines): vibration severity zones in mm/s RMS. */
export function vibrationZone(mmS: number | null | undefined): { zone: 'A' | 'B' | 'C' | 'D'; label: string; tone: string } | null {
  if (mmS == null) return null
  if (mmS <= 0.71) return { zone: 'A', label: 'Zona A · como nueva', tone: 'text-emerald-300' }
  if (mmS <= 1.8) return { zone: 'B', label: 'Zona B · aceptable', tone: 'text-emerald-300' }
  if (mmS <= 4.5) return { zone: 'C', label: 'Zona C · planifica intervención', tone: 'text-amber-300' }
  return { zone: 'D', label: 'Zona D · riesgo de daño', tone: 'text-rose-300' }
}

/**
 * The part each machine makes, written as a real program. S and F come from the chosen speed and feed, so the
 * learner sees what the plant parameters mean in G-code. Nominal values: milling Ø8 mm, 3 teeth, Vc 200 m/min
 * (≈ 8000 rpm), fz 0.05 mm; turning Vc 240 m/min (≈ 2400 rpm at Ø32), f 0.2 mm/rev.
 */
export function partProgram(machineType: string, speedPct: number, feedPct: number) {
  const v = clamp(speedPct)
  const f = clamp(feedPct)
  if (machineType === 'Turning') {
    const vc = Math.round(240 * v)
    const feed = (0.2 * f).toFixed(2)
    return {
      mode: 'lathe' as const,
      summary: `G96 S${vc} (Vc ${vc} m/min) · G99 F${feed} (mm/rev)`,
      program: `@torno
O3001 (EJE ESCALONADO)
G21 G18 G40 G99
G50 S3000
T0101 (PLAQUITA RE0.8)
G96 S${vc} M03
G00 X42. Z2.
M08
G00 X26.
G01 Z0 F${feed}
G01 X30. Z-2.
G01 Z-25.
G01 X36. Z-35.
G01 X42.
G00 Z2.
M09
M30`,
    }
  }

  const rpm = Math.round((1000 * 200 * v) / (Math.PI * 8))
  const feed = Math.round(rpm * 0.05 * f * 3)
  return {
    mode: 'mill' as const,
    summary: `S${rpm} (Vc ${Math.round(200 * v)} m/min) · F${feed} (fz ${(0.05 * f).toFixed(3)} mm)`,
    program: `O2001 (PLACA - CONTORNO 60x40)
G21 G17 G40 G49 G80 G90
T1 M06 (FRESA D8 Z3 METAL DURO)
G54
S${rpm} M03
G00 X-10. Y-10.
G43 H1 Z50.
M08
G00 Z2.
G01 Z-3. F${Math.round(feed / 3)}
G41 D1 G01 X0 Y0 F${feed}
G01 Y40.
G01 X60.
G01 Y0
G01 X0
G40 G01 X-10. Y-10.
G00 Z50.
M09
M05
G91 G28 Z0.
M30`,
  }
}
