import { useState } from 'react'
import { Bookmark, Plus, ChevronDown, Pencil, Trash2 } from 'lucide-react'
import { mealHours, diaryAccess, planningEnabled, requireDiaryAccess } from '../preferences'
import { createId, formatNumber } from '../model'
import type { AppData, Food, MealTemplate, UpdateData } from '../model'
import { DeleteDiaryItem } from './DeleteDiaryItem'
import { addDiaryMeals, foodLabel, freshEntries, reviseMeal } from '../meals'
import { AppDialog as DiaryDialog } from './AppDialog'
import { MealComposer, NutritionLine } from './MealComposer'
import { DiaryDestination } from './DiaryDestination'

type SavedMealAction = { kind: 'menu'; template: MealTemplate } | { kind: 'create' } | { kind: 'edit' | 'delete'; template: MealTemplate }
  | { kind: 'use'; template: MealTemplate; date: string }

export function SavedMeals({ data, update, date, today, recentFoods, onOpenDiary }: {
  data: AppData
  update: UpdateData
  date: string
  today: string
  recentFoods: Food[]
  onOpenDiary: (date: string) => void
}) {
  const [action, setAction] = useState<SavedMealAction | null>(null)
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const showTime = mealHours(data)
  const foodsById = new Map(data.foods.map((food) => [food.id, food]))
  const close = () => setAction(null)

  return (
    <section className="stack diary-meals" aria-labelledby="saved-title">
      <div className="diary-inline diary-meals-heading">
        <h1 id="saved-title">Guardadas</h1>
        <button className="diary-icon-button" aria-label="Nueva comida guardada" onClick={() => setAction({ kind: 'create' })}>
          <Plus size={18} aria-hidden />
        </button>
      </div>
      {data.templates.length === 0 && (
        <div className="panel stack">
          <Bookmark size={20} aria-hidden="true" />
          <h2>Tus comidas habituales</h2>
          <p className="muted">Crea una desde aquí o guarda una que ya registraste en el diario.</p>
        </div>
      )}
      <div className="stack diary-meal-list">
        {data.templates.map(template => {
          const expanded = open[template.id] ?? !!data.diaryPreferences?.mealsExpanded
          return <article className="panel diary-meal" key={template.id}>
            <div className="diary-disclosure-header diary-meal-header">
              <h3><button className="diary-meal-title" aria-haspopup="dialog" onClick={() => setAction({kind:'menu',template})}>{template.name}</button></h3>
              {showTime && template.time && <time className="diary-meal-time diary-entry-time">{template.time}</time>}
              <button className="diary-icon-button diary-meal-toggle" aria-label={`Alimentos de ${template.name}`} aria-expanded={expanded}
                onClick={() => setOpen({ ...open, [template.id]: !expanded })}>
                <ChevronDown className="diary-disclosure-chevron" size={18} aria-hidden />
              </button>
            </div>
            <div className="diary-meal-details" hidden={!expanded}>
              <ul className="diary-meal-foods">
                {template.entries.map(entry => <li key={entry.id}>
                  <span>{foodLabel(foodsById.get(entry.foodId))}</span>
                  <strong>{formatNumber(entry.quantity, 2)} {entry.unit}</strong>
                </li>)}
              </ul>
              <button className="diary-inline-add" onClick={() => setAction({ kind:'use', template, date: diaryAccess(data, date, today) ? date : today })}>
                <Plus size={16} aria-hidden /> Usar comida
              </button>
            </div>
            <NutritionLine entries={template.entries} foods={foodsById} />
          </article>
        })}
      </div>
      {action?.kind === 'menu' ? <DiaryDialog title={action.template.name} onClose={close}>
        <div className="diary-meal-actions">
          <button onClick={() => setAction({ ...action, kind:'edit' })}><Pencil size={16} aria-hidden />Editar</button>
          <button className="diary-meal-delete" onClick={() => setAction({ ...action, kind:'delete' })}><Trash2 size={16} aria-hidden />Borrar</button>
        </div>
      </DiaryDialog> : action?.kind === 'delete' ? (
        <DiaryDialog title="Borrar comida guardada" onClose={close}>
          <DeleteDiaryItem message={`¿Quieres borrar «${action.template.name}» de tus comidas guardadas?`} label="Borrar comida guardada" onCancel={close} onConfirm={async () => {
            const saved = await update((current) => ({ ...current, templates: reviseMeal(current.templates, action.template, null) }))
            if (saved) close()
            return saved
          }} />
        </DiaryDialog>
      ) : action && (
        <DiaryDialog title={{ create: 'Nueva comida guardada', edit: 'Editar comida guardada', use: 'Usar comida guardada' }[action.kind]} onClose={close}>
          {action.kind === 'use' && <div className="diary-composer-date">
            <DiaryDestination future={planningEnabled(data,today)} today={today} value={action.date} onChange={(destination) => setAction({ ...action, date: destination })} />
          </div>}
          <MealComposer showTime={showTime}
            initial={action.kind === 'create' ? undefined : action.template}
            autoTimeDate={action.kind === 'use' && data.diaryPreferences?.mealTime ? action.date : undefined}
            foodCatalog={data.foods}
            mealDate={action.kind === 'use' ? action.date : undefined}
            recentFoods={recentFoods}
            nameOptional={action.kind === 'use'}
            canSave={action.kind !== 'use' || diaryAccess(data, action.date, today)}
            submitLabel={action.kind === 'use' ? 'Añadir al diario' : 'Guardar plantilla'}
            onSave={async (fields) => {
              if (action.kind === 'use') {
                const meal = { ...fields, time: showTime ? fields.time : null, id: createId(), date: action.date, entries: freshEntries(fields.entries) }
                const saved = await update((current) => {
                  requireDiaryAccess(current, meal.date)
                  return addDiaryMeals(current, [meal])
                })
                if (saved) {
                  close()
                  onOpenDiary(meal.date)
                }
                return saved
              }
              const template = { ...fields, id: action.kind === 'edit' ? action.template.id : createId() }
              const saved = await update((current) => ({
                ...current,
                templates: action.kind === 'edit'
                  ? reviseMeal(current.templates, action.template, template)
                  : [...current.templates, template],
              }))
              if (saved) close()
              return saved
            }}
          />
        </DiaryDialog>
      )}
    </section>
  )
}
