# Dezo

Especificación y plan de desarrollo · 5 de diciembre de 2026

Dezo es el nombre provisional de una app personal para registrar la alimentación. La primera versión será una app web instalable desde Safari, pensada para usarse a diario desde el ícono de Inicio del iPhone.

El icono provisional muestra una D blanca sobre fondo grafito, con tres trazos que representan proteínas, carbohidratos y grasas.

El código está en el [repositorio de Dezo en GitHub](https://github.com/rod-barrera/dezo). La aplicación se publica en [Dezo](https://rod-barrera.github.io/dezo/). Las maquetas muestran cómo se definió el recorrido visual.

## Ejecutar en Windows

Instala las dependencias e inicia el servidor desde esta carpeta con Node.js 22.12 o posterior.

```powershell
npm ci
npm run dev
```

Los siguientes comandos comprueban el cálculo y los respaldos, generan la versión de producción y permiten probarla en local.

```powershell
npm test
npm run build
npm run preview
```

La versión compilada sirve la app bajo la ruta `/dezo/`. El flujo de GitHub Actions **Publicar Dezo en GitHub Pages** se inicia manualmente desde Actions una vez configurado Pages con GitHub Actions como origen.

## Alcance de la primera versión

- **Alimentación** es la sección inicial. La barra inferior tiene **Diario**, **Alimentos**, **Guardadas** y **Perfil**.
- Los datos se guardan en el iPhone mediante IndexedDB. El acceso es directo, sin inicio de sesión. El respaldo y la restauración mediante un archivo JSON forman parte de esta versión.
- **Entrenamiento** queda como módulo futuro e independiente.

## Diario

- **Hoy** usa la fecha local del dispositivo. Se pueden añadir, modificar o eliminar registros de **Hoy** y **Mañana** directamente. Los días pasados empiezan bloqueados y se pueden corregir desde el candado junto a la fecha. Las fechas posteriores a **Mañana** son de consulta en el Diario.
- El encabezado muestra **Ayer**, **Hoy** o **Mañana** en una sola línea. Para los demás días usa el formato **DD/MM**, por ejemplo **01/12**. En días pasados, después de la fecha aparece el candado sólido de 16 px en un recuadro grafito de 26 px que se aclara al desbloquear el día. Deslizar a la derecha muestra el día anterior y deslizar a la izquierda muestra el siguiente con una transición breve. El gesto funciona en toda la superficie del Diario, incluido el fondo vacío y los controles pulsables. Un deslizamiento cancela el toque. Un gesto corto vuelve al punto de partida.
- La tira de la semana actual va al centro del encabezado. Muestra siete recuadros de lunes a domingo con las iniciales **L M M J V S D**. **Hoy** lleva un contorno verde y se ilumina al registrar alimentos. Los días con al menos un alimento guardado se rellenan en verde, los días pasados sin registro quedan en gris tenue y los futuros llevan un contorno discontinuo. Al tocar la tira se abre el **Calendario** en la fecha visible del Diario. El encabezado del mes usa el formato **Agosto 2027** y el botón **Ir a Hoy** permite volver desde otra fecha. A la derecha van la llama de 20 px y, después, el número de días de racha. La llama se muestra a color a partir de un día de racha y en gris cuando el contador está en cero. La racha cuenta desde Hoy si ya hay un registro, o desde ayer si Hoy está vacío. Un día completo sin registros corta la racha. El cambio de semana conserva la cuenta de días consecutivos.
- Cada fecha admite tantas comidas como se necesiten. El nombre es opcional y las comidas sin nombre se muestran como **Comida 1**, **Comida 2**, según su posición del día. La hora aparece a la derecha del nombre, antes de la flecha para desplegar la tarjeta. Las comidas con hora se ordenan de la más temprana a la más tarde. Las que tienen la misma hora y las que quedan sin hora conservan el orden de registro dentro de su grupo. Las comidas sin hora van al final.
- Los selectores del Diario y de Comidas guardadas agregan alimentos del catálogo en gramos o mililitros. El buscador encuentra coincidencias por nombre o marca. **Añadir a…** y **Comidas guardadas** muestran hasta cinco alimentos recientes distintos con el buscador vacío. En **Nueva comida** y **Editar comida**, los resultados aparecen al escribir. Al guardar, se actualizan el subtotal de la comida y el total del día.
- En **Comidas del día**, el **+** de la cabecera abre una comida nueva. Las tarjetas parten plegadas por defecto y muestran el nombre, la hora y el subtotal de calorías y macros. El nombre abre un cuadro centrado con las acciones de esa comida. **Borrar comida** va al final y separado. Tocar la hora abre la edición en un día editable. La flecha a la derecha despliega la lista y **+ Añadir alimento**. Las tarjetas tienen la misma separación que los bloques de calorías y suplementos.
- Toca un alimento para editar directamente su cantidad o elige **Quitar de la comida** y confirma en el mismo cuadro. Los cambios recalculan el subtotal de la comida y el total del día. Si quitas la última porción, la comida queda disponible para añadir otro alimento.
- **Nueva comida** y **Editar comida** muestran **Nombre** y **Hora** justo debajo del título. Siguen las tarjetas de alimentos, el buscador, el subtotal y **Guardar comida**. Las tarjetas tienen la misma separación que en **Comidas del día**. La cantidad se edita debajo del nombre y el aporte de calorías y macros se muestra al final. **Nombre** y **Hora** se abren al tocarlos y la hora se puede completar con **Ahora** o quitar. Al editar una cantidad válida, Dezo recalcula los aportes y el subtotal de la comida.
- Calorías, meta y macros del día comparten un bloque compacto. Cada meta positiva de calorías o macros tiene su propia barra. El consumo se muestra en verde desde el inicio y la parte pendiente en gris. Sin meta se muestra solo el consumo, sin barra ni divisor de objetivo. El exceso ocupa su proporción desde la derecha sobre el verde, en ámbar hasta el 10 % inclusive y en rojo por encima del 10 %. Se calcula sin tolerancia antes del redondeo visual. Los tres macros ajustan juntos el tamaño de sus valores para mantener consumo y meta en una línea, con una sola unidad al final, por ejemplo **97,5** / 100 g o **97,5** g sin meta. Debajo se encuentran **Suplementos** y **Comidas del día**. Al completar la pauta de suplementos, la tarjeta de hoy o de un día pasado muestra un fondo verde tenue. Cada comida mantiene una tarjeta independiente y los subtotales con las etiquetas completas, tanto plegada como desplegada. La navegación inferior flota sobre el contenido en todas las secciones.

### Corregir un día pasado

- El candado del Diario abre un borrador para una sola fecha y habilita los mismos controles de comidas y suplementos que en **Hoy**. Cuando el día tiene un tipo asignado y el otro está disponible, se puede alternar **Entreno** y **Descanso** con un toque. El candado abierto y **Día desbloqueado** se muestran en ámbar. Debajo, **Calorías y macros** abre el modal **Editar meta nutricional** para corregir kcal y macros. **Suplementos** abre **Editar meta de suplementos** para seleccionar los suplementos previstos para esa fecha. Las tomas registradas y la pauta habitual se conservan.
- **Listo** aplica los datos al borrador. Si hay cambios, **Revisar cambios** y el número de modificaciones sustituyen a **Día desbloqueado** en la misma posición. Al tocar el candado abierto, elegir **Revisar cambios** o intentar salir del día, la revisión muestra los valores anteriores y nuevos, incluidas las altas y las eliminaciones. **Guardar y bloquear** confirma juntos los cambios, **Seguir editando** vuelve al borrador y **Descartar cambios** recupera el registro guardado.
- Si se elige copiar o guardar una comida como plantilla mientras el día está desbloqueado, primero se resuelve el borrador. La copia o plantilla toma los alimentos de la comida guardada.

### Bitácora de suplementos

La tarjeta **Suplementos** muestra el progreso de la pauta del día a la derecha, separado de la flecha, por ejemplo **2/3** con un aro. El aro es ámbar mientras quedan tomas en Hoy, rojo cuando quedó una pauta incompleta en el historial y gris para fechas futuras. La pauta completa de Hoy o de una fecha pasada lleva un check verde. El progreso aparece en fechas con pauta. Toda la cabecera abre o cierra la bitácora, con una flecha al extremo derecho.

En Hoy y Mañana, **+ Registrar suplemento** aparece dentro de la tarjeta desplegada cuando hay suplementos en el catálogo. Usa el mismo diseño que **+ Añadir alimento**. Permite seleccionar uno o varios suplementos ya añadidos en **Perfil**, aunque no estén en la pauta del día. La fila **Hora** permite indicar una hora común, usar **Ahora** o dejarla vacía. El mismo suplemento puede registrarse más de una vez. Las tomas de momentos distintos se registran por separado.

Los suplementos pendientes aparecen arriba con un aro gris vacío. Al tocar una fila se abre el registro de ese suplemento, con **Hora** plegada y el botón **Registrar toma**. Las tomas registradas llevan un check verde y muestran la hora a la derecha cuando existe. Se ordenan por hora de toma, con las tomas sin hora al final. Los empates conservan el orden de registro.

Al tocar una toma registrada se abre el panel donde puedes agregar, cambiar o quitar la hora, o elegir **Eliminar toma**. La eliminación pide confirmación en ese mismo panel. Si era la última toma de un suplemento programado para ese día, vuelve a aparecer como pendiente.

### Copiar entre fechas

Se puede copiar un día completo desde el ícono a la derecha de **Comidas del día**, o copiar una comida o alimentos seleccionados. El destino puede ser **Hoy** o **Mañana**. Se pueden ajustar las cantidades y abrir la fila **Hora** de cada comida antes de guardar. Las copias son entradas nuevas que conservan la referencia al alimento original del catálogo y se agregan junto a las comidas de la fecha de destino.

## Mis alimentos

**Alimentos** es el nombre de la pestaña y **Mis alimentos** el título de la pantalla. Aquí se consultan y gestionan las fichas del catálogo. Cada ficha tiene nombre obligatorio y una fila desplegable **Marca** para distinguir productos con valores diferentes.

El **+** junto a **Mis alimentos** abre el formulario de creación. El catálogo agrupa los alimentos activos en una tarjeta con separadores y muestra la cantidad que coincide con la búsqueda. Cada fila incluye el nombre, las kcal a la derecha y debajo la marca y la base por 100 g o 100 ml. Los macros se alinean en tres columnas. **Archivados** tiene su propio contador y se despliega al buscar.

En **Base nutricional** se elige **Por 100 g** o **Por 100 ml**, según la etiqueta del producto. Los seis valores obligatorios se basan en la información general exigida para alimentos envasados por el reglamento chileno. [Reglamento Sanitario de los Alimentos, art. 115](https://www.minsal.cl/wp-content/uploads/2026/05/RSA-Decreto-977-96-actualizado-06-03-2026.pdf)

Los valores de la ficha, las cantidades consumidas y las metas de macros admiten coma o punto decimal. `50,5` y `50.5` se guardan como el mismo número. Las proteínas, los carbohidratos y las grasas admiten hasta dos decimales opcionales al ingresar o modificar el valor. Los cálculos suman los aportes y redondean el total interno a dos decimales. Los resúmenes del catálogo, el diario, las comidas guardadas y las metas muestran gramos enteros por defecto. Al activar **Mostrar decimales en macros** en Perfil, muestran hasta un decimal y omiten el cero decimal. Por ejemplo, `12,54 g` se muestra como `12,5 g`, `12,55 g` como `12,6 g` y `12,0 g` como `12 g`.

| Dato obligatorio por 100 g o 100 ml | Unidad del nutriente |
|---|---|
| Energía | kcal |
| Proteínas | g |
| Grasas totales | g |
| Carbohidratos disponibles | g |
| Azúcares totales | g |
| Sodio | mg |

La ficha puede incluir fibra, grasas saturadas, trans, monoinsaturadas y poliinsaturadas, colesterol, vitaminas y minerales. Estos campos son opcionales y usan las unidades indicadas por la fuente. Para un alimento fresco o a granel se pueden usar valores de una tabla de composición de alimentos.

### Correcciones y datos faltantes

- Las fichas usadas en **Ayer o antes** quedan bloqueadas por defecto. **Corregir ficha** habilita una edición y muestra cuántas comidas se recalcularán. La corrección afecta solo a las comidas vinculadas a esa versión. Al guardar, el historial conserva los valores anteriores, los nuevos y la fecha del cambio. La ficha vuelve al modo de consulta mientras esté activo el bloqueo en Perfil.
- **Nueva versión** sirve cuando cambia la fórmula del producto. Entra en vigor al guardarla y los selectores ofrecen la versión vigente para la fecha de la comida. El catálogo principal muestra la última versión y **Ver versiones** permite consultar las anteriores. Cada comida ya registrada conserva su referencia original.
- **Corregir la cantidad de una entrada** recalcula solo esa entrada y los subtotales que la incluyen.
- **Duplicar ficha** permite crear un alimento independiente, por ejemplo, para otra marca. Archivar un alimento lo retira del buscador y conserva sus aportes en las comidas registradas.
- Un cero informado se guarda como `0`. Un valor desconocido queda ausente y se muestra como tal. La propuesta para un dato obligatorio faltante es dejar la ficha como borrador e indicar qué campo falta para completarla.

En **Perfil → Indicadores nutricionales** puedes elegir los nutrientes que quieres seguir y configurar un mínimo o máximo diario opcional.

## Comidas guardadas

Se puede crear una comida predeterminada desde cero o guardar una comida ya registrada como plantilla, por ejemplo, «Desayuno habitual». Al usarla en el diario, se cargan sus alimentos y cantidades en sus unidades originales. Puedes ajustar las cantidades o desplegar **Nombre** y **Hora** antes de guardar el registro en **Hoy** o **Mañana**.

La plantilla conserva referencias al catálogo. Una corrección de una ficha editable se refleja al volver a usarla. Cada uso genera su propia comida.

## Perfil y metas

- En **Perfil**, la tarjeta personal permite editar nombre, peso, estatura y tipo de entrenamiento. **Metas** comienza con **Objetivo nutricional** (Déficit, Mantenimiento, Volumen o Sin definir). El objetivo y el tipo de entrenamiento son opcionales y no cambian los valores programados. Sigue **Calorías y macros**. **Entreno y Descanso** aparece debajo si están vigentes las metas por tipo de día. Sigue **Suplementos**. Cada sección muestra su configuración vigente y permite editarla y elegir su vigencia. Las próximas vigencias aparecen debajo del resumen. **Configuración** reúne Preferencias del Diario, Indicadores nutricionales y Respaldos. Cada fila abre un modal.
- **Calorías y macros** permite elegir **Meta única**, **Metas por tipo de día** o **Sin meta** antes de ingresar los valores. **Metas por tipo de día** permite definir objetivos distintos para Entreno y Descanso. Con una meta única, el Diario muestra la etiqueta y el objetivo común. Con **Sin meta**, muestra lo consumido y las metas puntuales que se hayan ajustado. En la programación las kcal son obligatorias y los tres campos opcionales de macros se muestran junto a las calorías, igual que en los ajustes por fecha y en el Diario desbloqueado.
- **Calorías y macros** y **Entreno y Descanso** muestran **Programación habitual** y **Ajustes por fecha** como bloques separados en Perfil. En **Calorías y macros**, **Vigente desde** cambia la programación a partir de la fecha elegida. En **Ajustar un día**, **Solo hoy** y **Solo mañana** guardan un objetivo nutricional para una fecha. El ajuste tiene prioridad en su día, incluso si la programación indica **Sin meta**, y se puede editar o quitar desde su fila.
- **Metas por tipo de día** habilita la pauta de **Entreno y Descanso**. En **Semanal**, los días marcados son de Entreno y el resto de Descanso. Para modificar una fecha desde hoy en adelante, **Ajustar un día** abre un formulario que muestra la asignación habitual y permite guardar **Entreno** o **Descanso**. En el Diario, tocar el tipo de día de **Hoy** o **Mañana** alterna entre ambos cuando está configurada la meta correspondiente. Quitar el ajuste devuelve esa fecha a la pauta.
- En **Suplementos** se añaden los elementos al catálogo y se puede programar cada uno para ciertos días de la semana o todos los días. Esta pauta se configura por separado del tipo de día y de las metas nutricionales.
- La fecha **Vigente desde** admite hoy o una fecha futura. Las programaciones futuras guardadas se pueden ajustar desde Perfil. Los ajustes manuales de cada fecha conservan prioridad sobre el patrón.
- **Perfil** muestra el nombre o apodo, el peso actual en kg y la estatura en cm. Los tres son opcionales, se editan en un panel aparte y quedan en el respaldo. Las metas se configuran manualmente.
- En **Preferencias del Diario**, las comidas desplegadas y la hora automática empiezan desactivadas. **Bloquear fichas usadas en días anteriores** empieza activado. Los ajustes de días pasados se realizan desde el Diario.

## Cuadros emergentes

El cuadro y la vista de fondo quedan fijos. Solo el contenido interior se desplaza en vertical cuando supera el espacio disponible, hasta sus extremos. El encabezado y **Cerrar** quedan visibles. Esta regla abarca el calendario, las acciones de cada comida, el registro y la edición, las plantillas y la restauración de respaldos.

Al abrir un cuadro, el foco parte en el título. La tecla **Tab** lleva a **Cerrar** y luego a los demás controles, que muestran su indicador de foco al navegar con el teclado.

## Diseño visual

- Estilo **grafito oscuro, monocromático, minimalista y elegante**.
- Navegación de la primera versión con Diario, Alimentos, Guardadas y Perfil.
- En la esquina superior derecha, un botón cuadrado con el ícono de la sección activa abre el selector desde el borde inferior. **Alimentación** aparece marcada como sección actual con el ícono de cubiertos. **Entrenamiento** y **Peso** se muestran como próximas secciones. La barra inferior da acceso a las pantallas de Alimentación.
- La implementación inicial usa **Instrument Sans**. **Geist** e **Inter** son alternativas disponibles en la comparación visual. La jerarquía usa tamaño, peso y contraste dentro de una sola familia.

### Maquetas de referencia

Estos enlaces apuntan a las maquetas locales del chat.

- [Maqueta inicial de Alimentación](../../../.codex/visualizations/2026/12/06/01a248ea-69a3-74f2-a300-8905df5e0547/alimentacion-iphone.html).
- [Comparación de paletas](../../../.codex/visualizations/2026/12/06/01a248ea-69a3-74f2-a300-8905df5e0547/paletas-alimentacion.html).
- [Maqueta grafito de Dezo y planificación de metas](../../../.codex/visualizations/2026/12/06/01a248ea-69a3-74f2-a300-8905df5e0547/alimentacion-grafito.html). El menú de secciones de esa exploración corresponde a una futura versión con Entrenamiento.
- [Recorrido para registrar y guardar una comida](../../../.codex/visualizations/2026/12/06/01a248ea-69a3-74f2-a300-8905df5e0547/dezo-registro-comida.html).
- [Comparación de tipografías](../../../.codex/visualizations/2026/12/06/01a248ea-69a3-74f2-a300-8905df5e0547/tipografias-dezo.html).
- [Exploración visual del selector de secciones](../../../.codex/visualizations/2026/12/06/01a248ea-69a3-74f2-a300-8905df5e0547/dezo-alternativas-selector.html).
- [Selector de la meta diaria](../../../.codex/visualizations/2026/12/06/01a248ea-69a3-74f2-a300-8905df5e0547/dezo-meta-etiqueta-e-interruptor.html). Variante elegida **Etiqueta que alterna**.

## Arquitectura y publicación

| Parte | Decisión |
|---|---|
| Interfaz | TypeScript en modo estricto, React y Vite. Desarrollo desde Windows. |
| Instalación | PWA con manifiesto, ícono, URL de inicio y alcance de la app. Se agrega a Inicio desde Safari. |
| Alojamiento | GitHub Pages por HTTPS en `https://rod-barrera.github.io/dezo/`. |
| Publicación | GitHub Actions compila y publica `dist`. Vite usa la base `/dezo/` si se publica bajo esa ruta. |
| Datos | IndexedDB en el contexto de la app instalada. |
| Uso sin conexión | Un *service worker* prepara la interfaz para abrirla sin internet después de una primera carga completa. |
| Respaldo | Exportación e importación de un JSON versionado con el catálogo, el diario, las plantillas, las metas y el perfil. |

El repositorio público contiene el código de Dezo. Los datos personales se registran en IndexedDB y los respaldos se guardan por separado. Conviene usar el ícono de Inicio desde el primer registro y mantener una URL estable, porque el almacenamiento depende del sitio y del contexto de la app instalada. [GitHub Pages](https://docs.github.com/es/pages/getting-started-with-github-pages/creating-a-github-pages-site) · [Vite en GitHub Pages](https://vite.dev/guide/static-deploy.html#github-pages) · [Almacenamiento en WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/) · [Apps web en iOS](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/#web-apps)

### Reglas de implementación

- Mantener la interfaz, las reglas de cálculo y el acceso a IndexedDB en módulos identificables. El modelo incluye alimentos, comidas y entradas, plantillas y sus alimentos, perfiles de meta, metas por fecha y perfil personal.
- Usar identificadores estables y guardar las fechas del diario como fechas civiles locales. El cálculo de cada nutriente es `valor por 100 × cantidad consumida / 100`, usando gramos o mililitros según la ficha. La unidad se guarda también en cada entrada y el redondeo se aplica al mostrar.
- Guardar copias, correcciones del Diario y cambios de programación en transacciones completas. Añadir versiones al esquema local para actualizar la app conservando registros existentes.
- Validar la versión, los campos y las referencias de un respaldo antes de importar. Los respaldos usan la versión 18 e incluyen el objetivo, tipo de entrenamiento, preferencias de visualización y los ajustes por fecha de kcal, macros y pauta de suplementos. Se pueden restaurar respaldos de las versiones 1 a 18.

## Orden de trabajo

1. **Cerrar las pantallas pendientes.** Crear y editar alimentos, creación desde una comida, aviso al corregir una ficha usada, copia a fechas con registros, solapamiento de metas y restauración.
2. **Construir el recorrido principal.** Abrir Hoy, crear un alimento, registrar una comida, ajustar la cantidad en vivo y comprobar el recálculo al corregir una ficha editable.
3. **Completar el uso diario.** Comidas guardadas, copias entre fechas, programación de metas, indicadores nutricionales y respaldo restaurable.
4. **Probar la instalación real.** Publicar la PWA y probarla en el iPhone desde Inicio. Verificar apertura sin conexión tras la primera carga, persistencia al cerrar y reabrir, comportamiento de Hoy a medianoche y restauración de un respaldo.

Antes de dar por lista la primera versión, comprobar que las fichas del historial conservan sus valores al duplicarlas o archivarlas, que un cambio de cantidad afecta la entrada correcta, que los ceros se distinguen de datos faltantes y que un respaldo restaurado conserva los vínculos y totales.

## Futuro e ideas por evaluar

### Peso

La propuesta es tener **Peso** como tercera sección. Se podrá registrar un pesaje en kg por fecha, con hora opcional y editable. El peso actual del perfil se tomaría del pesaje más reciente.

El promedio semanal considera los pesajes guardados de lunes a domingo. Junto al promedio se muestra la cantidad de días con datos, por ejemplo **75,3 kg · 4 de 7 días**. Como parte del historial, se propuso comparar promedios semanales y mostrar una gráfica sencilla de evolución.

### Entrenamiento

Registrar rutinas por fecha, manualmente o en vivo, y comparar con la sesión anterior de la misma rutina. Guardar ejercicios, series, pesos, repeticiones y duraciones. Cada sesión conserva lo que se hizo ese día para poder compararla aunque la rutina cambie después.

El modo en vivo guarda el inicio y final de cada serie. Se podrán definir descansos distintos entre series y entre ejercicios, registrar el tiempo planificado y el real, y mostrar todos los tiempos en segundos. Al volver tras un bloqueo, el contador se reconstruye desde las marcas de tiempo. El aviso web previsto es visual y sonoro mientras la app está abierta.

### Otras posibilidades

- **Alimentación.** Marcar favoritos, mostrar alimentos recientes, registrar recetas por peso final y revisar tendencias semanales. Son ideas para priorizar según el uso real de Dezo.
- **Cuenta y sincronización.** Si se necesitan varios dispositivos, se puede evaluar una cuenta privada y una base remota. PostgreSQL con Supabase se evaluó para esa etapa.
- **Versión instalada de iPhone.** Capacitor permitiría reutilizar la interfaz web y programar avisos locales de descanso con el iPhone bloqueado, según los permisos y ajustes de iOS. Las notificaciones push quedan postergadas.
- **ChatGPT.** Se consideró usar la API para proponer un registro a partir de una descripción o conectar ChatGPT al diario. Ambas ideas se evaluarían si aportan valor frente al registro manual.
