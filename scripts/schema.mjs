import { readFileSync, writeFileSync } from 'node:fs'
import { z } from 'zod'
import { currentBackupSchema } from '../src/backup.ts'

const schema = z.toJSONSchema(currentBackupSchema, { target: 'draft-2020-12', reused: 'ref' })
const version = schema.properties.version.const
schema.title = `Respaldo de Dezo v${version}`
schema.description = 'Contrato estructural. Comprobar también las invariantes de docs/arquitectura/MODELO_DE_DATOS.md y MIGRACIONES.md.'
const path = new URL(`../docs/reconstruccion/respaldo-v${version}.schema.json`, import.meta.url)
const output = JSON.stringify(schema, null, 2) + '\n'
if (process.argv.includes('--write')) {
  writeFileSync(path, output)
} else if (readFileSync(path, 'utf8').replaceAll('\r\n', '\n') !== output) {
  throw Error('El contrato del respaldo cambió. Revisa la versión y ejecuta npm run schema:write.')
}
console.log(`Contrato estructural v${version} verificado.`)
