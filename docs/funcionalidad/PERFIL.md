# Perfil

Perfil reúne los datos personales, las metas y la configuración de Alimentación. El Diario funciona con todos los datos personales en blanco. Las preferencias se aplican a esta instalación y viajan en el respaldo.

### PER-001 Datos personales

La tarjeta abre **Configurar perfil** cuando faltan los tres campos y **Editar perfil** si existe cualquiera de ellos. Muestra la inicial del nombre en mayúscula o un icono de persona. Debajo aparecen el peso y la estatura disponibles, separados por un punto medio si hay ambos.

| Campo opcional | Clave de respaldo | Validación al guardar | Al quitar el valor |
| --- | --- | --- | --- |
| Nombre o apodo | `profile.name` | Recortar espacios exteriores | Omitir la clave |
| Peso actual en kg | `currentWeightKg` | Número mayor que cero | Guardar `null` |
| Estatura en cm | `profile.heightCm` | Número mayor que cero | Omitir la clave |


Peso y estatura aceptan coma o punto decimal. Un valor inválido impide guardar todo el formulario. **Guardar perfil** actualiza únicamente los campos modificados desde la apertura y preserva el objetivo nutricional. Si desaparece la última propiedad de `profile`, se omite el objeto. El peso es un valor actual independiente de ese objeto.

### PER-002 Objetivo nutricional

**Metas → Objetivo nutricional** permite guardar una sola opción. Déficit, Mantenimiento y Volumen corresponden a `deficit`, `maintenance` y `surplus` en `profile.objective`. **Sin definir** elimina la propiedad y es la opción inicial. Elegir un objetivo por sí solo deja la tarjeta personal en **Configurar**.

Estos datos son descriptivos. La programación de kcal, macros y días de entrenamiento se configura manualmente en [Metas](METAS.md). Cambiar el peso, el objetivo o el tipo de entrenamiento conserva esa programación.

### PER-003 Preferencias del Diario

Cada interruptor guarda su cambio en `diaryPreferences` de inmediato. Si falta la propiedad o el objeto, aplicar el valor inicial de la tabla.

| Interruptor | Clave | Inicial | Alcance |
| --- | --- | --- | --- |
| Permitir corregir días anteriores | `correctPast` | Desactivado | Habilita el candado interactivo y la revisión de una fecha por vez. |
| Planificar días futuros | `planFuture` | Desactivado | Habilita todas las fechas desde mañana, incluidas copias y plantillas. |
| Confirmar consumo de comidas | `confirmMeals` | Desactivado | [Planificar y confirmar](COMIDAS.md) desde el Diario. |
| Comidas desplegadas por defecto | `mealsExpanded` | Desactivado | Estado inicial de cada tarjeta. El usuario puede plegarla o desplegarla de forma independiente. |
| Mostrar decimales en macros | `macroDecimals` | Desactivado | Los resúmenes muestran gramos enteros o hasta un decimal sin cero final. Los datos guardados y los cálculos mantienen su precisión. |
| Mostrar Guardadas en la navegación | `showSaved` | Activado | Mantener todas las plantillas al ocultar la pestaña. |
| Registrar hora de las comidas | `showMealTime` | Desactivado | Diario, formulario, copias y plantillas. |
| Registrar hora de los suplementos | `showSupplementTime` | Desactivado | Registro individual, múltiple y tomas. |
| Usar hora actual automáticamente (comidas) | `mealTime` | Desactivado | Sugiere la hora local en una nueva comida de Hoy o al usar una plantilla de Hoy sin hora propia. |
| Usar hora actual automáticamente (suplementos) | `supplementTime` | Desactivado | Sugiere la hora local en una nueva toma de Hoy, individual o múltiple. |
| Bloquear fichas usadas en días anteriores | `lockUsedFoods` | Activado | Protege la edición directa de la ficha vigente si se usó antes de Hoy. Véase [ALI-004](ALIMENTOS.md). |

La hora sugerida se puede cambiar o quitar. Una fecha futura y una fecha pasada desbloqueada abren los registros nuevos sin hora sugerida. El bloqueo de las fichas y el candado de las fechas pasadas son controles independientes. Los cambios de una fecha pasada se revisan en el [Diario](DIARIO.md).

### PER-004 Indicadores y límites

La lista ofrece los nutrientes de la [ficha](ALIMENTOS.md) salvo calorías, proteínas, carbohidratos y grasas totales. Una instalación nueva trae seleccionados fibra, sodio, azúcares y grasas saturadas. Una lista `trackedNutrients` vacía guardada indica que el usuario desactivó todos.

- Activar o desactivar un indicador actualiza la selección sin duplicar su clave. Desactivarlo oculta el editor y conserva sus límites en `nutrientLimits`.
- Con el indicador activo se puede introducir un mínimo, un máximo o ambos, en la unidad de ese nutriente. Se acepta cero. Si hay dos límites, el mínimo debe ser menor o igual al máximo.
- Guardar ambos campos vacíos retira los límites de ese nutriente. Cancelar conserva los valores anteriores.

Por ejemplo, con sodio de 0 a 1.200 mg, desactivar y volver a activar el indicador recupera el intervalo. Actualmente Perfil conserva estos valores para consulta y configuración. El Diario muestra las barras de kcal y macros y carece de alertas para estos indicadores.

### PER-005 Organización y respaldos

Debajo de la tarjeta personal, **Metas** muestra primero Objetivo nutricional y Calorías y macros. Sigue Entreno y Descanso con su requisito visible, luego Suplementos y, si hay vigencias futuras visibles, Próximas programaciones. **Configuración** agrupa Preferencias del Diario, Indicadores nutricionales y Respaldos.

Cada fila abre un cuadro. [Respaldos](RESPALDOS.md) permite exportar el estado guardado o seleccionar un archivo y revisar su contenido antes de reemplazar los datos locales.

### PER-006 Funciones opcionales

Las tres filas de Metas están visibles en una instalación nueva y las funciones comienzan apagadas. Cada cambio se guarda de inmediato. Desactivar conserva catálogos, pautas, excepciones y registros.

- **Usar metas nutricionales** (`useNutrition`) muestra los objetivos, sus barras y los ajustes de la fecha. El consumo sigue disponible al apagarlo.
- **Usar Entreno y Descanso** (`useDayType`) requiere metas por tipo de día. Con otro modo la fila queda bloqueada y explica el requisito. Sin tipo asignado se puede registrar igual.
- **Usar suplementos** (`trackSupplements`) habilita catálogo, programación, hora automática y sección del Diario. Funciona independientemente de las metas.
- [Migración](../arquitectura/MIGRACIONES.md) describe cómo interpretar preferencias ausentes. Las opciones de edición y confirmación son independientes de las metas y del tipo de entrenamiento.

### PER-007 Visibilidad y horas

Agrupar Visualización, Registro de comidas, Registro de suplementos, Planificación y edición y Protección. Conservar siempre el resumen de macros global y por comida, la racha y las barras para objetivos positivos. El registro de suplementos aparece al activar Suplementos.

Cada interruptor de hora descubre su propia opción automática. Al desactivar el principal se ocultan los controles y se suspende la sugerencia. Los valores anteriores y la preferencia automática se recuperan al reactivar. Una nueva copia o uso de plantilla con la hora oculta empieza sin hora. Una edición conserva el dato previo. Sin preferencia guardada, detectar uso anterior según [migraciones](../arquitectura/MIGRACIONES.md).

## Verificación

- [Datos personales](../../src/features/PersonalProfile.tsx), [objetivo](../../src/features/ProfileMenu.tsx), [configuración](../../src/features/Profile.tsx) y [estado inicial](../../src/model.ts).
- [Pruebas de conservación del perfil, preferencias y hora](../../tests/model.test.ts), [límites](../../tests/perfil.test.ts) y [recorrido de restauración](../../scripts/smoke.py).
- Comprobación manual en una instalación vacía. Elegir Volumen, añadir después 72,4 kg y guardar. Retirar el peso, exportar y comprobar que `currentWeightKg` queda en `null`, el objetivo sigue en `surplus` y el Diario continúa sin meta.
