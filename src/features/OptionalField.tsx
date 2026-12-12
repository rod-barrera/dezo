import type { ReactNode } from 'react'
import './optional-field.css'

export function OptionalField({ label, value, emptyLabel, children }: {
  label: string
  value?: string
  emptyLabel?: string
  children: ReactNode
}) {
  return (
    <details className="optional-field">
      <summary>
        <span>{value ? label : emptyLabel ?? label}</span>
        {(value || !emptyLabel) && <span className="optional-field-value">{value || 'Añadir'}</span>}
      </summary>
      <div className="optional-field-body">{children}</div>
    </details>
  )
}
