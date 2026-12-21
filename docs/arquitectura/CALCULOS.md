# Cálculos de Alimentación

## Cálculo de metas

Los factores de planificación son 4 kcal por gramo de proteínas o carbohidratos y 9 kcal por gramo de grasa. El consumo registrado sigue usando las kcal de cada ficha. Resolver primero los g/kg a gramos con dos decimales. Restar el aporte de ambos macros conocidos a las kcal objetivo y dividir el saldo por el factor del macro restante. Redondear el resultado a centésimas. Un saldo cero es válido.

Ejemplo de control para [MET-007](../funcionalidad/METAS.md). A 75 kg y 2.000 kcal, 1,6 g/kg de proteína y 0,8 g/kg de grasa producen 120 y 60 g. Quedan (2.000 − 480 − 540) / 4 = 245 g de carbohidratos. Al recalcular con 80 kg se obtienen 128, 64 y 228 g. [Pruebas](../../tests/macroGoals.test.ts).

Esta guía describe las operaciones que debe reproducir otra implementación. Los datos de entrada son las fichas, las porciones, las fechas civiles y la configuración guardada. Se vuelven a calcular los resultados al cambiar esos datos. El [modelo de datos](MODELO_DE_DATOS.md) define las unidades y los campos.

## Aportes y subtotales

Para cada nutriente, el resultado incluye dos cifras. `totals` acumula el aporte conocido y `missing` cuenta las porciones sin dato. Ambos empiezan en cero.

1. Buscar la ficha por el identificador exacto `foodId` de la porción, incluso si esa ficha se archivó o hay una versión más nueva. La unidad de la porción debe coincidir con la base de la ficha, g o ml. La importación rechaza vínculos inválidos. Si llegan al cálculo, esa porción cuenta como faltante para todos los nutrientes.
2. Para cada campo ausente, incrementar su contador de faltantes. Si el valor declarado es cero, el aporte conocido es cero y el contador permanece igual.
3. Sumar `valor_por_100 × cantidad / 100` para cada valor conocido, conservando la unidad de salida propia del nutriente. La energía procede del campo de kcal de la ficha.
4. Redondear únicamente las sumas de proteínas, carbohidratos y grasas a dos decimales, con los empates hacia arriba. Las kcal y los demás nutrientes conservan el resultado de la suma hasta la presentación.

Para una comida se recorren sus porciones. Para la tarjeta futura se recorren todas las porciones de la fecha. Para Hoy y el pasado se recorren las porciones sin marca pendiente. Solo para Hoy calcular aparte las pendientes. En barras con meta positiva y consumo inferior a la meta, el tramo pendiente comienza en consumo/meta y termina en el menor entre 1 y (consumo + pendiente)/meta. Sumar subtotales previamente redondeados puede producir otra cifra.

**Ejemplo N01.** Con 150 g de un alimento de 85 kcal y 10 g de proteínas por 100 g, más 250 ml de otro de 52 kcal y 3,2 g por 100 ml, se obtienen 257,5 kcal y 23 g de proteínas. Si solo el primero declara fibra y declara 0, el resultado de fibra es 0 g conocidos con un dato faltante.

### Precisión de la operación

Usar aritmética decimal suficiente para representar los valores de entrada, incluidos exponentes de JSON. La web toma la representación decimal corta del número ya leído. Para reproducir el cálculo con enteros de precisión arbitraria, representar cada decimal por un entero y una escala de potencias de diez.

- Multiplicar los dos enteros y sumar sus escalas más 2 por la división entre 100.
- Para sumar, igualar ambas escalas a la mayor multiplicando el entero de menor escala por la potencia de diez correspondiente.
- Para llevar un macro de escala `s > 2` a centésimas, definir `d = 10^(s − 2)` y calcular `piso((entero + d / 2) / d)`. Todos los aportes válidos son no negativos.
- El respaldo conserva los números de origen. Los enteros de trabajo son temporales.

**Límites de redondeo.** Con 1,15 g por 100 g y 130 g consumidos, 1,495 se guarda en el resultado del cálculo como 1,50 g. En cambio, 1,0049999999999999994 queda en 1,00 g. Añadir una tolerancia fija haría fallar este segundo caso. Los vectores N02 y N05 comprueban ambos límites. N03 verifica que 50 kcal por 100 g y 29 g den exactamente 14,5 kcal.

### Entrada y presentación

- Los formularios aceptan coma o punto como separador decimal y recortan espacios exteriores. Los valores se interpretan sin separadores de miles. Una cantidad de porción debe ser positiva. Las entradas nuevas de macros admiten hasta dos decimales. Una cifra anterior más precisa puede conservarse si se deja intacta en el editor.
- La configuración regional es `es-CL`. El Diario muestra kcal enteras. Por defecto muestra macros en gramos enteros. Con `macroDecimals` muestra hasta una cifra decimal, omitiendo el cero final. Se aplica el redondeo de presentación al resultado calculado, con los empates hacia arriba.
- Así, 14,5 kcal se ven como 15 kcal. Con decimales activos, 12,54 g se ven como 12,5 g, 12,55 g como 12,6 g y 100,0 g como 100 g. Las etiquetas redondeadas nunca se vuelven a utilizar como entrada.

## Meta efectiva de una fecha

La programación se aplica desde su fecha inicial inclusive. Para consultar una fecha `D`, resolver estas capas en orden.

| Paso | Operación |
|---|---|
| 1. Plan | Ordenar las claves de `goalPlans` menores o iguales a `D` de la más antigua a la más reciente. Un plan completo sustituye al anterior. Cada bloque `changes` sustituye solo las secciones presentes, sin mezclar sus campos internos. Si empieza con un cambio parcial, partir de tipo sin programar y pauta de suplementos vacía. |
| 2. Regla nutricional | Si el plan omite `nutrition`, consultar la última `goalRules` vigente. Si especifica `null`, se desactiva la meta programada. En modo `daily` rige la meta única. En modo `by-day` se usa el tipo definido a continuación. |
| 3. Tipo | Primero resolver `dayOverrides[D]`, después una asignación manual heredada de `dailyGoals[D]`, después el calendario. El modo general usa su valor. En modo semanal se consulta la clave de lunes a domingo y un día omitido indica Descanso. Sin programación ni asignación aplicable, el modo por tipo de día queda sin objetivo. |
| 4. Meta puntual | Si hay `nutritionByDate[D]`, sustituye todo el conjunto de valores programados para ese día. Los macros omitidos en esa meta quedan sin objetivo. Se mantiene el tipo de la meta programada si existe. |
| 5. Ajustes por campo | Aplicar por separado las claves de `nutritionOverridesByDate[D]` según la tabla siguiente. La meta final puede contener solo macros. Si queda vacía, el resultado es ausencia de meta. |

| Valor de cada ajuste | Efecto |
|---|---|
| Clave ausente | Conservar el resultado del paso 4, o la pauta si falta la meta puntual |
| Número | Usar esa cifra. Un cero explícito es válido para macros |
| `null` | Recuperar el campo programado del paso 3, incluso cuando existe una meta puntual. Si falta en la pauta, quitar ese objetivo |

**Ejemplo M01.** El martes 29 de febrero de 2028 sería Descanso. Un ajuste lo convierte en Entreno con 2.100 kcal y 110 g de proteínas. La meta puntual fija 2.250 kcal, 120 g de proteínas y 45 g de grasas. Al ajustar proteínas a `null` y grasas a `0`, quedan **2.250 kcal, 110 g de proteínas y 0 g de grasas**. El miércoles vuelve a aplicarse la pauta.

**Compatibilidad.** Sin plan, una asignación antigua puede definir el tipo y sus propios valores. Si hay regla por tipo, se usan sus valores para el tipo asignado. Si solo se programaron suplementos, una asignación manual sigue vigente. Al reclasificar un día antiguo sin regla nutricional y con meta manual propia, se usa la alternativa de `goalPresets` si existe y se conservan las cifras originales si falta. Volver al tipo original recupera sus valores. Las pruebas de [correcciones](../../tests/correcciones.test.ts) cubren esta operación.

## Barras de progreso

Aplicar la misma función a cada uno de los cuatro indicadores, usando la suma calculada antes del redondeo visual. Con objetivo ausente o cero se omite la barra. El cero explícito sigue apareciendo como objetivo numérico.

Sea `r = consumo / objetivo` para un objetivo positivo.

- Con `r ≤ 1`, la fracción verde es `r` y el resto es gris.
- Con `r > 1`, llenar toda la barra. Desde la derecha, colorear la fracción `mínimo(1, r − 1)` en ámbar hasta el 10 % de exceso inclusive y en rojo por encima. El resto permanece verde.
- Con el doble del objetivo o más, el rojo ocupa toda la barra. El valor textual siempre muestra el consumo real.

Los [casos de límite](../../tests/meals.test.ts) verifican [la proporción](../../src/goalProgress.ts) y el [componente del Diario](../../src/features/DayGoals.tsx) aplica los colores.

## Fechas, selección de versiones y suplementos

- **Calendario.** Obtener Hoy de la zona local. Operar sobre fechas civiles gregorianas `AAAA-MM-DD` al sumar días, aunque la duración local del día cambie. El lunes inicia la semana de siete días que contiene Hoy. Para la racha, reunir fechas distintas con alguna porción registrada. Empezar en Hoy si aparece en ese conjunto, en caso contrario empezar en Ayer. Retroceder mientras cada fecha esté en el conjunto. Los registros futuros carecen de efecto.
- **Fichas.** Agrupar por `familyId` o, en su ausencia, por `id`. Mantener el orden de aparición de las familias. La última ficha de cada familia determina si está activa. En cada familia activa, para el selector de una fecha, elegir la última ficha publicada en el orden almacenado cuya vigencia ya empezó o carece de fecha. En un empate prevalece la última. Cada porción existente conserva su versión.
- **Suplementos.** Si existe `supplementScheduleByDate[D]`, esa lista sustituye la pauta completa, incluso si está vacía. En otro caso consultar la frecuencia de cada suplemento. Formar el conjunto de identificadores tomados en la fecha. Los pendientes son los previstos que faltan en ese conjunto, en orden de catálogo. El progreso es `(previstos − pendientes) / previstos`. Solo se muestra si hay previstos. Dos tomas del mismo suplemento cubren un único elemento.

## Cómo ejecutar los casos en otro lenguaje

El [archivo JSON de contratos](../../tests/fixtures/contratos.json) tiene versión propia, independiente de la versión de los respaldos. Cada caso contiene un identificador único, `input` y `expected`. El [ejecutor de referencia](../../tests/contratos.test.ts) se puede ejecutar desde la raíz del repositorio.

```sh
node --experimental-strip-types --test tests/contratos.test.ts
```

Para adaptar los casos a otra plataforma, leer el archivo UTF-8, comprobar `version = 1`, recorrer todos los grupos e informar cualquier discrepancia con su identificador. Los fragmentos `input.data` se superponen al estado inicial de la app con colecciones vacías y ambos tipos de meta sin configurar.

| Grupo | Salida a comparar |
|---|---|
| `nutrition` · N01–N05 | Solo las claves indicadas de `totals` y `missing`. Además, invertir las porciones debe producir el mismo resultado completo |
| `goals` · M01–M03 | Una meta por fecha en orden de entrada, con `preset` y `targets`, o `null` si falta |
| `calendar` · F01–F02 | Longitud de racha y las siete fechas de la semana |
| `versions` · V01 | Lista ordenada de identificadores elegibles para cada fecha |
| `supplements` · S01 | Cantidad prevista e identificadores pendientes para cada fecha |

Mantener la distinción entre números, campos ausentes y `null`. Comparar los valores numéricos antes de darles formato local. La referencia web está en [el modelo](../../src/model.ts), [el calendario](../../src/calendar.ts) y [los suplementos](../../src/supplements.ts).
