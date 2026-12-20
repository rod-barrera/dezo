# Suplementos

El catálogo identifica cada suplemento. La pauta indica cuáles se esperan en una fecha y la bitácora conserva cada toma registrada. El progreso se calcula a partir de la pauta y la bitácora de la fecha visible.

### SUP-001 Catálogo y programación

**Perfil → Suplementos** permite crear elementos del catálogo. El nombre recorta espacios en los extremos y debe ser único al ignorar mayúsculas y tildes. Activar **Usar suplementos** y pulsar **Añadir suplemento**. **Guardar suplemento** crea el elemento y aplica la frecuencia desde la fecha elegida en una sola transacción. Tocar el elemento permite cambiar su frecuencia. Desactivar oculta el bloque del Diario y conserva catálogo, tomas y pautas.

| Frecuencia | Fechas con ese suplemento previsto |
|---|---|
| Sin programación | Ninguna por defecto |
| Días específicos | Únicamente los días marcados |
| Todos los días | Todos los días |

Cada cambio de programación rige desde la fecha elegida hasta que otra programación de suplementos lo sustituya. El tipo de día y las metas nutricionales siguen sus propias vigencias. Un suplemento del catálogo se puede registrar aunque esté fuera de la pauta.

### SUP-002 Registro individual o múltiple

La cabecera despliega o pliega la bitácora. En fechas editables, cada pendiente abre el registro de esa toma con el suplemento fijo. Al final de la lista, **+ Registrar suplemento** abre el selector múltiple cuando existe catálogo. Si falta, se indica dónde crear suplementos.

Una búsqueda vacía ofrece hasta tres suplementos recientes distintos, ordenados por fecha hasta Hoy y luego por orden inverso de alta. Se excluyen los ya seleccionados. Si no quedan recientes disponibles se ofrecen los demás elementos. Una consulta escrita filtra por nombre en el catálogo restante, sin distinguir mayúsculas ni tildes.

Una confirmación múltiple crea una toma por suplemento seleccionado. Comparten fecha y hora opcional. En otro registro puede repetirse cualquiera. Cada toma tiene su propio identificador y permanece separada, incluso si coincide la hora.

### SUP-003 Hora y eliminación de tomas

El control independiente de [horas](PERFIL.md) oculta las horas de filas, alta y edición. Sigue siendo posible registrar y eliminar tomas. Se mantiene la hora anterior en los datos.

Se muestran primero los pendientes en el orden del catálogo, con aro gris. Las tomas registradas llevan un check verde y la hora a la derecha si existe. Se ordenan por hora ascendente y después se agrupan las que carecen de hora, preservando el orden de alta en los empates.

La preferencia de hora automática de suplementos se aplica a nuevas tomas de Hoy. Se puede elegir, quitar o cambiar la hora, o usar **Ahora**. Tocar una toma registrada en una fecha editable abre su edición. Eliminarla exige confirmación. Si era la última del suplemento programado para ese día vuelve a quedar pendiente.

Al guardar o eliminar una toma se valida la identidad, fecha, suplemento y hora originales en la transacción. Si otra pestaña cambió esa toma, se conserva el valor confirmado y se debe reabrir el editor.

### SUP-004 Progreso

Contar una vez cada identificador previsto que tenga al menos una toma en la fecha. El denominador es el número de suplementos previstos. Con pauta de zinc y magnesio, dos tomas de zinc y una de creatina dan **1/2**. Registrar magnesio da **2/2**. Eliminar una de las tomas de zinc conserva **2/2**.

| Estado | Cabecera |
|---|---|
| Sin pauta | Sin fracción ni icono de progreso, aunque haya tomas |
| Hoy incompleto | Fracción y aro ámbar |
| Fecha pasada incompleta | Fracción y aro rojo |
| Hoy o pasado completo | Fracción, check verde y fondo verde tenue |
| Fecha futura con pauta | Fracción y aro gris, incluso si todas las tomas ya se registraron |

### SUP-005 Corrección de la pauta

Al desbloquear una fecha pasada, **Suplementos** permite seleccionar qué elementos del catálogo se esperaban ese día. **Listo** los añade al borrador del [Diario](DIARIO.md). En la revisión, cada entrada o salida de la pauta es una diferencia. Las tomas existentes se conservan y siguen siendo editables por separado.

Una selección vacía equivale a ningún suplemento previsto. Si la pauta habitual incluía alguno, se guarda una excepción explícita vacía. Al seleccionar de nuevo los mismos elementos que la pauta habitual, se elimina la excepción. El cambio confirmado afecta únicamente a esa fecha.

## Referencias de verificación

- [Catálogo y progreso](../../src/supplements.ts), [programación](../../src/features/GoalPlanning.tsx), [registro](../../src/features/SupplementDiary.tsx), [excepciones](../../src/features/DiaryCorrectionDialogs.tsx).
- [Pruebas del modelo](../../tests/model.test.ts), [edición de tomas](../../tests/intakes.test.ts), [pautas corregidas](../../tests/diaryCorrection.test.ts), [casos portables](../../tests/fixtures/contratos.json), [recorrido en navegador](../../scripts/smoke.py).
