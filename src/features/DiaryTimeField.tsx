import { X } from 'lucide-react'
import { useId, useRef } from 'react'
import { localTime } from '../model'
import { OptionalField } from './OptionalField'

export function DiaryTimeField({ value, onChange, inline = false }: {
  value: string
  onChange: (time: string) => void
  inline?: boolean
}) {
  const inputId = useId()
  const nowButton = useRef<HTMLButtonElement>(null)

  const picker = (
    <div className="field diary-time-field">
      <label htmlFor={inputId} className={inline ? undefined : 'visually-hidden'}>Hora</label>
      <div className="diary-time-row">
        <div className="diary-time-input" data-empty={value ? undefined : ''}>
          <input id={inputId} type="time" value={value} onChange={(event) => onChange(event.target.value)} />
          {!value && <span className="diary-time-placeholder muted" aria-hidden="true">Elegir hora</span>}
        </div>
        <button type="button" ref={nowButton} className="diary-text-button diary-time-now" onClick={() => onChange(localTime())}>Ahora</button>
        {value && (
          <button type="button" className="diary-icon-button" aria-label="Quitar hora" title="Quitar hora" onClick={() => {
            onChange('')
            nowButton.current?.focus()
          }}>
            <X size={17} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )

  return inline ? picker : <OptionalField label="Hora" value={value}>{picker}</OptionalField>
}
