# Migraciones del archivo y la base local

El importador de [backup.ts](../../src/backup.ts) elige un lector a partir del número de versión del archivo. Normaliza el contenido en memoria y devuelve un objeto v22 con el instante de exportación original. El usuario confirma el reemplazo antes de escribir. Cada exportación nueva usa la fecha de esa exportación.

Los formatos admitidos se describen según el lector actual. Esta tabla indica los datos que admite cada versión, incluso si el escritor de su época solo generaba un subconjunto.

| Versión del archivo | Contenido admitido y conversión |
|---|---|
| 1 | Estructura básica del catálogo, Diario, plantillas, metas originales, peso e indicadores. Añadir `unit: "g"` a las fichas. Convertir `grams` en `quantity` y `unit: "g"` en cada entrada de comida y plantilla. |
| 2 | Fichas y entradas con unidad explícita `g` o `ml` y porciones con `quantity`. |
| 3 | Admite `goalRules` por vigencia. |
| 4 | Admite `supplements` con catálogo y tomas. |
| 5 | Admite `dayOverrides` y versiones completas en `goalPlans`. |
| 6 | Admite también cambios parciales por sección en `goalPlans`. |
| 7 | Admite `profile` con nombre y estatura. |
| 8 | Admite `diaryPreferences` con horas automáticas y comidas desplegadas. |
| 9 | Admite `nutritionByDate` con metas completas puntuales. |
| 10 | Conserva el formato de v9 tras retirar registros de revisiones antiguas. |
| 11 | Añade versiones y correcciones de fichas, así como `lockUsedFoods`. Retira `lockPastNutrition` y `unlockedNutritionDate` de las preferencias tras validarlas. |
| 12 | Mantiene las versiones de fichas y las preferencias vigentes. Los campos de desbloqueo anteriores quedan fuera del contrato. |
| 13–15 | Transforma `caloriesByDate` en `nutritionOverridesByDate` con un campo `calories` por fecha. Acepta también el mapa nuevo si el antiguo está ausente. |
| 16 | Admite directamente ajustes puntuales de calorías y macros en `nutritionOverridesByDate`. |
| 17 | Añade `supplementScheduleByDate` para ajustar la pauta de suplementos por fecha. |
| 18 | Añade `profile.objective`, `profile.trainingType` y `diaryPreferences.macroDecimals`. Ver [esquema de intercambio](../reconstruccion/respaldo-v18.schema.json). |
| 19 | Incluye `diaryPreferences.confirmMeals` y `meals[].pending` opcionales. Las versiones previas mantienen el registro directo. La versión 4 de IndexedDB conserva su estructura. Los clientes anteriores no leen los campos nuevos. Ver [contrato v19](../reconstruccion/respaldo-v19.schema.json). |
| 20 | Añade el objeto opcional de Entrenamiento. Ausente en versiones anteriores. IndexedDB conserva el almacén y la versión 4. [Contrato v20](../reconstruccion/respaldo-v20.schema.json). |
| 21 | Añade cinco booleanos opcionales en `diaryPreferences`. Se conserva IndexedDB v4. [Contrato v21](../reconstruccion/respaldo-v21.schema.json). |
| 22 | [Fórmulas y visibilidad](../reconstruccion/respaldo-v22.schema.json). Las metas anteriores se interpretan como gramos fijos. Se conserva IndexedDB v4. |

## Reglas de conservación

- En v10–15 el lector elimina `diaryCorrections` y `dayTypeHistory`. Mantener las asignaciones y los registros finales ya guardados por fecha. Reproducir los cambios narrados en un registro antiguo podría aplicar una modificación por segunda vez.
- Retener las correcciones de fichas en `foods[].corrections`. Conservar los identificadores y el orden de las fichas, comidas, porciones, plantillas y tomas. No recalcular metas de fechas anteriores a partir del perfil actual.
- Si coexisten `caloriesByDate` y `nutritionOverridesByDate`, rechazar el archivo ambiguo. Rechazar también fechas imposibles, cantidades inválidas, versiones desconocidas y relaciones rotas. Consultar las [invariantes del modelo](MODELO_DE_DATOS.md).
- Mantener la distinción entre campo ausente, valor explícito `null`, cero y lista vacía al convertir entre lenguajes.

## Actualización local a IndexedDB 4

El navegador entrega el número de versión de la base, independiente de la versión de respaldo. Al crear una base se abre el almacén `state`. Al actualizar una base existente, leer `current` dentro de la transacción de actualización. Si la clave no existe, dejarla ausente. Si existe, retirar los campos antiguos de revisión, convertir los ajustes de kcal y validar el estado resultante con el lector local. Este reconoce la estructura actual, las preferencias retiradas de v11 y el formato original en gramos.

Un resultado inválido cancela toda la actualización, incluido el avance del número de versión. Una apertura normal de la base ya actualizada valida los datos sin ejecutar de nuevo la actualización. Ver [pruebas de persistencia](PERSISTENCIA.md).

## Muestras de conformidad

| Entrada sintética | Resultado comprobable |
|---|---|
| [v01.json](../../tests/fixtures/backups/v01.json) | La comida mantiene 37,5 g y la plantilla 50 g, ambas vinculadas a `f1`. |
| [v13.json](../../tests/fixtures/backups/v13.json) | El 12 de diciembre de 2026 conserva Descanso, 1.850 kcal y 120 g de proteína. El registro de bebida continúa en 250 ml. |
| [v20.json](../../tests/fixtures/backups/v20.json) | Conserva ambos diarios, la semana y dos sesiones cerradas. |
| [v21.json](../../tests/fixtures/backups/v21.json) | Conserva interruptores explícitos junto con ambos diarios. |
| [v22.json](../../tests/fixtures/backups/v22.json) | Verifica la referencia de 75 kg, los tres modos de cálculo y la visibilidad de Guardadas y horas. |
| [v19.json](../../tests/fixtures/backups/v19.json) | Se conserva la cena pendiente y la preferencia activa. |
| [v18.json](../../tests/fixtures/backups/v18.json) | La comida conserva la versión en gramos y la plantilla la versión en mililitros. El 17 de diciembre de 2026 mantiene 1.850 kcal, 120 g de proteína, 0 g de grasa y pauta vacía con una toma registrada. |

Las [pruebas de respaldo](../../tests/backup.test.ts) cubren las 22 versiones con un estado mínimo y muestras completas. Las [pruebas de correcciones históricas](../../tests/diaryCorrection.test.ts) comprueban v10–15. Las [pruebas del modelo](../../tests/model.test.ts) amplían la cobertura de unidades, perfiles y vínculos. Para añadir una versión, conservar los lectores anteriores, definir qué ocurre con cada campo retirado, añadir una muestra y comprobar que importar, exportar y volver a importar mantiene el estado normalizado.

## Preferencias ausentes

Sin `showSaved`, mostrar la pestaña. Sin `showMealTime`, activar si hay hora en una comida o plantilla o está activa la sugerencia automática. Sin `showSupplementTime`, activar si hay hora en una toma o está activa su sugerencia. Respetar siempre valores explícitos, incluido falso.

Respetar siempre un booleano explícito. Sin valor, `correctPast` empieza apagado. Si existen comidas o tomas posteriores a la fecha local, activar `planFuture` al leer la instalación o importar. Sin datos futuros queda apagado. Inferir `trackSupplements` del catálogo y `useNutrition` de metas, planes nutricionales y ajustes existentes. Inferir `useDayType` de la pauta o asignación de la fecha. [Reglas ejecutables](../../src/preferences.ts).
