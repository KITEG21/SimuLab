import { createContext, useContext } from 'react'

export interface LiveEvent {
  eventId: string
  machineCode: string
  sessionId: string | null
  type: string
  topic: string
  occurredAt: string
  data: Record<string, unknown>
}

export interface TelemetrySample {
  at: string
  spindleRpm: number | null
  temperatureC: number | null
  vibrationMmS: number | null
  loadPct: number | null
  totalCount: number | null
  goodCount: number | null
  /** Tool-life counter: parts cut since the last tool change. */
  partsSinceToolChange: number | null
}

export interface RealtimeContextValue {
  connected: boolean
  events: LiveEvent[]
  telemetry: Record<string, TelemetrySample[]>
  clearEvents: () => void
}

export const RealtimeContext = createContext<RealtimeContextValue | null>(null)

export function useRealtime() {
  const context = useContext(RealtimeContext)
  if (!context) {
    throw new Error('useRealtime must be used inside <RealtimeProvider>')
  }
  return context
}
