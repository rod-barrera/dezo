import { useState, type ReactNode } from 'react'
import { calculateGoal, macros, type MacroDraft, type Mode } from '../macroGoals'
import { formatNumber, formatNumberInput, parseNumber, GOAL_TARGET_FIELDS, type ConfiguredTargets, type MacroKey } from '../model'
import { AppDialog } from './AppDialog'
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
  const [transfer, setTransfer] = useState<MacroKey>()
  const { result, warning, error } = calculateGoal(resolved ?? draft,weight,previous)
  const reference = draft.weight ?? weight
  const remaining = macros.find(key => draft.modes[key] === 'remaining')
  const hasCalories = !!parseNumber((resolved ?? draft).calories)
  const labelFor = (key: MacroKey) => GOAL_TARGET_FIELDS.find(field => field.key === key)!.label
  function select(key: MacroKey, mode: Mode, confirmed = false) {
    if (draft.modes[key] === mode) return
    const value = mode === 'grams' && result?.[key] !== undefined ? formatNumberInput(result[key]) : ''
    const modes = { ...draft.modes, [key]:mode }
    const values = { ...draft.values, [key]:value }
    if (mode === 'remaining' && remaining) {
      const grams = result?.[remaining]
      if (grams === undefined) return
      if (!confirmed) return setTransfer(key)
      modes[remaining] = 'grams'
      values[remaining] = formatNumberInput(grams)
      setTransfer(undefined)
    }
    change({ ...draft, modes, values,
      weight: macros.some(k => modes[k] === 'kg') ? reference ?? undefined : undefined })
  }
  return <div className="macro-inputs">
    <label className="macro-input-line">Calorías
      <span><input aria-label="Calorías (kcal)" inputMode="decimal" placeholder="—" value={draft.calories}
        onChange={e => change({...draft,calories:e.target.value})} /> kcal</span>
    </label>
    {reset?.('calories')}
    {reference && macros.some(k => draft.modes[k] === 'kg') &&
      <small className="muted">Peso de referencia · {formatNumber(reference,2)} kg</small>}
    {GOAL_TARGET_FIELDS.map(({key,label}) => {
      if (key === 'calories') return null
      const mode = draft.modes[key]
      const unit = mode === 'kg' ? 'g/kg' : 'g'
      const grams = result?.[key]
      return <div className="macro-option" key={key}>
        <strong>{label}</strong>
        <div className="macro-field">
          {mode === 'remaining' ?
            <output aria-label={label+' (g)'}>{grams === undefined ? '—' : formatNumber(grams,2)+' g'}</output> :
            <input aria-label={label+' ('+unit+')'} inputMode="decimal" placeholder="—"
              value={draft.values[key]}
              onChange={e => change({...draft, values:{ ...draft.values,[key]:e.target.value }})} />}
          <select aria-label={'Unidad de '+label} value={mode} onChange={e => select(key,e.target.value as Mode)}>
            <option value="grams">{choices.grams}</option>
            <option value="kg">{choices.kg}</option>
            <option value="remaining" disabled={!hasCalories || (!!remaining && remaining !== key && !result)}>
              {choices.remaining}
            </option>
          </select>
        </div>
        {mode === 'kg' && <small aria-live="polite" className="muted">
          {!reference ? 'Añade tu peso en Perfil para usar g/kg.' :
            grams === undefined ? '—' : formatNumber(grams,2)+' g diarios'}
        </small>}
        {reset?.(key)}
      </div>
    })}
    {transfer && remaining && result?.[remaining] !== undefined &&
      <AppDialog title="¿Cambiar el cálculo automático?" onClose={() => setTransfer(undefined)}>
        <div className="stack">
          <p>La meta de {labelFor(remaining).toLowerCase()} quedará en {formatNumber(result[remaining],2)} g fijos.
            {' '}El cálculo con las calorías restantes pasará a {labelFor(transfer).toLowerCase()}.</p>
          <button type="button" className="button primary" onClick={() => select(transfer,'remaining',true)}>Cambiar</button>
          <button type="button" className="button" onClick={() => setTransfer(undefined)}>Cancelar</button>
        </div>
      </AppDialog>}
    {(warning || (error && draft.calories)) && <p role="status" className="macro-warning">{warning || error}</p>}
  </div>
}
