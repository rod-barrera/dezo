import { useState } from 'react'
import { Bookmark, Plus } from 'lucide-react'
import { diaryAccess, planningEnabled, requireDiaryAccess } from '../preferences'
import { createId, formatNumber } from '../model'
import type { AppData, Food, MealTemplate, UpdateData } from '../model'
import { DeleteDiaryItem } from './DeleteDiaryItem'
import { addDiaryMeals, foodLabel, freshEntries, reviseMeal } from '../meals'
import { AppDialog as DiaryDialog } from './AppDialog'
import { MealComposer, NutritionLine } from './MealComposer'
import { DiaryDestination } from './DiaryDestination'

type SavedMealAction = { kind: 'create' } | { kind: 'edit' | 'delete'; template: MealTemplate }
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
  const foodsById = new Map(data.foods.map((food) => [food.id, food]))
  const close = () => setAction(null)

  return (
    <section className="stack" aria-labelledby="saved-title">
      <h1 id="saved-title">Comidas guardadas</h1>
      <div>
        <button className="button primary" type="button" onClick={() => setAction({ kind: 'create' })}>
          <Plus size={17} aria-hidden="true" /> Nueva comida guardada
        </button>
      </div>
      {data.templates.length === 0 && (
        <div className="panel stack">
          <Bookmark size={20} aria-hidden="true" />
          <h2>Tus comidas habituales</h2>
          <p className="muted">Crea una desde aquí o guarda una que ya registraste en el diario.</p>
        </div>
      )}
      {data.templates.map((template) => (
        <article className="panel diary-meal" key={template.id}>
          <h2>{template.name}</h2>
          <ul className="diary-meal-foods">
            {template.entries.map((entry) => (
              <li key={entry.id}>
                <span>{foodLabel(foodsById.get(entry.foodId))}</span>
                <strong>{formatNumber(entry.quantity, 2)} {entry.unit}</strong>
              </li>
            ))}
          </ul>
          <NutritionLine entries={template.entries} foods={foodsById} />
          <div className="diary-inline diary-confirm-actions">
            <button className="button primary" type="button" onClick={() => setAction({ kind: 'use', template, date: diaryAccess(data, date, today) ? date : today })}>Usar comida</button>
            <button className="button quiet" type="button" onClick={() => setAction({ kind: 'edit', template })}>Editar</button>
            <button className="button quiet" type="button" onClick={() => setAction({ kind: 'delete', template })}>Borrar</button>
          </div>
        </article>
      ))}
      {action?.kind === 'delete' ? (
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
          <MealComposer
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
                const meal = { ...fields, id: createId(), date: action.date, entries: freshEntries(fields.entries) }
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
