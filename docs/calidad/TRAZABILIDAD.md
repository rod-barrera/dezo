# Matriz de trazabilidad

Cada identificador corresponde a un encabezado funcional permanente. La segunda columna abre la implementación principal. La tercera apunta al texto de una prueba, al paso de un guion de navegador o a un caso manual identificado con **CU**. Cada vínculo representa una comprobación concreta. Las condiciones restantes se detallan en el documento funcional y en [casos de uso](CASOS_DE_USO.md).

| Regla | Implementación | Verificación de referencia |
|---|---|---|
| [ENT-001](../funcionalidad/ENTRENAMIENTO.md) | [sessionOn](../../src/training.ts) | [ENT-001](../../tests/training.test.ts) |
| [ENT-002](../funcionalidad/ENTRENAMIENTO.md) | [previousSets](../../src/training.ts) | [ENT-002](../../tests/training.test.ts) |
| [ENT-003](../funcionalidad/ENTRENAMIENTO.md) | [trainingStreak](../../src/training.ts) | [ENT-003](../../tests/training.test.ts) |
| [ENT-004](../funcionalidad/ENTRENAMIENTO.md) | [trainingSchema](../../src/training.ts) | [ENT-004](../../tests/training.test.ts) |
| [DIA-001](../funcionalidad/DIARIO.md) | [refreshToday](../../src/App.tsx) | [visibilitychange](../../scripts/smoke.py) |
| [DIA-002](../funcionalidad/DIARIO.md) | [requireDiaryAccess](../../src/preferences.ts) | [los permisos de fechas](../../tests/preferences.test.ts) |
| [DIA-003](../funcionalidad/DIARIO.md) | [goalProgress](../../src/goalProgress.ts) | [las barras omiten](../../tests/meals.test.ts) |
| [DIA-004](../funcionalidad/DIARIO.md) | [changeDiaryDayType](../../src/diaryCorrection.ts) | [el tipo manual de un día pasado](../../tests/diaryCorrection.test.ts) |
| [DIA-005](../funcionalidad/DIARIO.md) | [reviewDiaryCorrection](../../src/diaryCorrection.ts) | [la revisión numera](../../tests/correcciones.test.ts) |
| [DIA-006](../funcionalidad/DIARIO.md) | [commitDiaryCorrection](../../src/diaryCorrection.ts) | [una revisión rechaza ediciones concurrentes](../../tests/diaryCorrection.test.ts) |
| [RAC-001](../funcionalidad/RACHAS.md) | [loggedDates](../../src/App.tsx) | [diary-streak-count](../../scripts/smoke.py) |
| [RAC-002](../funcionalidad/RACHAS.md) | [countLoggingStreak](../../src/calendar.ts) | [la racha solo cuenta](../../tests/calendar.test.ts) |
| [RAC-003](../funcionalidad/RACHAS.md) | [CalendarPicker](../../src/features/DiaryCalendar.tsx) | [ArrowLeft](../../scripts/visual.py) |
| [COM-001](../funcionalidad/COMIDAS.md) | [mealsForDate](../../src/meals.ts) | [el orden visible](../../tests/meals.test.ts) |
| [COM-002](../funcionalidad/COMIDAS.md) | [MealComposer](../../src/features/MealComposer.tsx) | [CU-02](CASOS_DE_USO.md) |
| [COM-003](../funcionalidad/COMIDAS.md) | [recentDiaryFoods](../../src/model.ts) | [los recientes toman](../../tests/model.test.ts) |
| [COM-004](../funcionalidad/COMIDAS.md) | [adjustPortion](../../src/meals.ts) | [un editor desactualizado](../../tests/meals.test.ts) |
| [COM-005](../funcionalidad/COMIDAS.md) | [CopyMeals](../../src/features/Diary.tsx) | [CU-03](CASOS_DE_USO.md) |
| [COM-007](../funcionalidad/COMIDAS.md) | [addDiaryMeals](../../src/meals.ts) | [confirmar una comida](../../tests/meals.test.ts) |
| [COM-006](../funcionalidad/COMIDAS.md) | [SavedMeals](../../src/features/SavedMeals.tsx) | [Usar comida](../../scripts/smoke.py) |
| [ALI-001](../funcionalidad/ALIMENTOS.md) | [FoodEditor](../../src/features/Foods.tsx) | [CU-01](CASOS_DE_USO.md) |
| [ALI-002](../funcionalidad/ALIMENTOS.md) | [searchableName](../../src/features/Foods.tsx) | [CU-01](CASOS_DE_USO.md) |
| [ALI-003](../funcionalidad/ALIMENTOS.md) | [selectableFoods](../../src/model.ts) | [una nueva versión entra](../../tests/model.test.ts) |
| [ALI-004](../funcionalidad/ALIMENTOS.md) | [updateFood](../../src/foodCatalog.ts) | [una edición abierta](../../tests/perfil.test.ts) |
| [ALI-005](../funcionalidad/ALIMENTOS.md) | [setArchived](../../src/features/Foods.tsx) | [CU-04](CASOS_DE_USO.md) |
| [SUP-001](../funcionalidad/SUPLEMENTOS.md) | [addSupplementToCatalog](../../src/supplements.ts) | [las tomas conservan](../../tests/model.test.ts) |
| [SUP-002](../funcionalidad/SUPLEMENTOS.md) | [addSupplementIntakes](../../src/supplements.ts) | [Registrar toma](../../scripts/smoke.py) |
| [SUP-003](../funcionalidad/SUPLEMENTOS.md) | [changeIntake](../../src/supplements.ts) | [comparar la hora](../../tests/intakes.test.ts) |
| [SUP-004](../funcionalidad/SUPLEMENTOS.md) | [supplementScheduleProgress](../../src/supplements.ts) | [S01](../../tests/fixtures/contratos.json) |
| [SUP-005](../funcionalidad/SUPLEMENTOS.md) | [withSupplementScheduleForDate](../../src/supplements.ts) | [la pauta corregida](../../tests/diaryCorrection.test.ts) |
| [PER-001](../funcionalidad/PERFIL.md) | [ProfileEditor](../../src/features/PersonalProfile.tsx) | [el perfil opcional](../../tests/model.test.ts) |
| [PER-002](../funcionalidad/PERFIL.md) | [ObjectiveEditor](../../src/features/ProfileMenu.tsx) | [el perfil conserva](../../tests/model.test.ts) |
| [PER-003](../funcionalidad/PERFIL.md) | [setDiaryPreference](../../src/features/Profile.tsx) | [las preferencias del Diario](../../tests/model.test.ts) |
| [PER-004](../funcionalidad/PERFIL.md) | [IndicatorEditor](../../src/features/Profile.tsx) | [los límites permanecen](../../tests/perfil.test.ts) |
| [PER-005](../funcionalidad/PERFIL.md) | [Respaldos](../../src/features/Profile.tsx) | [Exportar](../../scripts/smoke.py) |
| [PER-006](../funcionalidad/PERFIL.md) | [visibleGoals](../../src/preferences.ts) | [las opciones conservan](../../tests/preferences.test.ts) |
| [PER-007](../funcionalidad/PERFIL.md) | [mealHours](../../src/preferences.ts) | [horas independientes](../../tests/macroGoals.test.ts) |
| [MET-001](../funcionalidad/METAS.md) | [calculateGoal](../../src/macroGoals.ts) | [dos perfiles iguales](../../tests/model.test.ts) |
| [MET-002](../funcionalidad/METAS.md) | [setGoalPlan](../../src/model.ts) | [cada sección puede cambiar](../../tests/model.test.ts) |
| [MET-003](../funcionalidad/METAS.md) | [setDayTypeAdjustment](../../src/model.ts) | [un ajuste de Entreno](../../tests/model.test.ts) |
| [MET-004](../funcionalidad/METAS.md) | [setNutritionForDate](../../src/model.ts) | [las metas de un día](../../tests/model.test.ts) |
| [MET-005](../funcionalidad/METAS.md) | [goalStateForDate](../../src/model.ts) | [M01](../../tests/fixtures/contratos.json) |
| [MET-006](../funcionalidad/METAS.md) | [supplementScheduleSummary](../../src/features/GoalPlanning.tsx) | [una frecuencia semanal](../../tests/perfil.test.ts) |
| [MET-007](../funcionalidad/METAS.md) | [calculateGoal](../../src/macroGoals.ts) | [macros por peso](../../tests/macroGoals.test.ts) |
| [MET-008](../funcionalidad/METAS.md) | [recalculateWeight](../../src/macroGoals.ts) | [actualizar peso](../../tests/macroGoals.test.ts) |
| [RES-001](../funcionalidad/RESPALDOS.md) | [createBackup](../../src/backup.ts) | [conserva el archivo v18](../../tests/backup.test.ts) |
| [RES-002](../funcionalidad/RESPALDOS.md) | [migrateDiaryState](../../src/backup.ts) | [las versiones 1 a 22](../../tests/backup.test.ts) |
| [RES-003](../funcionalidad/RESPALDOS.md) | [readBackup](../../src/backup.ts) | [rechaza referencias rotas](../../tests/backup.test.ts) |
| [RES-004](../funcionalidad/RESPALDOS.md) | [backupPlanningSummary](../../src/backup.ts) | [el resumen de restauración](../../tests/backup.test.ts) |
| [RES-005](../funcionalidad/RESPALDOS.md) | [saveData](../../src/storage.ts) | [rollback](../../scripts/storage.py) |

La comprobación automática de vínculos detecta archivos ausentes, identificadores sin correspondencia y referencias a símbolos o textos eliminados. La revisión humana determina si el caso sigue cubriendo la intención. Al cambiar una regla, conservar el identificador y registrar el cambio en [el registro de cambios](../../CHANGELOG.md).
