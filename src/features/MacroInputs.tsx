import { useState, type ReactNode } from 'react'
import { calculateGoal, macros, type MacroDraft, type Mode } from '../macroGoals'
import { formatNumber, formatNumberInput, GOAL_TARGET_FIELDS, type ConfiguredTargets, type MacroKey } from '../model'
import './macro-inputs.css'

const choices = { grams: 'Gramos', kg: 'g/kg', remaining: 'Restante' }
export function MacroInputs({ draft, change, weight, previous, reset, resolved }: {
  draft: MacroDraft
  resolved?: MacroDraft
  reset?: (key: MacroKey | 'calories') => ReactNode
  change: (draft: MacroDraft) => void
  weight: number | null
  previous?: Partial<ConfiguredTargets> | null
}) {
  const [active, setActive] = useState<MacroKey>()
  const { result, warning, error } = calculateGoal(resolved ?? draft,weight,previous)
  const reference = draft.weight ?? weight
  function select(key: MacroKey, mode: Mode) {
    if (draft.modes[key] === mode) return
    const value = mode === 'grams' && result?.[key] !== undefined ? formatNumberInput(result[key]) : ''
    const modes = { ...draft.modes, [key]:mode }
    change({ ...draft, modes, values: { ...draft.values, [key]:value },
      weight: macros.some(k => modes[k] === 'kg') ? reference ?? undefined : undefined })
  }
  return <div className="macro-inputs">
    <label className="macro-input-line">Calorías
      <span><input aria-label="Calorías (kcal)" inputMode="decimal" placeholder="—" value={draft.calories}
        onChange={e => change({...draft,calories:e.target.value})} /> kcal</span>
    </label>
    {reset?.('calories')}
    {GOAL_TARGET_FIELDS.map(({key,label}) => {
      if (key === 'calories') return null
      const mode = draft.modes[key]
      const unit = mode === 'kg' ? 'g/kg' : 'g'
      const toggle = () => setActive(active === key ? undefined : key)
      return <div className="macro-option" key={key}>
        <div className="macro-input-line">
          <button type="button" aria-expanded={active === key} onClick={toggle}>{label}</button>
          {mode === 'remaining' ? <button type="button" onClick={toggle}>Restante</button> :
            <span><input aria-label={label+' ('+unit+')'} inputMode="decimal" placeholder="—"
              value={draft.values[key]} onFocus={() => setActive(key)}
              onChange={e => change({...draft, values:{ ...draft.values,[key]:e.target.value }})} />
              <button type="button" aria-label={'Unidad de '+label} onClick={toggle}>{unit}</button></span>}
        </div>
        {mode !== 'grams' && <small className="muted">{result?.[key] === undefined ? '—' : formatNumber(result[key],2)+' g'}</small>}
        {reset?.(key)}
        {active === key && <div className="macro-tabs" role="group" aria-label={'Cálculo de '+label}>
          {(Object.keys(choices) as Mode[]).map(value => <button type="button" key={value}
            aria-pressed={mode === value} onClick={() => select(key,value)}
            disabled={value === 'remaining' && macros.some(k => k !== key && draft.modes[k] === 'remaining')}>
            {choices[value]}
          </button>)}
        </div>}
      </div>
    })}
    {macros.some(k => draft.modes[k] === 'kg') && <div className="macro-input-line muted">
      Peso de referencia<span>{reference ? formatNumber(reference,2)+' kg' : 'Sin peso'}</span>
    </div>}
    {(warning || (error && draft.calories)) && <p role="status" className="macro-warning">{warning || error}</p>}
  </div>
}
