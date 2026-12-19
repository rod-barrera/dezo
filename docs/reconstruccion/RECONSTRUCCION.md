# Reconstruir Dezo en otro lenguaje

El objetivo es que alguien pueda implementar Alimentación sin importar los módulos TypeScript. El criterio de equivalencia es obtener las mismas decisiones, datos y resultados a partir de las mismas acciones. No se ha elegido lenguaje ni plataforma de destino.

## Qué llevar a la nueva implementación

| Necesidad | Material de referencia |
|---|---|
| Definir el alcance y las excepciones | [Requisitos](REQUISITOS.md) y [reglas funcionales](../calidad/TRAZABILIDAD.md) |
| Diseñar tipos y tablas | [Modelo de datos](../arquitectura/MODELO_DE_DATOS.md) y [esquema de intercambio](respaldo-v20.schema.json) |
| Reproducir las operaciones | [Algoritmos](../arquitectura/CALCULOS.md) y [vectores JSON](../../tests/fixtures/contratos.json) |
| Trasladar datos históricos | [Migraciones](../arquitectura/MIGRACIONES.md) y [compatibilidad](COMPATIBILIDAD.md) |
| Reconstruir pantallas | [Sistema visual](../diseno/SISTEMA_VISUAL.md), [componentes](../diseno/COMPONENTES.md), [interacciones](../diseno/INTERACCIONES.md) y [capturas](../diseno/REFERENCIAS_VISUALES.md) |
| Aceptar cada entrega | [Casos de uso](../calidad/CASOS_DE_USO.md), [pruebas](../calidad/PRUEBAS.md) y [decisiones](../decisiones/README.md) |

## Orden recomendado

1. **Congelar la referencia.** Identificar la revisión de Git de origen. Conservar sus documentos, imágenes, esquema y ejemplos juntos. Preparar una instalación aislada para las pruebas.
2. **Construir el núcleo sin pantallas.** Definir una fecha civil, una hora opcional y un reloj inyectable. Partir del estado mínimo. Resolver importación y exportación con los ejemplos históricos antes de añadir formularios.
3. **Comparar los resultados.** Implementar cálculo de nutrientes, vigencias, versiones, racha y suplementos. Ejecutar los 12 vectores iniciales en el lenguaje de destino. Para cada discrepancia registrar identificador, entrada, resultado esperado y real.
4. **Implementar almacenamiento local.** Ofrecer lectura consistente y operaciones atómicas. Introducir escrituras fallidas y cambios concurrentes. Confirmar que la instalación se recupera al cerrar y volver a abrir.
5. **Recrear los recorridos.** Empezar por ficha, comida y total del día. Añadir plantillas, copias, Perfil, suplementos, calendario y corrección de días. Usar las capturas para comprobar organización, tamaños y estados.
6. **Probar la transición.** Ejecutar en paralelo las dos versiones con la misma copia sintética. Comparar los respaldos normalizados, el Diario por fecha y los escenarios de error. Probar también la vuelta a la versión anterior.

## Límites internos recomendados

| Operación conceptual | Entrada | Resultado |
|---|---|---|
| Importar | Texto JSON | Estado validado y normalizado, o error sin escribir |
| Seleccionar alimentos | Catálogo ordenado y fecha | Versiones elegibles en el orden de familia |
| Calcular nutrientes | Porciones y catálogo por identificador | Totales y conteos de datos faltantes |
| Resolver metas | Estado y fecha | Tipo, origen, metas efectivas y pauta |
| Consultar día | Estado, fecha consultada, Hoy y preferencias | Vista derivada, permisos y progreso |
| Revisar | Original, borrador y fecha | Diferencias comprensibles antes y después |
| Confirmar | Estado actual, original, borrador, fecha y reloj | Nuevo estado confirmado o conflicto con borrador recuperable |
| Exportar | Estado confirmado e instante UTC | Archivo portable versionado |

Estas operaciones admiten distintos modelos físicos. Si se normalizan las listas en tablas, almacenar explícitamente su posición. Preservar los identificadores aunque la nueva base utilice claves internas propias. Mantener la lógica fuera de los controles de pantalla facilita probarla desde varias interfaces.

## Cambio definitivo

Realizar un ensayo de ida y vuelta antes de trasladar datos reales. Exportar el original y conservarlo intacto fuera del repositorio. Evitar altas simultáneas en dos instalaciones durante el traslado. Confirmar recuentos, fechas, porciones, tipos, pautas y resultados antes de utilizar la nueva como principal. Si hay diferencias sin explicar, conservar ambas copias y seguir usando la instalación anterior. Las ampliaciones de Entrenamiento, Peso o suscripciones requieren decisiones y contratos propios.
