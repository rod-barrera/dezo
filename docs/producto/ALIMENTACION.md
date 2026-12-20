# Alimentación

## Primer recorrido

1. En **Alimentos**, crear una ficha e indicar las cantidades por 100 g o 100 ml. Si faltan datos obligatorios, se puede conservar como borrador. [Reglas del catálogo](../funcionalidad/ALIMENTOS.md)
2. En **Diario**, usar **+** junto a **Comidas del día**, buscar la ficha y escribir la porción. Nombre y hora son opcionales. El subtotal se puede comprobar antes de guardar. [Comidas](../funcionalidad/COMIDAS.md)
3. Consultar los totales, el avance hacia cada meta disponible y la tira semanal. La primera porción consumida del día lo incorpora a la racha. [Diario](../funcionalidad/DIARIO.md) · [Racha](../funcionalidad/RACHAS.md)
4. Para repetir una combinación, tocar el título de la comida y guardarla como plantilla. En **Guardadas**, usarla y ajustar lo que corresponda a esa fecha.
5. En **Perfil**, configurar las [metas](../funcionalidad/METAS.md), el catálogo de [suplementos](../funcionalidad/SUPLEMENTOS.md) y las [preferencias](../funcionalidad/PERFIL.md). Registrar alimentos también funciona sin configurar el perfil.
6. Exportar periódicamente un [respaldo](../funcionalidad/RESPALDOS.md), en especial antes de cambiar de equipo o de borrar datos del navegador.

## Qué modifica cada acción

| Acción | Efecto |
|---|---|
| Editar una porción | Cambia su cantidad y los totales correspondientes |
| Corregir una ficha | Recalcula todas las porciones que apuntan a esa versión, también las pasadas |
| Crear una versión | Conserva los vínculos ya registrados. Las nuevas selecciones usan la vigencia de la fecha |
| Copiar una comida | Crea registros independientes vinculados a las mismas fichas |
| Editar una plantilla | Afecta los usos posteriores de la plantilla |
| Desbloquear un día pasado con permiso de corrección | Abre un borrador. Guardar y bloquear confirma el conjunto revisado |
| Cambiar una pauta habitual | Rige desde su fecha de inicio. Las otras secciones del plan y las excepciones por fecha se mantienen |
| Restaurar un respaldo | Tras la confirmación, reemplaza el estado local completo |

## Fuentes y límites

La selección de seis datos obligatorios se inspiró en el [Reglamento Sanitario de los Alimentos, artículo 115](https://www.minsal.cl/wp-content/uploads/2026/05/RSA-Decreto-977-96-actualizado-06-03-2026.pdf). Cada usuario transcribe una etiqueta o una fuente de composición. La app no certifica la exactitud de la fuente.
