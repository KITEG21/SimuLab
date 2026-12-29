import { clsx } from 'clsx'
import { ArrowLeft, ArrowRight, Check, CircleHelp, Lightbulb, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import type { TourDefinition, TourStep } from './types'

const GAP = 18 // distance between spotlight and bubble
const EDGE = 12 // minimum distance to the viewport edge
const HALO = 8 // extra room around the highlighted element

interface Box {
  top: number
  left: number
  width: number
  height: number
}

function findTarget(step: TourStep) {
  return step.target ? document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`) : null
}

/** Visible part of the target, padded, so a very tall panel still gets a sensible spotlight. */
function spotlightBox(rect: DOMRect, vw: number, vh: number): Box {
  const top = Math.max(EDGE, rect.top - HALO)
  const left = Math.max(EDGE, rect.left - HALO)
  const bottom = Math.min(vh - EDGE, rect.bottom + HALO)
  const right = Math.min(vw - EDGE, rect.right + HALO)
  return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }
}

/**
 * Scrolls so the bubble can sit beside the element without covering it: centred when there is room at a side,
 * otherwise aligned to the top so the bubble fits underneath; very tall elements just start at the top.
 */
function scrollForBubble(element: HTMLElement, size: { w: number; h: number }) {
  const rect = element.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight
  const sideRoom = vw - rect.right >= size.w + GAP + EDGE + HALO || rect.left >= size.w + GAP + EDGE + HALO
  const fitsWithBubbleBelow = rect.height + HALO * 2 + GAP + size.h + EDGE * 2 <= vh
  if (sideRoom && rect.height < vh * 0.8) {
    element.scrollIntoView({ behavior: 'smooth', block: 'center' })
  } else if (fitsWithBubbleBelow) {
    window.scrollTo({ top: window.scrollY + rect.top - EDGE - HALO, behavior: 'smooth' })
  } else {
    element.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

type Side = 'right' | 'left' | 'bottom' | 'top' | 'center'

/** Picks the side with room for the bubble, then clamps it inside the viewport. */
function placeBubble(spot: Box | null, size: { w: number; h: number }, vw: number, vh: number) {
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max))
  if (!spot || vw < 640) {
    return { side: 'center' as Side, top: clamp((vh - size.h) / 2, EDGE, vh - size.h - EDGE), left: clamp((vw - size.w) / 2, EDGE, vw - size.w - EDGE) }
  }
  const midY = spot.top + spot.height / 2
  const midX = spot.left + spot.width / 2
  const vertical = clamp(midY - size.h / 2, EDGE, vh - size.h - EDGE)
  const horizontal = clamp(midX - size.w / 2, EDGE, vw - size.w - EDGE)
  if (vw - (spot.left + spot.width) >= size.w + GAP + EDGE) return { side: 'right' as Side, top: vertical, left: spot.left + spot.width + GAP }
  if (spot.left >= size.w + GAP + EDGE) return { side: 'left' as Side, top: vertical, left: spot.left - GAP - size.w }
  if (vh - (spot.top + spot.height) >= size.h + GAP + EDGE) return { side: 'bottom' as Side, top: spot.top + spot.height + GAP, left: horizontal }
  if (spot.top >= size.h + GAP + EDGE) return { side: 'top' as Side, top: spot.top - GAP - size.h, left: horizontal }
  // The element fills the screen: float the bubble in the lower-right corner, over the dimmed area.
  return { side: 'center' as Side, top: vh - size.h - EDGE * 2, left: vw - size.w - EDGE * 2 }
}

/**
 * Coach-mark tour over a live page: dims everything, spotlights one `data-tour` element at a time and shows a
 * bubble explaining what it does and why it exists. Keyboard: ← → to move, Esc to leave.
 */
export function GuidedTour({
  tour,
  onStepChange,
  onClose,
}: {
  tour: TourDefinition
  /** Lets the page prepare the step, e.g. switch to the role view that contains the target. */
  onStepChange?: (step: TourStep) => void
  onClose: (completed: boolean) => void
}) {
  const [index, setIndex] = useState(0)
  // Hide immediately on close; updating the URL (which unmounts the tour) takes a router render.
  const [closing, setClosing] = useState(false)
  const finish = useCallback(
    (completed: boolean) => {
      setClosing(true)
      onClose(completed)
    },
    [onClose],
  )
  const [rect, setRect] = useState<DOMRect | null>(null)
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight })
  const [bubbleSize, setBubbleSize] = useState({ w: 380, h: 280 })
  const bubbleRef = useRef<HTMLDivElement>(null)
  const bubbleSizeRef = useRef(bubbleSize)
  useEffect(() => {
    bubbleSizeRef.current = bubbleSize
  }, [bubbleSize])
  const step = tour.steps[index]
  const last = index === tour.steps.length - 1

  const stepChangeRef = useRef(onStepChange)
  useEffect(() => {
    stepChangeRef.current = onStepChange
  })
  useEffect(() => {
    stepChangeRef.current?.(step)
  }, [step])

  // Follow the target: it may appear a moment later (role switch) and moves while the page scrolls into place.
  useEffect(() => {
    let frame = 0
    let scrolled = false
    const startedAt = performance.now()
    const measure = () => {
      const element = findTarget(step)
      setRect(element ? element.getBoundingClientRect() : null)
      setViewport({ w: window.innerWidth, h: window.innerHeight })
      return element
    }
    const tick = () => {
      const element = measure()
      if (element && !scrolled) {
        scrollForBubble(element, bubbleSizeRef.current)
        scrolled = true
      }
      if (performance.now() - startedAt < 1400) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [step])

  // The bubble remounts on every step (for its entrance animation), so observe the current one each time.
  // A detached bubble reports 0×0, which would make any gap look big enough: ignore those readings.
  useEffect(() => {
    const element = bubbleRef.current
    if (!element) return
    const observer = new ResizeObserver(() => {
      if (element.offsetWidth > 0 && element.offsetHeight > 0) {
        setBubbleSize({ w: element.offsetWidth, h: element.offsetHeight })
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [index])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish(false)
      if (event.key === 'ArrowRight' || event.key === 'Enter') {
        event.preventDefault()
        if (last) finish(true)
        else setIndex((value) => value + 1)
      }
      if (event.key === 'ArrowLeft') setIndex((value) => Math.max(0, value - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [last, finish])

  const spot = step.target && rect ? spotlightBox(rect, viewport.w, viewport.h) : null
  const placement = placeBubble(spot, bubbleSize, viewport.w, viewport.h)
  const missingTarget = Boolean(step.target) && !rect

  // Arrow from the bubble edge towards the spotlight centre.
  let arrow: CSSProperties | null = null
  if (spot && placement.side !== 'center') {
    const along = (start: number, length: number, centre: number) => Math.min(Math.max(centre - start, 22), length - 22)
    const cy = along(placement.top, bubbleSize.h, spot.top + spot.height / 2)
    const cx = along(placement.left, bubbleSize.w, spot.left + spot.width / 2)
    arrow =
      placement.side === 'right'
        ? { left: -7, top: cy - 7 }
        : placement.side === 'left'
          ? { right: -7, top: cy - 7 }
          : placement.side === 'bottom'
            ? { top: -7, left: cx - 7 }
            : { bottom: -7, left: cx - 7 }
  }

  if (closing) return null

  return (
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label={`Tutorial: ${tour.title}`}>
      {/* Blocks clicks on the page; the spotlight's huge shadow does the dimming. */}
      <div className={clsx('absolute inset-0', !spot && 'bg-ink-950/75')} onClick={(event) => event.stopPropagation()} />
      {spot ? (
        <div
          data-tour-spotlight
          className="pointer-events-none absolute rounded-2xl transition-all duration-300 ease-out"
          style={{
            ...spot,
            boxShadow:
              '0 0 0 9999px rgba(3, 6, 12, 0.74), 0 0 0 2px rgba(34, 211, 238, 0.9), 0 0 28px 4px rgba(34, 211, 238, 0.35)',
          }}
        />
      ) : null}

      <div
        ref={bubbleRef}
        key={index}
        data-tour-bubble
        className="absolute w-[min(380px,calc(100vw-24px))] rounded-2xl border border-glow/30 bg-ink-850 p-5 shadow-2xl shadow-black/60 motion-safe:animate-bubble-in"
        style={{ top: placement.top, left: placement.left }}
      >
        {arrow ? <span className="absolute size-3.5 border-b border-l border-glow/30 bg-ink-850" style={arrowRotation(placement.side, arrow)} /> : null}

        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-glow-soft">
            <CircleHelp className="size-3.5" />
            Paso {index + 1} de {tour.steps.length}
          </span>
          <button type="button" aria-label="Cerrar tutorial" className="text-mist-500 hover:text-mist-100" onClick={() => finish(false)}>
            <X className="size-4" />
          </button>
        </div>
        {step.role && tour.roleLabels?.[step.role] ? (
          <span className="mt-2 inline-block rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-xs text-mist-300">
            Vista: {tour.roleLabels[step.role]}
          </span>
        ) : null}

        <h3 className="mt-2 text-base font-semibold text-mist-50">{step.title}</h3>
        <p className="mt-2 text-sm leading-6 text-mist-300">{step.what}</p>
        <p className="mt-3 flex gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-2 text-sm leading-6 text-emerald-100">
          <Lightbulb className="mt-1 size-4 shrink-0 text-emerald-300" />
          <span>
            <span className="font-semibold text-emerald-200">Por qué: </span>
            {step.why}
          </span>
        </p>
        {missingTarget ? (
          <p className="mt-2 text-xs text-amber-200">
            Esta zona no está visible ahora mismo (depende del estado de la máquina), pero así es como funciona.
          </p>
        ) : null}

        <div className="mt-4 flex items-center gap-1">
          {tour.steps.map((item, dot) => (
            <button
              key={item.title}
              type="button"
              aria-label={`Ir al paso ${dot + 1}`}
              onClick={() => setIndex(dot)}
              className={clsx('h-1.5 rounded-full transition-all', dot === index ? 'w-5 bg-glow' : dot < index ? 'w-1.5 bg-glow/50' : 'w-1.5 bg-white/15')}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button type="button" className="btn-ghost px-2 text-xs" onClick={() => finish(false)}>
            Salir
          </button>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary px-3 text-xs" disabled={index === 0} onClick={() => setIndex(index - 1)}>
              <ArrowLeft className="size-3.5" /> Anterior
            </button>
            {last ? (
              <button type="button" className="btn-primary px-3 text-xs" onClick={() => finish(true)}>
                <Check className="size-3.5" /> Terminar
              </button>
            ) : (
              <button type="button" className="btn-primary px-3 text-xs" onClick={() => setIndex(index + 1)}>
                Siguiente <ArrowRight className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/** The arrow is a rotated square showing two borders; rotate it so those borders face the spotlight. */
function arrowRotation(side: Side, position: CSSProperties): CSSProperties {
  const angle = side === 'right' ? 45 : side === 'left' ? 225 : side === 'bottom' ? 135 : 315
  return { ...position, transform: `rotate(${angle}deg)` }
}
