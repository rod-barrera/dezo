# Metas de Alimentación

Una **programación habitual** se aplica desde una fecha a las siguientes. Un **ajuste por fecha** modifica solo el día elegido. Perfil configura estas dos capas por separado. Las fechas pasadas se corrigen desde el [Diario](DIARIO.md).

### MET-001 Modos y validación

En **Perfil → Calorías y macros**, activar **Usar metas nutricionales** y elegir la vigencia y el modo.

| Modo | Datos que pide Perfil | Efecto habitual en el Diario |
| --- | --- | --- |
| Meta única | Un conjunto de metas | Cada día muestra los valores sin etiqueta adicional. |
| Metas por tipo de día | Un conjunto para Entreno y otro para Descanso | Cada fecha toma el conjunto correspondiente a su tipo. Una fecha sin tipo queda sin meta habitual. |
| Desactivado | Ningún conjunto | Se muestra el consumo y se conservan ocultos los ajustes. |

Cada conjunto exige kcal mayores que cero. Proteínas, carbohidratos y grasas se expresan en gramos, admiten cero y son opcionales por separado. Se acepta coma o punto decimal. Los macros nuevos o modificados admiten hasta dos decimales. Preservar un valor heredado con más precisión si se dejó intacto. Un macro vacío queda ausente y se muestra como una raya en la tabla de Perfil. El cero explícito se conserva y solo los objetivos positivos generan barras.

La tabla muestra los valores de la fecha elegida. El lápiz de cada columna abre sus cuatro campos. Una pareja nueva se guarda en conjunto al completar ambas columnas. La primera queda como borrador hasta completar la segunda. Cerrar, cambiar fecha o modo descarta ese borrador. Una vez configurada la pareja, guardar una columna mantiene los valores de la otra.

### MET-002 Vigencias y próximas programaciones

**Vigente desde** admite Hoy y cualquier fecha futura, incluida la fecha elegida. Las tres secciones con vigencia independiente son nutrición, tipo de día y suplementos.

- Al guardar dos secciones con la misma fecha se combinan sus cambios. Guardar de nuevo una sección para esa fecha reemplaza su valor. Las demás secciones y las fechas posteriores se conservan.
- Al consultar una fecha, aplicar en orden ascendente las vigencias hasta ese día inclusive. Una programación completa sustituye a la anterior. Una modificación parcial sustituye únicamente las secciones presentes, cada una como bloque.
- **Próximas programaciones** lista las vigencias futuras de `goalPlans` en orden cronológico y permite editar las secciones aplicables. Una vigencia futura de metas por tipo de día habilita también el acceso a su pauta de Entreno y Descanso. La vista principal de Perfil sigue mostrando lo vigente en Hoy.
- Al editar una programación y elegir otra fecha de inicio, el guardado escribe en la fecha elegida. La vigencia original se mantiene.

Por ejemplo, guardar una meta de 2.100 kcal desde el lunes y cambiar solo la pauta de suplementos el miércoles mantiene esas 2.100 kcal el miércoles. Una meta programada para el viernes sigue entrando en vigor el viernes.

### MET-003 Entreno y Descanso

La fila **Entreno y Descanso** permanece visible y se habilita con metas por tipo de día. Su interruptor permite conservar la semana guardada al dejar de usarla. Al guardar se comprueba otra vez el modo vigente en esa fecha.

| Pauta | Resultado |
| --- | --- |
| Semanal | De lunes a domingo, los días marcados son Entreno y los demás Descanso. |
| Semanal sin días marcados | Descanso toda la semana. |
| Semanal con siete días marcados | Entreno todos los días. |
| Sin programación | Falta una asignación habitual. La fecha admite un ajuste individual. |

Una pauta antigua uniforme se interpreta como siete días del mismo tipo. Pasar a Meta única o Sin meta deja la pauta semanal inactiva. Si se vuelve a metas por tipo de día, se recupera la última pauta que siga vigente.

### MET-004 Ajustes de un día

| Ruta en Perfil | Fechas permitidas | Resultado |
| --- | --- | --- |
| Calorías y macros → Ajustar un día | Solo hoy o Solo mañana | Un conjunto completo de kcal y macros para esa fecha, incluso con Sin meta. |
| Entreno y Descanso → Ajustar un día | Desde Hoy, con la meta correspondiente disponible | Asignación puntual de Entreno o Descanso, incluso sin pauta semanal. |

La lista nutricional muestra las metas puntuales de Hoy y Mañana. Al alternar entre ambas fechas, el editor mantiene sus borradores por separado. **Quitar meta del día** retira el conjunto puntual. El editor de tipo de día muestra el patrón habitual y el ajuste actual. **Quitar ajuste** recupera el patrón. Se listan los ajustes de tipo desde Hoy que correspondan a fechas con metas por tipo de día.

Cambiar el tipo conserva las kcal y macros específicos ya fijados para esa fecha. La alternancia con un toque en el Diario y las excepciones para fechas antiguas se detallan en [DIA-004](DIARIO.md).

### MET-005 Resolución por fecha

Para reproducir el cálculo de una fecha civil en otra implementación, distinguir estas capas en el orden indicado.

1. **Regla nutricional.** Obtener el plan vigente según MET-002. Si falta `nutrition`, consultar la última regla heredada `goalRules` vigente en la fecha. Un `nutrition` explícitamente nulo indica Sin meta. Una regla única utiliza sus propios valores.
2. **Tipo de día.** Para una regla por tipo, dar prioridad al ajuste `dayOverrides`, luego a una asignación manual heredada de `dailyGoals` y después a la pauta. Una pauta semanal incompleta trata los días ausentes como Descanso. Sin pauta ni ajuste aplicable, una programación moderna por tipo queda sin meta habitual.
3. **Conjunto puntual.** Cuando existe `nutritionByDate`, sustituir todos los valores habituales por ese conjunto. Un macro omitido queda sin objetivo. Conservar el tipo si existe. Si falta, tratar el conjunto como una meta de ese día.
4. **Correcciones individuales.** Aplicar `nutritionOverridesByDate` campo por campo. Una clave ausente deja intacto el paso anterior. Un número fija ese valor. Un `null` recupera el valor habitual, incluso si hay conjunto puntual, o deja el campo sin objetivo si faltaba en la programación. Si no quedan campos, la fecha carece de meta.

Los respaldos antiguos pueden contener valores propios por fecha y metas predefinidas en `goalPresets`. Cuando faltan las reglas modernas, conservar la asignación y los valores históricos aplicables. Al alternar una asignación manual antigua, usar los valores del otro tipo si existen y conservar los originales cuando falte alternativa. Al regresar al tipo original se recuperan sus valores. Las [pruebas de correcciones](../../tests/correcciones.test.ts) cubren esta compatibilidad.

En el [ejemplo de respaldo v18](../../tests/fixtures/backups/v18.json), el 17 de diciembre de 2026 se ajustó a Descanso, con 1.800 kcal y 120 g de proteína habituales. El conjunto puntual fija 1.825 kcal y 130 g. Las correcciones de esa fecha fijan 1.850 kcal, devuelven proteína a la pauta y fijan grasa en cero. El resultado es **1.850 kcal, 120 g de proteína, 0 g de grasa y carbohidratos sin objetivo**.

### MET-006 Pauta de suplementos

La fila **Suplementos** está disponible en todos los modos nutricionales. Activar el seguimiento permite añadir y programar en un solo paso. Ver [Suplementos](SUPLEMENTOS.md).

El resumen de Perfil cuenta los suplementos con al menos un día programado por semana, aunque hoy descansen. Una pauta semanal vacía figura como **Sin programación** y aporta cero al contador. Una pauta con los siete días marcados se resume como **Todos los días**. El progreso de una fecha depende de sus suplementos previstos y sus tomas según [SUP-004](SUPLEMENTOS.md).

### MET-007 Gramos, g/kg y Restante

Cada campo integra el selector de unidad a la derecha. Tocar el valor permite escribir directamente. Las tres modalidades están disponibles por separado para proteínas, carbohidratos y grasas.

- **Gramos** es la opción inicial. Acepta un valor fijo, incluido cero. Vacío permite omitir ese objetivo.
- **g/kg** multiplica un coeficiente elegido por el usuario por el peso de referencia. Si falta el peso, se solicita completarlo desde Perfil. Se muestra la equivalencia en gramos. Al cambiar de gramos a g/kg se pide el coeficiente para evitar interpretar una cantidad de gramos como un multiplicador.
- **Restante** exige kcal positivas y los otros dos macros completos. Se puede asignar a un único macro. Sin kcal positivas se deshabilita. Para transferirlo a otro macro debe existir un resultado válido. El diálogo indica qué cantidad quedará fija en gramos y qué macro recibirá el cálculo. Cancelar o cerrar conserva el borrador. Cambiar aplica ambos ajustes juntos al borrador y guardar confirma la meta. La equivalencia se recalcula en vivo. El exceso de calorías genera una advertencia y bloquea el cálculo de un restante negativo. Sin restante se puede guardar tras la advertencia.

Aplicar en Meta única, ambas columnas, Solo hoy y Solo mañana. Una corrección pasada parte de los gramos históricos y guarda exclusivamente el resultado por campo después de la revisión. Dejar en blanco o pulsar Usar habitual mantiene la lógica de restablecimiento. [Cálculos](../arquitectura/CALCULOS.md).

### MET-008 Cambios de peso

Al guardar un peso distinto en Perfil con metas afectadas, ofrecer conservar las metas o recalcular. Si se conserva, cada meta sigue usando el peso con que se guardó. Si se acepta, actualizar la programación vigente desde Hoy, las siguientes vigencias nutricionales y los objetivos puntuales desde Hoy en una única operación. Conservar la otra columna si es fija, los días anteriores y las secciones independientes. Si algún restante resultaría negativo, permitir guardar el perfil sin recalcular. Quitar el peso conserva las metas guardadas.

## Verificación

- [Programación y editores de Perfil](../../src/features/GoalPlanning.tsx), [resolución de metas](../../src/model.ts), [edición por campo](../../src/features/DiaryCorrectionDialogs.tsx) y [cambios de tipo](../../src/diaryCorrection.ts).
- [Pruebas de vigencias y ajustes](../../tests/model.test.ts), [excepciones del Diario](../../tests/diaryCorrection.test.ts), [pauta semanal vacía](../../tests/perfil.test.ts) y [restauración](../../tests/backup.test.ts).
- Los [casos portables](../../tests/fixtures/contratos.json) incluyen M01 a M03 para las metas y S01 para el progreso de suplementos.
