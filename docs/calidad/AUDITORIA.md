# Auditoría de Alimentación · 18 de diciembre de 2026

## Alcance

Se tomó como referencia `ac03bb4`, con 39 pruebas aprobadas y una compilación de producción válida. Se revisaron reglas, componentes, estilos, formularios, cálculo, dependencias, persistencia, restauración y configuración de distribución. Las muestras son sintéticas y se usaron contextos de navegador temporales. La versión pública y los datos de los usuarios quedan fuera de esta ejecución.

Se considera **alta** una posibilidad de pérdida de un dato confirmado o de una migración incompleta, **media** un cálculo, recuento o identificación incorrectos y **baja** un impedimento temporal de uso o una complicación de mantenimiento.

## Hallazgos tratados

| ID | Gravedad | Evidencia y resolución | Verificación |
|---|---|---|---|
| A01 | Alta | La actualización local podía cambiar la versión y eliminar campos antiguos antes de detectar un registro inválido. Se valida la instantánea dentro de la transacción y se aborta la actualización completa si falla. | RES-005 · [rollback y migration](../../scripts/storage.py) |
| A02 | Alta | Dos pestañas editaban la misma cantidad. Al guardar la antigua se perdía la nueva incluso después de recargar sin red. Se compara la porción original dentro de la transacción. La protección de edición y eliminación completas abarca comidas y plantillas. | COM-002, COM-004, COM-006 · [pruebas](../../tests/meals.test.ts) y [navegador](../../scripts/smoke.py) |
| A03 | Alta | En Mis alimentos, un formulario antiguo podía validar contra una ficha recién sincronizada y revertir su corrección. Se fija la referencia inicial, se comprueban identidad, vigencia y vínculos y se evita sobrescribir el cambio. | ALI-004 · [conflictos](../../tests/perfil.test.ts) |
| A04 | Alta | La edición de una toma comprobaba su fecha aunque la hora ya hubiese cambiado. Se compara el registro inicial al guardar y eliminar. | SUP-003 · [pruebas](../../tests/intakes.test.ts) y [dos pestañas](../../scripts/smoke.py) |
| A05 | Alta | Una reclasificación de datos antiguos podía perder las metas manuales propias. Una pauta solo de suplementos podía ocultar una asignación antigua. Se conserva la base manual y se respeta la regla vigente. | DIA-004, MET-005 · [regresiones](../../tests/correcciones.test.ts) y M02 |
| A06 | Media | La aritmética binaria podía dejar 1,495 en 1,49 y mostrar 1 g en vez de 2 g. Se suman decimales con enteros escalados y se redondea al final. Se evita una tolerancia artificial. | DIA-003 · [N02, N03 y N05](../../tests/fixtures/contratos.json) |
| A07 | Media | El resumen de restauración contaba solo los mapas antiguos. Se cuentan las fechas distintas de los ajustes y vigencias actuales y heredados. | RES-004 · [resumen](../../tests/backup.test.ts) |
| A08 | Media | La revisión numeraba comidas por orden de registro en lugar de por hora. El nombre literal «Sin nombre» podía ocultar una modificación. Se comparte el orden del Diario y se distingue el campo ausente. | COM-001, DIA-005 · [regresiones](../../tests/correcciones.test.ts) |
| A09 | Media | Una frecuencia semanal de suplementos vacía se contaba como activa en Perfil. Se cuenta únicamente una frecuencia con días previstos. | MET-006 · [pauta](../../tests/perfil.test.ts) y comparación del resumen en Chromium |
| A10 | Media | Reintentar una apertura tras un cierre inesperado de IndexedDB podía reutilizar una conexión cerrada. Se invalida la conexión al recibir el evento de cierre. | RES-005 · [reconnect](../../scripts/storage.py) con evento simulado |
| A11 | Baja | Un aviso temporal interceptaba toques sobre Respaldos. El aviso informativo deja pasar el toque. | PER-005 · [exportar y volver a abrir](../../scripts/smoke.py) |
| A12 | Baja | Diario concentraba formularios, presentación y cálculos. Se separaron composición, metas y cambios de porción. Se retiró el escritor obsoleto de reglas antiguas y se preservó su lectura. | [Arquitectura](../arquitectura/ARQUITECTURA.md) y [contratos](../../tests/contratos.test.ts) |

## Verificación

- **74 pruebas de Node**. La suite incluye 12 vectores funcionales portables y los 18 números de versión del respaldo con un estado mínimo. Se comprobaron ejemplos con datos de las versiones 1, 13 y 18 y casos históricos adicionales de [correcciones](../../tests/diaryCorrection.test.ts). Las pruebas con un estado mínimo no cubren todas las combinaciones posibles de cada versión.
- **IndexedDB**. Cuatro casos en Chromium con el motor real de la base. [Detalles](../arquitectura/PERSISTENCIA.md).
- **Interfaz**. Ejecución desde la compilación de producción, incluidas creación y archivo, uso de plantilla, copia, revisión, conflictos, exportación y reapertura sin red. Las [36 comparaciones visuales](../diseno/REFERENCIAS_VISUALES.md) coincidieron exactamente después del repintado inicial.
- **Herramientas**. Node 24.22.3, npm 11.19.1, Chromium 156.0.8078.79 y Playwright 1.62.0 sobre Linux. Instalación aislada con `npm ci`. Los paquetes de primer nivel tienen usos identificados. `npm audit` informó cero vulnerabilidades conocidas en esta consulta. Se mantuvieron las versiones fijadas. Se incorporaron las pruebas al control de tipos.
- **Documentación**. Se sustituyeron enlaces locales a maquetas que dependían de una sesión de chat por referencias reproducibles. Se separaron funciones actuales, decisiones e ideas pendientes. La [matriz](TRAZABILIDAD.md) relaciona 41 reglas con implementación y verificación.

## Rendimiento

Se reutilizan índices de alimentos y formateadores numéricos. El editor evita recorrer toda la lista de previsualizaciones por cada fila. El código JavaScript principal comprimido pasó de 135,64 a 136,27 kB en las compilaciones locales. La nueva aritmética aporta precisión y tiene coste de ejecución.

El [ensayo sintético](../../scripts/performance.mjs) con 500 fichas, 1.460 comidas y 4.380 porciones produjo medianas de 8,132 ms al validar la instantánea, 0,334 ms al obtener recientes y 0,111 ms al filtrar y calcular cuatro subtotales y el total de un día con índice en memoria. Se hicieron 5 ejecuciones de calentamiento y 30 medidas por operación en Node. Repetir con `node --experimental-strip-types scripts/performance.mjs`. Las cifras excluyen el acceso a disco, el navegador y el renderizado. Son una referencia local para comparar cambios futuros.

## Riesgos y comprobaciones pendientes

- Probar [CU-09](CASOS_DE_USO.md) en Safari y desde Inicio en un iPhone real. El recorrido de escritorio móvil simula el regreso a primer plano al día siguiente. Quedan fuera una suspensión real de iOS, el teclado nativo y la política de eliminación de datos del sitio.
- La base sigue guardando el estado completo. Medir en dispositivos reales si el historial crece durante años antes de decidir una migración a almacenes separados.
- Las protecciones entre pestañas tienen alcance por operación. No hay resolución general de conflictos entre dispositivos. Dos ediciones de la misma configuración en Perfil pueden conservar la última escritura. La restauración confirmada reemplaza todo el estado local.
- Un borrador de día pasado que se pierde al cerrar el proceso aún no se había confirmado. Exportar periódicamente el estado guardado es la vía de recuperación disponible.
- La comprobación de dependencias cubre avisos registrados al ejecutar el comando. Los enlaces web externos y la disponibilidad de GitHub Pages no se verifican mediante el control de documentación.
