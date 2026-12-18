"""Prueba RES-005 con IndexedDB real, Vite local y un perfil efímero por caso."""
from contextlib import contextmanager
import json
from pathlib import Path
from shutil import which
from subprocess import PIPE, Popen

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
START = """
import { createServer } from 'vite'
const server = await createServer({
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
})
await server.listen()
console.log(server.resolvedUrls.local[0])
"""


@contextmanager
def vite():
    with Popen(['node', '--input-type=module', '-e', START], cwd=ROOT, stdout=PIPE, text=True) as server:
        try:
            url = server.stdout.readline().strip()
            if not url.startswith('http://127.0.0.1:'):
                raise RuntimeError('No se pudo abrir Vite local.')
            yield url
        finally:
            server.terminate()


def sample(name):
    return json.loads((ROOT / 'tests/fixtures/backups' / name).read_text(encoding='utf-8'))['data']


def install(page, version, data):
    # Crear una base antigua al margen de la aplicación.
    page.evaluate("""([version, data]) => new Promise((resolve, reject) => {
        const r = indexedDB.open('dezo-alimentacion', version)
        r.onupgradeneeded = () => r.result.createObjectStore('state').put(data, 'current')
        r.onerror = () => reject(r.error)
        r.onsuccess = () => { r.result.close(); resolve() }
    })""", [version, data])


def snapshot(page):
    return page.evaluate("""() => new Promise((resolve, reject) => {
        const r = indexedDB.open('dezo-alimentacion')
        r.onerror = () => reject(r.error)
        r.onsuccess = () => {
            const db = r.result
            const q = db.transaction('state').objectStore('state').get('current')
            q.onerror = () => reject(q.error)
            q.onsuccess = () => { resolve([db.version, q.result]); db.close() }
        }
    })""")


def transactions(page):
    data = sample('v18.json')
    status = page.evaluate("""async data => {
        const { loadData, saveData } = await import('/src/storage.ts')
        if ((await loadData()).foods.length) throw Error('La prueba requiere un perfil vacío')
        await saveData(() => data)
        const updates = [1, 2, 3].map(n => saveData(s => ({...s, currentWeightKg: s.currentWeightKg + n})))
        const invalid = saveData(s => ({...s, foods: []}))
        const cancelled = saveData(() => { throw Error('cancelada') })
        return (await Promise.allSettled([...updates, invalid, cancelled])).map(r => r.status)
    }""", data)
    assert status == ['fulfilled'] * 3 + ['rejected'] * 2
    assert snapshot(page) == [4, {**data, 'currentWeightKg': 76}]


def migration(page):
    data = sample('v13.json')
    install(page, 1, data)
    expected = sample('v13.json')
    expected.pop('diaryCorrections')
    expected.pop('dayTypeHistory')
    expected['nutritionOverridesByDate'] = {
        date: {'calories': value} for date, value in expected.pop('caloriesByDate').items()
    }
    assert page.evaluate("async () => (await import('/src/storage.ts')).loadData()") == expected
    assert snapshot(page) == [4, expected]


def rollback(page):
    data = sample('v13.json')
    data['foods'] = []  # Referencia inválida en la comida.
    install(page, 1, data)
    failed = page.evaluate("""async () => {
        const { loadData } = await import('/src/storage.ts')
        try { await loadData(); return false } catch { return true }
    }""")
    assert failed
    assert snapshot(page) == [1, data], 'Se modificó el estado antes de validar la migración'


def reconnect(page):
    # Simular el evento close que el navegador emite tras perder una conexión.
    result = page.evaluate("""async () => {
        const { loadData, saveData } = await import('/src/storage.ts')
        const open = indexedDB.open.bind(indexedDB)
        let connection
        indexedDB.open = (...args) => {
            const r = open(...args)
            r.addEventListener('success', () => { connection = r.result })
            return r
        }
        await saveData(s => ({...s, currentWeightKg: 75}))
        connection.close()
        connection.dispatchEvent(new Event('close'))
        return (await loadData()).currentWeightKg
    }""")
    assert result == 75


if __name__ == '__main__':
    with vite() as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which('chromium') or which('chromium-browser'))
        for check in [transactions, migration, rollback, reconnect]:
            with browser.new_context() as context:
                page = context.new_page()
                page.route(url, lambda route: route.fulfill(content_type='text/html', body='<title>Prueba</title>'))
                page.goto(url)
                check(page)
                print('RES-005 OK', check.__name__)
        browser.close()
