import { Link } from 'react-router-dom'
import { ArrowUpRight, Cpu, MapPin, TriangleAlert } from 'lucide-react'
import type { Machine } from '../api/types'
import { formatNumber, formatSeconds } from '../lib/format'
import { OeeGauge } from './OeeGauge'
import { ProgressBar, StatusPill } from './ui'

export function MachineCard({ machine }: { machine: Machine }) {
  const session = machine.activeSession
  const oee = machine.liveOee ?? null

  return (
    <Link
      to={`/machines/${machine.id}`}
      className="panel-interactive group relative flex flex-col overflow-hidden p-5"
    >
      <div className="pointer-events-none absolute -right-16 -top-16 size-40 rounded-full bg-glow/[0.06] blur-2xl transition group-hover:bg-glow/[0.12]" />

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-glow-soft">
            <Cpu className="size-5" />
          </span>
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-mist-500">
              {machine.code}
            </p>
            <h3 className="text-base font-semibold text-mist-50">{machine.name}</h3>
          </div>
        </div>
        <StatusPill status={machine.state} />
      </div>

      <div className="mt-4 flex items-center gap-4">
        {oee ? (
          <OeeGauge value={oee.oeePct} size={92} label="OEE" />
        ) : (
          <div className="flex size-[92px] flex-col items-center justify-center rounded-full border border-dashed border-white/10 text-center">
            <span className="font-mono text-lg text-mist-500">—</span>
            <span className="text-xs uppercase tracking-widest text-mist-500">Sin datos</span>
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-mist-500">Controlador</span>
            <span className="truncate font-mono text-mist-100">{machine.controller}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-mist-500">Ejes</span>
            <span className="font-mono text-mist-100">{machine.axisCount}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-mist-500">Ciclo ideal</span>
            <span className="font-mono text-mist-100">{formatSeconds(machine.idealCycleTimeSeconds)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-mist-500">Piezas</span>
            <span className="font-mono text-mist-100">
              {session ? `${formatNumber(session.totalCount)} / ${formatNumber(session.targetCount)}` : '—'}
            </span>
          </div>
        </div>
      </div>

      {session ? (
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-mist-500">{session.status === 'Paused' ? 'Pausada' : 'En producción'}</span>
            <span className="font-mono text-mist-300">{session.progressPercent.toFixed(0)}%</span>
          </div>
          <ProgressBar
            value={session.progressPercent}
            tone={session.status === 'Paused' ? 'amber' : 'glow'}
          />
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-dashed border-white/10 px-3 py-2 text-xs text-mist-500">
          <span className="size-1.5 rounded-full bg-mist-700" />
          Lista para iniciar una simulación
        </div>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-white/[0.05] pt-3">
        <div className="flex items-center gap-3 text-xs text-mist-500">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3" />
            {machine.location}
          </span>
          {machine.activeAlarms > 0 ? (
            <span className="inline-flex items-center gap-1 text-rose-300">
              <TriangleAlert className="size-3" />
              {machine.activeAlarms} alarma{machine.activeAlarms === 1 ? '' : 's'}
            </span>
          ) : null}
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-glow-soft opacity-70 transition group-hover:opacity-100">
          Abrir
          <ArrowUpRight className="size-3.5" />
        </span>
      </div>
    </Link>
  )
}
