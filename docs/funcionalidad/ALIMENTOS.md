# Mis alimentos

La pestaña **Alimentos** administra el catálogo. Una familia representa un producto. Cada versión de su ficha conserva un identificador propio al que apuntan las porciones.

### ALI-001 Alta y validación de la ficha

El botón **+** de **Mis alimentos** abre el alta. El nombre es obligatorio incluso en un borrador. La marca es opcional y se despliega al tocarla. Recortar los extremos de ambos textos al guardar y omitir una marca vacía. Los nombres pueden repetirse.

Elegir la base de la etiqueta, **100 g** de forma inicial o **100 ml**. Los valores corresponden siempre a esa base.

| Campos | Unidad | Obligación |
| --- | --- | --- |
| Energía | kcal | Obligatorio |
| Proteínas, grasas totales, carbohidratos disponibles, azúcares totales | g | Obligatorio |
| Sodio | mg | Obligatorio |
| Fibra, grasas saturadas, trans, monoinsaturadas y poliinsaturadas | g | Opcional |
| Colesterol, calcio, hierro, potasio, magnesio, zinc y vitamina C | mg | Opcional |
| Vitaminas A, D y B12 | µg | Opcional |

Se admite coma o punto como separador decimal. Los valores son no negativos. Proteínas, grasas totales y carbohidratos disponibles admiten hasta dos decimales en las entradas nuevas o modificadas. Se mantiene la precisión anterior de un campo heredado sin cambios. Un cero es un dato informado. La ausencia de un campo opcional representa información desconocida.

Si faltan valores obligatorios, una ficha nueva o un borrador admite **Guardar borrador**. Terminarlo exige completar los seis valores y fija la fecha de alta al día local en que se completó. Las fichas completas y las versiones nuevas exigen los seis valores al guardar. Un campo inválido impide guardar incluso como borrador.

### ALI-002 Catálogo y búsqueda

La lista principal muestra la última ficha de cada familia, incluidos los borradores. Separa activas y archivadas con contadores propios. Cada fila indica nombre, marca si existe, base, energía y tres macros. Un macro desconocido se representa con una raya. El candado indica bloqueo por uso anterior.

Ordenar por nombre y luego por marca con las reglas de español de Chile. La búsqueda de **Mis alimentos** separa las palabras por espacios. Todas deben estar presentes, en cualquier orden, en el texto de nombre y marca. Ignora mayúsculas y diacríticos. Buscar `CAMpO plata` encuentra **Plátano · Campo**. Una búsqueda vacía muestra el catálogo completo. **Archivados** se abre al buscar o al quedar sin resultados activos.

### ALI-003 Vigencia y versiones

**Nueva versión** parte de la ficha vigente, completa y activa. Al guardar, crea un identificador nuevo en la misma familia, con vigencia desde la fecha local actual. Permite cambiar la unidad. El orden de incorporación decide cuál es la última, incluso si varias versiones tienen la misma fecha. **Ver versiones** las presenta en orden inverso y permite abrir cada una.

Para una nueva porción en una fecha concreta, excluir familias cuya última ficha esté archivada o en borrador. Luego elegir, por familia, la última ficha completa incorporada cuya vigencia haya comenzado. Las fichas heredadas sin fecha se consideran disponibles desde el inicio. Si ninguna versión es aplicable, omitir la familia. Los selectores sin fecha usan la versión actual.

Las comidas y plantillas existentes conservan el identificador y la unidad de la versión elegida. Por ejemplo, una bebida registrada en gramos el lunes seguirá usando la ficha en gramos si el martes se crea otra en mililitros. Un registro nuevo del martes usará la versión en mililitros.

### ALI-004 Corrección, bloqueo y conflictos

Una versión anterior siempre se abre en consulta. La versión actual se abre en consulta si figura en una comida anterior a hoy y la preferencia de bloqueo está activa. **Corregir ficha** habilita una edición de esa versión. Al cerrarla se vuelve a evaluar el bloqueo. Cualquier referencia en comidas o plantillas impide cambiar la unidad de esa versión, incluso con el bloqueo desactivado.

Antes de guardar se informa cuántas comidas están vinculadas. Contar cada comida una sola vez aunque tenga varias porciones de la ficha. Conservar en el formulario la versión leída al abrir y los identificadores de esas comidas. Al confirmar, verificar la identidad, vigencia, valores, estado, cantidad de correcciones y vínculos contra el almacenamiento actual. Si hay conflicto, pedir reabrir la ficha. Una notificación de otra pestaña puede actualizar el catálogo durante la edición.

Guardar valores nuevos en una ficha completa añade una corrección con fecha y hora, valores anteriores y posteriores y cantidad de comidas afectadas. Una edición sin cambios deja intacto el historial. Los totales se recalculan desde los vínculos a esa versión. Este historial pertenece a la ficha del catálogo.

### ALI-005 Duplicar, archivar y restaurar

**Duplicar ficha** copia los valores, la marca y la unidad, añade «(copia)» al nombre y da origen a una familia independiente. Mantiene el estado de borrador si corresponde. La copia comienza activa y sin correcciones previas.

**Archivar** y **Restaurar** se aplican a la última versión de la familia. Archivar la retira de los selectores de nuevas porciones y conserva todos sus aportes y referencias. La interfaz ofrece archivo reversible para retirar una ficha.

## Verificación

- [Control del catálogo](../../src/features/Foods.tsx), [versiones y correcciones](../../src/foodCatalog.ts) y [selección por fecha](../../src/model.ts).
- [Pruebas de versiones, recálculo y precisión](../../tests/model.test.ts) y [protección ante conflictos y unidades](../../tests/perfil.test.ts).
- Comprobación en dos pestañas de la misma instalación. Abrir una ficha de 100 kcal en ambas, cambiar el nombre en A, guardar 150 kcal en B, esperar a que A reciba la actualización e intentar guardar en A. Debe aparecer el aviso para reabrir y deben conservarse las 150 kcal.
