import { createContext, useContext } from 'react'
import type { AuthResponse, LoginInput, RegisterInput, UserProfile } from '../api/types'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  user: UserProfile | null
  token: string | null
  status: AuthStatus
  login: (input: LoginInput) => Promise<AuthResponse>
  register: (input: RegisterInput) => Promise<AuthResponse>
  /** Signs in to a private, temporary demo account created for this visitor. */
  startDemo: () => Promise<AuthResponse>
  /** Deletes the signed-in account and signs out. */
  deleteAccount: () => Promise<void>
  logout: () => void
}

/** Guest demo accounts are created under this domain and deleted by the server after a day. */
export const GUEST_EMAIL_DOMAIN = 'guest.simulab.dev'

export const isGuest = (email: string | null | undefined) => !!email && email.endsWith(`@${GUEST_EMAIL_DOMAIN}`)

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return context
}
