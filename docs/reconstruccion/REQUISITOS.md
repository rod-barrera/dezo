# Requisitos de equivalencia de Alimentación

La [matriz funcional](../calidad/TRAZABILIDAD.md) contiene los identificadores estables. Esta lista agrupa las condiciones de aceptación por capacidad. La plataforma puede elegir sus bibliotecas y almacenamiento.

| Alcance | Criterio de aceptación |
|---|---|
| DIA-001 a DIA-006 | Abrir Hoy con fecha local, navegar sin alterar datos y comprobar permisos al guardar. Revisar y confirmar o descartar en conjunto las ediciones de una sola fecha pasada. |
| RAC-001 a RAC-003 | Calcular la racha desde las fechas con porciones consumidas y mostrar la semana de Hoy aunque se consulte otro mes. |
| COM-001 a COM-007 | Separar pendientes y consumidas en totales, barras y racha. Registrar unidades, orden y horas opcionales. Corregir cantidades sin mover filas, copiar porciones elegidas y reutilizar plantillas con referencias independientes. |
| ALI-001 a ALI-005 | Crear y terminar borradores, buscar, duplicar, archivar, corregir una versión y publicar otra conservando las referencias anteriores. |
| SUP-001 a SUP-005 | Admitir tomas repetidas y pautas independientes. Contar cumplimiento por suplemento distinto y mostrar ausencia de pauta de manera diferenciada. |
| MET-001 a MET-008 | Admitir meta única, por tipo y sin meta. Resolver gramos, g/kg y un único restante. Confirmar el recálculo por peso desde Hoy. Aplicar vigencias parciales y ajustes por fecha respetando las prioridades por campo. |
| PER-001 a PER-007 | Conservar perfil opcional, visibilidad de Guardadas, horas independientes, preferencias y límites de nutrientes sin imponer cambios en la programación. |
| ENT-001 a ENT-004 | Reproducir rutinas por vigencia, sesiones, comparación, descanso y racha independiente según las [reglas de entrenamiento](../funcionalidad/ENTRENAMIENTO.md). |
| RES-001 a RES-005 | Importar versiones 1 a 22, validar antes de sustituir, exportar v22 y abortar una operación fallida sin pérdida del estado válido. |

## Condiciones transversales

- La apertura, el registro, el cálculo y la consulta funcionan sin servicios remotos después de instalar los recursos necesarios.
- Los datos de origen se mantienen privados en el dispositivo. Los archivos de intercambio deben tratarse como información personal.
- Los días se interpretan en la zona del dispositivo. Un cambio de horario local conserva la fecha civil de cada registro.
- Los cálculos usan las unidades de la ficha y sus valores de origen. El redondeo visual nunca modifica porciones ni metas.
- Una escritura confirmada sobrevive al reinicio. Un conflicto de la misma porción debe conservar el último valor confirmado. Un borrador de corrección solo vive durante la sesión.
- Los controles requieren nombres accesibles. Consultar [interacciones](../diseno/INTERACCIONES.md) para foco, navegación y movimiento reducido. Probar un ancho lógico de 320 px y el tamaño de texto del sistema de destino.

Para aceptar una reconstrucción, identificar la versión de origen, las pruebas aprobadas, las excepciones acordadas y las limitaciones específicas del dispositivo. Las propuestas de producto de [Visión](../producto/VISION.md) están fuera de esta equivalencia.
