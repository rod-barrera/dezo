"""Recorrido real en un origen efímero. Solo usa datos sintéticos."""
import json
from pathlib import Path
import re
from shutil import which
import sys
from local_build import serve
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / 'tests/fixtures/backups/v18.json'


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


def enable_editing(page):
    button(page, 'Perfil').click()
    button(page, 'Preferencias del Diario').click()
    for option in ('Planificar días futuros', 'Permitir corregir días anteriores'):
        switch = page.get_by_role('switch', name=option)
        if not switch.is_checked():
            page.get_by_text(option, exact=True).click()
        expect(switch).to_be_checked()
    button(page, 'Cerrar').click()
    button(page, 'Diario').click()


def catalog_journey(context, url):
    """CU-01 a CU-04. Crear y usar datos desde una instalación vacía."""
    errors = []
    page = launch(context, url, errors)
    dialog = page.get_by_role('dialog')
    totals = page.locator('.diary-energy-total strong')

    def tap(name):
        button(page, name).click()

    enable_editing(page)
    tap('Alimentos')
    tap('Nuevo alimento')
    dialog.get_by_label('Nombre', exact=True).fill('Plátano')
    dialog.locator('summary').first.click()
    dialog.get_by_label('Marca', exact=True).fill('Campo')
    tap('Guardar borrador')
    expect(page.locator('.food-row')).to_contain_text('Borrador')
    page.get_by_role('searchbox').fill('CAMpO plata')
    page.locator('.food-row').click()
    for key, value in [('calories', '100'), ('protein', '1,15'), ('fat', '0'),
                       ('carbs', '20'), ('sugar', '2'), ('sodium', '1')]:
        dialog.locator(f'input[id$="-{key}"]').fill(value)
    tap('Guardar alimento')
    expect(dialog).to_have_count(0)
    tap('Diario')
    tap('Añadir comida')
    expect(dialog.get_by_role('searchbox')).to_be_empty()
    expect(dialog.locator('.diary-search-results')).to_have_count(0)
    dialog.get_by_role('searchbox').fill('platano')
    dialog.locator('.diary-search-results button').click()
    dialog.locator('.diary-ingredient input').fill('130')
    tap('Guardar comida')
    expect(totals).to_have_text('130')
    expect(page.locator('.diary-macro-value').first).to_have_text('2 g')

    page.locator('.diary-meal-title').first.click()
    tap('Copiar comida')
    expect(dialog.locator('input[type=date]')).to_have_value('2026-12-19')
    button(dialog, 'Hoy').click()
    tap('Copiar 1 comida')
    expect(button(dialog, 'Confirmar duplicación')).to_be_visible()
    tap('Volver')
    dialog.locator('input[type=date]').fill('2027-01-07')
    tap('Copiar 1 comida')
    expect(page.locator('.diary-date-heading time')).to_have_text('07/01')
    tap('Abrir calendario')
    tap('Ir a Hoy')
    tap('Copiar día')
    expect(dialog.locator('input[type=date]')).to_have_value('2026-12-19')
    dialog.locator('.diary-copy-quantity input').fill('50')
    tap('Copiar 1 comida')
    expect(page.locator('.diary-date-heading time')).to_have_text('Mañana')
    expect(totals).to_have_text('50')
    expect(page.locator('.diary-energy details')).to_have_count(0)
    expect(page.locator('.diary-macro-value').first).to_have_text('1 g')
    tap('Abrir calendario')
    tap('Ir a Hoy')
    expect(totals).to_have_text('130')

    tap('Alimentos')
    page.locator('.food-row').click()
    tap('Archivar')
    expect(page.locator('.food-archive .food-row')).to_have_count(1)
    tap('Diario')
    expect(totals).to_have_text('130')
    tap('Añadir comida')
    dialog.get_by_role('searchbox').fill('platano')
    expect(dialog.locator('.diary-search-results')).to_have_count(0)
    tap('Cerrar')
    tap('Alimentos')
    page.locator('.food-archive .food-row').click()
    tap('Restaurar')
    expect(page.locator('.food-archive')).to_have_count(0)
    assert not errors, errors
    page.close()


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
    enable_editing(page)
    expect(page.locator('.diary-streak-count strong')).to_have_text('1')

    tap('Guardadas')
    expect(page.locator('.diary-nutrition-line')).to_be_visible()
    expect(button(page, 'Usar comida')).to_be_hidden()
    tap('Colación')
    expect(button(dialog, 'Editar')).to_be_visible()
    expect(button(dialog, 'Borrar')).to_be_visible()
    tap('Cerrar')
    tap('Alimentos de Colación')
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
    assert exported['version'] == 22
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
    # COM-007. Una comida consumida ayer sigue contando al habilitar la opción.
    tap('Perfil')
    tap('Preferencias del Diario')
    dialog.get_by_text('Confirmar consumo de comidas', exact=True).click()
    expect(dialog.get_by_role('switch', name='Confirmar consumo de comidas')).to_be_checked()
    tap('Cerrar')
    tap('Diario')
    totals = page.locator('.diary-energy-total strong')
    tap('Desmarcar Colación')
    tap('Marcar como pendiente')
    expect(totals).to_have_text('0')
    expect(page.locator('.diary-streak-count strong')).to_have_text('1')
    expect(page.locator('.diary-energy details')).to_have_count(0)
    expect(page.locator('.diary-energy meter').first).to_have_attribute('aria-valuetext', re.compile('80 pendientes'))
    tap('Confirmar Colación')
    tap('Modificar comida')
    dialog.locator('.diary-ingredient input').fill('150')
    tap('Confirmar consumo')
    expect(totals).to_have_text('120')
    expect(page.locator('.diary-streak-count strong')).to_have_text('2')
    tap('Copiar día')
    expect(dialog.locator('input[type=date]')).to_have_value('2026-12-19')
    tap('Copiar 1 comida')
    expect(page.locator('.diary-date-heading time')).to_have_text('Mañana')
    expect(totals).to_have_text('120')
    expect(page.locator('.diary-macro-value').first).to_contain_text('12,4')
    expect(page.locator('.diary-energy meter').first).to_have_attribute('value', '120')
    expect(page.locator('.diary-energy details')).to_have_count(0)
    expect(page.locator('.diary-meal-list')).to_have_attribute('data-complete', 'false')
    expect(page.locator('.diary-streak-count strong')).to_have_text('2')
    expect(page.locator('.meal-check')).to_be_disabled()
    tap('Abrir calendario')
    tap('Ir a Hoy')
    tap('Guardadas')
    expect(page.locator('.diary-nutrition-line')).to_be_visible()
    expect(button(page, 'Usar comida')).to_be_hidden()
    tap('Colación')
    expect(button(dialog, 'Editar')).to_be_visible()
    expect(button(dialog, 'Borrar')).to_be_visible()
    tap('Cerrar')
    tap('Alimentos de Colación')
    tap('Usar comida')
    tap('Añadir al diario')
    expect(page.locator('.diary-energy meter').first).to_have_attribute('aria-valuetext', re.compile('160 pendientes'))
    expect(totals).to_have_text('120')
    page.reload()
    tap('Confirmar Colación')
    tap('Confirmar consumo')
    expect(totals).to_have_text('280')
    expect(page.locator('.diary-energy details')).to_have_count(0)
    expect(page.locator('.diary-meal-list')).to_have_attribute('data-complete', 'true')
    # Al regresar al día siguiente, la misma fecha ya requiere desbloqueo.
    page.clock.set_fixed_time('2026-12-19T12:00:00')
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    expect(page.locator('.diary-date-heading time')).to_have_text('Ayer')
    expect(button(page, 'Añadir comida')).to_have_count(0)
    expect(button(page, 'Desbloquear día')).to_be_visible()
    tap('Abrir calendario')
    tap('Ir a Hoy')
    expect(totals).to_have_text('0')
    expect(page.locator('.diary-energy meter').first).to_have_attribute('aria-valuetext', re.compile('120 pendientes'))
    expect(page.locator('.diary-streak-count strong')).to_have_text('2')
    assert not errors + issues, errors + issues


if __name__ == '__main__':
    dist = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'dist'
    if not (dist / 'index.html').is_file():
        raise SystemExit('Genera dist con npm run build antes del recorrido.')
    with serve(dist) as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which('chromium'))
        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True,
                                  is_mobile=True, timezone_id='America/Santiago', locale='es-CL')
        catalog_journey(ctx, url)
        journey(ctx, url)
        browser.close()
    print('OK · Catálogo, borrador de ficha, copia, archivo, restauración, foco, plantilla, porciones, racha, suplementos, borrador, concurrencia, uso sin red y exportación')
