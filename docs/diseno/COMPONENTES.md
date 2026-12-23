# Componentes de Alimentación

En Perfil las filas de Metas muestran el estado a la derecha. Hasta 370 px todos los estados pasan bajo el nombre de la fila. El candado indica un requisito pendiente. La tabla de kcal y macros usa un lápiz gris claro en cada encabezado editable. Preferencias agrupa visualización, registro de comidas y suplementos, planificación y edición y protección.

Cada macro muestra su nombre sobre un campo con el valor a la izquierda y el selector de unidad a la derecha. En g/kg, el equivalente diario aparece debajo en gris y el peso de referencia se muestra una vez bajo Calorías. Restante muestra los gramos calculados en el propio campo, de solo lectura.

Estas medidas complementan el [sistema visual](SISTEMA_VISUAL.md). Las reglas de negocio se detallan en la documentación de cada área. Las [capturas](REFERENCIAS_VISUALES.md) permiten comprobar el resultado en contexto.

## Cabecera del Diario

Mantener tres zonas. A la izquierda se ubican fecha y candado, al centro la semana y a la derecha el contador de racha.

- Por defecto se muestra un candado gris de 15 px sin acción. Con el permiso de corrección activo, el candado de 16 px aparece en días pasados sobre un recuadro grafito de 26 px. La zona táctil mide 36 × 40 px. Al desbloquear, el icono se abre y pasa a ámbar.
- La semana es un solo botón de al menos 44 px de alto. Siete celdas de lunes a domingo con letras **L M M J V S D**, altura de 26 px y separación de 4 px. El ancho es el menor entre 198 px y el 51 % de la pantalla. Hasta 370 px se usan celdas de 22 px de alto, separación de 2 px y ancho total del 46 %.
- Días pasados vacíos en gris, registrados con fondo verde oscuro, futuros con contorno discontinuo. Hoy lleva contorno verde y se ilumina cuando hay alimentos. La llama mide 20 px y pierde saturación cuando la racha vale cero.
- El calendario ocupa hasta 400 px de ancho. El mes y el año van centrados entre dos botones. El día del Diario se rellena en claro y el día actual tiene contorno. Un punto verde identifica los días registrados hasta hoy.

## Tarjeta nutricional

Encabezado de calorías y tipo de día en la misma fila, con posibilidad de salto. Fondo en degradado de 145° desde la superficie elevada hasta la superficie normal al 80 %. Los tres macros se reparten en proporciones 1 / 1,04 / 0,86. Conservar los nombres completos y una sola unidad por pareja de valores, por ejemplo **103,9** / 105 g.

La barra de kcal mide 6 px de alto y las de macros 3,2 px. Cada objetivo positivo tiene su propia barra. El consumo ocupa en verde la fracción consumida y el resto queda gris. Si supera la meta, el exceso ocupa el extremo derecho en proporción al objetivo, hasta llenar la barra. Se usa ámbar hasta el 10 % inclusive y rojo por encima. El cálculo usa valores anteriores al redondeo visual. Cuando falta la barra de kcal, una línea separa el encabezado de los macros. Consultar [Metas](../funcionalidad/METAS.md), la [presentación de totales](../../src/features/DayGoals.tsx) y el [cálculo de la barra](../../src/goalProgress.ts).

## Tarjetas de comidas y suplementos

Usar un margen interior horizontal de 14 px. Las flechas de ambas tarjetas miden 18 px y se alinean en el borde derecho. El borde derecho de la hora de cada comida coincide con el borde derecho del símbolo de estado de suplementos. La flecha gira 180° al desplegar.

| Estado | Presentación |
|---|---|
| Comida plegada | Nombre, hora opcional y flecha. Línea de 1 px antes del subtotal, visible si la comida contiene alimentos |
| Comida desplegada | Otra línea debajo del encabezado. Nombre y marca a la izquierda de cada fila, cantidad y unidad alineadas a la derecha |
| Entre filas | Línea blanca al 6 % entre alimentos y encima de **Añadir alimento** cuando le sigue a la lista |
| Subtotal | Calorías, Proteínas, Carbohidratos y Grasas. Etiquetas secundarias, valores destacados, unidad de kcal atenuada |
| Suplementos sin pauta | Solo título y flecha en la cabecera |
| Pauta en curso | Fracción y aro de 15 px. Ámbar hoy, rojo en pasado si quedó incompleta, gris para días futuros |
| Pauta completa hasta hoy | Marca verde, fondo `#1B2720` y borde `#2D4737` |
| Suplementos desplegados | Aro gris para pendientes y marca verde para tomas registradas. Nombre a la izquierda y hora opcional a la derecha. Acción de registro al final si está disponible |

El [formulario de comidas](../../src/features/MealComposer.tsx) comparte los subtotales con las tarjetas y las plantillas.

La separación buscada **es óptica, de unos 10 px** desde los caracteres de cada lado hasta las líneas externas del detalle y el subtotal. En la web se compensan los altos de línea y las zonas táctiles mediante márgenes negativos y 7,5 px de relleno sobre los rótulos del subtotal. Aplicar el mismo relleno mecánicamente con otra tipografía puede dar un resultado distinto. Comparar las dos alturas de tarjeta con las referencias a 390 px.

## Corrección de días anteriores

Con el candado abierto aparece **Día desbloqueado** centrado entre dos líneas. Cuando el borrador cambia, **Revisar cambios** con un contador subrayado ocupa ese mismo lugar. Debajo van las dos acciones **Calorías y macros** y **Suplementos** en columnas iguales. La tarjeta nutricional conserva su composición habitual. La revisión muestra la fecha y una tarjeta por diferencia, con columnas **Antes** y **Después**. La acción principal ocupa todo el ancho y las acciones de continuar y descartar van debajo.

## Otras pestañas

- **Alimentos** agrupa fichas activas en una lista con separadores. Nombre, candado si corresponde, marca y base a la izquierda, kcal y flecha a la derecha. Debajo va una fila con las tres cifras. El botón superior de alta mide 44 × 44 px. Los archivados se agrupan aparte.
- **Guardadas** comparte tarjetas y separadores con Diario. El + está en la cabecera. El nombre abre las acciones y la flecha descubre la lista y Usar comida.
- **Perfil** usa una tarjeta personal de cabecera con inicial y dos grupos de filas con icono y flecha. **Metas** admite subtítulos de varias líneas. **Configuración** agrupa preferencias, indicadores y respaldos.

## Formularios y cuadros

- Diálogo centrado de hasta 512 px, con márgenes mínimos de 10 px a los lados y 12 px arriba y abajo. El límite se ajusta por tipo de contenido. La cabecera usa la superficie normal y la acción de cierre mide 44 × 44 px. El fondo exterior se atenúa con negro al 73 %.
- **Secciones** es la excepción de posición. Se ancla abajo, ocupa hasta 600 px de ancho, redondea solo las esquinas superiores y respeta el área segura inferior.
- Las filas opcionales muestran una etiqueta y un valor resumido o **Añadir**. Al abrirlas se despliega el control correspondiente. Los campos de hora reservan espacio para **Ahora** y, si hay valor, el icono de quitar la hora.
- Las metas se muestran como cuatro filas con etiqueta y cifra alineada a la derecha. La unidad se reserva dentro del extremo derecho del campo. El botón para restablecer un ajuste aparece debajo cuando corresponde.
- Los campos y botones generales tienen un alto mínimo de 44 px. Mensajes de error visibles junto al formulario. Las notificaciones generales flotan sobre la barra inferior.

Fuentes de implementación en [estilos comunes](../../src/styles.css), [Diario](../../src/features/diary.css), [suplementos](../../src/features/supplement-diary.css), [calendario](../../src/features/diary-calendar.css), [correcciones](../../src/features/diary-corrections.css), [catálogo](../../src/features/foods.css), [Perfil](../../src/features/goals.css), [diálogos](../../src/features/app-dialog.css) y [selector de secciones](../../src/features/section-switcher.css).

## Confirmación de comidas

En el modo de confirmación, el aro gris o check verde mide 18 px y queda a la izquierda del título, con una zona táctil de 44 px. Se mantienen las columnas de hora y despliegue. Con todas las comidas con alimentos confirmadas, las tarjetas usan el fondo y el borde del resumen de suplementos completo. El detalle **Pendiente** se abre bajo los macros. En las barras, el gris claro indica planificación y el gris oscuro indica espacio disponible.
