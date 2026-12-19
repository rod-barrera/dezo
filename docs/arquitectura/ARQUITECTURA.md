# Arquitectura de la aplicación web

Dezo es una aplicación de una página. Vite compila TypeScript estricto y React para servir archivos estáticos. El navegador mantiene los datos. La documentación funcional, las muestras JSON y los resultados esperados definen el comportamiento para una implementación alternativa.

## Mapa del código

| Responsabilidad | Entrada y límites |
|---|---|
| Inicio y navegación | [main.tsx](../../src/main.tsx) monta React. [App.tsx](../../src/App.tsx) mantiene sección, fecha seleccionada, fecha local, último estado confirmado, avisos y acciones de respaldo. |
| Lógica independiente de la interfaz | [model.ts](../../src/model.ts) define tipos, campos, metas, selección de fichas y cálculos. [calendar.ts](../../src/calendar.ts) opera con fechas civiles y rachas. [goalProgress.ts](../../src/goalProgress.ts) calcula el avance. |
| Cambios del dominio | [foodCatalog.ts](../../src/foodCatalog.ts) valida versiones y correcciones. [meals.ts](../../src/meals.ts) gestiona nombres, orden, identidad y edición de porciones. [supplements.ts](../../src/supplements.ts) resuelve pauta y tomas. |
| Diario | [Diary.tsx](../../src/features/Diary.tsx) coordina fecha, gestos, tarjetas y acciones. [MealComposer.tsx](../../src/features/MealComposer.tsx) comparte formulario y subtotales con [Guardadas](../../src/features/SavedMeals.tsx). [DayGoals.tsx](../../src/features/DayGoals.tsx) muestra el consumo y las metas. |
| Edición pasada | [useDiaryCorrection.ts](../../src/features/useDiaryCorrection.ts) administra el borrador. [diaryCorrection.ts](../../src/diaryCorrection.ts) calcula las diferencias, valida los conflictos y confirma la fecha. |
| Entrenamiento | [Training.tsx](../../src/features/Training.tsx) presenta las cuatro pestañas. [training.ts](../../src/training.ts) valida el estado y calcula planificación, comparación y racha. |
| Otros formularios | [Foods](../../src/features/Foods.tsx), [Profile](../../src/features/Profile.tsx), [GoalPlanning](../../src/features/GoalPlanning.tsx) y [SupplementDiary](../../src/features/SupplementDiary.tsx) reúnen los recorridos de cada área. |
| Almacenamiento e intercambio | [storage.ts](../../src/storage.ts) abre IndexedDB y delimita transacciones. [backup.ts](../../src/backup.ts) valida con Zod, normaliza formatos históricos y produce el respaldo. |
| Presentación compartida | [AppDialog](../../src/features/AppDialog.tsx), [OptionalField](../../src/features/OptionalField.tsx), [DiaryTimeField](../../src/features/DiaryTimeField.tsx) y [estilos base](../../src/styles.css). |

## Flujo de datos

1. Al iniciar, leer y validar la instalación local. Diferenciar almacenamiento vacío de error de lectura.
2. Calcular por fecha los objetivos, comidas y tomas. La interfaz refleja la última instantánea confirmada o el borrador desbloqueado. Racha y recientes parten de los registros confirmados.
3. Un formulario prepara valores locales. Al confirmar entrega una función de cambio que recibe el estado actual de la transacción. Evitar escribir una copia completa tomada al abrir el formulario.
4. En días desbloqueados se valida primero el borrador en memoria. **Guardar y bloquear** comprueba cambios concurrentes y confirma la fecha completa. El resto de las ediciones se valida al guardar.
5. Al finalizar la escritura, actualizar la interfaz y notificar otras pestañas. Los totales se calculan desde las porciones y los identificadores. La importación confirmada reemplaza el conjunto.

La validación de forma y referencias ocurre en cada escritura. Las reglas de fecha y de conflicto dependen de la operación, por lo que un cambio nuevo necesita las comprobaciones correspondientes en la función que se ejecuta dentro de la transacción. Consultar [persistencia](PERSISTENCIA.md).

## Instalación y distribución

- [vite.config.ts](../../vite.config.ts) usa la raíz en desarrollo y por defecto `/dezo/` en producción. El manifiesto y su alcance usan la misma base. La ruta puede configurarse con `VITE_BASE_PATH`.
- El servicio de caché precarga la aplicación, fuentes e iconos. Una actualización disponible se ofrece con **Actualizar** y resuelve primero la edición pendiente del Diario. La caché de archivos se puede regenerar independientemente de la base local.
- El [flujo de Pages](../../.github/workflows/pages.yml) se inicia manualmente. Instala el árbol fijado por [package-lock.json](../../package-lock.json), ejecuta las pruebas y el control documental, compila y publica solo `dist`. El repositorio no contiene datos de la instalación del usuario.
- En iPhone, usar Safari para añadir la aplicación a Inicio. Conservar el mismo origen y probar el contexto instalado, especialmente antes de trasladar los datos.

## Límites técnicos

La base guarda una instantánea completa. Su lectura y validación crecen con el volumen acumulado. El Diario reutiliza el índice de fichas entre las tarjetas y el editor reutiliza el suyo en los subtotales. Antes de fragmentar la base conviene medir el recorrido con muchos años de datos y conservar la atomicidad de las correcciones. Evitar una segunda fuente de verdad para totales o rachas.

Más información en [almacenamiento de WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/), [aplicaciones web de iOS](https://webkit.org/blog/13966/webkit-features-in-safari-16-4/) y [publicación estática de Vite](https://vite.dev/guide/static-deploy.html#github-pages).
