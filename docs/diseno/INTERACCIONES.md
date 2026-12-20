# Interacciones de Alimentación

La interacción se define por sus efectos observables. Los umbrales siguientes usan píxeles CSS. Una implementación nativa puede trasladarlos a unidades lógicas equivalentes. Ver [componentes](COMPONENTES.md) y [capturas](REFERENCIAS_VISUALES.md).

## Navegación y gestos

La pestaña activa se anuncia como página actual. Cambiar de pestaña lleva al principio de esa pantalla. Pulsar de nuevo la pestaña actual desplaza su contenido al inicio. Volver al Diario conserva la fecha consultada. El logotipo abre Hoy y el botón de cubiertos abre **Secciones** desde abajo. Entrenamiento abre el Diario de sesiones con la mancuerna en la cabecera. Peso sigue como opción futura.

El [Diario](../../src/features/Diary.tsx) acepta el puntero táctil principal incluso sobre controles pulsables y en el espacio libre. Excluye el ratón, los campos de entrada y las interacciones dentro de un diálogo. Permite desplazamiento vertical y ampliación con dos dedos.

1. Guardar el punto inicial y seguir el mismo puntero. Fijar el eje horizontal si la distancia horizontal alcanza 9 px y supera o iguala 1,5 veces la vertical. Fijar el vertical si llega antes a 9 px y es igual o mayor que la horizontal.
2. Al reconocer un gesto horizontal, cancelar la pulsación que pueda emitir el dispositivo al soltar, incluso si la distancia final es corta. Conservar la activación por teclado.
3. Al soltar, si el gesto sigue siendo horizontal y alcanza 58 px, retroceder un día hacia la derecha o avanzar uno hacia la izquierda. Un arrastre inferior a ese umbral regresa al punto inicial. Una cancelación del sistema deja la fecha intacta.
4. Con un borrador modificado, resolver la [revisión de cambios](../funcionalidad/DIARIO.md) antes de navegar. Cerrar la revisión o seguir editando mantiene al usuario en la fecha original. Guardar o descartar permite continuar a la fecha solicitada.

Con animaciones activas, el contenido sigue al dedo un 29 % del recorrido hasta 48 px. El retorno dura 150 ms. Al cambiar de fecha sin revisión pendiente, el contenido nuevo entra desde 52 px y opacidad 0,68 en 200 ms. La primera comida con alimentos de Hoy anima la celda actual en 300 ms. **Secciones** sube en 190 ms. Con movimiento reducido se omiten estas animaciones y el seguimiento visual del arrastre, conservando las acciones.

## Calendario

La [tira semanal](../../src/features/DiaryCalendar.tsx) comunica el estado de cada fecha mediante una descripción accesible. Mantiene la semana actual. Al activarla, el calendario abre el mes del día consultado. Su cuadrícula diferencia el día seleccionado, el día actual y la celda que tiene el foco. Solo una fecha entra en el recorrido de tabulación. Al cambiar de mes se anuncia el mes y año nuevos.

| Entrada sobre una fecha | Resultado |
|---|---|
| Flecha izquierda o derecha | Un día antes o después |
| Flecha arriba o abajo | Una semana antes o después |
| Inicio o Fin | Lunes o domingo de esa semana |
| Re Pág o Av Pág | Mes anterior o siguiente, ajustando al último día si corresponde |
| Mayús con Re Pág o Av Pág | Año anterior o siguiente |
| Intro, espacio o toque | Elegir esa fecha y cerrar el calendario |
| Escape | Cerrar y conservar la selección anterior |

Las flechas de la cabecera cambian el mes visible. **Ir a Hoy** aparece al consultar otra fecha. La selección sigue las reglas de salida del [Diario](../funcionalidad/DIARIO.md).

## Controles del día

| Superficie | Efecto |
|---|---|
| Candado cerrado en día pasado | Sin permiso es informativo. Con permiso abre un borrador. El candado cambia de aspecto y anuncia **Bloquear día** |
| Candado abierto | Bloquea si el borrador está limpio o solicita revisión |
| [Tipo de día](../../src/features/DayGoals.tsx) | Alterna cuando es editable y existe la opción alternativa. La etiqueta accesible identifica ambos tipos |
| Cabecera de [Suplementos](../../src/features/SupplementDiary.tsx) | Alterna la lista. Cada fila editable abre la toma o el registro del suplemento elegido |
| Nombre de una comida | Abre las acciones disponibles. Si está en modo consulta y vacía, solo muestra el título |
| Hora de una comida editable | Abre la edición de esa comida |
| Flecha de una comida | Alterna el detalle. Conserva el subtotal si tiene alimentos |
| Alimento en una comida editable | Abre la cantidad. Quitar exige confirmación, con foco inicial en **Cancelar** |

Los controles de despliegue anuncian si están abiertos y a qué región pertenecen. Para la edición de comidas y plantillas, [MealComposer](../../src/features/MealComposer.tsx) recalcula las vistas previas al modificar una porción. Una cantidad inválida queda fuera de la vista previa e impide guardar. Consultar [comidas](../funcionalidad/COMIDAS.md) y [suplementos](../funcionalidad/SUPLEMENTOS.md) para los permisos, requisitos y efectos persistentes.

## Diálogos y teclado

- [AppDialog](../../src/features/AppDialog.tsx) identifica el cuadro por su título y coloca allí el foco inicial sin contorno. El primer Tab lleva a **Cerrar** si está disponible. El teclado de escritura y el selector de hora se abren solo al activar su campo.
- La cabecera permanece fija y el cuerpo admite desplazamiento vertical. El fondo conserva su posición hasta que se cierra el último cuadro. Si cambia el área visible, por ejemplo al abrir el teclado, se recalculan posición y altura a partir de la zona visible y las áreas seguras.
- **Cerrar** y Escape solicitan la misma acción. Los cuadros con cierre temporalmente deshabilitado ignoran ambas entradas. La capa oscura exterior carece de una acción de cierre.
- Los [campos opcionales](../../src/features/OptionalField.tsx) admiten toque, Intro y espacio en la fila de resumen. Plegarlos conserva su contenido. En [Hora](../../src/features/DiaryTimeField.tsx), **Ahora** completa la hora local y **Quitar hora** vacía el control y devuelve el foco a **Ahora**.
- Los errores del formulario se anuncian como alertas. Los avisos generales aparecen durante 5,5 segundos y permiten pulsar los controles subyacentes. La confirmación de borrado y la revisión de días anteriores requieren una acción explícita.
