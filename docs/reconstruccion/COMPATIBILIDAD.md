# Compatibilidad de archivos y resultados

## Contrato de intercambio

El [esquema JSON Schema 2020-12](respaldo-v22.schema.json) representa el formato de salida v22. Permite comprobar tipos, campos, valores enumerados, rangos y estructura. Activar la validación de formatos de fecha del lector. También se requieren las [invariantes del modelo](../arquitectura/MODELO_DE_DATOS.md), como unicidad, orden de familias, referencias, coherencia de unidades, nutrientes obligatorios y límites. Los validadores estructurales por sí solos dejan pasar algunas combinaciones inválidas.

Para leer versiones anteriores, seleccionar el lector según el entero `version` y efectuar las [transformaciones de esa versión](../arquitectura/MIGRACIONES.md). Rechazar versiones desconocidas. Validar y obtener un estado temporal completo antes de ofrecer reemplazar la instalación.

## Pruebas portables de restauración

| Entrada | Salida exacta al normalizar | Control adicional |
|---|---|---|
| [v1](../../tests/fixtures/backups/v01.json) | [v1 normalizada](../../tests/fixtures/backups/v01.expected.json) | Conservar nombre vacío, fracción de gramo y unidad de la plantilla |
| [v13](../../tests/fixtures/backups/v13.json) | [v13 normalizada](../../tests/fixtures/backups/v13.expected.json) | Mantener la asignación de Descanso y 1.850 kcal en la fecha corregida |
| [v20](../../tests/fixtures/backups/v20.json) | Mismos datos con versión 22 | La racha de entrenamiento vale 2 el viernes 18 de diciembre de 2026 y 0 el sábado si no se entrena el viernes. |
| [v21](../../tests/fixtures/backups/v21.json) | Mismos datos con versión 22 | Respetar los cinco interruptores explícitos. |
| [v22](../../tests/fixtures/backups/v22.json) | El mismo objeto | Verificar la referencia y rechazar una fórmula con gramos inconsistentes. |
| [v19](../../tests/fixtures/backups/v19.json) | Mismos datos con versión 22 | La cena pendiente aporta 125 kcal planificadas y 0 consumidas. Al confirmarla suma 125 kcal y cuenta para la racha. |
| [v18](../../tests/fixtures/backups/v18.json) | Mismos datos con versión 22 | El yogur anterior aporta 125 kcal, la plantilla usa ml y aporta 16,5 g de proteína |

Para reproducir estos ejemplos, fijar la fecha local en 2026-12-18. Una fecha anterior a los registros puede activar la planificación al migrar. Al normalizar se preserva el instante original de exportación. Si se exporta de nuevo, fijar el reloj para comparar o comprobar el nuevo instante por separado. Comparar objetos por clave sin depender de su orden y listas elemento a elemento en su orden original. Distinguir campo ausente, `null`, cero y lista vacía. No comparar las cadenas JSON por espacios o sangrías.

## Pruebas de rechazo

Partir de una copia de v18 e introducir un cambio por intento. Eliminar la ficha original, repetir el ID de una porción en su comida, cambiar la fecha al 29 de febrero de 2026, usar una unidad diferente a la ficha o añadir un suplemento inexistente a la pauta. Todos deben rechazarse sin escribir datos. Para comprobar la recuperación, comparar la exportación de la instalación antes y después de cada fallo.

## Resultados de negocio

Los [vectores independientes](../../tests/fixtures/contratos.json) tienen su propia versión. Se ejecutan siguiendo el [contrato de cálculos](../arquitectura/CALCULOS.md). Los casos de fechas incluyen cambio de año y año bisiesto. Los de nutrición incluyen empates exactos y un valor justo por debajo de un empate. Una tolerancia general ocultaría diferencias en esos límites.

Una ampliación incompatible del formato debe usar otra versión. Conservar el lector histórico, añadir una entrada y su resultado esperado y demostrar que se puede recuperar una instalación sin mezclar registros.
