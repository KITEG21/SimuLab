import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../api/endpoints'
import { ApiError, TOKEN_STORAGE_KEY } from '../api/client'
import type { LoginInput, RegisterInput, UserProfile } from '../api/types'
import { AuthContext, type AuthContextValue, type AuthStatus } from './auth-context'

/** Back-off while the API is unreachable: about 90 s in total, enough for a free-tier cold start. */
const PROFILE_RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 15000, 15000, 15000, 15000, 15000]

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY))
  const [user, setUser] = useState<UserProfile | null>(null)
  const [status, setStatus] = useState<AuthStatus>(token ? 'loading' : 'anonymous')

  const applyToken = useCallback((nextToken: string) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken)
    setToken(nextToken)
    setStatus('loading')
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    setToken(null)
    setUser(null)
    setStatus('anonymous')
    queryClient.clear()
  }, [queryClient])

  useEffect(() => {
    if (!token) return

    let cancelled = false
    let retryTimer: number | undefined
    let attempt = 0

    const signOut = () => {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
      setToken(null)
      setUser(null)
      setStatus('anonymous')
    }

    const loadProfile = () => {
      api
        .me()
        .then((profile) => {
          if (cancelled) return
          setUser(profile)
          setStatus('authenticated')
        })
        .catch((error: unknown) => {
          if (cancelled) return
          // Only the API saying the token is invalid ends the session. A network error, an aborted request
          // (reloading mid-flight) or a 5xx while a sleeping free-tier server wakes up is retried instead.
          if (error instanceof ApiError && (error.status === 401 || error.status === 404)) {
            signOut()
            return
          }
          if (attempt >= PROFILE_RETRY_DELAYS_MS.length) {
            signOut()
            return
          }
          retryTimer = window.setTimeout(loadProfile, PROFILE_RETRY_DELAYS_MS[attempt++])
        })
    }

    loadProfile()

    return () => {
      cancelled = true
      window.clearTimeout(retryTimer)
    }
  }, [token])

  useEffect(() => {
    const onUnauthorized = () => logout()
    window.addEventListener('cnc:unauthorized', onUnauthorized)
    return () => window.removeEventListener('cnc:unauthorized', onUnauthorized)
  }, [logout])

  const login = useCallback(
    async (input: LoginInput) => {
      const response = await api.login(input)
      applyToken(response.token)
      return response
    },
    [applyToken],
  )

  const register = useCallback(
    async (input: RegisterInput) => {
      const response = await api.register(input)
      applyToken(response.token)
      return response
    },
    [applyToken],
  )

  const startDemo = useCallback(async () => {
    const response = await api.startDemo()
    applyToken(response.token)
    return response
  }, [applyToken])

  const deleteAccount = useCallback(async () => {
    await api.deleteAccount()
    logout()
  }, [logout])

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, status, login, register, startDemo, deleteAccount, logout }),
    [user, token, status, login, register, startDemo, deleteAccount, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
