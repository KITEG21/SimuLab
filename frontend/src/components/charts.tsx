import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { OeeSnapshot } from '../api/types'
import type { TelemetrySample } from '../realtime/realtime-context'
import { formatDate, formatTime } from '../lib/format'

const axisStyle = { fill: '#8592ab', fontSize: 12 }
const tooltipStyle = {
  backgroundColor: 'rgba(11, 16, 26, 0.96)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 12,
  fontSize: 12,
  color: '#e7edf7',
}

export function OeeHistoryChart({ snapshots }: { snapshots: OeeSnapshot[] }) {
  const data = snapshots.map((snapshot) => ({
    label: formatDate(snapshot.periodEnd),
    OEE: Number(snapshot.metrics.oeePct.toFixed(1)),
    Disponibilidad: Number(snapshot.metrics.availabilityPct.toFixed(1)),
    Rendimiento: Number(snapshot.metrics.performancePct.toFixed(1)),
    Calidad: Number(snapshot.metrics.qualityPct.toFixed(1)),
  }))

  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="oeeFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
        <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} minTickGap={24} />
        <YAxis domain={[0, 100]} tick={axisStyle} tickLine={false} axisLine={false} unit="%" width={52} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: 'rgba(255,255,255,0.12)' }} />
        <Legend wrapperStyle={{ fontSize: 11, color: '#a7b4c9' }} />
        <Area type="monotone" dataKey="OEE" stroke="#22d3ee" strokeWidth={2.5} fill="url(#oeeFill)" />
        <Line type="monotone" dataKey="Disponibilidad" stroke="#34d399" strokeWidth={1.5} dot={false} />
        <Line type="monotone" dataKey="Rendimiento" stroke="#fbbf24" strokeWidth={1.5} dot={false} />
        <Line type="monotone" dataKey="Calidad" stroke="#a78bfa" strokeWidth={1.5} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}

/** Spindle vibration against the ISO 10816-1 class I severity zones (B ≤ 1.8, C ≤ 4.5 mm/s RMS). */
export function VibrationChart({ samples, compact = false }: { samples: TelemetrySample[]; compact?: boolean }) {
  const data = samples.map((sample, index) => ({
    index,
    Hora: formatTime(sample.at),
    Vibración: sample.vibrationMmS ?? null,
  }))

  return (
    <ResponsiveContainer width="100%" height={compact ? 120 : 170}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <ReferenceArea y1={0} y2={1.8} fill="#34d399" fillOpacity={0.06} />
        <ReferenceArea y1={1.8} y2={4.5} fill="#fbbf24" fillOpacity={0.08} label={{ value: 'Zona C', fill: '#fbbf24', fontSize: 11, position: 'insideTopRight' }} />
        <ReferenceArea y1={4.5} y2={6} fill="#f43f5e" fillOpacity={0.1} label={{ value: 'Zona D', fill: '#fb7185', fontSize: 11, position: 'insideTopRight' }} />
        <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
        <XAxis dataKey="index" hide={compact} tick={axisStyle} tickLine={false} axisLine={false} minTickGap={30} />
        <YAxis domain={[0, 6]} ticks={[0, 1.8, 4.5, 6]} tick={axisStyle} tickLine={false} axisLine={false} width={52} />
        <Tooltip
          contentStyle={tooltipStyle}
          labelFormatter={(_, payload) => payload?.[0]?.payload?.Hora ?? ''}
          formatter={(value) => [`${value} mm/s`, 'Vibración']}
        />
        <Line type="monotone" dataKey="Vibración" stroke="#e7edf7" strokeWidth={2} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function TelemetryChart({ samples }: { samples: TelemetrySample[] }) {
  const data = samples.map((sample, index) => ({
    index,
    Hora: formatTime(sample.at),
    Carga: sample.loadPct ?? null,
    Temperatura: sample.temperatureC ?? null,
  }))

  return (
    <ResponsiveContainer width="100%" height={190}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
        <XAxis dataKey="index" tick={axisStyle} tickLine={false} axisLine={false} minTickGap={30} />
        <YAxis domain={[0, 100]} tick={axisStyle} tickLine={false} axisLine={false} width={52} />
        <Tooltip
          contentStyle={tooltipStyle}
          labelFormatter={(_, payload) => payload?.[0]?.payload?.Hora ?? ''}
        />
        <Line type="monotone" dataKey="Carga" stroke="#22d3ee" strokeWidth={2} dot={false} isAnimationActive={false} />
        <Line
          type="monotone"
          dataKey="Temperatura"
          stroke="#fbbf24"
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
