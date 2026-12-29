export interface TourStep {
  /** Value of the `data-tour` attribute to spotlight. Omit for a centred intro/outro bubble. */
  target?: string
  title: string
  /** What the element shows or does. */
  what: string
  /** Why it exists in a real plant: the reason behind the UI. */
  why: string
  /** Role view the page must switch to before showing this step. */
  role?: string
}

export interface TourDefinition {
  id: string
  title: string
  summary: string
  /** Labels for the `role` values used by the steps, shown in the bubble. */
  roleLabels?: Record<string, string>
  steps: TourStep[]
}
