# Reglas de Entrenamiento

**Entrenamiento → Perfil → Tipo de entrenamiento** permite guardar Fuerza, Resistencia, Mixto, Otro o Sin entrenamiento. Sin definir quita el dato. Se conserva la misma clave `profile.trainingType` y las rutinas son independientes.

### ENT-001 Calendario y programación

Cada fecha civil usa la última versión semanal vigente desde una fecha menor o igual a la consulta. Los siete lugares corresponden a lunes–domingo. Un valor nulo representa descanso. Cada día activo incluye grupos y una secuencia de ejercicios con metas de series, repeticiones y pausa. Cada edición semanal guarda desde Hoy los siete lugares, preservando el resto de la semana. Los ejercicios creados dentro del editor de rutina se confirman al guardar la rutina.

Añadir un ejercicio al Diario o registrar la primera serie fija una copia de la programación. Hay una sesión por fecha, incluso en días libres. Al quitar un ejercicio se eliminan sus series de esa sesión tras confirmar. Descartar toda la sesión vuelve al plan vigente para esa fecha. El futuro solo permite consulta.

### ENT-002 Series y comparación

Cada ejercicio tiene identificador estable, nombre, grupo y equipo o variante. Se compara por identificador y posición de serie con la sesión finalizada anterior más reciente que contenga series de ese ejercicio. El historial presenta esas sesiones de más reciente a más antigua. Volumen en kg = suma de kg × repeticiones. Para peso corporal se registra 0 kg de carga externa.

El descanso previo se guarda en segundos enteros o nulo si se desconoce. Con cálculo automático en Hoy, al abrir una nueva serie se toma la diferencia entre el instante de apertura y el guardado de la anterior del mismo ejercicio. Truncar a segundos y limitar a 0–86400. Es editable. La primera serie carece de pausa automática. La corrección posterior conserva el instante final original. El reloj del Diario indica el tiempo desde el último guardado de serie de la sesión y se oculta tras una hora. Las fechas pasadas se registran manualmente.

### ENT-003 Finalización y racha

Una o más series permiten finalizar con confirmación, aunque falten objetivos. Reabrir excluye la sesión hasta finalizar de nuevo. Cada fecha finalizada hasta Hoy suma una vez, incluidas las sesiones libres. Una fecha programada sin completar reinicia la cuenta al pasar al día siguiente. Se usa el plan de la sesión si existe. Un descanso sin sesión mantiene la cuenta. Sin rutina, solo se cuentan días completados y no hay faltas programadas. La racha y el calendario de Alimentación son independientes.

### ENT-004 Persistencia y respaldo

El navegador guarda cada operación confirmada. Si cambió el estado de Entrenamiento desde la apertura del editor, se rechaza la escritura para volver a revisar. Se conserva la sección de Alimentación durante estas escrituras. Restaurar reemplaza ambas secciones. Un archivo previo a v20 no contiene entrenamiento. Exportar antes de restaurar.
