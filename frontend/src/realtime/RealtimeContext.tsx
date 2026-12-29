import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { API_ORIGIN } from '../api/client'
import { useAuth } from '../auth/auth-context'
import {
  RealtimeContext,
  type LiveEvent,
  type RealtimeContextValue,
  type TelemetrySample,
} from './realtime-context'

interface TelemetryNotification {
  machineId: string
  machineCode: string
  sessionId: string | null
  spindleRpm: number | null
  temperatureC: number | null
  vibrationMmS: number | null
  loadPct: number | null
  totalCount: number | null
  goodCount: number | null
  partsSinceToolChange?: number | null
  at: string
}

const MAX_EVENTS = 120
const MAX_TELEMETRY = 90

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const [connected, setConnected] = useState(false)
  const [events, setEvents] = useState<LiveEvent[]>([])
  const [telemetry, setTelemetry] = useState<Record<string, TelemetrySample[]>>({})
  const lastInvalidation = useRef(0)

  const clearEvents = useCallback(() => setEvents([]), [])

  const invalidateLiveData = useCallback(() => {
    const now = Date.now()
    if (now - lastInvalidation.current < 1500) return
    lastInvalidation.current = now

    void queryClient.invalidateQueries({ queryKey: ['machines'] })
    void queryClient.invalidateQueries({ queryKey: ['simulations'] })
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    void queryClient.invalidateQueries({ queryKey: ['lab'] })
    void queryClient.invalidateQueries({ queryKey: ['progress'] })
  }, [queryClient])

  useEffect(() => {
    if (!token) return

    let disposed = false
    const connection = new HubConnectionBuilder()
      .withUrl(`${API_ORIGIN}/hubs/factory`, {
        accessTokenFactory: () => token,
      })
      .withAutomaticReconnect([0, 1500, 4000, 8000])
      .configureLogging(LogLevel.Warning)
      .build()

    connection.on('MachineEvent', (notification: LiveEvent) => {
      if (disposed) return
      setEvents((current) => {
        if (current.some((event) => event.eventId === notification.eventId)) return current
        return [notification, ...current].slice(0, MAX_EVENTS)
      })
      invalidateLiveData()
    })

    connection.on('Telemetry', (notification: TelemetryNotification) => {
      if (disposed) return
      const sample: TelemetrySample = {
        at: notification.at,
        spindleRpm: notification.spindleRpm,
        temperatureC: notification.temperatureC,
        vibrationMmS: notification.vibrationMmS,
        loadPct: notification.loadPct,
        totalCount: notification.totalCount,
        goodCount: notification.goodCount,
        partsSinceToolChange: notification.partsSinceToolChange ?? null,
      }
      setTelemetry((current) => {
        const samples = [...(current[notification.machineId] ?? []), sample].slice(-MAX_TELEMETRY)
        return { ...current, [notification.machineId]: samples }
      })
    })

    const onSessionPulse = () => {
      if (!disposed) invalidateLiveData()
    }

    connection.on('SessionState', onSessionPulse)
    connection.on('Production', onSessionPulse)
    connection.on('Alarm', onSessionPulse)
    connection.on('Downtime', onSessionPulse)
    connection.on('OeeUpdated', onSessionPulse)

    connection.onreconnecting(() => setConnected(false))
    connection.onreconnected(() => setConnected(true))
    connection.onclose(() => setConnected(false))

    connection
      .start()
      .then(() => {
        if (!disposed) setConnected(true)
      })
      .catch(() => {
        if (!disposed) setConnected(false)
      })

    return () => {
      disposed = true
      setConnected(false)
      void connection.stop()
    }
  }, [token, invalidateLiveData])

  const value = useMemo<RealtimeContextValue>(
    () => ({ connected, events, telemetry, clearEvents }),
    [connected, events, telemetry, clearEvents],
  )

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}
