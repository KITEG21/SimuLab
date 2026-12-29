import { ArrowLeft, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="relative flex size-16 items-center justify-center rounded-2xl border border-glow/20 bg-glow/[0.06] text-glow-soft">
        <Compass className="size-7" />
        <span className="absolute -right-1 -top-1 flex size-6 items-center justify-center rounded-full border border-amber-400/30 bg-amber-400/10 font-mono text-xs font-semibold text-amber-300">
          404
        </span>
      </div>
      <p className="eyebrow mt-6">Fuera de ruta</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-mist-50">Esta página no existe</h1>
      <p className="mt-2 max-w-md text-sm text-mist-500">
        La ruta que buscas no forma parte de la planta virtual. Vuelve al panel para seguir aprendiendo o revisa las
        máquinas.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link to="/" className="btn-primary">
          <ArrowLeft className="size-4" />
          Volver al panel
        </Link>
        <Link to="/machines" className="btn-secondary">
          Ir a las máquinas
        </Link>
      </div>
    </div>
  )
}
