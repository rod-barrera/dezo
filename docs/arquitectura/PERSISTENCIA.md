# Persistencia local y recuperación

Las reglas [RES-001 a RES-005](../funcionalidad/RESPALDOS.md) se implementan en [storage.ts](../../src/storage.ts), [backup.ts](../../src/backup.ts) y [App.tsx](../../src/App.tsx). Una reconstrucción puede usar otro motor si conserva estas garantías.

## Límites del almacenamiento

| Elemento | Valor actual |
|---|---|
| Motor | IndexedDB, local al origen y contexto de almacenamiento del navegador |
| Base | `dezo-alimentacion`, versión de estructura 4 |
| Almacén y clave | `state`, clave externa `current` |
| Valor | Un objeto con el contenido de [data](MODELO_DE_DATOS.md) |
| Canal entre pestañas | `BroadcastChannel("dezo-alimentacion")`, mensaje `"updated"` |
| Archivo de intercambio | [JSON v21](../reconstruccion/respaldo-v21.schema.json) con metadatos de exportación |

La base local y el archivo tienen versiones independientes. El servicio de caché de la PWA permite recargar la interfaz sin conexión tras la instalación. Los registros personales permanecen en IndexedDB. Una limpieza de datos del sitio, cambio de origen o pérdida del dispositivo puede dejar la información inaccesible. Antes de cambiar de instalación, exportar una copia privada y comprobar que se puede restaurar. El JSON contiene datos legibles, sin cifrado propio.

## Ciclo de vida y escrituras

1. Abrir o reutilizar la conexión. Crear el almacén en la primera apertura. Para una base anterior, aplicar la [migración](MIGRACIONES.md) dentro de la transacción de actualización.
2. En la lectura, si falta la clave, generar el estado inicial en memoria. Si la clave existe, validar el objeto completo. Un registro ilegible produce un error de apertura y ofrece **Reintentar**. No sustituirlo por un estado vacío.
3. En cada guardado, abrir una transacción de lectura y escritura y volver a leer la clave. Validar lo leído y aplicar el cambio a esa versión. El editor comprueba los conflictos que podrían invalidar lo revisado, por ejemplo una cantidad que otra pestaña acaba de modificar.
4. Validar el resultado completo y escribirlo en la misma transacción. Una excepción, un dato inválido o un fallo de escritura abortan la operación. Comunicar éxito al finalizar la transacción. La copia de un día, la restauración y la confirmación de correcciones se guardan cada una en una sola operación.
5. Actualizar la vista y, si se admite el canal, avisar a las otras pestañas para que vuelvan a leer. El mensaje solo indica que hay cambios. Las ediciones temporales de un día se conservan en memoria hasta confirmar o descartar. Cerrar o recargar la aplicación puede perder un borrador.
6. Ante una solicitud de cambio de versión, cerrar la conexión para permitir la actualización. Si el navegador termina la conexión o falla la apertura, eliminar la referencia en memoria y abrir otra en el siguiente intento.

Las transacciones serializan escrituras al almacén. Un formulario abierto puede contener valores antiguos y requiere una validación propia en el momento de confirmar. El canal entre pestañas tampoco sincroniza otros dispositivos. La restauración confirmada reemplaza el estado completo con el contenido del archivo.

## Pruebas reproducibles

Desde la raíz del repositorio, con dependencias de Node instaladas, Python 3, el paquete Python `playwright` y Chromium disponible en el sistema o instalado por Playwright, ejecutar en un entorno de pruebas.

```sh
python scripts/storage.py
npm run build
python scripts/smoke.py
```

[storage.py](../../scripts/storage.py) inicia un servidor Vite local, usa un perfil efímero por caso y comprueba las siguientes condiciones con IndexedDB real.

| Caso | Resultado esperado |
|---|---|
| `transactions` | Tres incrementos consecutivos elevan el peso de prueba de 70 a 76. Una escritura con referencias rotas y otra cancelada no cambian el resultado. |
| `migration` | La base de prueba pasa de versión 1 a 4 y conserva las asignaciones finales de la [muestra v13](../../tests/fixtures/backups/v13.json). |
| `rollback` | Con la misma muestra y una referencia rota, la apertura falla. La base conserva la versión 1 y el objeto original, incluidos los campos antiguos. |
| `reconnect` | Tras cerrar la conexión y simular el evento de cierre inesperado, la nueva lectura recupera el peso guardado. |

[smoke.py](../../scripts/smoke.py) usa la compilación local y un origen temporal. Comprueba la restauración desde la interfaz, la revisión de un día pasado, la edición en dos pestañas, la recarga sin conexión y la exportación. Una instalación real desde Inicio en iOS requiere además validar la conservación de datos en ese contexto de WebKit.
