"""Recorrido real en un origen efímero. Solo usa datos sintéticos."""
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
from shutil import which
import sys
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / 'tests/fixtures/backups/v18.json'


@contextmanager
def serve(dist):
    class Handler(SimpleHTTPRequestHandler):
        def translate_path(self, path):
            return super().translate_path(path.removeprefix('/dezo'))

        def log_message(self, *_):
            pass

    def handle(*args):
        return Handler(*args, directory=dist)

    with ThreadingHTTPServer(('127.0.0.1', 0), handle) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/dezo/'
        finally:
            server.shutdown()


def button(page, name):
    return page.get_by_role('button', name=name, exact=True)


def launch(context, url, errors):
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(8500)
    page.clock.set_fixed_time('2026-12-18T12:00:00')
    page.goto(url)
    expect(page.locator('.diary-day')).to_be_visible()
    return page


def journey(context, url):
    errors = []
    page = launch(context, url, errors)
    issues = []
    dialog = page.get_by_role('dialog')

    def tap(name):
        button(page, name).click()

    def restore(source):
        tap('Perfil')
        tap('Respaldos')
        page.locator('input[type=file]').set_input_files(source)

    restore(FIXTURE)
    expect(dialog.locator('h2')).to_be_focused()
    page.keyboard.press('Tab')
    expect(button(page, 'Cerrar')).to_be_focused()
    summary = dialog.locator('.restore-summary dd').all_text_contents()
    if summary != ['2', '1', '1', '1', '1', '2']:
        issues.append(f'Resumen incompleto del respaldo {summary}')
    tap('Restaurar respaldo')
    expect(page.locator('.diary-streak-count strong')).to_have_text('1')

    tap('Guardadas')
    tap('Usar comida')
    tap('Añadir al diario')
    expect(page.locator('.diary-energy-total strong')).to_have_text('160')
    expect(page.locator('.diary-streak-count strong')).to_have_text('2')
    tap('Alimentos de Colación')
    tap('Editar mililitros de Yogur, 200 ml')
    dialog.locator('input').fill('125,5')
    tap('Guardar mililitros')
    expect(page.locator('.diary-energy-total strong')).to_have_text('100')

    page.locator('.supplement-toggle').click()
    tap('Zinc, pendiente. Registrar toma')
    tap('Registrar toma')
    expect(page.locator('.supplement-diary')).to_have_attribute('data-complete', 'true')
    tap('Abrir calendario')
    page.get_by_role('button', name=re.compile('17 de diciembre')).click()
    expect(page.locator('.diary-energy-total strong')).to_have_text('125')
    expect(button(page, 'Añadir comida')).to_have_count(0)
    tap('Alimentos de Cena')
    for action in ['Descartar cambios', 'Guardar y bloquear']:
        tap('Desbloquear día')
        tap('Editar gramos de Yogur, 125 g')
        dialog.locator('input').fill('150')
        tap('Listo')
        tap('Bloquear día')
        expect(dialog.locator('.diary-correction-changes')).to_contain_text('125 g')
        expect(dialog.locator('.diary-correction-changes')).to_contain_text('150 g')
        tap(action)
        expect(button(page, 'Desbloquear día')).to_be_visible()
        expect(page.locator('.diary-energy-total strong')).to_have_text('125' if action.startswith('Descartar') else '150')

    tap('Abrir calendario')
    tap('Ir a Hoy')
    tap('Alimentos de Colación')
    tap('Editar mililitros de Yogur, 125,5 ml')
    dialog.locator('input').fill('999')
    second = launch(context, url, errors)
    button(second, 'Alimentos de Colación').click()
    button(second, 'Editar mililitros de Yogur, 125,5 ml').click()
    second.get_by_role('dialog').locator('input').fill('100')
    button(second, 'Guardar mililitros').click()
    expect(page.locator('.diary-energy-total strong')).to_have_text('80')
    tap('Guardar mililitros')
    page.wait_for_function("!document.querySelector('dialog') || document.querySelector('dialog [role=alert]')")
    if not dialog.count():
        issues.append('La primera pestaña sobreescribió la cantidad de la segunda')
    else:
        tap('Cerrar')
    # La hora de una toma también puede cambiar con dos editores abiertos.
    for tab in [page, second]:
        tab.locator('.supplement-toggle').click()
        tab.locator('button.supplement-row').click()
    dialog.locator('input[type=time]').fill('10:00')
    second.locator('dialog input[type=time]').fill('08:45')
    button(second, 'Guardar hora').click()
    expect(page.locator('.supplement-row time')).to_have_text('08:45')
    tap('Guardar hora')
    expect(dialog.get_by_role('alert')).to_be_visible()
    tap('Cerrar')
    second.close()

    page.evaluate("async () => { await navigator.serviceWorker.ready }")
    context.set_offline(True)
    page.reload()
    expect(page.locator('.diary-day')).to_be_visible()
    tap('Perfil')
    tap('Respaldos')
    with page.expect_download() as download:
        tap('Exportar')
    exported = json.loads(download.value.path().read_text())
    data = exported['data']
    assert exported['version'] == 18
    assert data['meals'][0]['entries'][0]['quantity'] == 150
    assert data['templates'][0]['entries'][0]['quantity'] == 200
    assert data['meals'][1]['entries'][0]['id'] != data['templates'][0]['entries'][0]['id']
    assert len(data['supplements']['intakes']) == 2
    assert data['supplements']['intakes'][1]['time'] == '08:45'
    if data['meals'][1]['entries'][0]['quantity'] != 100:
        issues.append('Cantidad incorrecta tras recargar sin conexión')

    context.set_offline(False)
    restore({'name': 'roto.json', 'mimeType': 'application/json', 'buffer': b'{"version":999}'})
    expect(page.get_by_role('alert')).to_contain_text('incompatible')
    expect(dialog).to_have_count(0)
    tap('Diario')
    expect(page.locator('.diary-streak-count strong')).to_have_text('2')
    # Al regresar al día siguiente, la misma fecha ya requiere desbloqueo.
    page.clock.set_fixed_time('2026-12-19T12:00:00')
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    expect(page.locator('.diary-date-heading time')).to_have_text('Ayer')
    expect(button(page, 'Añadir comida')).to_have_count(0)
    expect(button(page, 'Desbloquear día')).to_be_visible()
    assert not errors + issues, errors + issues


if __name__ == '__main__':
    dist = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'dist'
    if not (dist / 'index.html').is_file():
        raise SystemExit('Genera dist con npm run build antes del recorrido.')
    with serve(dist) as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which('chromium'))
        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True,
                                  is_mobile=True, timezone_id='America/Santiago', locale='es-CL')
        journey(ctx, url)
        browser.close()
    print('OK · Restauración, foco, plantilla, porciones, racha, suplementos, borrador, concurrencia, uso sin red y exportación')
