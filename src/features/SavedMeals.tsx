import { useState } from 'react'
import { Bookmark, Plus } from 'lucide-react'
import { createId, formatNumber, isDiaryDateEditable, requireEditableDiaryDate } from '../model'
import type { AppData, Food, MealTemplate, UpdateData } from '../model'
import { DeleteDiaryItem } from './DeleteDiaryItem'
import { DiaryDialog, MealComposer, NutritionLine, foodLabel, freshEntries } from './Diary'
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

  function addFood(food: Food) {
    return update((current) => {
      if (action?.kind === 'use') requireEditableDiaryDate(action.date)
      return { ...current, foods: [...current.foods, food] }
    })
  }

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
          <NutritionLine entries={template.entries} foods={data.foods} />
          <div className="diary-inline diary-confirm-actions">
            <button className="button primary" type="button" onClick={() => setAction({ kind: 'use', template, date: isDiaryDateEditable(date, today) ? date : today })}>Usar comida</button>
            <button className="button quiet" type="button" onClick={() => setAction({ kind: 'edit', template })}>Editar</button>
            <button className="button quiet" type="button" onClick={() => setAction({ kind: 'delete', template })}>Borrar</button>
          </div>
        </article>
      ))}
      {action?.kind === 'delete' ? (
        <DiaryDialog title="Borrar comida guardada" onClose={close}>
          <DeleteDiaryItem message={`¿Quieres borrar «${action.template.name}» de tus comidas guardadas?`} label="Borrar comida guardada" onCancel={close} onConfirm={async () => {
            const saved = await update((current) => ({ ...current, templates: current.templates.filter(({ id }) => id !== action.template.id) }))
            if (saved) close()
            return saved
          }} />
        </DiaryDialog>
      ) : action && (
        <DiaryDialog title={{ create: 'Nueva comida guardada', edit: 'Editar comida guardada', use: 'Usar comida guardada' }[action.kind]} onClose={close}>
          {action.kind === 'use' && <div className="diary-composer-date">
            <DiaryDestination today={today} value={action.date} onChange={(destination) => setAction({ ...action, date: destination })} />
          </div>}
          <MealComposer
            initial={action.kind === 'create' ? undefined : action.template}
            autoTimeDate={action.kind === 'use' && data.diaryPreferences?.mealTime ? action.date : undefined}
            foodCatalog={data.foods}
            recentFoods={recentFoods}
            onAddFood={addFood}
            nameOptional={action.kind === 'use'}
            canSave={action.kind !== 'use' || isDiaryDateEditable(action.date, today)}
            submitLabel={action.kind === 'use' ? 'Añadir al diario' : 'Guardar plantilla'}
            onSave={async (fields) => {
              if (action.kind === 'use') {
                const meal = { ...fields, id: createId(), date: action.date, entries: freshEntries(fields.entries) }
                const saved = await update((current) => {
                  requireEditableDiaryDate(meal.date)
                  return { ...current, meals: [...current.meals, meal] }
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
                  ? current.templates.map((item) => item.id === template.id ? template : item)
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
