# Casos de uso para verificar Alimentación

Usar una instalación desechable. Las restauraciones sustituyen su contenido. Registrar la revisión de Git, la plataforma, el resultado y cualquier diferencia. Los cuatro primeros recorridos se ejecutan en `catalog_journey` de [smoke.py](../../scripts/smoke.py).

## CU-01 Alta, borrador y búsqueda · ALI-001 y ALI-002

1. En una instalación vacía crear **Plátano** de marca **Campo** y guardar sin completar la ficha.
2. Buscar `CAMpO plata` y comprobar que aparece la ficha marcada como borrador.
3. Completar la base por 100 g con energía 100, proteínas 1,15, grasa 0, carbohidratos 20, azúcares 2 y sodio 1.
4. Guardar. La ficha debe dejar de ser borrador y aparecer en los selectores elegibles.

## CU-02 Registrar una porción · COM-002 y DIA-003

En Hoy, abrir Nueva comida. Sin escribir, el buscador de este formulario está vacío. Buscar `platano`, elegir la ficha anterior e indicar 130 g. Guardar sin nombre ni hora. Se esperan **130 kcal** y **2 g** de proteína con la preferencia inicial. El cálculo interno de proteínas redondea 1,495 a 1,50. La primera comida se titula Comida 1.

## CU-03 Copiar a otra fecha · COM-005

Activar Planificar días futuros. Abrir Copiar día, verificar Mañana, cambiar la copia a 50 g y confirmar. La tarjeta del destino debe mostrar 50 kcal en la cifra principal, sin resumen adicional. La racha se conserva. Volver mediante Calendario e Ir a Hoy. Hoy conserva sus 130 kcal. Como extensión manual, copiar otra vez al destino ocupado, desmarcar una porción y comprobar que las comidas previas permanecen.

## CU-04 Archivar y restaurar una ficha · ALI-005

Archivar Plátano. La ficha aparece en Archivados. En Hoy se conservan las 130 kcal y una búsqueda al crear otra comida deja de ofrecerla. Restaurar la ficha en Alimentos. Como extensión manual, duplicarla, cambiar la marca y confirmar que queda una familia separada y sin correcciones propias.

## CU-05 Datos históricos, plantilla y racha · RES-004, RAC-001 y COM-006

Fijar Hoy en 18 de diciembre de 2026. Restaurar la [muestra v18](../../tests/fixtures/backups/v18.json). El resumen debe contar dos fichas, una comida, una toma, una plantilla, una fecha con ajustes y dos vigencias. La racha parte en uno. Usar Colación en Hoy. La copia carga 200 ml y da 160 kcal. La racha sube a dos. Cambiar a 125,5 ml. La plantilla mantiene 200 ml.

## CU-06 Corrección conjunta · DIA-005 y DIA-006

Sobre la misma muestra, abrir Ayer. Comprobar que el candado es informativo. Activar Permitir corregir días anteriores y volver a Ayer. Comprobar que no aparece el botón de añadir. Desbloquear y cambiar la porción de 125 a 150 g. La revisión identifica ambos valores. Descartar devuelve 125 kcal. Repetir y guardar deja 150 kcal. En una prueba adicional, cambiar macros y pauta junto con la cantidad. Guardar todo debe afectar solo a esa fecha y conservar la pauta habitual.

## CU-07 Ediciones simultáneas y desconexión · COM-004, SUP-003 y RES-005

Abrir el mismo editor de ml en dos pestañas. Escribir 999 en la primera, confirmar 100 en la segunda y tratar de guardar la primera. La operación debe rechazarse. Repetir con dos horas distintas de la misma toma. Recargar sin red una vez activo el servicio de caché. Exportar y comprobar 100 ml y la hora confirmada en la segunda pestaña. El guion también rechaza un archivo inválido y simula el cambio de fecha al volver al primer plano.

## CU-08 Vigencias y excepciones · MET-001 a MET-006

Probar con las metas apagadas y luego con Meta única y Por tipo de día. Solo el último modo habilita la programación semanal. Marcar lunes, dejar martes sin marcar y hacer una excepción de Entreno para el martes. Comprobar el martes antes y después de quitarla. Crear una meta puntual en un día sin meta habitual. Debe verse solo en ese día. Cambiar después la pauta de suplementos y verificar que conserva la programación nutricional. Para valores exactos, consultar M01 a M03 de los [vectores](../../tests/fixtures/contratos.json).

## CU-09 Dispositivo físico · DIA-001, RAC-003 y PER-003

En Safari y desde Inicio del iPhone, verificar el teclado nativo de hora, el foco y la última acción de un diálogo largo, la navegación por deslizamiento sobre un botón y sobre el fondo vacío, el paso por medianoche, la instalación sin red tras una carga correcta y la persistencia al cerrar por completo. Guardar y restaurar un archivo de prueba. Registrar versión de iOS, modo de apertura y resultado por separado. Estos pasos requieren un dispositivo real.
