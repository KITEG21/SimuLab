import { clsx } from 'clsx'
import {
  ArrowRight,
  Cpu,
  Gauge,
  GraduationCap,
  Lock,
  Mail,
  Radio,
  ShieldCheck,
  User,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { API_BASE } from '../api/client'
import { useAuth } from '../auth/auth-context'
import { Spinner } from '../components/ui'

type Mode = 'login' | 'register'

/** The API sleeps when idle on free hosting; after this long without an answer the page says it is waking up. */
const WAKE_UP_NOTICE_MS = 2500

export function LoginPage() {
  const { login, register, startDemo } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [serverWaking, setServerWaking] = useState(false)

  // Wake the API up as soon as the page opens, so it is ready by the time the visitor signs in.
  useEffect(() => {
    let answered = false
    const timer = window.setTimeout(() => {
      if (!answered) setServerWaking(true)
    }, WAKE_UP_NOTICE_MS)
    fetch(`${API_BASE}/health`)
      .catch(() => undefined)
      .finally(() => {
        answered = true
        window.clearTimeout(timer)
        setServerWaking(false)
      })
    return () => window.clearTimeout(timer)
  }, [])

  const go = () => navigate(from, { replace: true })

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      if (mode === 'login') {
        await login({ email, password })
      } else {
        await register({ email, displayName, password })
      }
      go()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete the operation.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDemo() {
    setError(null)
    setSubmitting(true)
    try {
      await startDemo()
      go()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the demo.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid grid-cols-1 min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden border-r border-white/[0.06] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-1/4 size-[420px] rounded-full bg-cyan-500/10 blur-[120px]" />
          <div className="absolute -right-20 bottom-0 size-[360px] rounded-full bg-amber-400/[0.07] blur-[120px]" />
          <div
            className="absolute inset-0 opacity-[0.12]"
            style={{
              backgroundImage:
                'linear-gradient(rgba(167,180,201,0.25) 1px, transparent 1px), linear-gradient(90deg, rgba(167,180,201,0.25) 1px, transparent 1px)',
              backgroundSize: '44px 44px',
              maskImage: 'radial-gradient(circle at 40% 40%, black, transparent 75%)',
            }}
          />
        </div>

        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="relative flex size-11 items-center justify-center rounded-2xl border border-glow/30 bg-gradient-to-br from-cyan-400/20 to-sky-600/10 text-glow-soft">
              <Cpu className="size-5" />
              <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.8)]" />
            </span>
            <div>
              <p className="text-sm font-semibold tracking-[0.1em] text-mist-50">SIMULAB</p>
              <p className="text-xs uppercase tracking-[0.26em] text-mist-500">Learn by simulating</p>
            </div>
          </div>

          <h1 className="mt-16 max-w-xl text-4xl font-semibold leading-[1.1] tracking-tight text-mist-50 xl:text-5xl">
            Learn CNC machining and industrial operations in a plant that responds in real time.
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-6 text-mist-300">
            Lessons with exercises, three virtual machines, MQTT telemetry and continuous-improvement
            challenges. Biology simulators are included too.
          </p>
        </div>

        <div className="relative mt-12 grid max-w-xl grid-cols-2 gap-3">
          {[
            { icon: GraduationCap, title: 'Academy', text: 'Paths with exercises and assessments.' },
            { icon: Gauge, title: 'Real OEE', text: 'Availability, performance and quality.' },
            { icon: Radio, title: 'MQTT events', text: 'Live telemetry and alarms.' },
            { icon: ShieldCheck, title: 'Challenges', text: 'Prove what you have learned with data.' },
          ].map((item) => (
            <div key={item.title} className="rounded-xl border border-white/[0.07] bg-ink-900/60 p-4 backdrop-blur">
              <item.icon className="size-4 text-glow-soft" />
              <p className="mt-3 text-sm font-semibold text-mist-100">{item.title}</p>
              <p className="mt-1 text-xs leading-5 text-mist-500">{item.text}</p>
            </div>
          ))}
        </div>

        <div className="relative mt-10 flex items-center gap-3 text-xs text-mist-500">
          <span className="size-1.5 rounded-full bg-emerald-400" />
          Industrial simulator · ASP.NET Core + SignalR + MQTT
        </div>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl border border-glow/30 bg-glow/10 text-glow-soft">
                <Cpu className="size-5" />
              </span>
              <div>
                <p className="text-sm font-semibold tracking-[0.1em] text-mist-50">SIMULAB</p>
                <p className="text-xs uppercase tracking-[0.24em] text-mist-500">Learn by simulating</p>
              </div>
            </div>
          </div>

          <p className="eyebrow">Sign in</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-mist-50">
            {mode === 'login' ? 'Back to the plant' : 'Create your account'}
          </h2>
          <p className="mt-2 text-sm text-mist-500">
            {mode === 'login'
              ? 'Pick up your learning paths and simulations.'
              : 'Start for free. No card, no installs.'}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.07] bg-ink-900/60 p-1">
            {(['login', 'register'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setMode(value)
                  setError(null)
                }}
                className={clsx(
                  'rounded-lg px-3 py-2 text-sm font-medium transition',
                  mode === value
                    ? 'bg-white/[0.08] text-mist-50 shadow-sm'
                    : 'text-mist-500 hover:text-mist-300',
                )}
              >
                {value === 'login' ? 'Sign in' : 'Sign up'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' ? (
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-mist-300">Name</span>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mist-500" />
                  <input
                    className="field pl-10"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    placeholder="Alex Morgan"
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={120}
                  />
                </div>
              </label>
            ) : null}

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-mist-300">Email</span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mist-500" />
                <input
                  className="field pl-10"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-mist-300">Password</span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mist-500" />
                <input
                  className="field pl-10"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={8}
                />
              </div>
            </label>

            {error ? (
              <div className="rounded-xl border border-rose-400/20 bg-rose-500/[0.06] px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            ) : null}

            <button type="submit" className="btn-primary w-full" disabled={submitting}>
              {submitting ? <Spinner className="size-4 text-ink-950" /> : null}
              {mode === 'login' ? 'Enter the factory' : 'Create account and enter'}
              {!submitting ? <ArrowRight className="size-4" /> : null}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-white/[0.07]" />
            <span className="text-xs uppercase tracking-[0.2em] text-mist-500">or try it without signing up</span>
            <span className="h-px flex-1 bg-white/[0.07]" />
          </div>

          <button type="button" onClick={handleDemo} disabled={submitting} className="btn-secondary w-full">
            <Cpu className="size-4 text-glow-soft" />
            Try the demo
          </button>
          <p className="mt-3 text-center text-xs text-mist-500">
            Opens a private demo account with sample progress, batches and challenges. It is deleted after 24 hours.
          </p>

          {serverWaking ? (
            <p role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2.5 text-xs text-amber-200">
              <Spinner className="mt-0.5 size-3.5 shrink-0 text-amber-300" />
              Waking up the server… It sleeps when nobody is using it, so the first visit can take up to a minute.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  )
}

