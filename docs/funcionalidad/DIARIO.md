# Diario de Alimentación

El Diario abre en la fecha local de hoy. Presenta fecha, [semana y racha](RACHAS.md), totales nutricionales, [suplementos](SUPLEMENTOS.md) y [comidas del día](COMIDAS.md). Una fecha seleccionada puede ser distinta de la fecha de hoy.

### DIA-001 Fecha local y navegación

Se guarda una fecha civil `AAAA-MM-DD`. La zona del dispositivo determina el día actual. A medianoche y al cambiar la visibilidad de la app se vuelve a calcular Hoy. La fecha que se estaba consultando permanece seleccionada. El encabezado usa **Ayer**, **Hoy** y **Mañana** para esas tres fechas. En las demás muestra **DD/MM** con ceros y sin año.

- Deslizar a la derecha retrocede un día y a la izquierda avanza uno. Funciona sobre controles y zonas vacías del Diario. Se excluyen el ratón, los campos de entrada y los diálogos abiertos.
- El gesto debe ser predominantemente horizontal. La web usa una distancia horizontal de al menos 1,5 veces la vertical. Desde 9 px reconoce el gesto y evita ejecutar el toque. A partir de 58 px al soltar cambia de día. Un gesto horizontal más corto vuelve al origen. La preferencia de movimiento reducido evita el desplazamiento animado.
- La tira semanal abre el calendario. El logotipo de Dezo también permite regresar a Hoy. Si ya se está en Hoy, lleva al inicio de la página.

### DIA-002 Permisos de edición por fecha

| Fecha visible | Comidas, tomas y tipo de día | Metas de esa fecha en el Diario |
|---|---|---|
| Hoy | Guardado directo | Se programan desde Perfil |
| Ayer o anterior, con candado cerrado | Consulta | Consulta |
| Ayer o anterior, con candado abierto | Borrador de una sola fecha | Calorías y macros, Suplementos |
| Mañana y cualquier fecha posterior | Consulta salvo si se activa Planificar días futuros | Se programan desde Perfil |

En cualquier fecha se pueden consultar comidas y copiar las que tengan alimentos hacia Hoy o una fecha futura habilitada. Los formularios de registro directo vuelven a comprobar la fecha al guardar. Por ejemplo, al pasar la medianoche, el día anterior requiere desbloqueo. El permiso de edición del Diario es independiente del bloqueo de las fichas del catálogo.

### DIA-003 Consumo, metas y barras

Calcular el total del día a partir de las porciones consumidas de esa fecha, antes del redondeo de presentación. Las calorías se muestran en enteros y los macros siguen la preferencia de decimales. Los tres macros ajustan su tamaño de letra en conjunto. Cada unidad aparece una vez al final, por ejemplo **97,5 / 100 g**.

| Meta y consumo | Presentación |
|---|---|
| Meta ausente | Consumo y unidad |
| Meta explícita de 0 g | Consumo y objetivo de 0 g, sin barra |
| 80 de 100 | 80 % verde y 20 % gris |
| 100 de 100 | Todo verde |
| 110 de 100 | 90 % verde y 10 % ámbar en el extremo derecho |
| 112 de 100 | 88 % verde y 12 % rojo en el extremo derecho |
| 200 de 100 o más | Todo rojo |

La fecha determina qué porciones se muestran en la tarjeta principal. Se omite el resumen adicional bajo los macros, incluso sin metas.

- En fechas futuras, sumar todas las porciones previstas y aplicar a esa suma las mismas barras y colores de exceso. La previsión nunca completa el día ni aumenta la racha.
- Hoy, mostrar lo consumido. El tramo gris claro anticipa el aporte pendiente hasta completar la meta. El gris oscuro representa lo disponible. Solo el consumo cuenta para los excesos.
- En fechas anteriores, mostrar únicamente lo consumido, sin tramo de previsión. Mantener las comidas pendientes en sus tarjetas.

Cada indicador con objetivo positivo usa su propia proporción. El exceso se mide respecto de la meta, con umbral de color del 10 % inclusive para ámbar. Se usan los valores calculados antes de redondearlos para la pantalla. Ver [cálculos](../arquitectura/CALCULOS.md).

### DIA-004 Entreno y Descanso

Con la función activada, tipo asignado y meta alternativa disponible, un toque alterna entre ambos. Al volver al tipo habitual se quita el ajuste puntual. La programación de otras fechas permanece igual. Un objetivo nutricional puntual conserva prioridad aunque cambie el tipo. El resumen muestra únicamente Entreno o Descanso cuando existe una clasificación activa. Meta única y los ajustes sin tipo conservan cifras y barras sin etiqueta.

Al desbloquear una fecha con asignación manual anterior, se puede corregir su clasificación incluso si ahora tiene una meta única o carece de meta. El cambio sigue el proceso de revisión. Las metas manuales heredadas requieren especial cuidado cuando faltan valores para el tipo alternativo. Ver [metas](METAS.md).

### DIA-005 Borrador y revisión

Con **Permitir corregir días anteriores** desactivado el candado es informativo. Al activar el permiso, abrir el candado toma una instantánea del registro guardado. Cada **Listo** valida y modifica una copia en memoria. Se recalculan los valores de la pantalla. **Calorías y macros** permite corregir cada campo por separado. Dejarlo vacío recupera el valor de la pauta para esa fecha. **Suplementos** cambia los elementos previstos para ese día y conserva las tomas.

**Día desbloqueado** se sustituye por **Revisar cambios (n)** mientras existan diferencias. La cuenta corresponde a las diferencias finales, independientemente del número de toques. Una comida añadida o eliminada aparece como un cambio con su contenido. En las existentes se comparan nombre, hora y porciones por identificador. Las comidas sin nombre se numeran según su hora en el Diario, usando la posición original para las ya existentes y la nueva para las altas. Un cambio de tipo puede cambiar varias metas y producir varias filas.

| Al revisar | Resultado |
|---|---|
| Guardar y bloquear | Confirma todos los cambios y cierra el borrador |
| Seguir editando o cerrar la revisión | Conserva el borrador en pantalla |
| Descartar cambios | Desecha la copia y muestra lo guardado |

Bloquear, cambiar de fecha o pestaña, aplicar una actualización, copiar o crear una plantilla resuelve primero el borrador. Si hay cambios, se solicita revisión. Al guardar o descartar, la acción pendiente continúa con los registros guardados. Si ya no hay diferencias se sale directamente. La web pide al navegador que avise antes de cerrar con cambios pendientes. El sistema móvil podría cerrar la app sin avisar y perder el borrador.

### DIA-006 Guardado atómico y conflictos

Dentro de la transacción se confirma que la fecha sigue siendo pasada. Se compara el estado de esa fecha, su programación y las fichas vinculadas con la instantánea inicial. Si se detecta un conflicto se rechaza el guardado y se conserva el borrador para revisión. Por ejemplo, si otra pestaña corrige la ficha de un alimento recién añadido al borrador, la operación debe fallar.

Solo se sustituyen los datos de la fecha desbloqueada. Se preservan los registros ajenos y el orden de alta de las comidas y las tomas existentes. El resultado persistido contiene los datos finales. La comparación anterior y posterior pertenece a la sesión de revisión.

## Referencias de verificación

- [Navegación](../../src/features/Diary.tsx), [totales y barras](../../src/features/DayGoals.tsx), [cambio de fecha local](../../src/App.tsx), [sesión](../../src/features/useDiaryCorrection.ts), [revisión y confirmación](../../src/diaryCorrection.ts).
- [Correcciones](../../tests/diaryCorrection.test.ts), [regresiones](../../tests/correcciones.test.ts), [recorrido en navegador](../../scripts/smoke.py).
