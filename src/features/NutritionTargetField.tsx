import type { GOAL_TARGET_FIELDS } from '../model'
import './nutrition-target.css'

type Props = {
  field: typeof GOAL_TARGET_FIELDS[number]
  value: string
  onChange: (value: string) => void
  onReset?: () => void
}

export function NutritionTargetField({ field: { key, label, unit }, value, onChange, onReset }: Props) {
  return <div className="nutrition-target">
    <label>
      {label}
      <span>
        <input aria-label={`${label} (${unit})`} inputMode="decimal" value={value}
          placeholder={key === 'calories' ? '—' : 'Sin meta'} onChange={event => onChange(event.target.value)} />
        <small aria-hidden="true">{unit}</small>
      </span>
    </label>
    {onReset && <button className="diary-text-button" type="button" aria-label={`Usar meta habitual de ${label.toLocaleLowerCase('es-CL')}`}
      onClick={onReset}>Usar habitual</button>}
  </div>
}
