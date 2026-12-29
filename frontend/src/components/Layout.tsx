import { clsx } from 'clsx'
import {
  BarChart3,
  CircleHelp,
  Cpu,
  Factory,
  FlaskConical,
  GraduationCap,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import { useRealtime } from '../realtime/realtime-context'
import { RealtimeProvider } from '../realtime/RealtimeContext'

const navigation = [
  {
    title: 'Practicar',
    items: [
      { to: '/simulators', label: 'Simuladores', icon: FlaskConical },
      { to: '/machines', label: 'Máquinas CNC', icon: Factory },
      { to: '/simulations', label: 'Historial de lotes', icon: History },
      { to: '/lab', label: 'Laboratorio IIoT', icon: Radio },
    ],
  },
  {
    title: 'Aprender',
    items: [
      { to: '/tutorial', label: 'Tutorial', icon: CircleHelp },
      { to: '/academy', label: 'Academia', icon: GraduationCap },
      { to: '/challenges', label: 'Desafíos', icon: Trophy },
      { to: '/progress', label: 'Progreso', icon: BarChart3 },
    ],
  },
]

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <span className="relative flex size-10 items-center justify-center rounded-xl border border-glow/30 bg-gradient-to-br from-cyan-400/20 to-sky-600/10 text-glow-soft">
        <Cpu className="size-5" />
        <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.7)]" />
      </span>
      <div className="leading-tight">
        <p className="text-sm font-semibold tracking-[0.08em] text-mist-50">SIMULAB</p>
        <p className="text-xs uppercase tracking-[0.24em] text-mist-500">Aprende simulando</p>
      </div>
    </div>
  )
}

const instructorRoles = new Set(['Instructor', 'Admin'])

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth()
  const groups = instructorRoles.has(user?.role ?? '')
    ? [...navigation, { title: 'Docencia', items: [{ to: '/class', label: 'Mi clase', icon: Users }] }]
    : navigation
  const link = (to: string, label: string, Icon: typeof LayoutDashboard, end = false) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) => (isActive ? 'nav-link-active' : 'nav-link')}
    >
      <Icon className="size-4" />
      {label}
    </NavLink>
  )

  return (
    <nav className="space-y-5">
      <div className="space-y-1">{link('/', 'Panel', LayoutDashboard, true)}</div>
      {groups.map((group) => (
        <div key={group.title}>
          <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-[0.2em] text-mist-500">{group.title}</p>
          <div className="space-y-1">{group.items.map((item) => link(item.to, item.label, item.icon))}</div>
        </div>
      ))}
    </nav>
  )
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth()
  const { connected } = useRealtime()

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-6">
        <Brand />
      </div>

      <div className="mt-8 px-3">
        <NavItems onNavigate={onNavigate} />
      </div>

      <div className="mt-auto space-y-3 px-3 pb-5">
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span
              className={clsx(
                'size-1.5 rounded-full',
                connected ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-amber-400',
              )}
            />
            <span className="text-xs font-medium text-mist-300">
              {connected ? 'Conectado en tiempo real' : 'Conectando…'}
            </span>
          </div>
          <p className="mt-1 text-xs text-mist-500">Planta virtual y simuladores</p>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400/30 to-sky-600/20 font-semibold text-glow-soft">
            {user?.displayName?.slice(0, 1).toUpperCase() ?? '?'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-mist-100">{user?.displayName ?? 'Usuario'}</p>
            <p className="truncate text-xs text-mist-500">{user?.email ?? ''}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg p-1.5 text-mist-500 transition hover:bg-white/[0.06] hover:text-rose-300"
            title="Cerrar sesión"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

function MobileTopBar({ onOpen }: { onOpen: () => void }) {
  const { connected } = useRealtime()
  return (
    <div className="sticky top-0 z-40 flex items-center justify-between border-b border-white/[0.06] bg-ink-950/90 px-4 py-3 backdrop-blur lg:hidden">
      <Brand />
      <div className="flex items-center gap-3">
        <span
          className={clsx('size-2 rounded-full', connected ? 'bg-emerald-400' : 'bg-amber-400')}
          title={connected ? 'En directo' : 'Conectando'}
        />
        <button type="button" className="btn-secondary px-2.5 py-2" onClick={onOpen} aria-label="Abrir menú">
          <Menu className="size-4" />
        </button>
      </div>
    </div>
  )
}

function Shell() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen border-r border-white/[0.06] bg-ink-950/60 backdrop-blur lg:block">
        <SidebarBody />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm"
            aria-label="Cerrar menú"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-[280px] border-r border-white/10 bg-ink-900 shadow-2xl">
            <button
              type="button"
              className="absolute right-3 top-3 rounded-lg p-1.5 text-mist-500 hover:bg-white/10"
              onClick={() => setMobileOpen(false)}
              aria-label="Cerrar menú"
            >
              <X className="size-4" />
            </button>
            <SidebarBody onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="min-w-0">
        <MobileTopBar onOpen={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export function AppShell() {
  return (
    <RealtimeProvider>
      <Shell />
    </RealtimeProvider>
  )
}
