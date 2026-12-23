# Pruebas y criterios de aceptación

DIA-003 y COM-007 se comprueban en [pruebas de comidas](../../tests/meals.test.ts) y [recorrido del Diario](../../scripts/smoke.py). Al pasar de Mañana a Hoy, las 120 kcal de una comida pendiente pasan de la cifra principal al tramo gris, sin sumar a la racha.

Ejecutar `python3 scripts/macros.py` tras compilar. El [recorrido](../../scripts/macros.py) comprueba el selector integrado a 320, 390 y 1280 px, el bloqueo de Restante sin kcal, la cancelación y confirmación de su traslado con conservación de gramos, el recálculo en vivo, el cambio de peso con ambas decisiones, horas, navegación y una corrección histórica. [Casos de cálculo](../../tests/macroGoals.test.ts).

Tras generar dist, ejecutar `python3 scripts/preferences.py` para verificar el perfil vacío a 320 px, la edición de cada columna, la semana y el catálogo al desactivar y reactivar suplementos. [Pruebas de preferencias y permisos](../../tests/preferences.test.ts) y [recorrido](../../scripts/preferences.py).

Ejecutar desde la raíz con Node.js 22.12 o posterior. Usar datos ficticios. La primera instalación requiere acceso al registro de paquetes.

```sh
npm ci
npm run verify
```

## Qué comprueba cada comando

| Comando | Alcance |
|---|---|
| `npm test` | Archivos TypeScript de [tests](../../tests). Incluye escenarios de dominio, regresiones, formatos históricos y vectores portables. |
| `npm run check` | Tipos estrictos del código, pruebas y configuración de Vite. Impide variables y parámetros sin uso y caídas involuntarias de casos en switch. |
| `npm run docs:check` | Compara el esquema generado con el guardado, comprueba enlaces locales y verifica correspondencia de reglas y referencias de la matriz. |
| `npm run build` | Comprueba tipos y genera la PWA en `dist`. |
| `npm run verify` | Ejecuta pruebas, control documental y compilación en ese orden. |
| `npm audit` | Consulta avisos de dependencias. Guardar el resultado junto con la fecha y versión si se investiga una actualización. |

El [flujo de publicación](../../.github/workflows/pages.yml) ejecuta las verificaciones de Node antes de publicar. Las pruebas con navegador se ejecutan aparte.

## Navegador

Usar un entorno de Python 3.10 o posterior con Playwright y Chromium. En Windows, usar `python` en lugar de `python3` si corresponde. Si ya se dispone del ejecutable de sistema `chromium`, se puede omitir la instalación de su copia de Playwright.

```sh
python3 -m pip install playwright==1.62.0
python3 -m playwright install chromium
npm run build
python3 scripts/smoke.py
python3 scripts/storage.py
python3 scripts/visual.py --output /tmp/dezo-visual
```

- [smoke.py](../../scripts/smoke.py) realiza los dos recorridos principales en Chromium con una fecha fija, locale chileno y dos pestañas. Incluye CU-01 a CU-07 en su ruta principal. Las extensiones manuales se describen en [casos de uso](CASOS_DE_USO.md).
- [storage.py](../../scripts/storage.py) abre un servidor Vite local y verifica escrituras, migración, reversión y reconexión. Véanse [datos y límites de las pruebas](../arquitectura/PERSISTENCIA.md).
- [visual.py](../../scripts/visual.py) genera 36 capturas y revisa desbordes. Añadir `--baseline RUTA_A_DIST_ANTERIOR` para comparar dos compilaciones. Conservar el directorio anterior antes de volver a compilar. Consultar [referencias visuales](../diseno/REFERENCIAS_VISUALES.md).

Los servidores temporales escuchan en el equipo local. Cada prueba usa un contexto aislado. Los recorridos de producción suponen la ruta `/dezo/` y una compilación reciente. Los resultados gráficos pueden variar entre sistemas, motores y fuentes.

## Comprobación para una reconstrucción

Ejecutar las comparaciones de [compatibilidad](../reconstruccion/COMPATIBILIDAD.md) utilizando el lenguaje de destino. Revisar las reglas de la [matriz](TRAZABILIDAD.md) en ambos productos. No considerar suficiente la coincidencia de la interfaz si los archivos exportados o los resultados numéricos divergen. Completar CU-08 y CU-09 en la plataforma que se vaya a distribuir.

## Manual sin conexión

El [generador opcional](../../scripts/manual.py) necesita Python y Pandoc 3. Desde la raíz, ejecutar `python3 scripts/manual.py ../Dezo-manual.html`. Abrir ese archivo en el navegador para consultar el índice, las reglas, capturas, muestras y referencias de implementación. La generación es local y queda fuera del paquete público de la aplicación.

## Entrenamiento

Después de compilar, ejecutar `python3 scripts/training.py` en el entorno de Chromium descrito arriba. Comprueba rutina semanal, sesión libre, historial, comparación, descanso tras recarga, rachas independientes, anchos de 320, 390 y 1200 px y respaldo conjunto. Las pruebas de dominio se incluyen en `npm test`.
