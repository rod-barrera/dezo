# Cómo mantener Dezo

Leer [DEZO.md](DEZO.md) y las reglas del área antes de modificarla. Conservar la fecha local, las referencias a fichas y los datos históricos es prioritario.

## Cambiar una regla

1. Buscar el identificador en la [matriz](docs/calidad/TRAZABILIDAD.md). Reutilizarlo para corregir la misma regla. Si se crea otra, asignar el siguiente código de su área. Retirar un identificador con una nota de sustitución, sin reciclarlo.
2. Reproducir el comportamiento previo con datos ficticios. Para un fallo, dejar una prueba que falle antes de corregirlo. Añadir un caso de frontera cuando sea pertinente.
3. Cambiar la lógica de dominio y actualizar las pantallas afectadas. Comprobar permisos, errores de guardado, lectura desde otra pestaña y funcionamiento sin conexión según corresponda.
4. Documentar el comportamiento en el archivo funcional con un encabezado de forma `### COM-007 Título`. Añadir una fila a la matriz con tres vínculos. El primero usa el identificador como texto. El segundo incluye un símbolo de implementación. El tercero usa un texto identificable de la prueba o un caso de uso. El verificador comprueba que esos textos existan en sus respectivos archivos.
5. Actualizar el [registro de cambios](CHANGELOG.md), el motivo de una [decisión](docs/decisiones/README.md) si afecta a otras áreas y los ejemplos portables si cambian resultados.
6. Ejecutar `npm run verify` y las [pruebas de navegador](docs/calidad/PRUEBAS.md) aplicables. Revisar `git diff --check` y hacer commits pequeños que expliquen el cambio.

## Datos y compatibilidad

- Una modificación del respaldo necesita una decisión explícita sobre compatibilidad. Conservar los lectores anteriores, versionar cambios incompatibles y actualizar modelo, migraciones, muestras y pruebas. La versión de IndexedDB se decide de forma independiente.
- Para regenerar el contrato estructural ejecutar `npm run schema:write` y revisar el diff. Conservar el archivo de la versión anterior si se introduce otra versión. El archivo generado no reemplaza las validaciones de referencias.
- Cambiar resultados esperados solo tras revisar el motivo. Separar un error en la referencia de un defecto de la implementación nueva.
- No subir respaldos reales, perfiles del navegador, credenciales o capturas con información personal. Los ejemplos del repositorio son sintéticos.

## Interfaz y publicación

Reutilizar los componentes documentados. Si cambia una pantalla, comparar con la compilación anterior y actualizar las referencias intencionalmente. Si cambia la interacción en iPhone, registrar qué se probó en Safari y qué se probó únicamente en Chromium.

Antes de publicar, comprobar la rama, el estado de Git, la versión del formato y las notas pendientes. La publicación en Pages se inicia por separado desde Actions. Confirmar la ejecución exitosa y la ruta servida antes de anunciar una publicación. Ante un problema, identificar el commit afectado y comprobar compatibilidad de datos antes de revertir la aplicación.
