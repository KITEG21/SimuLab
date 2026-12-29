import { diagrams } from './diagramCatalog'

/** Renders a diagram of the catalogue by key (the payload of a `diagram` widget). */
export function Diagram({ name }: { name: string }) {
  const diagram = diagrams[name]
  if (!diagram) return <p className="text-sm text-amber-300">Diagram “{name}” is not available.</p>
  return (
    <figure className="not-prose my-6 rounded-2xl border border-white/10 bg-ink-900/70 p-4">
      <svg viewBox={`0 0 560 ${diagram.height}`} className="h-auto w-full" role="img" aria-label={diagram.title}>
        <title>{diagram.title}</title>
        {diagram.render()}
      </svg>
      <figcaption className="mt-3 text-xs leading-5 text-mist-500">{diagram.caption}</figcaption>
    </figure>
  )
}
