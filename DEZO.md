# Dezo

Dezo es una aplicación personal de alimentación instalable desde el navegador. **Alimentación** es el módulo disponible. El Diario y los respaldos funcionan con datos locales. Entrenamiento, Peso y una posible versión premium siguen en diseño.

[Aplicación publicada](https://rod-barrera.github.io/dezo/) · [Repositorio](https://github.com/rod-barrera/dezo) · [Cambios](CHANGELOG.md) · [Cómo contribuir](CONTRIBUTING.md)

## Para empezar

| Quiero… | Dónde empezar |
|---|---|
| Entender el producto | [Visión](docs/producto/VISION.md) y [recorrido de Alimentación](docs/producto/ALIMENTACION.md) |
| Buscar una regla y comprobarla | [Matriz de trazabilidad](docs/calidad/TRAZABILIDAD.md) |
| Revisar la depuración | [Informe de auditoría](docs/calidad/AUDITORIA.md), [pruebas](docs/calidad/PRUEBAS.md) y [casos de uso](docs/calidad/CASOS_DE_USO.md) |
| Rehacer la aplicación | [Guía de reconstrucción](docs/reconstruccion/RECONSTRUCCION.md), [requisitos](docs/reconstruccion/REQUISITOS.md) y [compatibilidad](docs/reconstruccion/COMPATIBILIDAD.md) |
| Entender el motivo de una decisión | [Decisiones de producto y arquitectura](docs/decisiones/README.md) |

## Funcionamiento actual

- [Diario y correcciones](docs/funcionalidad/DIARIO.md) · [Rachas y calendario](docs/funcionalidad/RACHAS.md) · [Comidas, copias y plantillas](docs/funcionalidad/COMIDAS.md)
- [Mis alimentos y versiones](docs/funcionalidad/ALIMENTOS.md) · [Suplementos](docs/funcionalidad/SUPLEMENTOS.md)
- [Perfil](docs/funcionalidad/PERFIL.md) · [Metas y vigencias](docs/funcionalidad/METAS.md) · [Respaldos](docs/funcionalidad/RESPALDOS.md)

## Diseño y desarrollo

- [Sistema visual](docs/diseno/SISTEMA_VISUAL.md) · [Componentes](docs/diseno/COMPONENTES.md) · [Interacciones](docs/diseno/INTERACCIONES.md) · [Capturas reproducibles](docs/diseno/REFERENCIAS_VISUALES.md)
- [Arquitectura](docs/arquitectura/ARQUITECTURA.md) · [Datos](docs/arquitectura/MODELO_DE_DATOS.md) · [Cálculos](docs/arquitectura/CALCULOS.md) · [Persistencia](docs/arquitectura/PERSISTENCIA.md) · [Migraciones](docs/arquitectura/MIGRACIONES.md)
- [Contrato de respaldo v18](docs/reconstruccion/respaldo-v18.schema.json) · [Ejemplos ejecutables](tests/fixtures/contratos.json)

## Ejecutar en local

Usa Node.js 22.12 o posterior y npm. En Windows puedes usar PowerShell.

```sh
npm ci
npm run dev
```

Para validar reglas, documentación, tipos y compilación, ejecuta `npm run verify`. Después, `npm run preview` sirve la compilación en la ruta `/dezo/`. La [guía de pruebas](docs/calidad/PRUEBAS.md) incluye las verificaciones adicionales en navegador. El flujo de GitHub Pages se inicia manualmente.

## Ideas pendientes

[Entrenamiento](docs/producto/ENTRENAMIENTO.md) · [Peso](docs/producto/PESO.md) · [Premium](docs/producto/PREMIUM.md)

Las reglas de cada pantalla se mantienen en su documento funcional. La trazabilidad técnica se lleva en Git, la matriz y las pruebas. Evita incluir datos personales o respaldos reales en el repositorio.
