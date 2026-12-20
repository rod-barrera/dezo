# Comidas y plantillas

Una comida tiene identidad, fecha, nombre opcional, hora opcional y una lista ordenada de porciones. Una porción vincula una cantidad positiva con una versión concreta de una ficha y su unidad. Los cambios respetan los [permisos del Diario](DIARIO.md).

### COM-001 Orden y nombres

Filtrar por fecha y ordenar de forma estable por hora local, con las horas ausentes al final. En caso de empate se conserva el orden de registro. El nombre vacío se presenta como **Comida N** con la posición visible, contando también las comidas con nombre. La etiqueta generada se calcula de nuevo si cambia el orden. Editar la cantidad de una porción conserva su posición.

Ejemplo con tres altas sucesivas, una sin hora, otra a las 08:00 y una tercera a las 08:00. Aparecen la segunda, la tercera y finalmente la primera. Si todas carecen de nombre, la registrada en primer lugar se presenta como **Comida 3**.

### COM-002 Composición de una comida

El **+** de **Comidas del día** inicia el alta en la fecha visible. Para editar, tocar el nombre y elegir **Editar comida**, o tocar la hora existente. El nombre también da acceso a copiar y guardar como plantilla si hay porciones. La acción **Borrar comida** solicita confirmación. Una tarjeta vacía y bloqueada queda en consulta.

Los formularios de alta y edición siguen la misma secuencia de nombre y hora opcionales, tarjetas con cantidades, búsqueda, subtotal y guardado. La hora se escribe en formato de 24 horas con precisión de minutos. Puede usarse **Ahora** o quitarla. Al crear, la preferencia de hora automática solo propone la hora local para Hoy y permite modificarla. Editar una comida sin hora conserva el campo vacío.

- Cada porción seleccionada se agrega al final, incluso si su ficha ya figura en la comida. Admite coma o punto decimal, exige una cantidad mayor que cero y conserva g o ml según la ficha.
- La previsualización incluye únicamente las cantidades válidas y se actualiza mientras se escribe. El guardado exige que todas las porciones sean válidas y sus unidades coincidan con la ficha.
- Se requiere al menos una porción al crear una comida o editar una que ya tenía porciones. Una comida que se haya quedado vacía permite editar nombre y hora. Para quitar su última porción desde el Diario se usa la confirmación individual.

### COM-003 Búsqueda y recientes

Las fichas se crean en **Mis alimentos**. Los selectores buscan por partes del nombre o marca, sin distinguir tildes ni mayúsculas. Solo se ofrecen familias activas. Para un registro fechado se usa la última versión aplicable a esa fecha. La plantilla sin fecha usa la versión actual al seleccionar una ficha.

| Selector | Al abrir con búsqueda vacía |
|---|---|
| Nueva comida y Editar comida en Diario | Sin resultados hasta escribir |
| Añadir a una comida existente | Hasta cinco familias recientes |
| Crear, editar o usar una plantilla | Hasta cinco familias recientes |

Los recientes se calculan desde las comidas guardadas en el Diario hasta Hoy. Recorrer fechas de más nueva a más antigua y, por fecha, comidas y porciones en orden inverso de alta. Descartar repeticiones de una familia y las fichas no disponibles. Al abrir el selector se resuelve la versión válida para la fecha, por lo que pueden quedar menos de cinco resultados. La consulta escrita busca en todo el catálogo elegible.

### COM-004 Porciones y subtotales

Las tarjetas parten plegadas salvo preferencia de Perfil. La flecha cambia el estado de esa tarjeta. Una comida con alimentos conserva su subtotal de calorías, proteínas, carbohidratos y grasas en ambos estados. Al desplegarla, las filas muestran el nombre, la marca si la hay y la cantidad con hasta dos decimales visibles.

- **Añadir alimento** abre la búsqueda y permite agregar varias porciones. Muestra el subtotal de las nuevas y mantiene las que ya estaban.
- Tocar una porción en un día editable abre el editor de gramos o mililitros. Su vista previa usa la cantidad escrita. Confirmar **Quitar de la comida** elimina solo la porción elegida. Si era la última, permanece la comida vacía y se oculta el subtotal.
- El subtotal se calcula con las porciones de la tarjeta y el consumo del día con todas las porciones confirmadas. Las referencias y los importes conservan su precisión interna. Ver [cálculos](../arquitectura/CALCULOS.md).

### COM-005 Copiar comidas

**Copiar día** ofrece todas las comidas con porciones. **Copiar comida** toma solo la indicada. Al principio todas las porciones están seleccionadas. Se puede desmarcar cualquiera y cambiar cantidades y horas. Una comida sin porciones seleccionadas se omite. La selección completa debe incluir al menos una porción.

Al copiar el día o una comida desde Hoy se propone Mañana cuando la planificación está activa. En los demás casos se propone Hoy. El selector admite Hoy y, con el permiso, cualquier fecha futura. Si coincide con el origen, se advierte y se exige **Confirmar duplicación**. Si hay comidas previas, se informa cuántas se conservarán. Confirmar añade todas las copias juntas con identificadores nuevos para comidas y porciones. Se preservan los identificadores de ficha y sus unidades, aunque exista una versión posterior. Se abre el destino. La copia incluye únicamente las comidas elegidas.

Desde una fecha en corrección, primero se resuelve la revisión. Una comida nueva descartada o eliminada que ya no esté disponible queda fuera de la copia.

### COM-006 Plantillas

**Guardadas** permite crear, editar, borrar con confirmación y usar plantillas. También se puede guardar como plantilla una comida del Diario con porciones. Se propone su título como nombre. La plantilla requiere un nombre y al menos una porción. Puede incluir una hora y mantiene la referencia a cada ficha. Si se corrige esa versión de la ficha, el aporte cambia al volver a consultarla.

El botón + crea plantillas. Las tarjetas siguen el estado inicial de las comidas del Diario y mantienen el subtotal plegadas. La flecha muestra ingredientes y Usar comida. Tocar el nombre abre Editar y Borrar. Desactivar Mostrar Guardadas en la navegación deja tres pestañas y conserva las plantillas.

**Usar comida** permite elegir Hoy o cualquier día futuro habilitado y modificar nombre, hora, ingredientes o cantidades de la copia. Con registro de hora activo, si la plantilla trae hora, se propone esa hora. Si falta, la preferencia automática puede sugerir la hora actual para Hoy. Al guardar se crean identificadores nuevos y se abre el Diario de destino. Editar o borrar una plantilla conserva las comidas ya registradas con ella.

## Cambios concurrentes

Al editar o borrar una comida o plantilla completa se comparan los valores originales con la versión guardada en la transacción. Si cambiaron el nombre, la hora, la fecha o las porciones, se debe reabrir. Al cambiar solo una cantidad se compara la porción y su fecha. Así se conservan ediciones independientes en otras porciones. Añadir utiliza la lista más reciente.

## Referencias de verificación

- [Operaciones de comidas](../../src/meals.ts), [Diario](../../src/features/Diary.tsx), [formulario compartido](../../src/features/MealComposer.tsx), [plantillas](../../src/features/SavedMeals.tsx) y [selección de fichas](../../src/model.ts).
- [Pruebas de comidas](../../tests/meals.test.ts), [cantidades, recientes y versiones](../../tests/model.test.ts), [revisión de cambios](../../tests/correcciones.test.ts), [recorrido en navegador](../../scripts/smoke.py).

### COM-007 Planificar y confirmar el consumo

Activar **Perfil → Preferencias del Diario → Confirmar consumo de comidas** convierte en pendientes las comidas futuras existentes. Conserva Hoy y el pasado. Las nuevas comidas, las copias de comidas o días y las plantillas que se añadan al Diario quedan pendientes. Al desactivar la opción se vuelve al registro directo y cada pendiente conserva su aro hasta confirmarla. Las plantillas guardadas son independientes del consumo.

El aro de una comida con alimentos abre la confirmación. Se puede ajustar la hora, modificar las porciones, añadir o quitar alimentos y confirmar en una sola operación. Cerrar descarta la edición. La hora inicial es la planificada o, si falta y se configuró la hora automática, la actual de Hoy. El check permite volver a pendiente. Editar una cantidad directamente conserva el estado. Los días futuros requieren esperar a su fecha para confirmar. En el pasado se exige desbloquear y revisar antes de guardar.

Las comidas pendientes mantienen su subtotal. Se excluyen del consumo diario y de la racha. El resumen pendiente muestra las kcal y al abrirlo presenta los macros. El indicador verde y el fondo verde tenue distinguen, respectivamente, una comida consumida y un día con todas sus comidas con alimentos confirmadas.

Antes de la fecha todas las comidas se muestran como planificadas. Sin confirmación se contabilizan al llegar su día. Las pendientes explícitas mantienen el aro gris en el futuro, ámbar hoy y rojo en el pasado. Se pueden confirmar, corregir o borrar en fechas habilitadas. No existe un tercer estado de consumo.
