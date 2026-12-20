# Decisiones de Dezo

Este registro documenta criterios vigentes y su contexto. Las referencias históricas se pueden consultar con `git show <identificador>`. Los motivos resumen el efecto buscado y las restricciones observables. Cuando cambie una decisión, añadir otra entrada que indique cuál sustituye.

| ID | Decisión y motivo | Consecuencia verificable | Referencia |
|---|---|---|---|
| DEC-001 | Guardar la información en el dispositivo para poder usar la app sin cuenta ni red. | Exportación manual y restauración completa. Mantener el origen estable. | 591b3cb · RES-001, RES-005 |
| DEC-002 | Centralizar las altas para que los selectores de registro sean breves. | Alimentos se crean en Mis alimentos y suplementos en Perfil. El Diario selecciona los existentes. | 84872d3 · ALI-001, SUP-001 |
| DEC-003 | Distinguir un cambio de fórmula de una corrección de etiqueta. | Nueva versión conserva los vínculos anteriores. Corregir una ficha recalcula solo esa versión y deja registro en la ficha. | 8b85455 · ALI-003, ALI-004 |
| DEC-004 | Evitar cambios accidentales en el pasado mediante un borrador local y una sola confirmación. | El Diario y las clasificaciones de entrenamiento conservan el resultado final. Los formatos antiguos se normalizan al restaurar. | 30d0bf8, dfd6c2e, d2376c6 · DIA-005, RES-002 |
| DEC-005 | Separar la programación habitual de los ajustes puntuales para evitar alterar otras fechas. | Las vigencias de nutrición, tipo y suplementos se resuelven por separado. Un ajuste de campo puede volver a la pauta. | d686ee7, f3662a9, 417db71 · MET-002 a MET-006 |
| DEC-006 | Hacer visible la constancia durante la semana actual. | La tira L M M J V S D corresponde a Hoy. La racha cruza semanas. El calendario abre la fecha consultada. | 5c60951, 7a46373 · RAC-002, RAC-003 |
| DEC-007 | Mostrar consumo y objetivo en una línea sin sacrificar la precisión guardada. | Gramos enteros por defecto, hasta un decimal opcional, unidad al final y exceso proporcional sin margen artificial. | fb342c3, ee9c2f7, 0933e4b · DIA-003, PER-003 |
| DEC-008 | Mantener la lectura del subtotal al plegar la comida. | Separadores discretos, espaciado óptico simétrico y etiquetas completas en ambos estados. | b0bf58a, eb901d1 a ac03bb4 · COM-004 |
| DEC-009 | Usar decimales exactos al multiplicar y agregar porciones para evitar inversiones de redondeo en los límites. | Los números originales y el formato v18 se conservan. Los totales derivados se vuelven a calcular. | 925e216 · N02, N03, N05 |
| DEC-010 | Comprobar al confirmar si se modificó la información revisada en otra pestaña. | Una edición antigua de la misma porción, ficha o toma no puede borrar la posterior. Los cambios ajenos a una porción se conservan. | bd001a1, 8a6b065, 1c6bfb5 · ALI-004, COM-004, SUP-003 |
| DEC-011 | Permitir planificar antes de comer sin sumar consumo anticipado. | Confirmación opcional, estado por comida y respaldo v19. Desactivar la opción conserva los pendientes para evitar contabilizarlos por accidente. | COM-007, PER-003, RAC-001, DIA-003 |
| DEC-012 | Contar entrenamientos reales sin penalizar descansos programados. | Cierre explícito por fecha, rutina por vigencia y racha independiente de las metas nutricionales. Respaldo conjunto v20. | ENT-001 a ENT-004 |
| DEC-013 | Empezar con registro directo y descubrir las funciones desde Perfil. | Interruptores independientes. Conservar datos al apagar, respetar usos previos, verificar permisos al guardar y confirmar duplicaciones en origen. | PER-006, DIA-002, COM-005, RES-002 |
| DEC-014 | Recalcular metas solo con consentimiento. | Guardar fórmula, peso de referencia y gramos. Nueva vigencia desde Hoy. | MET-007, MET-008, RES-002 |
| DEC-015 | Reducir controles y conservar el registro esencial. | Horas independientes y Guardadas opcional. Mantener macros, racha y barras, así como los campos del etiquetado chileno. | PER-007, COM-006, DIA-004 |

Para decidir sobre otro lenguaje, evaluar primero [requisitos y compatibilidad](../reconstruccion/RECONSTRUCCION.md). Las opciones de tecnología y precio siguen abiertas.
