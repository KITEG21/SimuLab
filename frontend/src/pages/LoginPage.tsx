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
import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import { Spinner } from '../components/ui'

type Mode = 'login' | 'register'

const demoEmail = 'demo@cnc-academy.dev'
const demoPassword = 'Demo1234!'

export function LoginPage() {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
      setError(err instanceof Error ? err.message : 'No se pudo completar la operación.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDemo() {
    setError(null)
    setSubmitting(true)
    try {
      await login({ email: demoEmail, password: demoPassword })
      go()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar la demo.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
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
              <p className="text-xs uppercase tracking-[0.26em] text-mist-500">Aprende simulando</p>
            </div>
          </div>

          <h1 className="mt-16 max-w-xl text-4xl font-semibold leading-[1.1] tracking-tight text-mist-50 xl:text-5xl">
            Aprende mecanizado CNC y operación industrial en una planta que responde en tiempo real.
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-6 text-mist-300">
            Lecciones con ejercicios, tres máquinas virtuales, telemetría por MQTT y desafíos de
            mejora continua. Incluye también simuladores de biología.
          </p>
        </div>

        <div className="relative mt-12 grid max-w-xl grid-cols-2 gap-3">
          {[
            { icon: GraduationCap, title: 'Academia', text: 'Rutas con ejercicios y evaluaciones.' },
            { icon: Gauge, title: 'OEE real', text: 'Disponibilidad, rendimiento y calidad.' },
            { icon: Radio, title: 'Eventos MQTT', text: 'Telemetría y alarmas en directo.' },
            { icon: ShieldCheck, title: 'Desafíos', text: 'Demuestra lo aprendido con datos.' },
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
          Simulador industrial · ASP.NET Core + SignalR + MQTT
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
                <p className="text-xs uppercase tracking-[0.24em] text-mist-500">Aprende simulando</p>
              </div>
            </div>
          </div>

          <p className="eyebrow">Acceso</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-mist-50">
            {mode === 'login' ? 'Vuelve a la planta' : 'Crea tu cuenta'}
          </h2>
          <p className="mt-2 text-sm text-mist-500">
            {mode === 'login'
              ? 'Continúa tus rutas de aprendizaje y tus simulaciones.'
              : 'Empieza gratis. Sin tarjeta, sin instalaciones.'}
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
                {value === 'login' ? 'Entrar' : 'Registrarme'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' ? (
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-mist-300">Nombre</span>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mist-500" />
                  <input
                    className="field pl-10"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    placeholder="Ana Torres"
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={120}
                  />
                </div>
              </label>
            ) : null}

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-mist-300">Correo electrónico</span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mist-500" />
                <input
                  className="field pl-10"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="tu@correo.com"
                  autoComplete="email"
                  required
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-mist-300">Contraseña</span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mist-500" />
                <input
                  className="field pl-10"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Mínimo 8 caracteres"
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
              {mode === 'login' ? 'Entrar a la fábrica' : 'Crear cuenta y entrar'}
              {!submitting ? <ArrowRight className="size-4" /> : null}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-white/[0.07]" />
            <span className="text-xs uppercase tracking-[0.2em] text-mist-500">o prueba sin registro</span>
            <span className="h-px flex-1 bg-white/[0.07]" />
          </div>

          <button type="button" onClick={handleDemo} disabled={submitting} className="btn-secondary w-full">
            <Cpu className="size-4 text-glow-soft" />
            Entrar con la cuenta demo
          </button>

          <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
            <p className="text-xs text-mist-500">
              Demo: <code className="font-mono text-glow-soft">{demoEmail}</code> ·{' '}
              <code className="font-mono text-glow-soft">{demoPassword}</code>
            </p>
            <p className="mt-1 text-xs text-mist-500">
              Incluye progreso, simulaciones históricas y desafíos superados.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}

