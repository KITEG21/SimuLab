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
import { Link, NavLink, Outlet } from 'react-router-dom'
import { isGuest, useAuth } from '../auth/auth-context'
import { useRealtime } from '../realtime/realtime-context'
import { RealtimeProvider } from '../realtime/RealtimeContext'

const navigation = [
  {
    title: 'Practice',
    items: [
      { to: '/simulators', label: 'Simulators', icon: FlaskConical },
      { to: '/machines', label: 'CNC machines', icon: Factory },
      { to: '/simulations', label: 'Batch history', icon: History },
      { to: '/lab', label: 'IIoT lab', icon: Radio },
    ],
  },
  {
    title: 'Learn',
    items: [
      { to: '/tutorial', label: 'Tutorial', icon: CircleHelp },
      { to: '/academy', label: 'Academy', icon: GraduationCap },
      { to: '/challenges', label: 'Challenges', icon: Trophy },
      { to: '/progress', label: 'Progress', icon: BarChart3 },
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
        <p className="text-xs uppercase tracking-[0.24em] text-mist-500">Learn by simulating</p>
      </div>
    </div>
  )
}

const instructorRoles = new Set(['Instructor', 'Admin'])

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth()
  const groups = instructorRoles.has(user?.role ?? '')
    ? [...navigation, { title: 'Teaching', items: [{ to: '/class', label: 'My class', icon: Users }] }]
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
      <div className="space-y-1">{link('/', 'Dashboard', LayoutDashboard, true)}</div>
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
    <div className="flex h-full flex-col overflow-y-auto overscroll-contain">
      <div className="px-5 pt-6">
        <Brand />
      </div>

      <div className="mt-8 px-3">
        <NavItems onNavigate={onNavigate} />
      </div>

      <div className="mt-auto space-y-3 px-3 pb-5 pt-6">
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span
              className={clsx(
                'size-1.5 rounded-full',
                connected ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-amber-400',
              )}
            />
            <span className="text-xs font-medium text-mist-300">
              {connected ? 'Live connection' : 'Connecting…'}
            </span>
          </div>
          <p className="mt-1 text-xs text-mist-500">Virtual plant and simulators</p>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400/30 to-sky-600/20 font-semibold text-glow-soft">
            {user?.displayName?.slice(0, 1).toUpperCase() ?? '?'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-mist-100">{user?.displayName ?? 'User'}</p>
            <p className="truncate text-xs text-mist-500">{isGuest(user?.email) ? 'Temporary demo account' : (user?.email ?? '')}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg p-1.5 text-mist-500 transition hover:bg-white/[0.06] hover:text-rose-300"
            title="Sign out"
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
          title={connected ? 'Live' : 'Connecting'}
        />
        <button type="button" className="btn-secondary px-2.5 py-2" onClick={onOpen} aria-label="Open menu">
          <Menu className="size-4" />
        </button>
      </div>
    </div>
  )
}

function GuestBanner() {
  const { user, logout } = useAuth()
  if (!isGuest(user?.email)) return null
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-glow/20 bg-glow/[0.05] px-4 py-3 text-sm text-mist-300">
      <span>You are exploring a temporary demo account. It is deleted after 24 hours.</span>
      <Link to="/login" onClick={logout} className="font-semibold text-glow-soft hover:underline">
        Create your own account
      </Link>
    </div>
  )
}

function Shell() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh border-r border-white/[0.06] bg-ink-950/60 backdrop-blur lg:block">
        <SidebarBody />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] border-r border-white/10 bg-ink-900 shadow-2xl">
            <button
              type="button"
              className="absolute right-3 top-3 rounded-lg p-1.5 text-mist-500 hover:bg-white/10"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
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
          <GuestBanner />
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
