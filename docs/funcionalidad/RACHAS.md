# Racha de Alimentación

La racha representa la constancia al registrar alimentos. Pertenece al Diario de Alimentación y se calcula cada vez a partir de los datos confirmados.

### RAC-001 Fechas con alimentos

Formar un conjunto de fechas civiles en las que al menos una comida consumida tenga una o más porciones. Una fecha cuenta una sola vez. Las comidas pendientes o vacías, tomas de suplementos, metas cumplidas y plantillas sin usar no suman días. Los registros futuros se consideran cuando llega su fecha. Un borrador de una fecha pasada modifica la racha después de confirmar los cambios.

### RAC-002 Días consecutivos

Comenzar en Hoy si hay registro. Si Hoy está vacío, comenzar en Ayer. Mientras haya un registro, sumar uno y retroceder un día civil. Detenerse ante el primer hueco o en el límite inferior de fechas. El lunes y el cambio de año mantienen la continuidad.

Si Hoy es lunes y hay alimentos el viernes, sábado y domingo, la racha es 3. Registrar el lunes la lleva a 4. Si luego se confirma la eliminación de la última porción del domingo, queda en 1. Si el lunes vuelve a quedar vacío, queda en 0.

La llama a la derecha se ve en gris con contador 0 y a color desde el primer día. El número se anuncia como días consecutivos.

### RAC-003 Semana y calendario

La tira central corresponde siempre a la semana de **Hoy**, incluso al navegar por otras semanas. Los siete recuadros de lunes a domingo muestran **L M M J V S D**. El lunes inicia la semana civil. La primera M corresponde a martes y la segunda a miércoles.

| Estado de la fecha | Recuadro |
|---|---|
| Pasada con alimentos | Fondo verde oscuro |
| Pasada vacía | Gris |
| Hoy | Contorno verde y relleno verde claro al registrar |
| Futura | Contorno discontinuo, incluso con registros anticipados |

Tocar la tira abre **Calendario** en la fecha visible del Diario. Se distinguen la selección, Hoy y las fechas hasta hoy con alimentos, estas últimas con un punto. El título incluye mes y año, por ejemplo **Agosto 2027**. Al consultar otra fecha está disponible **Ir a Hoy**. Si se cambia de mes desde el 31 a un mes más corto, el foco pasa a su último día válido.

Con teclado, las flechas mueven un día o una semana. Inicio y Fin van al lunes y domingo. Re Pág y Av Pág recorren meses y, con Mayús, años. Elegir una fecha cierra el calendario y aplica la revisión pendiente del [Diario](DIARIO.md), si corresponde.

## Referencias de verificación

- [Conjunto de fechas guardadas](../../src/App.tsx), [funciones de calendario](../../src/calendar.ts), [tira y selector](../../src/features/DiaryCalendar.tsx).
- [Pruebas de calendario](../../tests/calendar.test.ts), [casos portables](../../tests/fixtures/contratos.json), [recorrido en navegador](../../scripts/smoke.py).
