# Respaldos de Alimentación

Desde **Perfil → Configuración → Respaldos** se puede llevar la información a otra instalación. La sincronización entre dispositivos es manual. El archivo contiene información personal en texto legible. Guárdalo en un lugar privado y conserva una copia del estado actual antes de restaurar otro.

### RES-001 Exportar una copia completa

**Exportar** vuelve a leer los datos confirmados en IndexedDB y genera `dezo-respaldo-AAAA-MM-DD.json` con fecha local en el nombre. Incluye entrenamiento cuando existe, catálogo, fichas históricas y sus correcciones, comidas, plantillas, tomas, pautas, metas, ajustes por fecha, perfil y preferencias. Excluye borradores temporales del Diario, selección de pantalla, caché de la interfaz y totales derivados. La fecha de exportación dentro del archivo usa UTC.

El contrato de salida usa `app = "dezo"`, `version = 20`, `exportedAt` y `data`. Ver [modelo de datos](../arquitectura/MODELO_DE_DATOS.md) y [ejemplo v20](../../tests/fixtures/backups/v20.json).

### RES-002 Leer versiones anteriores

Las versiones admitidas van de la 1 a la 20. El importador normaliza el contenido en memoria según la versión del archivo. Debe conservar los identificadores, el orden de alta, las unidades, las referencias a fichas históricas y las asignaciones finales de cada fecha. Una nueva exportación genera v20. La [tabla de migraciones](../arquitectura/MIGRACIONES.md) explica las transformaciones y los campos retirados.

### RES-003 Validar antes de reemplazar

**Restaurar** abre el selector de archivos. Un JSON ilegible, una versión desconocida, una referencia rota o una cantidad inválida deben producir un aviso sin modificar la instalación. La validación incluye estructura, fechas civiles reales, unidades, identificadores únicos en su ámbito y coherencia entre colecciones. Rechazar la importación completa si falla una parte. No reconstruir cantidades ni asociar registros por el nombre visible.

### RES-004 Revisar el alcance de la restauración

Se muestra la fecha de exportación y un resumen. Las cifras de alimentos cuentan fichas, incluidas versiones y archivados. Las de comidas, plantillas y tomas cuentan registros. Una fecha con varios ajustes se cuenta una sola vez en cada fila.

| Recuento | Fechas distintas de |
|---|---|
| Fechas con metas o ajustes | `dailyGoals`, `dayOverrides`, `nutritionByDate`, `nutritionOverridesByDate` y `supplementScheduleByDate` |
| Vigencias de programación | `goalRules` y `goalPlans` |

En la [muestra v18](../../tests/fixtures/backups/v18.json) hay dos fichas, una comida, una toma, una plantilla, una fecha con ajustes y dos vigencias. **Cancelar** o cerrar conserva el contenido actual. **Restaurar respaldo** sustituye todos los registros de esta instalación, incluso los más recientes. Tras confirmar con éxito se abre el Diario en Hoy.

### RES-005 Mantener el último estado válido

Cada escritura se confirma como una unidad. Una lectura inválida, una migración fallida o un error de escritura deben dejar intacto el estado anterior. Un cierre inesperado de la conexión permite reabrirla en la siguiente operación. El usuario puede reintentar un guardado fallido. Ver [persistencia y pruebas de navegador](../arquitectura/PERSISTENCIA.md).

## Verificación

- [Importador, validación y resumen](../../src/backup.ts), [flujo de confirmación](../../src/App.tsx) y [almacenamiento](../../src/storage.ts).
- [Contratos RES-001 a RES-004](../../tests/backup.test.ts), [casos históricos](../../tests/diaryCorrection.test.ts) y [pruebas del modelo](../../tests/model.test.ts).
- [Restauración y exportación desde la interfaz](../../scripts/smoke.py) y [transacciones RES-005](../../scripts/storage.py).
