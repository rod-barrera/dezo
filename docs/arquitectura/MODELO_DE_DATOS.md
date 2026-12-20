# Modelo de datos de Alimentación

El archivo de intercambio es un objeto JSON con cuatro propiedades obligatorias. `app` vale `"dezo"`, `version` es el número `22`, `exportedAt` es un instante ISO 8601 en UTC terminado en `Z` y `data` contiene el estado completo. El [esquema v22](../reconstruccion/respaldo-v22.schema.json) describe su estructura. Los controles de referencias, unicidad, fechas y otras relaciones entre campos se aplican además del esquema.

[Ejemplo completo v22](../../tests/fixtures/backups/v22.json) · [Definiciones del dominio](../../src/model.ts) · [Validación efectiva](../../src/backup.ts) · [Migraciones](MIGRACIONES.md)

## Entrenamiento opcional

`training` contiene `catalog` con identidad única, `plans` por vigencia, `sessions` por fecha y `autoRest` booleano. Cada semana contiene siete días. Una sesión guarda `plan`, `done` y `exercises` con series en orden. Cada serie guarda `kg`, `reps`, `rest` y opcionalmente `ended` en milisegundos Unix. Las referencias deben existir y no repetirse dentro del día. Finalizar requiere alguna serie. Ver [reglas](../funcionalidad/ENTRENAMIENTO.md).

## Estado mínimo de una instalación nueva

```json
{
  "foods": [],
  "meals": [],
  "templates": [],
  "goalPresets": { "training": null, "rest": null },
  "dailyGoals": {},
  "currentWeightKg": null,
  "trackedNutrients": ["fiber", "sodium", "sugar", "saturatedFat"]
}
```

Estas siete propiedades son obligatorias en `data`. Las listas pueden estar vacías. Conservar `trackedNutrients: []` si el usuario desactivó todos los indicadores. Los demás campos de primer nivel son opcionales. Rechazar propiedades desconocidas en los objetos de estructura fija.

## Convenciones para otras plataformas

- Los identificadores son cadenas opacas no vacías. Preservar los recibidos, incluso los que no tienen formato UUID. Generar nuevos identificadores para altas y copias.
- Las fechas civiles son fechas reales `AAAA-MM-DD` del calendario gregoriano, con cuatro cifras de año. Usar la fecha local del dispositivo para Hoy. Las horas son cadenas de 24 horas `HH:mm` o `null`. Conservar `00:00`. Los campos `at` y `exportedAt` representan instantes UTC.
- Las cantidades son números JSON finitos entre 0 y 9 007 199 254 740 991, incluidos los extremos salvo cuando se exige un valor positivo. Los textos de entrada pueden tener coma decimal. Los archivos usan números JSON. Conservar la precisión recibida aunque el resumen muestre enteros.
- Preservar el orden de las listas. En una base relacional conviene guardar la posición en cada colección. La selección de versiones, las sugerencias recientes y los empates de hora dependen del orden de alta. Las claves de los mapas de fechas se aplican en orden cronológico.
- Los nombres se recortan en ambos extremos. Se exige texto no vacío salvo en el nombre de una comida del Diario. Las claves opcionales ausentes, los ceros, los valores nulos y las listas vacías pueden tener significados distintos.

## Fichas, comidas y plantillas

| Colección | Contenido y referencias |
|---|---|
| `foods` | Una fila por versión de ficha. `id` es único en el catálogo. Incluye `name`, `unit` (`g` o `ml`), `nutrition` y opcionalmente `brand`, `draft`, `archived`, `effectiveDate`, `familyId` y `corrections`. |
| `meals` | `id` único entre comidas, `date`, `name`, `time` y lista `entries`. El campo opcional `pending` solo admite `true` y se omite al confirmar. Se aceptan nombre vacío y lista vacía. La numeración de comidas sin nombre se deriva al mostrarlas. |
| `templates` | Plantillas con `id` único entre plantillas, `name` obligatorio, `time` y al menos una entrada. Carecen de fecha. |
| `entries` | Cada entrada tiene `id` único dentro de su comida o plantilla, `foodId` apuntando a una ficha concreta, `quantity` positiva y `unit` idéntica a la de esa ficha. |

La familia de una ficha original se identifica por su propio `id`. Las versiones siguientes llevan ese valor en `familyId`, requieren `effectiveDate` y deben aparecer después del original. Tanto el original referenciado como sus versiones deben estar completos. La última ficha de cada familia determina su estado en el catálogo. Las entradas conservan la referencia exacta incluso si la familia se archiva o cambia de fórmula. Un borrador de alimento puede guardarse incompleto y carece de entradas vinculadas.

Cada corrección de ficha en `corrections` conserva `at`, `affectedMeals` entero no negativo y las instantáneas `before` y `after` con nombre, unidad, tabla nutricional y marca opcional. Estas correcciones pertenecen a la ficha. La revisión temporal de un día desbloqueado se mantiene en memoria.

### Diccionario de nutrition

Valores por 100 g o 100 ml de producto. Un campo ausente significa dato desconocido y un cero significa aporte declarado de cero.

| Unidad | Obligatorios para fichas completas | Opcionales |
|---|---|---|
| kcal | `calories` | — |
| g | `protein`, `fat`, `carbs`, `sugar` | `fiber`, `saturatedFat`, `transFat`, `monounsaturatedFat`, `polyunsaturatedFat` |
| mg | `sodium` | `cholesterol`, `calcium`, `iron`, `potassium`, `magnesium`, `zinc`, `vitaminC` |
| µg | — | `vitaminA`, `vitaminD`, `vitaminB12` |

## Metas y pautas

Una meta completa contiene `calories` positivas y, opcionalmente, `protein`, `carbs` y `fat` en gramos. Una regla nutricional tiene modo `daily` con `targets` o modo `by-day` con dos metas en `presets.training` y `presets.rest`.

En v22 los objetivos de `goalPlans` y `nutritionByDate` pueden incluir `formula`. Guardar en cada clave de macro el coeficiente numérico para g/kg o el literal `remaining` para el saldo. Omitir las claves fijas. El campo `formula.weight` guarda el peso en kg solo si hay multiplicadores. Validar que los gramos resueltos coincidan al recalcular. Sin fórmula todos los campos presentes son fijos. Las correcciones de una fecha pasada conservan su formato numérico.

| Campo | Significado |
|---|---|
| `goalPresets` | Metas heredadas para `training` y `rest`. Cada valor puede ser `null`. |
| `dailyGoals` | Mapa por fecha con `preset`, `targets` y marcador opcional `manual`. Algunas fechas antiguas dependen exclusivamente de estos valores. |
| `goalRules` | Mapa heredado de reglas nutricionales por inicio de vigencia. Se considera la última aplicable si la programación carece de `nutrition`. |
| `goalPlans` | Mapa por inicio de vigencia. Un plan completo reemplaza al anterior. Un objeto `changes` reemplaza únicamente las secciones presentes y requiere al menos una. |
| `dayOverrides` | Ajustes de clasificación `training` o `rest` por fecha. |
| `nutritionByDate` | Meta completa para una sola fecha. Sustituye el conjunto de valores de la programación para ese día. |
| `nutritionOverridesByDate` | Ajustes por fecha con al menos un campo nutricional. Un número fija ese campo. Un `null` recupera su valor programado, aunque exista una meta completa para esa fecha. Un campo ausente conserva la base efectiva. |
| `supplementScheduleByDate` | Lista de identificadores distintos del catálogo por fecha. La lista vacía desactiva la pauta ese día. La ausencia de la fecha conserva la programación. |

El plan completo contiene `dayType` (pauta de tipo de día o `null`), `nutrition` opcional (regla o `null` para desactivar metas) y `supplements` (mapa de identificador de suplemento a pauta). En `changes`, cambiar `supplements` reemplaza el mapa entero. Una pauta `general` usa `value`. Una pauta `weekly` usa `days` con claves opcionales `mon`, `tue`, `wed`, `thu`, `fri`, `sat`, `sun`. Sus valores son `training` o `rest` para el tipo de día y `true` para cada suplemento previsto. Una jornada omitida en una semana programada cuenta como descanso o como suplemento no programado, respectivamente.

## Suplementos, perfil y preferencias

- `supplements.catalog` contiene pares `id`, `name`. Los identificadores son únicos. Para comparar nombres, recortar espacios exteriores, normalizar Unicode a NFD, retirar diacríticos y pasar a minúsculas con la configuración `es-CL`. Rechazar nombres vacíos o duplicados tras esa normalización.
- `supplements.intakes` contiene `id` único entre las tomas, `supplementId`, `date` y `time`. Admitir varias tomas del mismo suplemento. Todas las tomas y pautas, incluidas las futuras e históricas, deben referenciar el catálogo.
- `currentWeightKg` contiene un número positivo o `null`. En `profile` son opcionales `name`, `heightCm` positiva, `objective` (`deficit`, `maintenance`, `surplus`) y `trainingType` (`Fuerza`, `Resistencia`, `Mixto`, `Otro`, `Sin entrenamiento`).
- `diaryPreferences` contiene booleanos opcionales. Por defecto `lockUsedFoods` está activo y `confirmMeals`, `mealTime`, `supplementTime`, `mealsExpanded` y `macroDecimals` están desactivados.
- Desde v21, `useNutrition`, `useDayType`, `trackSupplements`, `correctPast` y `planFuture` son booleanos opcionales en ese objeto. Véase [migración de preferencias](MIGRACIONES.md).
- v22 añade `showMealTime`, `showSupplementTime` y `showSaved` como booleanos opcionales en `diaryPreferences`. Las preferencias de sugerencia automática mantienen sus claves.
- `trackedNutrients` enumera claves del diccionario sin repetir. `nutrientLimits` admite límites opcionales `min` y `max` por nutriente en su unidad. Si ambos están presentes, el mínimo debe ser menor o igual al máximo. Los límites pueden sobrevivir al desactivar un indicador.
