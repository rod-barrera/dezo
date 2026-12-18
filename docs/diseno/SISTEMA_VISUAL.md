# Sistema visual de Dezo

La interfaz de Alimentación usa una columna grafito, tipografía clara y botones compactos. La misma composición se mantiene en escritorio. El color comunica principalmente estado, progreso y acciones destructivas.

Para reproducir el diseño conviene cotejar las [capturas reales](REFERENCIAS_VISUALES.md) con las especificaciones de [componentes](COMPONENTES.md) e [interacciones](INTERACCIONES.md). Las medidas siguientes son píxeles CSS con raíz de 16 px. En otras plataformas se deben usar unidades lógicas y respetar el tamaño de texto del usuario.

## Paleta

| Uso | Valor | Aplicación |
|---|---|---|
| Fondo | `#161616` | Pantalla, cuerpo de los diálogos, tema de la PWA |
| Superficie | `#202020` | Tarjetas, cabeceras de diálogos y campos |
| Superficie elevada | `#292929` | Detalles, selección, inicio de degradados |
| Borde / marco | `#3C3C3C` / `#515151` | Divisiones de 1 px / contorno de diálogo |
| Texto / secundario | `#F5F5F5` / `#BCBCBC` | Títulos, consumo / apoyo, unidades, metas |
| Acción principal | `#151515` sobre `#EEEEEE` | Fondo claro, texto oscuro |
| Atención | `#E8B956` | Día desbloqueado, suplemento pendiente hoy, exceso moderado |
| Destructivo | `#FFA6A1` con borde `#B85B59` o blanco sobre `#A23734` | Iniciar borrado / confirmarlo |
| Progreso | `#92D9AF` / `#F28B82` | Registro nutricional / exceso superior al 10 % |
| Cumplimiento | `#79CFA0` | Marca de suplemento, punto de calendario |
| Hoy | `#A0E5BE` | Contorno, relleno al registrar alimentos, letra `#122B21` sobre ese relleno |

Los textos secundarios conservan alto contraste sobre las superficies oscuras. Mantener texto, símbolos y nombres accesibles para interpretar cada estado sin depender solo del color. El foco de teclado general es blanco de 2 px, separado 3 px del control. Algunos campos lo dibujan dentro del contorno para evitar que se recorte. Los botones deshabilitados heredan opacidad 0,56.

## Texto y números

La fuente es **Instrument Sans Variable** incluida en el paquete de la aplicación. Las alternativas de sistema son `system-ui` y `sans-serif`. Los iconos lineales provienen de Lucide. El candado es un dibujo vectorial específico y la llama es un [PNG](../../public/streak-flame.png) con [licencia propia](../../public/streak-flame.LICENSE.txt).

| Elemento | Tamaño | Peso |
|---|---|---|
| Texto base | 16 | 400 |
| Título de pantalla | 28,8 a 37,6 según el ancho | 650 |
| Fecha en el Diario | 16 a 23,2 | 650 |
| Título de diálogo | 21,6 | 620 |
| Nombre de la comida | 17 | 630 heredado |
| Calorías consumidas en el día | 28,8 a 34,4 | 680 |
| Valores de macros diarios | 16 o 14,4 antes del ajuste conjunto | 650 para consumo y 400 para meta y unidad |
| Acción principal | 14,8 | 680 |

Usar cifras tabulares en fechas, cantidades, totales, metas y tablas. El formato es español de Chile, con punto de miles, coma decimal y unidad junto a la cifra. La precisión de visualización es independiente del cálculo. Los números de los tres macros diarios se reducen juntos cuando la celda más exigente lo necesita. La meta y la unidad se dibujan al 80 % del tamaño ajustado.

## Composición adaptable

- Ancho máximo de la columna de contenido de 600 px, centrada. Márgenes internos laterales de 16 px o el área segura si es mayor. Hasta 350 px de ancho se usan 12 px.
- Cabecera de al menos 60 px, con logo y selector de sección en cuadrados de 44 px, borde fino y esquinas redondeadas. Contemplar el área segura superior del dispositivo.
- El contenido reserva 96 px más el área segura inferior para poder desplazar el último elemento por encima de la navegación fija.
- Cuatro pestañas de igual ancho en una barra flotante de hasta 576 px, fondo `#222222`, borde `#404040`, radio 22 px y sombra. Separación lateral e inferior de al menos 12 px. Cada botón mide como mínimo 48 px de alto. Pestaña activa con relleno `#333333`, borde y texto claro.
- Tarjetas generales con radio aproximado de 14 a 16 px y borde de 1 px. El ritmo del Diario es de 9 px entre tarjetas de comida y entre los bloques de energía y suplementos. En Perfil la separación entre grupos es de 16 px.
- Hasta 370 px de ancho se compactan la semana y las etiquetas de macros. Los subtotales del Diario conservan cuatro columnas. Otros resúmenes, como los de Guardadas, pueden pasar a dos. Las filas admiten que nombres largos ocupen más de una línea.

Los valores de referencia se encuentran en [estilos comunes](../../src/styles.css), [Diario](../../src/features/diary.css), [diálogos](../../src/features/app-dialog.css) y [configuración de la PWA](../../vite.config.ts).
