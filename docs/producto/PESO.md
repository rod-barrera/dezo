# Peso · Propuesta en estudio

Hoy se puede guardar un único peso actual en kg en [Perfil](../funcionalidad/PERFIL.md). La sección Peso aparece como próxima.

La idea es registrar pesajes por fecha civil, con hora opcional y editable, y tomar el dato más reciente como peso del perfil. Una semana abarcaría lunes a domingo. Se mostraría el promedio de los días con registro y su cobertura. Por ejemplo, cuatro días con 75, 75,4, 75,2 y 75,6 kg darían **75,3 kg · 4 de 7 días**. Un día sin medición se excluye.

Antes de construir, decidir cómo tratar varias mediciones el mismo día, cómo ordenar pesajes sin hora, cómo migrar el peso actual sin inventar su fecha, cómo resolver una eliminación y si conviene mostrar tendencias. Conservar el valor del perfil en respaldos existentes mientras se decide ese contrato.
