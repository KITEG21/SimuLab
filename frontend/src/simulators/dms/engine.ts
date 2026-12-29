/**
 * Pure, deterministic engine for the DMS simulator (MES + OEE + WMS).
 * No React here: the UI drives it through `reduce`, and it can be tested in isolation.
 */

export interface Material {
  id: string
  name: string
  unit: string
  warehouse: number
  line: number
  reorderPoint: number
}

export interface Product {
  id: string
  name: string
  cycleSec: number
  bom: { materialId: string; qty: number }[]
}

export type OrderStatus = 'Planned' | 'Running' | 'Completed'

export interface WorkOrder {
  id: string
  productId: string
  target: number
  good: number
  scrap: number
  status: OrderStatus
  machineId: string | null
}

export type MachineState = 'Idle' | 'Running' | 'Starved' | 'Down'

export interface Machine {
  id: string
  name: string
  state: MachineState
  orderId: string | null
  cycleProgress: number
  downRemaining: number
  runSec: number
  downSec: number
  idealSec: number
  total: number
  good: number
}

export interface LogEntry {
  t: number
  level: 'info' | 'warn' | 'error'
  message: string
}

/** A stop of a station. The engine knows the real cause; the operator must classify it (as in a real MES). */
export interface Downtime {
  id: string
  machineId: string
  orderId: string
  cause: 'material' | 'breakdown'
  start: number
  end: number | null
  reasonCode: string | null
}

/** Operator → warehouse request to replenish the line for a station's current order. */
export interface MaterialRequest {
  id: string
  machineId: string
  orderId: string
  createdAt: number
  status: 'open' | 'done'
}

export const causeMessages: Record<Downtime['cause'], string> = {
  material: 'Station waiting for material at the line',
  breakdown: 'Spindle failure: machine stopped',
}

/** Category an experienced operator would choose for each real cause. */
export const causeReasonCode: Record<Downtime['cause'], string> = {
  material: 'material',
  breakdown: 'breakdown',
}

export const downtimeSeconds = (downtime: Downtime, now: number) => (downtime.end ?? now) - downtime.start

export function unclassifiedStops(state: DmsState, machineId: string) {
  return state.downtimes.filter((d) => d.machineId === machineId && d.end !== null && !d.reasonCode)
}

export interface DmsState {
  time: number
  seed: number
  nextOrder: number
  nextId: number
  downtimes: Downtime[]
  requests: MaterialRequest[]
  materials: Material[]
  products: Product[]
  orders: WorkOrder[]
  machines: Machine[]
  log: LogEntry[]
}

export interface OeeMetrics {
  availability: number
  performance: number
  quality: number
  oee: number
}

export const SCRAP_RATE = 0.04
export const BREAKDOWN_RATE = 0.004
export const BREAKDOWN_SECONDS = 25

export const products: Product[] = [
  {
    id: 'bracket',
    name: 'Aluminium bracket',
    cycleSec: 6,
    bom: [
      { materialId: 'alu-bar', qty: 1 },
      { materialId: 'fasteners', qty: 4 },
    ],
  },
  {
    id: 'shaft',
    name: 'Steel shaft',
    cycleSec: 9,
    bom: [{ materialId: 'steel-rod', qty: 1 }],
  },
]

export function createInitialState(seed = 7): DmsState {
  return {
    time: 0,
    seed,
    nextOrder: 3,
    nextId: 1,
    downtimes: [],
    requests: [],
    products,
    materials: [
      { id: 'alu-bar', name: 'Aluminium bar', unit: 'pcs', warehouse: 120, line: 25, reorderPoint: 30 },
      { id: 'fasteners', name: 'M4 fasteners', unit: 'pcs', warehouse: 600, line: 100, reorderPoint: 150 },
      { id: 'steel-rod', name: 'Steel rod', unit: 'pcs', warehouse: 80, line: 15, reorderPoint: 25 },
    ],
    orders: [
      { id: 'WO-001', productId: 'bracket', target: 20, good: 0, scrap: 0, status: 'Planned', machineId: null },
      { id: 'WO-002', productId: 'shaft', target: 12, good: 0, scrap: 0, status: 'Planned', machineId: null },
    ],
    machines: ['mill-01', 'lathe-01'].map((id) => ({
      id,
      name: id === 'mill-01' ? 'Mill 01' : 'Lathe 01',
      state: 'Idle' as MachineState,
      orderId: null,
      cycleProgress: 0,
      downRemaining: 0,
      runSec: 0,
      downSec: 0,
      idealSec: 0,
      total: 0,
      good: 0,
    })),
    log: [{ t: 0, level: 'info', message: 'Sistema DMS iniciado.' }],
  }
}

/** mulberry32 step: returns [value in 0..1, next seed]. */
function random(seed: number): [number, number] {
  const next = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(next ^ (next >>> 15), 1 | next)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next]
}

export function computeOee(machine: Pick<Machine, 'runSec' | 'downSec' | 'idealSec' | 'total' | 'good'>): OeeMetrics {
  const planned = machine.runSec + machine.downSec
  const availability = planned > 0 ? machine.runSec / planned : 0
  const performance = machine.runSec > 0 ? Math.min(1, machine.idealSec / machine.runSec) : 0
  const quality = machine.total > 0 ? machine.good / machine.total : 0
  return { availability, performance, quality, oee: availability * performance * quality }
}

export type Action =
  | { type: 'tick'; seconds: number }
  | { type: 'release'; orderId: string; machineId: string }
  | { type: 'createOrder'; productId: string; target: number }
  | { type: 'receive'; materialId: string; qty: number }
  | { type: 'pick'; materialId: string; qty: number }
  | { type: 'replenish'; machineId: string }
  | { type: 'requestMaterial'; machineId: string }
  | { type: 'fulfillRequest'; requestId: string }
  | { type: 'classifyStop'; downtimeId: string; reasonCode: string }
  | { type: 'reset' }

function withLog(state: DmsState, level: LogEntry['level'], message: string): DmsState {
  return { ...state, log: [{ t: state.time, level, message }, ...state.log].slice(0, 40) }
}

function step(state: DmsState): DmsState {
  let { seed } = state
  const time = state.time + 1
  const materials = state.materials.map((m) => ({ ...m }))
  const orders = state.orders.map((o) => ({ ...o }))
  const downtimes = state.downtimes.map((d) => ({ ...d }))
  let { nextId } = state
  const log: LogEntry[] = []
  const openStop = (machineId: string, orderId: string, cause: Downtime['cause']) => {
    downtimes.unshift({ id: `S-${String(nextId++).padStart(3, '0')}`, machineId, orderId, cause, start: time, end: null, reasonCode: null })
  }
  const closeStop = (machineId: string) => {
    const open = downtimes.find((d) => d.machineId === machineId && d.end === null)
    if (open) open.end = time
  }

  const machines = state.machines.map((original) => {
    const machine = { ...original }
    const order = orders.find((o) => o.id === machine.orderId)
    if (!order) return machine
    const product = state.products.find((p) => p.id === order.productId)!

    if (machine.state === 'Down') {
      machine.downSec++
      machine.downRemaining--
      if (machine.downRemaining <= 0) {
        machine.state = 'Running'
        closeStop(machine.id)
        log.push({ t: time, level: 'info', message: `${machine.name}: repaired, resuming ${order.id}.` })
      }
      return machine
    }

    const hasStock = product.bom.every((b) => materials.find((m) => m.id === b.materialId)!.line >= b.qty)
    if (machine.cycleProgress === 0 && !hasStock) {
      if (machine.state !== 'Starved') {
        log.push({ t: time, level: 'warn', message: `${machine.name}: out of material at the line for ${order.id}. Request material from the warehouse.` })
        openStop(machine.id, order.id, 'material')
      }
      machine.state = 'Starved'
      machine.downSec++
      return machine
    }
    if (machine.state === 'Starved') {
      machine.state = 'Running'
      closeStop(machine.id)
      log.push({ t: time, level: 'info', message: `${machine.name}: material available, resuming ${order.id}.` })
    }

    const [breakdown, s1] = random(seed)
    seed = s1
    if (breakdown < BREAKDOWN_RATE) {
      machine.state = 'Down'
      machine.downRemaining = BREAKDOWN_SECONDS
      machine.downSec++
      openStop(machine.id, order.id, 'breakdown')
      log.push({ t: time, level: 'error', message: `${machine.name}: breakdown during ${order.id}.` })
      return machine
    }

    machine.runSec++
    if (machine.cycleProgress === 0) {
      for (const b of product.bom) materials.find((m) => m.id === b.materialId)!.line -= b.qty
    }
    machine.cycleProgress++
    if (machine.cycleProgress >= product.cycleSec) {
      machine.cycleProgress = 0
      machine.total++
      machine.idealSec += product.cycleSec
      const [r, s2] = random(seed)
      seed = s2
      if (r < SCRAP_RATE) {
        order.scrap++
      } else {
        order.good++
        machine.good++
      }
      if (order.good >= order.target) {
        order.status = 'Completed'
        order.machineId = null
        machine.orderId = null
        machine.state = 'Idle'
        log.push({ t: time, level: 'info', message: `${order.id} completed: ${order.good} good, ${order.scrap} scrap.` })
      }
    }
    return machine
  })

  const next: DmsState = { ...state, time, seed, nextId, materials, orders, machines, downtimes }
  return log.reduce((acc, entry) => ({ ...acc, log: [entry, ...acc.log].slice(0, 40) }), next)
}

export function reduce(state: DmsState, action: Action): DmsState {
  switch (action.type) {
    case 'tick': {
      let next = state
      for (let i = 0; i < action.seconds; i++) next = step(next)
      return next
    }
    case 'release': {
      const order = state.orders.find((o) => o.id === action.orderId)
      const machine = state.machines.find((m) => m.id === action.machineId)
      if (!order || !machine || order.status !== 'Planned') return state
      if (machine.orderId) return withLog(state, 'warn', `${machine.name} is already busy with ${machine.orderId}.`)
      if (unclassifiedStops(state, machine.id).length > 0) {
        return withLog(state, 'warn', `${machine.name} has unclassified stops: the operator must record their reasons before another order.`)
      }
      return withLog(
        {
          ...state,
          orders: state.orders.map((o) =>
            o.id === order.id ? { ...o, status: 'Running', machineId: machine.id } : o,
          ),
          machines: state.machines.map((m) =>
            m.id === machine.id ? { ...m, orderId: order.id, state: 'Running', cycleProgress: 0 } : m,
          ),
        },
        'info',
        `${order.id} released on ${machine.name}.`,
      )
    }
    case 'createOrder': {
      if (action.target < 1) return state
      const id = `WO-${String(state.nextOrder).padStart(3, '0')}`
      return withLog(
        {
          ...state,
          nextOrder: state.nextOrder + 1,
          orders: [
            ...state.orders,
            { id, productId: action.productId, target: action.target, good: 0, scrap: 0, status: 'Planned', machineId: null },
          ],
        },
        'info',
        `Order ${id} created (${action.target} pcs).`,
      )
    }
    case 'receive': {
      if (action.qty < 1) return state
      const material = state.materials.find((m) => m.id === action.materialId)
      if (!material) return state
      return withLog(
        {
          ...state,
          materials: state.materials.map((m) =>
            m.id === material.id ? { ...m, warehouse: m.warehouse + action.qty } : m,
          ),
        },
        'info',
        `Receiving: +${action.qty} ${material.name}.`,
      )
    }
    case 'pick': {
      const material = state.materials.find((m) => m.id === action.materialId)
      if (!material || action.qty < 1) return state
      const qty = Math.min(action.qty, material.warehouse)
      if (qty === 0) return withLog(state, 'warn', `No ${material.name} in stock at the warehouse.`)
      return withLog(
        {
          ...state,
          materials: state.materials.map((m) =>
            m.id === material.id ? { ...m, warehouse: m.warehouse - qty, line: m.line + qty } : m,
          ),
        },
        'info',
        `Picking: ${qty} ${material.name} sent to the line.`,
      )
    }
    case 'replenish': {
      const machine = state.machines.find((m) => m.id === action.machineId)
      const order = state.orders.find((o) => o.id === machine?.orderId)
      const product = state.products.find((p) => p.id === order?.productId)
      if (!machine || !order || !product) return state
      const remaining = order.target - order.good
      let next = state
      const short: string[] = []
      for (const item of product.bom) {
        const material = next.materials.find((m) => m.id === item.materialId)!
        // ~10% margin: scrapped pieces also consume material without counting towards the target.
        const needed = Math.ceil(remaining * 1.1) * item.qty
        const missing = Math.max(0, needed - material.line)
        if (missing === 0) continue
        const qty = Math.min(missing, material.warehouse)
        if (qty < missing) short.push(material.name)
        if (qty > 0) next = reduce(next, { type: 'pick', materialId: material.id, qty })
      }
      if (short.length > 0) {
        next = withLog(next, 'warn', `Not enough ${short.join(', ')} in the warehouse: receive from the supplier in WMS.`)
      }
      return next
    }
    case 'requestMaterial': {
      const machine = state.machines.find((m) => m.id === action.machineId)
      if (!machine?.orderId) return state
      if (state.requests.some((r) => r.machineId === machine.id && r.status === 'open')) return state
      const id = `MR-${String(state.nextId).padStart(3, '0')}`
      return withLog(
        {
          ...state,
          nextId: state.nextId + 1,
          requests: [{ id, machineId: machine.id, orderId: machine.orderId, createdAt: state.time, status: 'open' }, ...state.requests],
        },
        'info',
        `${machine.name}: material request ${id} sent to the warehouse.`,
      )
    }
    case 'fulfillRequest': {
      const request = state.requests.find((r) => r.id === action.requestId && r.status === 'open')
      if (!request) return state
      const supplied = reduce(state, { type: 'replenish', machineId: request.machineId })
      return withLog(
        { ...supplied, requests: supplied.requests.map((r) => (r.id === request.id ? { ...r, status: 'done' as const } : r)) },
        'info',
        `Warehouse: request ${request.id} picked and delivered to the line.`,
      )
    }
    case 'classifyStop': {
      if (!state.downtimes.some((d) => d.id === action.downtimeId)) return state
      return {
        ...state,
        downtimes: state.downtimes.map((d) => (d.id === action.downtimeId ? { ...d, reasonCode: action.reasonCode } : d)),
      }
    }
    case 'reset':
      return createInitialState(state.seed)
  }
}
