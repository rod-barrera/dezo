# Cambios de Dezo

## 23 de diciembre de 2026 · Selector integrado de macros

- Perfil y Diario integran Gramos, g/kg y Restante en cada campo. El modo g/kg muestra la equivalencia diaria y el peso de referencia.
- Al transferir Restante se pide confirmación para fijar en gramos el resultado anterior. Cancelar conserva el borrador. Se mantienen los cálculos y el formato de respaldo. Ver [MET-007](docs/funcionalidad/METAS.md) y [pruebas](docs/calidad/PRUEBAS.md).

## 21 de diciembre de 2026 · Totales en el Diario

- Las fechas futuras muestran las kcal y macros de todas las porciones en la tarjeta principal, con las barras habituales. Desaparece el resumen adicional bajo los macros.
- Hoy muestra lo consumido y anticipa las porciones pendientes en gris en las barras. En fechas anteriores solo se suma lo consumido.
- Se mantienen el estado de las comidas, las reglas de confirmación y la racha. Ver [DIA-003](docs/funcionalidad/DIARIO.md) y [COM-007](docs/funcionalidad/COMIDAS.md).

## 20 de diciembre de 2026 · Metas por peso, horarios y Guardadas

- El selector horizontal permite combinar gramos, g/kg del peso de Perfil y un macro calculado con las kcal restantes. Funciona en Meta única, Entreno, Descanso y ajustes puntuales. En una corrección pasada se guarda el resultado en gramos.
- Cambiar el peso permite conservar la referencia anterior o recalcular desde Hoy. Se preservan los días anteriores y las metas fijas.
- Diario reserva la etiqueta del resumen para Entreno y Descanso. Los subtotales, la racha, las barras con meta, el cálculo del consumo y los campos de las fichas se mantienen.
- Perfil agrupa preferencias por función. El registro de horas de comidas y suplementos es independiente. Cada uno permite sugerir la hora actual. Ocultarlos conserva los registros.
- Guardadas tiene tarjetas plegables, acciones desde el nombre y un botón de uso al desplegar. Se puede ocultar la pestaña y recuperar las plantillas desde Preferencias.
- El respaldo v22 incluye preferencias y fórmulas. Permite importar archivos de v1 a v22. Ver [reglas](docs/funcionalidad/METAS.md), [migraciones](docs/arquitectura/MIGRACIONES.md), [decisiones](docs/decisiones/README.md) y [trazabilidad](docs/calidad/TRAZABILIDAD.md).

## 20 de diciembre de 2026 · Diario configurable

- Perfil permite activar las metas nutricionales, Entreno y Descanso y los suplementos por separado. La tabla compara ambas metas y cada lápiz abre una columna. El tipo de entrenamiento pasa a Entrenamiento → Perfil.
- La creación de suplementos guarda nombre y frecuencia en una operación. Desactivar una función conserva sus datos.
- Tres preferencias independientes permiten corregir el pasado con revisión, planificar desde mañana sin límite de días y confirmar comidas. El Diario distingue lo planificado del consumo.
- Copiar una comida o el día desde Hoy propone Mañana si es editable. Duplicar en la misma fecha requiere confirmación adicional.
- Respaldo v21 con lectura de v1 a v21. Ver [migraciones](docs/arquitectura/MIGRACIONES.md), [decisión DEC-013](docs/decisiones/README.md) y [pruebas](docs/calidad/PRUEBAS.md).

## 18 de diciembre de 2026 · Primera beta de Entrenamiento

- Acceso desde Secciones, con Diario, Ejercicios, Rutinas y Perfil. Permite entrenar libremente o programar grupos y objetivos semanales.
- Registra kg, repeticiones y descanso por serie. Compara la sesión anterior de la misma variante, conserva el historial y calcula una racha independiente.
- El respaldo v20 incluye ambas secciones y se admiten importaciones v1–20. Restaurar uno anterior deja Entrenamiento vacío. [Guía de uso](docs/producto/ENTRENAMIENTO.md).

## 18 de diciembre de 2026 · Confirmación de comidas

- Perfil permite activar la confirmación de comidas. Por defecto se conserva el registro directo. Las copias y las plantillas usadas con esta opción empiezan pendientes.
- Diario permite confirmar, modificar antes de confirmar y desmarcar. Se separan las kcal y los macros pendientes del consumo y la racha. Las correcciones pasadas se revisan en conjunto.
- El respaldo v19 incluye la preferencia y las comidas pendientes. Admite importaciones v1–19. Véanse COM-007, DIA-003, RAC-001, PER-003 y RES-001.

## 18 de diciembre de 2026 · Depuración de Alimentación

Referencia anterior `ac03bb4`. Se mantiene el formato de respaldo v18 y la estructura local v4.

- **Datos locales.** Validación y reversión completa de migraciones fallidas, reapertura tras cierre de conexión y resumen de restauración con todas las fechas y vigencias. RES-002 a RES-005.
- **Precisión.** Suma decimal antes del redondeo de macros y de la presentación de kcal. En los casos límite puede cambiar un total mostrado. Las porciones y las fichas guardadas mantienen sus valores. DIA-003, COM-004.
- **Compatibilidad.** Se conservan mejor las asignaciones manuales antiguas al alternar tipos o programar suplementos. Un horario semanal de suplementos sin días seleccionados deja de contarse como activo. DIA-004, MET-005, MET-006.
- **Edición segura.** Se verifican los datos revisados al corregir fichas, porciones, comidas, plantillas y tomas. La revisión ordena las comidas sin nombre igual que el Diario y distingue el texto literal «Sin nombre» de un campo vacío. ALI-004, COM-001, COM-004, COM-006, SUP-003, DIA-005.
- **Mantenimiento.** Separación de cálculos de barras, edición de comidas y presentación de objetivos. Pruebas de navegador, referencias visuales, contrato JSON, control automático de documentación y [guía de reconstrucción](docs/reconstruccion/RECONSTRUCCION.md).

Ver [auditoría y limitaciones](docs/calidad/AUDITORIA.md). El historial de desarrollo se conserva en Git y en estas notas.

## Hitos anteriores

Resumen retrospectivo basado en el historial de Git. Las fechas corresponden a los commits. Para consultar cada modificación de la etapa inicial ejecutar `git log --reverse --oneline ac03bb4`. Para ver el detalle de una, usar `git show` con su identificador.

| Fecha | Cambio | Referencias |
|---|---|---|
| 6–7 dic 2026 | Primera aplicación, publicación en Pages y ajustes del Diario. | 591b3cb, b745f61, 3c48b8b |
| 10–11 dic | Metas, programación, suplementos, perfil y unificación de cuadros. | 53d7734, 17d5120, baad8c1, b59f740 |
| 12 dic | Orden por hora, preferencias, navegación por gestos y límites de fechas. | e43d137, db8e2b0, 29efe25, c6d26c8 |
| 13 dic | Foco inicial, horarios, comidas plegables, catálogo centralizado, metas puntuales y versiones de ficha. | e437f91, 0f6d65f, b0bf58a, 84872d3, d686ee7, 8b85455 |
| 14 dic | Correcciones desde el Diario con revisión conjunta, retirada de historiales de días y edición de macros por fecha. | 30d0bf8, ac022e0, 9908199, dfd6c2e, d2376c6, f3662a9 |
| 15–16 dic | Pauta de suplementos por fecha, semana con iniciales, fecha compacta y preferencias en Perfil. | 417db71, 5c60951, 7a46373, fa0e31f |
| 17 dic | Diseño del Diario, alimentos, navegación flotante y barras de progreso. | 7b68f19, fb342c3, ee9c2f7 |
| 18 dic | Gramos una sola vez, decimales opcionales y separadores simétricos en tarjetas. | 0933e4b, eb901d1, 69f5bb9, 012fe31, 35a5144, ac03bb4 |
