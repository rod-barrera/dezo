# Referencias visuales de Alimentación

Estas capturas corresponden a la aplicación compilada a 390 × 844 px. El [guion de verificación](../../scripts/visual.py) crea datos ficticios, fija la fecha local en el viernes 18 de diciembre de 2026 e importa el ejemplo mediante **Perfil → Respaldos**. Los valores permiten comprobar el diseño con registros reproducibles.

| Diario | Revisión de un día pasado |
|---|---|
| [![Preentreno abierto, Postentreno plegado y barras de progreso](referencias/desplegada-390.png)](referencias/desplegada-390.png) | [![Diferencias de tipo de día y metas antes de confirmar](referencias/revision-390.png)](referencias/revision-390.png) |
| **Mis alimentos** | **Perfil** |
| [![Fichas por 100 g y 100 ml, algunas con candado](referencias/alimentos-390.png)](referencias/alimentos-390.png) | [![Datos personales, metas y configuración de Perfil](referencias/perfil-390.png)](referencias/perfil-390.png) |

## Criterios para otra plataforma

- La primera imagen combina tres estados de las barras de macros. Faltan proteínas, los carbohidratos superan la meta menos del 10 % y las grasas la superan más del 10 %. La tarjeta abierta permite ver separadores y subtotales junto a la tarjeta plegada.
- La segunda imagen muestra cómo un toque sobre el tipo de día genera cuatro diferencias. La meta de proteínas es idéntica en las dos pautas y queda fuera de la lista. Ver [Diario](../funcionalidad/DIARIO.md).
- En el catálogo, comprobar el candado en las fichas usadas en días pasados y la unidad de la leche. En Perfil, comprobar el orden de las metas y la posición de la navegación flotante.
- Al cambiar de motor gráfico, priorizar la jerarquía, el ancho útil, la legibilidad de las unidades, la accesibilidad del último control y el comportamiento descrito en [interacciones](INTERACCIONES.md). Las métricas tipográficas se detallan en el [sistema visual](SISTEMA_VISUAL.md).

## Cómo reproducir la comparación

Se necesita Python 3 con Playwright y Chromium. El guion usa el ejecutable `chromium` del sistema, el navegador instalado por Playwright o una ruta explícita mediante `--chromium`. En un entorno Python aislado, desde la raíz del proyecto y con las dependencias de Node instaladas, ejecutar lo siguiente.

```sh
python3 -m pip install playwright==1.62.0
python3 -m playwright install chromium
npm run build
python3 scripts/visual.py --output /tmp/dezo-visual
```

Para comparar dos versiones, conservar aparte el directorio compilado de la versión anterior. Ambas compilaciones deben usar la ruta pública `/dezo/`. Indicar la carpeta anterior con `--baseline`. Se puede sustituir la compilación actual con `--dist`.

```sh
python3 scripts/visual.py --baseline /tmp/dezo-initial-dist --output /tmp/dezo-comparacion
```

El servidor escucha en la interfaz local y cada ancho usa un contexto aislado. Las carpetas `antes` y `despues` contienen los PNG. El informe `resultado.json` registra la versión del navegador, el instante del ejemplo, las huellas SHA-256 y las diferencias. Una diferencia devuelve un código de salida distinto de cero. Inspeccionar ambos archivos antes de aceptar una actualización. Para renovar las cuatro referencias, copiar las imágenes correspondientes desde `despues` y revisar el cambio en Git.

## Alcance de la comprobación

Cada compilación produce 36 capturas. Se recorren **320 × 700**, **390 × 844** y **1280 × 900** a escala 1, con idioma `es-CL`, zona `America/Santiago` y movimiento reducido.

| Grupo | Estados del guion |
|---|---|
| Diario | `sin-meta`, `diario`, `desplegada`, `cantidad`, `hora` |
| Navegación y edición | `calendario`, `desbloqueado`, `revision` |
| Otras vistas | `alimentos`, `guardadas`, `perfil`, `secciones` |

Se verifica el foco inicial del editor de cantidad, Tab, Escape, el uso del calendario con teclado y el descarte de la revisión. El guion detecta errores de página y desbordes horizontales superiores a 1 px en documento, cuerpo de diálogos y celdas de macros. Espera a que se hayan cargado las fuentes. Desactiva el servicio de caché de la PWA para aislar cada compilación.

## Resultado de la depuración

Al comparar la compilación de partida `ac03bb4` con la compilación depurada en Chromium 156.0.8078.79 sobre Linux y Playwright 1.62.0, **las 36 parejas de PNG resultaron idénticas**. No se detectaron errores de página ni desbordes en los elementos medidos.

Las primeras pruebas mostraron dos formas de suavizar el borde del logo, incluso al comparar la misma compilación. La variación afectaba a 74 píxeles del contorno, hasta cuatro niveles por canal de color. Tras cada carga, el guion abre y cierra **Secciones** para que la cabecera se vuelva a pintar antes de comparar. Se mantienen la imagen entera y la comprobación exacta de cada archivo.

La comparación cubre el área visible en esos estados. Quedan fuera el primer fotograma, el cuadro de confirmación del respaldo, el desplazamiento completo de listas largas, el teclado virtual, las animaciones y los gestos físicos. En un iPhone conviene repetir la navegación, la selección de hora y la edición con el teclado abierto tanto en Safari como desde Inicio. La [prueba de recorrido](../../scripts/smoke.py) comprueba la restauración y la recarga sin conexión por separado.
