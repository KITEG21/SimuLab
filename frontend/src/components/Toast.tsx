import { CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { clsx } from 'clsx'
import { ToastContext, type ToastTone } from './toast-context'

interface ToastItem {
  id: string
  title: string
  description?: string
  tone: ToastTone
}

const toneStyles: Record<ToastTone, string> = {
  success: 'border-emerald-400/30 bg-emerald-950/80 text-emerald-100',
  error: 'border-rose-400/30 bg-rose-950/80 text-rose-100',
  info: 'border-cyan-400/30 bg-cyan-950/80 text-cyan-100',
}

const toneIcons: Record<ToastTone, ReactNode> = {
  success: <CheckCircle2 className="size-5 text-emerald-300" />,
  error: <XCircle className="size-5 text-rose-300" />,
  info: <Info className="size-5 text-cyan-300" />,
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const remove = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const push = useCallback(
    (title: string, options?: { description?: string; tone?: ToastTone }) => {
      const id = crypto.randomUUID()
      setToasts((current) => [
        ...current,
        { id, title, description: options?.description, tone: options?.tone ?? 'info' },
      ])
      window.setTimeout(() => remove(id), 5000)
    },
    [remove],
  )

  const value = useMemo(() => ({ push }), [push])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={clsx(
              'pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur',
              toneStyles[toast.tone],
            )}
          >
            {toneIcons[toast.tone]}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{toast.title}</p>
              {toast.description ? (
                <p className="mt-0.5 text-xs opacity-80">{toast.description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => remove(toast.id)}
              className="rounded-md p-1 opacity-60 transition hover:bg-white/10 hover:opacity-100"
              aria-label="Cerrar notificación"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
