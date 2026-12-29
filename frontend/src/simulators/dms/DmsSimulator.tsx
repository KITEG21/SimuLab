import { clsx } from 'clsx'
import { CircleHelp, HardHat, LineChart, PackageCheck, Pause, Play, RotateCcw, Warehouse } from 'lucide-react'
import { useEffect, useReducer, useState } from 'react'
import { DowntimeClassifier, type StopItem } from '../../components/DowntimeClassifier'
import { LossPareto } from '../../components/LossPareto'
import { RoleTabs, type RoleOption } from '../../components/RoleTabs'
import { ProgressBar, StatusPill } from '../../components/ui'
import { GuidedTour } from '../../tutorial/GuidedTour'
import { dmsTour } from '../../tutorial/tours'
import { useTour } from '../../tutorial/useTour'
import { GuidePanel, type GuideStep, type Scenario } from '../shared/GuidePanel'
import {
  causeMessages,
  causeReasonCode,
  computeOee,
  createInitialState,
  downtimeSeconds,
  reduce,
  unclassifiedStops,
  type DmsState,
} from './engine'

const machineStateLabel = { Idle: 'Libre', Running: 'Produciendo', Starved: 'Sin material', Down: 'Avería' } as const
const machineStatus = { Idle: 'Idle', Running: 'Running', Starved: 'Warning', Down: 'Alarm' } as const

function formatClock(seconds: number) {
  const m = Math.floor(seconds / 60)
  return `${String(m).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

const pct = (value: number) => `${(value * 100).toFixed(1)}%`

type DmsRole = 'operator' | 'supervisor' | 'warehouse'

const dmsRoles: RoleOption<DmsRole>[] = [
  {
    id: 'operator',
    label: 'Operario',
    icon: HardHat,
    description: 'Terminal MES de la estación: la orden asignada, pedir material y registrar por qué se para.',
  },
  {
    id: 'supervisor',
    label: 'Supervisor',
    icon: LineChart,
    description: 'Planifica y libera órdenes (MES) y analiza la eficiencia y las pérdidas de cada estación (OEE).',
  },
  {
    id: 'warehouse',
    label: 'Almacén',
    icon: Warehouse,
    description: 'WMS: atiende las solicitudes de la línea, controla el stock y recibe material del proveedor.',
  },
]

export function DmsSimulator() {
  const [state, dispatch] = useReducer(reduce, undefined, () => createInitialState())
  const [role, setRole] = useState<DmsRole>('supervisor')
  const tour = useTour(dmsTour.id)
  const [stationId, setStationId] = useState('mill-01')
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState(2)

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => dispatch({ type: 'tick', seconds: speed }), 250)
    return () => window.clearInterval(id)
  }, [running, speed])

  const restart = () => {
    setRunning(false)
    dispatch({ type: 'reset' })
  }
  const idleWhileRunning = running && state.machines.every((machine) => !machine.orderId)
  const openRequests = state.requests.filter((request) => request.status === 'open')
  const stoppedStations = state.machines.filter((machine) => machine.state === 'Starved' || machine.state === 'Down')

  const guideSteps: GuideStep[] = [
    {
      label: 'Como supervisor, libera la orden OF-001',
      hint: 'En la vista Supervisor, pulsa «Liberar en Fresadora 01» y luego «Iniciar».',
      done: state.orders.some((order) => order.status !== 'Planned') && state.time > 0,
    },
    {
      label: 'Como operario, pide material cuando la línea se vacíe',
      hint: 'Usa el escenario «Pedido grande». Cuando la fresadora se pare, pulsa «Solicitar material» en la vista Operario.',
      done: state.requests.length > 0,
    },
    {
      label: 'Como almacén, atiende la solicitud',
      hint: 'Cambia a la vista Almacén y pulsa «Preparar y entregar».',
      done: state.requests.some((request) => request.status === 'done'),
    },
    {
      label: 'Como operario, clasifica las paradas',
      hint: 'En la vista Operario, elige el motivo de cada parada. Luego mira el Pareto de pérdidas en Supervisor.',
      done: state.downtimes.some((downtime) => downtime.reasonCode),
    },
  ]
  const scenarios: Scenario[] = [
    {
      label: 'Turno normal',
      description: 'Las dos órdenes liberadas y el turno en marcha',
      apply: () => {
        dispatch({ type: 'reset' })
        dispatch({ type: 'release', orderId: 'OF-001', machineId: 'mill-01' })
        dispatch({ type: 'release', orderId: 'OF-002', machineId: 'lathe-01' })
        setRole('supervisor')
        setRunning(true)
      },
    },
    {
      label: 'Pedido grande',
      description: '60 soportes: la línea se quedará sin material a mitad de orden',
      apply: () => {
        dispatch({ type: 'reset' })
        dispatch({ type: 'createOrder', productId: 'bracket', target: 60 })
        dispatch({ type: 'release', orderId: 'OF-003', machineId: 'mill-01' })
        setSpeed(10)
        setStationId('mill-01')
        setRole('operator')
        setRunning(true)
      },
    },
  ]

  return (
    <div className="space-y-4">
      {tour.active ? (
        <GuidedTour
          tour={dmsTour}
          onStepChange={(step) => {
            if (step.role) setRole(step.role as DmsRole)
          }}
          onClose={tour.close}
        />
      ) : null}
      <div data-tour="dms-guide">
        <GuidePanel steps={guideSteps} scenarios={scenarios} onReset={restart} />
      </div>

      <div data-tour="dms-controls" className="panel flex flex-wrap items-center gap-3 p-3">
        <button type="button" className="btn-primary" onClick={() => setRunning((value) => !value)}>
          {running ? <Pause className="size-4" /> : <Play className="size-4" />}
          {running ? 'Pausar' : 'Iniciar'}
        </button>
        <button type="button" className="btn-secondary" onClick={restart}>
          <RotateCcw className="size-4" /> Reiniciar
        </button>
        <label className="flex items-center gap-2 text-xs text-mist-300">
          Velocidad
          <select
            className="rounded-lg border border-white/10 bg-ink-900 px-2 py-1 text-mist-100"
            value={speed}
            onChange={(event) => setSpeed(Number(event.target.value))}
          >
            {[1, 2, 5, 10, 30].map((value) => (
              <option key={value} value={value}>
                {value * 4}× tiempo real
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn-ghost text-xs" onClick={tour.start}>
          <CircleHelp className="size-4" /> Tutorial
        </button>
        <span className="ml-auto font-mono text-sm text-mist-100">Turno · {formatClock(state.time)}</span>
        {idleWhileRunning ? (
          <p className="w-full rounded-lg border border-sky-400/20 bg-sky-400/[0.06] px-3 py-2 text-xs text-sky-200">
            El reloj avanza pero ninguna estación tiene trabajo: el supervisor debe liberar una orden.
          </p>
        ) : null}
      </div>

      <div data-tour="dms-roles">
        <RoleTabs roles={dmsRoles} value={role} onChange={setRole} />
      </div>

      {/* Cross-role notifications: in a plant these arrive as andon lights or MES messages. */}
      {role !== 'operator' && stoppedStations.length > 0 ? (
        <p className="rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-4 py-2.5 text-xs text-amber-100">
          {stoppedStations.map((machine) => `${machine.name}: ${machineStateLabel[machine.state].toLowerCase()}`).join(' · ')}.{' '}
          <button type="button" className="font-semibold text-amber-200 underline" onClick={() => setRole('operator')}>
            Ver terminal del operario
          </button>
        </p>
      ) : null}
      {role !== 'warehouse' && openRequests.length > 0 ? (
        <p className="rounded-xl border border-sky-400/25 bg-sky-400/[0.06] px-4 py-2.5 text-xs text-sky-100">
          {openRequests.length} solicitud(es) de material esperando al almacén.{' '}
          <button type="button" className="font-semibold text-sky-200 underline" onClick={() => setRole('warehouse')}>
            Ir a Almacén
          </button>
        </p>
      ) : null}

      {role === 'operator' ? (
        <OperatorView state={state} dispatch={dispatch} stationId={stationId} onStationChange={setStationId} />
      ) : null}
      {role === 'supervisor' ? (
        <div className="space-y-4">
          <MesView state={state} dispatch={dispatch} />
          <OeeView state={state} />
        </div>
      ) : null}
      {role === 'warehouse' ? (
        <div className="space-y-4">
          <RequestsQueue state={state} dispatch={dispatch} />
          <WmsView state={state} dispatch={dispatch} />
        </div>
      ) : null}

      <div data-tour="dms-log" className="panel p-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-mist-500">Registro de eventos</h3>
        <ul className="max-h-40 space-y-1 overflow-y-auto font-mono text-xs">
          {state.log.map((entry, index) => (
            <li
              key={`${entry.t}-${index}`}
              className={clsx(
                entry.level === 'error' && 'text-rose-300',
                entry.level === 'warn' && 'text-amber-300',
                entry.level === 'info' && 'text-mist-300',
              )}
            >
              [{formatClock(entry.t)}] {entry.message}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

type Dispatch = React.Dispatch<Parameters<typeof reduce>[1]>

/** Station terminal: one machine, its order, a material request button and mandatory stop reasons. */
function OperatorView({
  state,
  dispatch,
  stationId,
  onStationChange,
}: {
  state: DmsState
  dispatch: Dispatch
  stationId: string
  onStationChange: (id: string) => void
}) {
  const machine = state.machines.find((item) => item.id === stationId) ?? state.machines[0]
  const order = state.orders.find((item) => item.id === machine.orderId)
  const product = state.products.find((item) => item.id === order?.productId)
  const request = state.requests.find((item) => item.machineId === machine.id && item.status === 'open')
  const stops: StopItem[] = state.downtimes
    .filter((downtime) => downtime.machineId === machine.id)
    .map((downtime) => ({
      id: downtime.id,
      systemReason: causeMessages[downtime.cause],
      durationSeconds: downtimeSeconds(downtime, state.time),
      isOpen: downtime.end === null,
      reasonCode: downtime.reasonCode,
      suggestedCode: causeReasonCode[downtime.cause],
      canClassify: true,
    }))

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {state.machines.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onStationChange(item.id)}
            className={clsx(
              'flex items-center justify-between rounded-xl border px-4 py-3 text-left transition',
              item.id === machine.id ? 'border-glow/40 bg-glow/[0.08]' : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.04]',
            )}
          >
            <span className="text-sm font-semibold text-mist-50">{item.name}</span>
            <StatusPill status={machineStatus[item.state]} label={machineStateLabel[item.state]} />
          </button>
        ))}
      </div>

      <section data-tour="dms-terminal" className="panel space-y-5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Terminal de estación</p>
            <h3 className="mt-1 text-xl font-semibold text-mist-50">{machine.name}</h3>
            <p className="mt-1 text-sm text-mist-500">
              {order ? `${order.id} · ${product?.name}` : 'Sin orden asignada: espera a que el supervisor libere una.'}
            </p>
          </div>
          <StatusPill status={machineStatus[machine.state]} label={machineStateLabel[machine.state]} />
        </div>

        {order ? (
          <>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                <p className="text-xs uppercase tracking-[0.16em] text-mist-500">Buenas</p>
                <p className="mt-1 font-mono text-3xl font-semibold text-emerald-300">
                  {order.good}
                  <span className="text-base text-mist-500">/{order.target}</span>
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                <p className="text-xs uppercase tracking-[0.16em] text-mist-500">Scrap</p>
                <p className="mt-1 font-mono text-3xl font-semibold text-rose-300">{order.scrap}</p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                <p className="text-xs uppercase tracking-[0.16em] text-mist-500">Material en línea</p>
                <p className="mt-1 font-mono text-3xl font-semibold text-mist-50">
                  {Math.min(
                    ...(product?.bom ?? []).map((item) =>
                      Math.floor((state.materials.find((m) => m.id === item.materialId)?.line ?? 0) / item.qty),
                    ),
                  )}
                </p>
                <p className="text-xs text-mist-500">piezas posibles</p>
              </div>
            </div>
            <ProgressBar value={(order.good / order.target) * 100} showLabel />
          </>
        ) : null}

        {machine.state === 'Starved' ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-400/[0.08] px-4 py-3 text-sm text-amber-100">
            <span>Estación detenida: falta material en línea para {machine.orderId}.</span>
            {request ? (
              <span className="text-xs text-amber-200">Solicitud {request.id} enviada · esperando al almacén</span>
            ) : (
              <button type="button" className="btn-primary text-sm" onClick={() => dispatch({ type: 'requestMaterial', machineId: machine.id })}>
                <PackageCheck className="size-4" /> Solicitar material
              </button>
            )}
          </div>
        ) : null}
        {machine.state === 'Down' ? (
          <div role="alert" className="rounded-xl border border-rose-400/30 bg-rose-400/[0.08] px-4 py-3 text-sm text-rose-100">
            Avería: mantenimiento está interviniendo. La estación se reanudará en {machine.downRemaining} s.
          </div>
        ) : null}
      </section>

      <div data-tour="dms-stops">
        <DowntimeClassifier items={stops} onClassify={(id, code) => dispatch({ type: 'classifyStop', downtimeId: id, reasonCode: code })} />
      </div>
    </div>
  )
}

/** Warehouse inbox: line replenishment requests raised by operators. */
function RequestsQueue({ state, dispatch }: { state: DmsState; dispatch: Dispatch }) {
  const open = state.requests.filter((request) => request.status === 'open')
  const machineName = (id: string) => state.machines.find((machine) => machine.id === id)?.name ?? id
  return (
    <section data-tour="dms-requests" className="panel p-5">
      <h3 className="text-sm font-semibold text-mist-100">Solicitudes de la línea</h3>
      {open.length === 0 ? (
        <p className="mt-2 text-sm text-mist-500">No hay solicitudes pendientes.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {open.map((request) => (
            <li
              key={request.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/25 bg-sky-400/[0.05] px-4 py-3"
            >
              <span className="text-sm text-mist-100">
                <span className="font-mono text-sky-200">{request.id}</span> · {machineName(request.machineId)} · orden{' '}
                {request.orderId}
                <span className="ml-2 text-xs text-mist-500">esperando {formatClock(state.time - request.createdAt)}</span>
              </span>
              <button type="button" className="btn-primary text-sm" onClick={() => dispatch({ type: 'fulfillRequest', requestId: request.id })}>
                <PackageCheck className="size-4" /> Preparar y entregar
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-mist-500">
        Se prepara el material que falta para terminar la orden (con un 10 % de margen por el scrap). Mientras la solicitud
        espera, la estación sigue parada y pierde disponibilidad.
      </p>
    </section>
  )
}

function MesView({ state, dispatch }: { state: DmsState; dispatch: Dispatch }) {
  const [productId, setProductId] = useState(state.products[0].id)
  const [target, setTarget] = useState(10)
  const productName = (id: string) => state.products.find((p) => p.id === id)?.name ?? id
  const freeMachines = state.machines.filter((m) => !m.orderId)

  return (
    <div className="grid gap-4 @3xl:grid-cols-2">
      <div data-tour="dms-orders" className="panel space-y-3 p-5">
        <h3 className="text-sm font-semibold text-mist-100">Órdenes de fabricación</h3>
        <ul className="space-y-3">
          {state.orders.map((order) => (
            <li key={order.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-sm text-mist-50">{order.id}</p>
                  <p className="text-xs text-mist-500">{productName(order.productId)}</p>
                </div>
                <StatusPill
                  status={order.status === 'Planned' ? 'Pending' : order.status}
                  label={{ Planned: 'Planificada', Running: 'En curso', Completed: 'Completada' }[order.status]}
                />
              </div>
              <ProgressBar className="mt-3" value={(order.good / order.target) * 100} showLabel />
              <p className="mt-1 text-xs text-mist-500">
                {order.good}/{order.target} buenas · {order.scrap} scrap
              </p>
              {order.status === 'Planned' ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {state.machines.map((machine) => (
                    <button
                      key={machine.id}
                      type="button"
                      className="btn-secondary text-xs"
                      disabled={!freeMachines.includes(machine) || unclassifiedStops(state, machine.id).length > 0}
                      title={
                        unclassifiedStops(state, machine.id).length > 0
                          ? 'La estación tiene paradas sin clasificar por el operario'
                          : undefined
                      }
                      onClick={() => dispatch({ type: 'release', orderId: order.id, machineId: machine.id })}
                    >
                      Liberar en {machine.name}
                    </button>
                  ))}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-end gap-2 border-t border-white/[0.06] pt-3">
          <label className="text-xs text-mist-300">
            Producto
            <select
              className="mt-1 block rounded-lg border border-white/10 bg-ink-900 px-2 py-1.5 text-mist-100"
              value={productId}
              onChange={(event) => setProductId(event.target.value)}
            >
              {state.products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-mist-300">
            Cantidad
            <input
              type="number"
              min={1}
              className="mt-1 block w-20 rounded-lg border border-white/10 bg-ink-900 px-2 py-1.5 text-mist-100"
              value={target}
              onChange={(event) => setTarget(Number(event.target.value))}
            />
          </label>
          <button
            type="button"
            className="btn-primary"
            onClick={() => dispatch({ type: 'createOrder', productId, target })}
          >
            Crear orden
          </button>
        </div>
      </div>

      <div data-tour="dms-stations" className="panel space-y-3 p-5">
        <h3 className="text-sm font-semibold text-mist-100">Estaciones</h3>
        {state.machines.map((machine) => {
          const product = state.products.find(
            (p) => p.id === state.orders.find((o) => o.id === machine.orderId)?.productId,
          )
          return (
            <div key={machine.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm text-mist-50">{machine.name}</p>
                <StatusPill status={machineStatus[machine.state]} label={machineStateLabel[machine.state]} />
              </div>
              <p className="mt-1 text-xs text-mist-500">
                {machine.orderId ? `${machine.orderId} · ${product?.name}` : 'Sin orden asignada'}
              </p>
              {product ? (
                <ProgressBar className="mt-2" tone="amber" value={(machine.cycleProgress / product.cycleSec) * 100} />
              ) : null}
            </div>
          )
        })}
        <p className="text-xs text-mist-500">
          Cada pieza consume materiales de la <strong className="text-mist-300">línea</strong>. Si se agotan, la
          estación se para hasta que el almacén atiende la solicitud del operario. No se puede liberar otra orden en
          una estación con paradas sin clasificar.
        </p>
      </div>
    </div>
  )
}

function OeeView({ state }: { state: DmsState }) {
  return (
    <div data-tour="dms-oee" className="grid gap-4 @2xl:grid-cols-2">
      {state.machines.map((machine) => {
        const metrics = computeOee(machine)
        return (
          <div key={machine.id} className="panel space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-mist-100">{machine.name}</h3>
              <span className="font-mono text-2xl text-glow-soft">{pct(metrics.oee)}</span>
            </div>
            {(
              [
                ['Disponibilidad', metrics.availability, 'emerald'],
                ['Rendimiento', metrics.performance, 'amber'],
                ['Calidad', metrics.quality, 'violet'],
              ] as const
            ).map(([label, value, tone]) => (
              <div key={label}>
                <div className="mb-1 flex justify-between text-xs text-mist-300">
                  <span>{label}</span>
                  <span className="font-mono">{pct(value)}</span>
                </div>
                <ProgressBar value={value * 100} tone={tone} />
              </div>
            ))}
            <p className="text-xs text-mist-500">
              {machine.runSec}s operando · {machine.downSec}s parada · {machine.good}/{machine.total} piezas buenas
            </p>
          </div>
        )
      })}
      <div className="panel p-5 @2xl:col-span-2">
        <h3 className="text-sm font-semibold text-mist-100">Pérdidas de disponibilidad por motivo</h3>
        <p className="mb-4 mt-1 text-xs text-mist-500">Construido con los motivos que registra el operario en su terminal.</p>
        <LossPareto
          items={state.downtimes.map((downtime) => ({
            reasonCode: downtime.reasonCode,
            durationSeconds: downtimeSeconds(downtime, state.time),
          }))}
        />
      </div>
      <p className="text-xs text-mist-500 @2xl:col-span-2">
        OEE = Disponibilidad × Rendimiento × Calidad. Las paradas por falta de material y las averías reducen la
        disponibilidad; el scrap reduce la calidad.
      </p>
    </div>
  )
}

function WmsView({ state, dispatch }: { state: DmsState; dispatch: Dispatch }) {
  return (
    <div data-tour="dms-stock" className="panel overflow-x-auto p-5">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-mist-500">
            <th className="pb-2 font-medium">Material</th>
            <th className="pb-2 font-medium">Almacén</th>
            <th className="pb-2 font-medium">Línea</th>
            <th className="pb-2 font-medium">Mínimo</th>
            <th className="pb-2 font-medium">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05]">
          {state.materials.map((material) => {
            const batch = Math.max(10, material.reorderPoint)
            const low = material.warehouse < material.reorderPoint
            return (
              <tr key={material.id}>
                <td className="py-3 text-mist-50">{material.name}</td>
                <td className={clsx('py-3 font-mono', low ? 'text-amber-300' : 'text-mist-100')}>
                  {material.warehouse} {low ? '· bajo mínimo' : ''}
                </td>
                <td className={clsx('py-3 font-mono', material.line === 0 ? 'text-rose-300' : 'text-mist-100')}>
                  {material.line}
                </td>
                <td className="py-3 font-mono text-mist-500">{material.reorderPoint}</td>
                <td className="py-3">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn-secondary text-xs"
                      onClick={() => dispatch({ type: 'pick', materialId: material.id, qty: batch })}
                    >
                      Picking a línea (+{batch})
                    </button>
                    <button
                      type="button"
                      className="btn-ghost text-xs"
                      onClick={() => dispatch({ type: 'receive', materialId: material.id, qty: batch * 2 })}
                    >
                      Recibir proveedor (+{batch * 2})
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
