import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowRightLeft } from 'lucide-react'
import { calculateNutrition, dayTypeAdjustment, todayKey, formatNumber, type goalStateForDate, type AppData, type MealEntry, type UpdateData } from '../model'
import { classificationEnabled } from '../preferences'
import { goalProgress } from '../goalProgress'
import { changeDiaryDayType, diaryDayType, diaryDayTypeSwitch, dayTypeLabels } from '../diaryCorrection'
import { MACROS, useMacroDisplay } from './macroDisplay'

function GoalMeter({ label, consumed, planned, target }: { planned: number; label: string; consumed: number; target?: number }) {
  const progress = goalProgress(consumed, target)
  if (!progress) return null
  const split = progress.greenPercent
  const excess = progress.excess === 'red' ? 'var(--excess-red)' : 'var(--amber)'
  const fill = !progress.excess ? 'var(--progress-green)'
    : `linear-gradient(to right, var(--progress-green) ${split}%, ${excess} ${split}%)`

  const projected = Math.min(100, (consumed + planned) / progress.target * 100)
  const track = planned > 0 && !progress.excess
    ? `linear-gradient(to right, #c2c4c3 ${projected}%, var(--border) ${projected}%)`
    : 'var(--border)'
  return <meter aria-label={label} min={0} max={progress.target} value={progress.value}
    aria-valuetext={`${formatNumber(consumed, 2)} de ${formatNumber(progress.target, 2)}${planned ? `, ${formatNumber(planned, 2)} pendientes` : ''}`}
    style={{ '--fill': fill, '--track': track } as React.CSSProperties} />
}

function useMacroSizing(values: string) {
  const grid = useRef<HTMLDListElement>(null)
  useLayoutEffect(() => {
    const node = grid.current
    if (!node) return

    function fit() {
      if (!node?.isConnected || !node.clientWidth) return
      // Measure at the original size so the row can also grow again.
      node.style.removeProperty('--macro-scale')
      let scale = 1
      for (const value of node.querySelectorAll<HTMLElement>('.diary-macro-value')) {
        const available = value.parentElement!.getBoundingClientRect().width
        scale = Math.min(scale, available / value.getBoundingClientRect().width)
      }
      node.style.setProperty('--macro-scale', String(scale))
    }

    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(node)
    document.fonts.addEventListener('loadingdone', fit)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', fit)
    }
  }, [values])
  return grid
}

export function DayGoals({ data, date, entries, planned, state, past, editable, drafting, update }: {
  data: AppData
  date: string
  entries: MealEntry[]
  planned: MealEntry[]
  state: ReturnType<typeof goalStateForDate>
  past: boolean
  editable: boolean
  drafting: boolean
  update: UpdateData
}) {
  const formatMacro = useMacroDisplay()
  const [switching, setSwitching] = useState(false)
  const [switchError, setSwitchError] = useState(false)
  const nutrition = calculateNutrition(entries, data.foods)
  const pending = planned.length ? calculateNutrition(planned, data.foods).totals : undefined
  const { goal, oneDay } = state
  const correctingType = drafting && data.diaryPreferences?.useNutrition !== false
    && data.diaryPreferences?.useDayType !== false && !!dayTypeAdjustment(data, date)
  const classify = correctingType || classificationEnabled(data, date)
  const dayKind = !classify ? undefined : past ? diaryDayType(data, date) : goal?.preset === 'daily' ? undefined : goal?.preset
  const daySwitch = editable && classify ? diaryDayTypeSwitch(data, date, drafting) : undefined
  const calorieTarget = goal?.targets.calories
  const macros = MACROS.map(({ key, label }) => {
    const target = goal?.targets[key]
    const consumed = nutrition.totals[key]
    const amount = formatMacro(consumed)
    const limit = target === undefined ? undefined : formatMacro(target)
    return { key, label, consumed, target, amount, limit }
  })
  const macroGrid = useMacroSizing(macros.map(({ amount, limit }) => `${amount}/${limit}`).join('|'))

  async function toggleDayType() {
    if (!daySwitch || switching) return
    setSwitching(true)
    setSwitchError(false)
    try {
      const saved = await update((current) => changeDiaryDayType(current, date, daySwitch.kind, drafting))
      if (!saved && drafting) setSwitchError(true)
    } finally {
      setSwitching(false)
    }
  }

  return (
    <section className="diary-energy" aria-label="Totales de alimentación">
      <div className="diary-inline">
        <div className="diary-energy-heading">
          <p className="muted diary-caption">Calorías del día</p>
          <p className="diary-energy-total">
            <strong>{formatNumber(nutrition.totals.calories, 0)}</strong>
            <span role={calorieTarget === undefined ? undefined : 'status'} aria-label={calorieTarget === undefined ? undefined : `Meta de ${formatNumber(calorieTarget, 0)} kcal`}>
              {calorieTarget === undefined ? ' kcal' : ` / ${formatNumber(calorieTarget, 0)} kcal`}
            </span>
          </p>
        </div>
        {daySwitch ? <button type="button" className="button quiet diary-goal-toggle"
          aria-label={`Tipo de día, ${dayTypeLabels[daySwitch.kind]}. Cambiar a ${dayTypeLabels[daySwitch.alternative]}`}
          onClick={() => void toggleDayType()} disabled={switching}>
          {dayTypeLabels[daySwitch.kind]} <ArrowRightLeft size={15} aria-hidden="true" />
        </button> : dayKind ? <span className="muted diary-caption">{dayTypeLabels[dayKind]}</span>
          : goal?.preset === 'daily' && <span className="muted diary-caption">{oneDay ? 'Meta del día' : 'Meta única'}</span>}
      </div>
      {switchError && <p className="diary-error" role="alert">No se pudo cambiar el tipo de día. Intenta otra vez.</p>}
      <GoalMeter label="Calorías consumidas" consumed={nutrition.totals.calories} target={calorieTarget} planned={pending?.calories ?? 0} />
      <dl className="diary-macro-grid" ref={macroGrid}>
        {macros.map(({ key, label, consumed, target, amount, limit }) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>
              <span className="diary-macro-value">
                {amount}<span>{limit !== undefined && ` / ${limit}`}&nbsp;g</span>
              </span>
              <GoalMeter label={label} consumed={consumed} target={target} planned={pending?.[key] ?? 0} />
            </dd>
          </div>
        ))}
      </dl>
      {pending && <details className="meal-plan-summary">
        <summary>{date > todayKey() ? 'Planificado' : 'Pendiente'} · {formatNumber(pending.calories, 0)} kcal</summary>
        {MACROS.map(({ key, label }) => <p key={key}>{label} · {formatMacro(pending[key])} g</p>)}
      </details>}
    </section>
  )
}
