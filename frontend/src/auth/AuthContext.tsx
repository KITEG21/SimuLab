import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../api/endpoints'
import { TOKEN_STORAGE_KEY } from '../api/client'
import type { LoginInput, RegisterInput, UserProfile } from '../api/types'
import { AuthContext, type AuthContextValue, type AuthStatus } from './auth-context'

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

    api
      .me()
      .then((profile) => {
        if (cancelled) return
        setUser(profile)
        setStatus('authenticated')
      })
      .catch(() => {
        if (cancelled) return
        localStorage.removeItem(TOKEN_STORAGE_KEY)
        setToken(null)
        setUser(null)
        setStatus('anonymous')
      })

    return () => {
      cancelled = true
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
