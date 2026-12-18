import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const docs = join(root, 'docs')
const matrix = join(docs, 'calidad/TRAZABILIDAD.md')
const read = path => readFileSync(path, 'utf8')
const files = [root, docs].flatMap(dir =>
  readdirSync(dir, { recursive: dir === docs, withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.md'))
    .map(entry => join(entry.parentPath, entry.name)))
const rules = new Map()
for (const file of files) {
  const text = read(file)
  for (const [, href] of text.matchAll(/\]\(([^)\n]+)\)/g)) {
    if (/^https?:\/\//.test(href)) continue
    const path = resolve(dirname(file), decodeURIComponent(href.split('#')[0]))
    assert.ok(existsSync(path), `Enlace roto en ${file} → ${href}`)
  }
  if (dirname(file) !== join(docs, 'funcionalidad')) continue
  for (const [, id] of text.matchAll(/^### ([A-Z]{3}-\d{3}) /gm)) {
    assert.ok(!rules.has(id), `Regla duplicada en las especificaciones · ${id}`)
    rules.set(id, file)
  }
}

const covered = new Set()
for (const row of read(matrix).split(/\r?\n/).filter(line => line.startsWith('| ['))) {
  const links = [...row.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)]
  assert.equal(links.length, 3, `Falta regla, implementación o verificación · ${row}`)
  const [, id, rulePath] = links[0]
  assert.equal(rules.get(id), resolve(dirname(matrix), rulePath), `Regla o ruta desconocida · ${id}`)
  assert.ok(!covered.has(id), `Regla repetida en la matriz · ${id}`)
  for (const [, marker, path] of links.slice(1)) {
    const source = read(resolve(dirname(matrix), path))
    assert.ok(source.includes(marker), `${id} · No se encontró «${marker}» en ${path}`)
  }
  covered.add(id)
}
assert.ok(covered.size > 0)
assert.deepEqual(covered, new Set(rules.keys()), 'Actualiza la matriz de trazabilidad.')
console.log(`${rules.size} reglas vinculadas y enlaces locales de ${files.length} documentos verificados.`)
