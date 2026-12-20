import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, PointerEvent } from 'react'
import { Bookmark, LockKeyhole, Check, ChevronDown, ChevronRight, Copy, Pencil, Pill, Plus, Target, Trash2 } from 'lucide-react'
import {
  automaticDiaryTime, createId, formatNumber, formatNumberInput, isValidTime,
} from '../model'
import type { AppData, Food, Meal, MealEntry, MealTemplate, UpdateData } from '../model'
import { mealHours, supplementHours, copyDestination, diaryAccess, nutritionEnabled, planningEnabled, requireDiaryAccess, supplementsEnabled, visibleGoals } from '../preferences'
import { countLoggingStreak, shiftCivilDate } from '../calendar'
import { addDiaryMeals, consumedMeal, setMealPending, adjustPortion, foodLabel, freshEntries, mealLabel, mealsForDate, quantityOf, reviseMeal } from '../meals'
import { MealComposer, NutritionLine, UNIT_LABELS, UNIT_NAMES, type DraftEntry, type MealFields } from './MealComposer'
import { DayGoals } from './DayGoals'
import { AppDialog as DiaryDialog } from './AppDialog'
import { DeleteDiaryItem } from './DeleteDiaryItem'
import { DiaryCalendar } from './DiaryCalendar'
import { DiaryDestination } from './DiaryDestination'
import { DiaryGoalCorrection, DiarySupplementCorrection } from './DiaryCorrectionDialogs'
import { DiaryTimeField } from './DiaryTimeField'
import { SupplementDiary } from './SupplementDiary'
import './diary.css'

function MealCard({ showTime, meal, title, foods, editable, period, track, onConfirm, expandedByDefault, onAddFood, onEdit, onEditQuantity, onCopy, onDelete, onSaveTemplate }: {
  meal: Meal
  title: string
  foods: ReadonlyMap<string, Food>
  editable: boolean
  showTime: boolean
  period: 'past' | 'today' | 'future'
  track: boolean
  onConfirm?: () => void
  expandedByDefault: boolean
  onAddFood: () => void
  onEdit: () => void
  onEditQuantity: (entry: MealEntry) => void
  onCopy: () => void
  onDelete: () => void
  onSaveTemplate: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [expandedOverride, setExpandedOverride] = useState<boolean>()
  const detailsId = useId()
  const done = period !== 'future' && !meal.pending
  const canExpand = editable || meal.entries.length > 0
  const expanded = expandedOverride ?? expandedByDefault

  function act(action: () => void) {
    setMenuOpen(false)
    action()
  }

  return (
    <article className="panel diary-meal">
      <div className="diary-disclosure-header diary-meal-header">
        <h3>
          {track && meal.entries.length > 0 && <button type="button" className="meal-check" data-period={period} disabled={!onConfirm}
            aria-label={onConfirm ? `${meal.pending ? 'Confirmar' : 'Desmarcar'} ${title}` : `${title}, ${done ? 'consumida' : 'pendiente'}`}
            aria-haspopup={onConfirm ? 'dialog' : undefined} onClick={onConfirm}>
            <span data-done={done}>{done && <Check size={13} strokeWidth={3} aria-hidden="true" />}</span>
          </button>}
          {canExpand ? (
            <button type="button" className="diary-meal-title" title={`Acciones de ${title}`} aria-haspopup="dialog" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
              {title}
            </button>
          ) : title}
        </h3>
        {showTime && meal.time && (
          editable ? (
            <button type="button" className="diary-meal-time diary-entry-time" aria-haspopup="dialog" aria-label={`Editar hora de ${title}, ${meal.time}`} onClick={onEdit}>
              <time dateTime={meal.time}>{meal.time}</time>
            </button>
          ) : (
            <time className="diary-meal-time diary-entry-time" dateTime={meal.time}>{meal.time}</time>
          )
        )}
        {canExpand && (
          <button type="button" className="diary-icon-button diary-meal-toggle" aria-label={`Alimentos de ${title}`} aria-expanded={expanded} aria-controls={detailsId} onClick={() => setExpandedOverride(!expanded)}>
            <ChevronDown className="diary-disclosure-chevron" size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {canExpand && <div className="diary-meal-details" id={detailsId} hidden={!expanded}>
        {meal.entries.length > 0 && <ul className="diary-meal-foods">
          {meal.entries.map((entry) => {
            const food = foods.get(entry.foodId)
            const label = <span>{food?.name ?? 'Alimento sin ficha'}{food?.brand && <span className="muted"> · {food.brand}</span>}</span>
            const amount = `${formatNumber(entry.quantity, 2)} ${entry.unit}`
            return (
              <li key={entry.id}>
                {editable ? (
                  <button className="diary-food-amount" type="button" aria-label={`Editar ${UNIT_NAMES[entry.unit]} de ${foodLabel(food)}, ${amount}`} onClick={() => onEditQuantity(entry)}>
                    {label}
                    <strong>{amount}</strong>
                  </button>
                ) : <>{label}<strong>{amount}</strong></>}
              </li>
            )
          })}
        </ul>}
        {editable && <button type="button" className="diary-inline-add" aria-haspopup="dialog" aria-label={`Añadir alimento a ${title}`} onClick={onAddFood}>
          <Plus size={16} aria-hidden="true" /> Añadir alimento
        </button>}
      </div>}
      {meal.entries.length > 0 && <NutritionLine entries={meal.entries} foods={foods} />}
      {menuOpen && <DiaryDialog title={title} className="diary-meal-actions-dialog" onClose={() => setMenuOpen(false)}>
        <div className="diary-meal-actions">
          {editable && <button type="button" onClick={() => act(onEdit)}><Pencil size={16} aria-hidden="true" />Editar comida</button>}
          {meal.entries.length > 0 && <>
            <button type="button" onClick={() => act(onCopy)}><Copy size={16} aria-hidden="true" />Copiar comida</button>
            <button type="button" onClick={() => act(onSaveTemplate)}><Bookmark size={16} aria-hidden="true" />Guardar como plantilla</button>
          </>}
          {editable && <button className="diary-meal-delete" type="button" onClick={() => act(onDelete)}><Trash2 size={16} aria-hidden="true" />Borrar comida</button>}
        </div>
      </DiaryDialog>}
    </article>
  )
}

function EditEntryQuantity({ meal, entry, foods, update, onClose, drafting }: {
  meal: Meal
  entry: MealEntry
  foods: ReadonlyMap<string, Food>
  update: UpdateData
  onClose: () => void
  drafting: boolean
}) {
  const cancelRemove = useRef<HTMLButtonElement>(null)
  const removeAction = useRef<HTMLButtonElement>(null)
  const [value, setValue] = useState(() => formatNumberInput(entry.quantity))
  const [confirmingRemoval, setConfirmingRemoval] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const quantity = quantityOf(value)
  const unitName = UNIT_NAMES[entry.unit]
  const label = foodLabel(foods.get(entry.foodId))

  useLayoutEffect(() => {
    if (confirmingRemoval) cancelRemove.current?.focus()
  }, [confirmingRemoval])

  async function save(nextQuantity: number | null) {
    if (saving) return
    setSaving(true)
    setError('')
    const saved = await update((current) => {
      if (!drafting) requireDiaryAccess(current, meal.date)
      return { ...current, meals: adjustPortion(current.meals, meal, entry, nextQuantity) }
    })
    if (saved) onClose()
    else setError(nextQuantity === null ? 'No se pudo quitar el alimento. Vuelve a abrir la comida.' : 'No se pudo guardar la cantidad. Vuelve a abrir la comida.')
    setSaving(false)
  }

  return (
    <DiaryDialog title={confirmingRemoval ? 'Quitar alimento' : `Editar ${unitName}`} onClose={onClose} closeDisabled={saving}>
      {confirmingRemoval && <div className="stack">
        <p>¿Quitar «{label}» de esta comida?</p>
        {error && <p className="diary-error" role="alert">{error}</p>}
        <div className="diary-inline diary-confirm-actions">
          <button ref={cancelRemove} className="button quiet" type="button" disabled={saving} onClick={() => {
            setConfirmingRemoval(false)
            setError('')
            requestAnimationFrame(() => removeAction.current?.focus())
          }}>Cancelar</button>
          <button className="button danger-fill" type="button" disabled={saving} onClick={() => void save(null)}>{saving ? 'Quitando…' : 'Quitar'}</button>
        </div>
      </div>}
      <div hidden={confirmingRemoval}>
        <form className="stack" onSubmit={(event) => {
          event.preventDefault()
          if (quantity !== null) void save(quantity)
        }}>
          <h3 className="diary-amount-food">{label}</h3>
          <label className="field">
            Cantidad en {unitName}
            <input inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} disabled={saving} />
          </label>
          {quantity === null ? (
            <p className="muted diary-caption">Ingresa una cantidad mayor que cero.</p>
          ) : (
            <NutritionLine entries={[{ ...entry, quantity }]} foods={foods} />
          )}
          {!confirmingRemoval && error && <p className="diary-error" role="alert">{error}</p>}
          <button className="button primary" type="submit" disabled={quantity === null || saving}>{saving ? 'Guardando…' : drafting ? 'Listo' : `Guardar ${unitName}`}</button>
          <button ref={removeAction} className="button danger-outline" type="button" disabled={saving} onClick={() => {
            setError('')
            setConfirmingRemoval(true)
          }}><Trash2 size={15} aria-hidden="true" />Quitar de la comida</button>
        </form>
      </div>
    </DiaryDialog>
  )
}

type CopyDraft = {
  id: string
  name: string
  time: string
  entries: (DraftEntry & { included: boolean })[]
}

function CopyMeals({ source, dateMeals, date, today, data, update, onDone }: {
  source: Meal[]
  dateMeals: Meal[]
  date: string
  today: string
  data: AppData
  update: UpdateData
  onDone: (destination: string) => void
}) {
  const [destination, setDestination] = useState(() => copyDestination(data, date, today))
  const [drafts, setDrafts] = useState<CopyDraft[]>(() => source.map((meal) => ({
    id: meal.id,
    name: meal.name,
    time: mealHours(data) ? meal.time ?? '' : '',
    entries: meal.entries.map((entry) => ({ ...entry, quantity: formatNumberInput(entry.quantity), included: true })),
  })))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const destinationCount = data.meals.filter((meal) => meal.date === destination).length
  const [duplicate, setDuplicate] = useState(false)
  const validDestination = diaryAccess(data, destination, today)
  const pickedMeals = drafts.filter((meal) => meal.entries.some((entry) => entry.included))

  function changeEntry(mealId: string, entryId: string, change: Partial<CopyDraft['entries'][number]>) {
    setDrafts((previous) => previous.map((meal) => (
      meal.id === mealId ? { ...meal, entries: meal.entries.map((entry) => entry.id === entryId ? { ...entry, ...change } : entry) } : meal
    )))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (!pickedMeals.length) { setError('Elige al menos un alimento para copiar.'); return }
    if (!validDestination) return
    if (pickedMeals.some((meal) => !isValidTime(meal.time) || meal.entries.some((entry) => entry.included && quantityOf(entry.quantity) === null))) {
      setError('Revisa las horas y las cantidades de los alimentos seleccionados.')
      return
    }
    if (destination === date && !duplicate) { setDuplicate(true); return }
    const copies = pickedMeals.map((meal): Meal => ({
      id: createId(),
      date: destination,
      name: meal.name,
      time: meal.time || null,
      entries: meal.entries.flatMap((entry) => {
        const quantity = quantityOf(entry.quantity)
        return entry.included && quantity !== null ? [{ id: createId(), foodId: entry.foodId, quantity, unit: entry.unit }] : []
      }),
    }))

    setSaving(true)
    setError('')
    try {
      if (await update((current) => {
        requireDiaryAccess(current, destination)
        return addDiaryMeals(current, copies)
      })) onDone(destination)
      else setError('No se pudo guardar la copia. Intenta otra vez.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="stack" noValidate onSubmit={submit}>
      {duplicate ? <div className="stack">
        <p className="copy-warning">¿Duplicar {pickedMeals.length === 1 ? 'esta comida' : 'estas comidas'} en el mismo día?</p>
        <button className="button primary" disabled={saving || !validDestination} type="submit">Confirmar duplicación</button>
        <button className="button quiet" type="button" disabled={saving} onClick={() => setDuplicate(false)}>Volver</button>
        {error && <p role="alert">{error}</p>}
      </div> : <div className="stack">
      <DiaryDestination future={planningEnabled(data,today)} today={today} value={destination} onChange={setDestination} />
      {destination === date && <p className="copy-warning">Estás copiando al mismo día. Se duplicarán los registros seleccionados.</p>}
      {!validDestination && <p role="alert">Elige una fecha habilitada.</p>}
      {validDestination && destinationCount > 0 && <p className="diary-caption muted">El destino ya tiene {destinationCount} {destinationCount === 1 ? 'comida' : 'comidas'}. Se agregarán las nuevas comidas.</p>}
      {drafts.map((meal) => (
        <fieldset className="diary-copy-meal" key={meal.id}>
          <legend>{mealLabel(meal, dateMeals)}</legend>
          {meal.entries.map((entry) => {
            const label = foodLabel(data.foods.find((food) => food.id === entry.foodId))
            return (
              <div className="diary-copy-row" key={entry.id}>
                <label><input type="checkbox" checked={entry.included} onChange={(event) => changeEntry(meal.id, entry.id, { included: event.target.checked })} /><span>{label}</span></label>
                <label className="diary-copy-quantity">
                  <input aria-label={`${UNIT_LABELS[entry.unit]} de ${label} en ${mealLabel(meal, dateMeals)}`} inputMode="decimal" value={entry.quantity} disabled={!entry.included} onChange={(event) => changeEntry(meal.id, entry.id, { quantity: event.target.value })} /><span>{entry.unit}</span>
                </label>
              </div>
            )
          })}
          {mealHours(data) && <DiaryTimeField value={meal.time} onChange={(time) => setDrafts((previous) => previous.map((candidate) => candidate.id === meal.id ? { ...candidate, time } : candidate))} />}
        </fieldset>
      ))}
      {error && <p className="diary-error" role="alert">{error}</p>}
      <button className="button primary diary-full-width" type="submit" disabled={saving || !validDestination || !pickedMeals.length}>
        {saving ? 'Copiando…' : `Copiar ${pickedMeals.length} ${pickedMeals.length === 1 ? 'comida' : 'comidas'}`}
      </button>
      </div>}
    </form>
  )
}

function SaveTemplate({ meal, title, update, onDone }: { meal: Meal; title: string; update: UpdateData; onDone: () => void }) {
  const [name, setName] = useState(title)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !name.trim()) return
    const template: MealTemplate = { id: createId(), name: name.trim(), time: meal.time, entries: freshEntries(meal.entries) }
    setSaving(true)
    if (await update((current) => ({ ...current, templates: [...current.templates, template] }))) onDone()
    else setError('No se pudo guardar la plantilla. Intenta otra vez.')
    setSaving(false)
  }

  return (
    <form className="stack" onSubmit={save}>
      <label className="field">Nombre de la plantilla<input required value={name} onChange={(event) => setName(event.target.value)} /></label>
      {error && <p className="diary-error" role="alert">{error}</p>}
      <button type="submit" className="button primary" disabled={saving || !name.trim()}>Guardar plantilla</button>
    </form>
  )
}

type DiaryMealAction = { kind: 'copy'; mealId?: string } | { kind: 'template'; mealId: string }

type DiaryOverlay = DiaryMealAction
  | { kind: 'meal'; meal?: Meal }
  | { kind: 'append' | 'delete'; meal: Meal }
  | { kind: 'consume'; meal: Meal }
  | { kind: 'quantity'; meal: Meal; entry: MealEntry }
  | { kind: 'goal' }
  | { kind: 'supplement-schedule' }

type DaySwipe = {
  id: number
  x: number
  y: number
  axis?: 'horizontal' | 'vertical'
  offset: number
}

function DiaryStreakCount({ today, loggedDates }: { today: string; loggedDates: ReadonlySet<string> }) {
  const streak = countLoggingStreak(today, loggedDates)

  return (
    <p className="diary-streak-count" data-active={streak > 0} role="status" aria-label="Racha">
      <img src={`${import.meta.env.BASE_URL}streak-flame.png`} width={20} height={20} alt="" />
      <strong>{formatNumber(streak, 0)}</strong>
      <span className="visually-hidden"> {streak === 1 ? 'día seguido' : 'días seguidos'}</span>
    </p>
  )
}

export function Diary({ data, update, date, today, loggedDates, recentFoods, setDate, drafting, changeCount, onToggleDayLock, onLeaveDraft }: {
  data: AppData
  update: UpdateData
  date: string
  today: string
  loggedDates: ReadonlySet<string>
  recentFoods: Food[]
  setDate: (date: string) => void
  drafting: boolean
  changeCount: number
  onToggleDayLock: () => void
  onLeaveDraft: (leave: () => void) => void
}) {
  const [overlay, setOverlay] = useState<DiaryOverlay | null>(null)
  const [savingMeal, setSavingMeal] = useState(false)
  const dayContent = useRef<HTMLDivElement>(null)
  const swipeOrigin = useRef<DaySwipe | null>(null)
  const blockSwipeClick = useRef(false)
  const swipeAnimation = useRef<Animation | null>(null)
  const nextSlide = useRef<{ date: string; direction: number } | null>(null)
  const foodsById = useMemo(() => new Map(data.foods.map(food => [food.id, food])), [data.foods])
  const meals = mealsForDate(data.meals, date)
  const mealsWithFood = meals.filter((meal) => meal.entries.length > 0)
  const entries = meals.filter(meal => date <= today && consumedMeal(meal)).flatMap(meal => meal.entries)
  const planned = meals.filter(meal => date > today || meal.pending).flatMap(meal => meal.entries)
  const tracking = !!data.diaryPreferences?.confirmMeals
  const dayGoals = visibleGoals(data, date)
  const showTime = mealHours(data)
  const showSupplements = supplementsEnabled(data)
  const showNutrition = nutritionEnabled(data)
  const editable = diaryAccess(data, date, today) || drafting
  const past = date < today
  const relativeDate = today === date ? 'Hoy' : date === shiftCivilDate(today, -1) ? 'Ayer' : date === shiftCivilDate(today, 1) ? 'Mañana' : null
  const [, month, day] = date.split('-')
  const dayLabel = relativeDate ?? `${day}/${month}`
  const close = () => setOverlay((current) => current === overlay ? null : current)
  const copySource = overlay?.kind === 'copy' ? mealsWithFood.filter(({ id }) => !overlay.mealId || id === overlay.mealId) : []
  const templateSource = overlay?.kind === 'template' ? mealsWithFood.find(({ id }) => id === overlay.mealId) : undefined

  useLayoutEffect(() => {
    setOverlay(null)
    const slide = nextSlide.current
    if (!slide) return
    nextSlide.current = null
    if (slide.date !== date) return
    swipeAnimation.current = dayContent.current?.animate(
      [{ transform: `translateX(${slide.direction * 52}px)`, opacity: .68 }, { transform: 'translateX(0)', opacity: 1 }],
      { duration: 200, easing: 'ease-out' },
    ) ?? null
  }, [date])

  function openMealAction(action: DiaryMealAction) {
    if (drafting) onLeaveDraft(() => setOverlay(action))
    else setOverlay(action)
  }

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return
    blockSwipeClick.current = false
    swipeOrigin.current = null
    if (event.pointerType === 'mouse') return
    if (document.documentElement.classList.contains('dialog-page-locked')) return
    if (event.target instanceof Element && event.target.closest('input, select, textarea, [contenteditable], dialog')) return
    swipeAnimation.current?.cancel()
    swipeOrigin.current = { id: event.pointerId, x: event.clientX, y: event.clientY, offset: 0 }
  }

  function moveSwipe(event: PointerEvent<HTMLDivElement>) {
    const origin = swipeOrigin.current
    if (!origin || origin.id !== event.pointerId || origin.axis === 'vertical') return
    const x = event.clientX - origin.x
    const y = event.clientY - origin.y
    if (!origin.axis) {
      if (Math.abs(x) >= 9 && Math.abs(x) >= Math.abs(y) * 1.5) origin.axis = 'horizontal'
      else if (Math.abs(y) >= 9 && Math.abs(y) >= Math.abs(x)) origin.axis = 'vertical'
    }
    if (origin.axis !== 'horizontal' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    origin.offset = Math.sign(x) * Math.min(48, Math.abs(x) * .29)
    if (dayContent.current) dayContent.current.style.transform = `translateX(${origin.offset}px)`
  }

  function resetSwipe(origin: DaySwipe, settle = false) {
    swipeOrigin.current = null
    const content = dayContent.current
    if (!content) return
    content.style.removeProperty('transform')
    if (settle && origin.offset !== 0) {
      swipeAnimation.current = content.animate(
        [{ transform: `translateX(${origin.offset}px)` }, { transform: 'translateX(0)' }],
        { duration: 150, easing: 'ease-out' },
      )
    }
  }

  function finishSwipe(event: PointerEvent<HTMLDivElement>) {
    const origin = swipeOrigin.current
    if (!origin || origin.id !== event.pointerId) return
    const x = event.clientX - origin.x
    const y = event.clientY - origin.y
    const horizontal = origin.axis !== 'vertical' && Math.abs(x) >= Math.abs(y) * 1.5
    blockSwipeClick.current = origin.axis === 'horizontal' || (horizontal && Math.abs(x) >= 9)
    const destination = shiftCivilDate(date, x > 0 ? -1 : 1)
    if (document.documentElement.classList.contains('dialog-page-locked') || !horizontal || Math.abs(x) < 58 || destination === date) {
      resetSwipe(origin, true)
      return
    }
    resetSwipe(origin)
    if (changeCount === 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      nextSlide.current = { date: destination, direction: -Math.sign(x) }
    }
    setDate(destination)
  }

  function requireMealDate(current: AppData, target: string) {
    if (!drafting || target !== date) requireDiaryAccess(current, target)
  }

  async function commitMeal(change: Parameters<UpdateData>[0]) {
    setSavingMeal(true)
    try {
      const saved = await update(change)
      if (saved) close()
      return saved
    } finally {
      setSavingMeal(false)
    }
  }

  function saveMeal(fields: MealFields, existing?: Meal) {
    const meal: Meal = { ...existing, ...fields, id: existing?.id ?? createId(), date: existing?.date ?? date }
    return commitMeal((current) => {
      requireMealDate(current, meal.date)
      return existing ? { ...current, meals: reviseMeal(current.meals, existing, meal) } : addDiaryMeals(current, [meal])
    })
  }

  function appendToMeal(meal: Meal, addedEntries: MealEntry[]) {
    return commitMeal((current) => {
      const existing = current.meals.find(({ id }) => id === meal.id)
      if (!existing || existing.pending !== meal.pending || existing.date !== meal.date) throw new Error('La comida que estás editando ya no está disponible.')
      requireMealDate(current, existing.date)
      return {
        ...current,
        meals: current.meals.map((item) => item.id === meal.id ? { ...item, entries: [...item.entries, ...addedEntries] } : item),
      }
    })
  }

  return (
    <div
      className="stack diary-view"
      onPointerDown={startSwipe}
      onPointerMove={moveSwipe}
      onPointerUp={finishSwipe}
      onClickCapture={(event) => {
        if (!blockSwipeClick.current || event.detail === 0) return
        blockSwipeClick.current = false
        event.preventDefault()
        event.stopPropagation()
      }}
      onPointerCancel={(event) => {
        const origin = swipeOrigin.current
        if (origin?.id === event.pointerId) resetSwipe(origin, true)
      }}
    >
      <div className="diary-day stack" ref={dayContent}>
        <header className="diary-page-header">
          <div className="diary-date-heading">
            <h1>
              <time dateTime={date}>{dayLabel}</time>
              {!drafting && !diaryAccess(data, date, today) && <span className="visually-hidden">, día de solo lectura</span>}
            </h1>
            {past && !data.diaryPreferences?.correctPast && <LockKeyhole size={15} className="muted static-day-lock" aria-label="Día bloqueado" />}
            {past && data.diaryPreferences?.correctPast && <button className="diary-icon-button diary-day-lock" type="button" aria-label={drafting ? 'Bloquear día' : 'Desbloquear día'}
              aria-pressed={drafting} title={drafting ? 'Bloquear día' : 'Desbloquear día'} onClick={onToggleDayLock}>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path d={drafting ? 'M7.25 11V7a4.75 4.75 0 0 1 9.25-1.5' : 'M7.25 11V7a4.75 4.75 0 0 1 9.5 0v4'}
                  fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                <path fill="currentColor" fillRule="evenodd"
                  d="M5 10h14a2.3 2.3 0 0 1 2.3 2.3v7.4A2.3 2.3 0 0 1 19 22H5a2.3 2.3 0 0 1-2.3-2.3v-7.4A2.3 2.3 0 0 1 5 10zm7 3.4a1.55 1.55 0 0 0-.65 2.956V18a.65.65 0 0 0 1.3 0v-1.644A1.55 1.55 0 0 0 12 13.4z" />
              </svg>
            </button>}
          </div>
          <DiaryCalendar date={date} today={today} loggedDates={loggedDates} setDate={setDate} />
          <DiaryStreakCount today={today} loggedDates={loggedDates} />
        </header>
        {drafting && <div className="diary-correction-bar">
          <div className="diary-correction-status">
            {changeCount > 0 ? <button type="button" aria-haspopup="dialog" onClick={onToggleDayLock}>
              Revisar cambios ({changeCount}) <ChevronRight size={14} aria-hidden="true" />
            </button>
              : <span role="status">Día desbloqueado</span>}
          </div>
          {(showNutrition || showSupplements) && <div className="diary-correction-actions" role="group" aria-label="Ajustes del día">
            {showNutrition && <button type="button" aria-haspopup="dialog" onClick={() => setOverlay({ kind: 'goal' })}>
              <Target size={16} aria-hidden="true" /> Calorías y macros
            </button>}
            {showSupplements && <button type="button" aria-haspopup="dialog" onClick={() => setOverlay({ kind: 'supplement-schedule' })}>
              <Pill size={16} aria-hidden="true" /> Suplementos
            </button>}
          </div>}
        </div>}

        <DayGoals key={`goals-${date}`} data={data} date={date} entries={entries} planned={planned} state={dayGoals} update={update} past={past} editable={editable} drafting={drafting} />
        {showSupplements && <SupplementDiary showTime={supplementHours(data)} editable={editable} key={`supplements-${date}`} log={data.supplements} plan={dayGoals.plan} date={date} today={today}
          scheduleOverride={data.supplementScheduleByDate?.[date]} autoTime={data.diaryPreferences?.supplementTime} update={update} drafting={drafting} />}

        <section className="stack diary-meals" aria-label="Comidas del día">
          <div className="diary-inline diary-meals-heading">
            <h2>Comidas del día</h2>
            <div className="diary-day-controls">
              {mealsWithFood.length > 0 && (
                <button className="diary-icon-button" type="button" aria-label="Copiar día" title="Copiar día" aria-haspopup="dialog" onClick={() => openMealAction({ kind: 'copy' })}>
                  <Copy size={18} aria-hidden="true" />
                </button>
              )}
              {editable && <button className="diary-icon-button" type="button" aria-label="Añadir comida" title="Añadir comida" aria-haspopup="dialog" onClick={() => setOverlay({ kind: 'meal' })}>
                <Plus size={18} aria-hidden="true" />
              </button>}
            </div>
          </div>
          {meals.length > 0 ? (
            <div className="stack diary-meal-list" data-complete={tracking && mealsWithFood.length > 0 && !planned.length}>
              {meals.map((meal) => <MealCard showTime={showTime}
                key={meal.id}
                meal={meal}
                title={mealLabel(meal, meals)}
                foods={foodsById}
                editable={editable}
                period={past ? 'past' : date === today ? 'today' : 'future'}
                track={tracking || !!meal.pending}
                onConfirm={editable && date <= today ? () => setOverlay({ kind: 'consume', meal }) : undefined}
                expandedByDefault={data.diaryPreferences?.mealsExpanded ?? false}
                onAddFood={() => setOverlay({ kind: 'append', meal })}
                onEdit={() => setOverlay({ kind: 'meal', meal })}
                onEditQuantity={(entry) => setOverlay({ kind: 'quantity', meal, entry })}
                onCopy={() => openMealAction({ kind: 'copy', mealId: meal.id })}
                onSaveTemplate={() => openMealAction({ kind: 'template', mealId: meal.id })}
                onDelete={() => setOverlay({ kind: 'delete', meal })}
              />)}
            </div>
          ) : <p className="muted">Aún no hay comidas registradas para esta fecha.</p>}
        </section>
      </div>

      {editable && date <= today && overlay?.kind === 'consume' && <MealConfirmation
        meal={overlay.meal} title={mealLabel(overlay.meal, meals)} foods={foodsById} catalog={data.foods}
        showTime={showTime} autoTime={showTime && !!data.diaryPreferences?.mealTime} onClose={close} saving={savingMeal}
        onSave={(fields) => commitMeal(current => {
          const original = overlay.meal
          requireMealDate(current, original.date)
          const next = setMealPending({ ...original, ...fields }, !original.pending)
          return { ...current, meals: reviseMeal(current.meals, original, next) }
        })} />}
      {editable && overlay?.kind === 'append' && <DiaryDialog title={`Añadir a ${mealLabel(overlay.meal, meals)}`} onClose={close} closeDisabled={savingMeal}>
        <MealComposer showTime={showTime}
          foodCatalog={data.foods}
          mealDate={overlay.meal.date}
          appendTo
          recentFoods={recentFoods}
          onSave={({ entries }) => appendToMeal(overlay.meal, entries)}
          submitLabel={drafting ? 'Listo' : 'Guardar alimentos'}
        />
      </DiaryDialog>}
      {editable && overlay?.kind === 'quantity' && <EditEntryQuantity meal={overlay.meal} entry={overlay.entry} foods={foodsById} update={update} onClose={close} drafting={drafting} />}
      {editable && overlay?.kind === 'meal' && <DiaryDialog title={overlay.meal ? 'Editar comida' : 'Nueva comida'} onClose={close} closeDisabled={savingMeal}>
        <MealComposer showTime={showTime}
          foodCatalog={data.foods}
          mealDate={date}
          initial={overlay.meal}
          diaryMeal
          autoTimeDate={!overlay.meal && data.diaryPreferences?.mealTime ? date : undefined}
          nameOptional
          allowEmpty={overlay.meal?.entries.length === 0}
          onSave={(meal) => saveMeal(meal, overlay.meal)}
          submitLabel={drafting ? 'Listo' : 'Guardar comida'}
        />
      </DiaryDialog>}
      {!drafting && overlay?.kind === 'copy' && <DiaryDialog title={overlay.mealId ? 'Copiar comida' : 'Copiar día'} onClose={close}>
        {copySource.length ? <CopyMeals data={data} dateMeals={meals} date={date} today={today} source={copySource} update={update} onDone={(destination) => { setDate(destination); close() }} />
          : <p className="muted">No hay alimentos guardados para copiar.</p>}
      </DiaryDialog>}
      {!drafting && overlay?.kind === 'template' && <DiaryDialog title="Guardar como plantilla" onClose={close}>
        {templateSource ? <SaveTemplate meal={showTime ? templateSource : { ...templateSource, time: null }} title={mealLabel(templateSource, meals)} update={update} onDone={close} />
          : <p className="muted">La comida no tiene alimentos guardados.</p>}
      </DiaryDialog>}
      {editable && overlay?.kind === 'delete' && <DiaryDialog title="Borrar comida" onClose={close}>
        <DeleteDiaryItem
          message={`¿Quieres borrar «${mealLabel(overlay.meal, meals)}» del diario?`}
          label="Borrar comida"
          onCancel={close}
          onConfirm={async () => {
            const saved = await update((current) => {
              requireMealDate(current, overlay.meal.date)
              return { ...current, meals: reviseMeal(current.meals, overlay.meal, null) }
            })
            if (saved) close()
            return saved
          }}
        />
      </DiaryDialog>}
      {showNutrition && drafting && overlay?.kind === 'goal' && <DiaryGoalCorrection data={data} date={date} update={update} onClose={close} />}
      {showSupplements && drafting && overlay?.kind === 'supplement-schedule' && <DiarySupplementCorrection data={data} date={date} update={update} onClose={close} />}
    </div>
  )
}

function MealConfirmation({ meal, title, foods, catalog, showTime, autoTime, onClose, saving, onSave }: {
  meal: Meal
  title: string
  foods: ReadonlyMap<string, Food>
  catalog: Food[]
  showTime: boolean
  autoTime: boolean
  onClose: () => void
  saving: boolean
  onSave: (fields: MealFields) => Promise<boolean>
}) {
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState(false)
  const [time, setTime] = useState(() => meal.time ?? (autoTime && meal.pending ? automaticDiaryTime(meal.date) : ''))
  const initial = { name: meal.name, entries: meal.entries, time: time || null }
  return <DiaryDialog title={`${meal.pending ? 'Confirmar' : 'Desmarcar'} ${title}`} onClose={onClose} closeDisabled={saving}>
    {editing ? <MealComposer showTime={showTime} foodCatalog={catalog} mealDate={meal.date} initial={initial} diaryMeal nameOptional
      onSave={onSave} submitLabel="Confirmar consumo" /> :
      <div className="stack">
        {meal.pending ? <>
          <p>¿Comiste lo que habías planificado?</p>
          <ul className="diary-meal-foods">
            {meal.entries.map(entry => <li key={entry.id}>
              <span>{foodLabel(foods.get(entry.foodId))}</span>
              <strong>{formatNumber(entry.quantity, 2)} {entry.unit}</strong>
            </li>)}
          </ul>
          {showTime && <DiaryTimeField value={time} onChange={setTime} />}
        </> : <p>La comida volverá a quedar pendiente y se descontará del consumo del día.</p>}
        {error && <p className="diary-error" role="alert">No se pudo actualizar. Vuelve a abrir la comida.</p>}
        <button type="button" className="button primary" disabled={saving} onClick={async () => {
          if (!await onSave(initial)) setError(true)
        }}>{meal.pending ? 'Confirmar consumo' : 'Marcar como pendiente'}</button>
        {meal.pending && <button type="button" className="button quiet" disabled={saving} onClick={() => setEditing(true)}>Modificar comida</button>}
      </div>}
  </DiaryDialog>
}
