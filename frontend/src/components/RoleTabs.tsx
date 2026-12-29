import { clsx } from 'clsx'
import type { ComponentType } from 'react'

export interface RoleOption<T extends string> {
  id: T
  label: string
  /** One line saying who this person is in a real plant and what the view is for. */
  description: string
  icon: ComponentType<{ className?: string }>
}

/**
 * Switches between the screens different people use in a real plant. Each role sees only what it needs,
 * which is both simpler and closer to how MES and machine-monitoring software is deployed.
 */
export function RoleTabs<T extends string>({
  roles,
  value,
  onChange,
}: {
  roles: RoleOption<T>[]
  value: T
  onChange: (role: T) => void
}) {
  const active = roles.find((role) => role.id === value) ?? roles[0]

  return (
    <div className="space-y-2">
      <div role="tablist" aria-label="Vista por rol" className="flex flex-wrap gap-1 rounded-2xl border border-white/[0.06] bg-ink-900/60 p-1">
        {roles.map((role) => {
          const Icon = role.icon
          const selected = role.id === active.id
          return (
            <button
              key={role.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onChange(role.id)}
              className={clsx(
                'flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition',
                selected ? 'bg-glow/15 text-glow-soft shadow-[inset_0_0_0_1px_rgba(34,211,238,0.35)]' : 'text-mist-500 hover:text-mist-100',
              )}
            >
              <Icon className="size-4" />
              {role.label}
            </button>
          )
        })}
      </div>
      <p className="px-1 text-xs text-mist-500">{active.description}</p>
    </div>
  )
}
