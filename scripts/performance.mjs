// Prueba sintética local. Los resultados dependen de la máquina y la versión de Node.
import { appDataSchema } from '../src/backup.ts'
import { shiftCivilDate } from '../src/calendar.ts'
import { calculateNutrition, emptyData, recentDiaryFoods } from '../src/model.ts'
import { mealsForDate } from '../src/meals.ts'

const today = '2026-12-18'
const foods = Array.from({ length: 500 }, (_, i) => ({
  id: String(i), unit: 'g', name: `Alimento ${i}`,
  nutrition: { calories: 85, protein: 9.25, fat: 3.5, carbs: 5.25, sugar: 4, sodium: 48 },
}))
const meals = Array.from({ length: 365 * 4 }, (_, i) => ({
  id: String(i), name: '', time: null, date: shiftCivilDate(today, -Math.floor(i / 4)),
  entries: Array.from({ length: 3 }, (_, j) => ({
    id: String(j), foodId: foods[(i + j) % foods.length].id, quantity: 120.5, unit: 'g',
  })),
}))
const data = { ...emptyData(), foods, meals }
const index = new Map(foods.map(food => [food.id, food]))

function measure(label, fn) {
  const samples = []
  for (let i = 0; i < 35; i++) {
    const start = performance.now()
    fn()
    if (i >= 5) samples.push(performance.now() - start)
  }
  samples.sort((a, b) => a - b)
  console.log(label, ((samples[14] + samples[15]) / 2).toFixed(3), 'ms')
}

console.log(process.version, '· 500 fichas, 1.460 comidas, 4.380 porciones · mediana de 30 ejecuciones')
measure('Validar la instantánea', () => appDataSchema.parse(data))
measure('Obtener alimentos recientes', () => recentDiaryFoods(meals, foods, today))
measure('Filtrar la fecha y calcular los cuatro subtotales y el total con índice', () => {
  const day = mealsForDate(meals, today)
  for (const meal of day) calculateNutrition(meal.entries, index)
  calculateNutrition(day.flatMap(meal => meal.entries), index)
})
