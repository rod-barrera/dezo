"""Prueba de las opciones de Perfil en una instalación vacía."""
from pathlib import Path
from shutil import which
from playwright.sync_api import expect, sync_playwright
from local_build import serve
from smoke import launch, button


def journey(ctx, url):
    errors = []
    page = launch(ctx, url, errors)
    page.set_default_timeout(15000)
    dialog = page.locator('dialog[open]').last

    def tap(name):
        button(dialog, name).click()

    def row(name):
        return page.locator('.profile-item').filter(has_text=name)

    def toggle(name):
        dialog.get_by_text(name, exact=True).click()

    def column(name, kcal):
        tap('Editar ' + name)
        dialog.locator('input').first.fill(kcal)
        tap('Guardar ' + name)

    expect(page.locator('meter')).to_have_count(0)
    expect(page.get_by_text('Suplementos', exact=True)).to_have_count(0)
    for day in (17, 19):
        button(page, 'Abrir calendario').click()
        page.get_by_role('button', name=f'{day} de diciembre').click()
        expect(button(page, 'Añadir comida')).to_have_count(0)
        expect(button(page, 'Desbloquear día')).to_have_count(0)
    button(page, 'Abrir calendario').click()
    button(page, 'Ir a Hoy').click()
    button(page, 'Perfil').click()
    expect(row('Entreno y Descanso')).to_be_disabled()
    row('Calorías y macros').click()
    toggle('Usar metas nutricionales')
    dialog.get_by_role('radio', name='Por tipo de día').check()
    column('Entreno', '2100')
    column('Descanso', '1800')
    column('Entreno', '2200')
    expect(dialog.locator('table')).to_contain_text('1.800')
    expect(dialog.locator('table')).to_contain_text('2.200')
    assert dialog.evaluate('el => el.scrollWidth <= el.clientWidth + 1')
    tap('Cerrar')
    row('Entreno y Descanso').click()
    toggle('Usar Entreno y Descanso')
    tap('Configurar pauta')
    dialog.get_by_role('radio', name='Semanal').check()
    dialog.get_by_role('button', name='Viernes, Descanso').click()
    tap('Guardar')
    tap('Cerrar')
    row('Suplementos').click()
    toggle('Usar suplementos')
    tap('Añadir suplemento')
    dialog.get_by_label('Nombre del suplemento').fill('Magnesio')
    dialog.get_by_label('Frecuencia').select_option(label='Días específicos')
    dialog.get_by_role('button', name='Viernes, Sin programar').click()
    tap('Guardar suplemento')
    expect(dialog).to_contain_text('Magnesio')
    toggle('Usar suplementos')
    expect(dialog).not_to_contain_text('Magnesio')
    toggle('Usar suplementos')
    expect(dialog).to_contain_text('Magnesio')
    tap('Cerrar')
    button(page, 'Diario').click()
    page.reload()
    expect(page.locator('.diary-energy')).to_contain_text('2.200')
    expect(page.get_by_text('Suplementos', exact=True)).to_be_visible()
    assert not errors, errors


if __name__ == '__main__':
    with serve(Path(__file__).resolve().parents[1] / 'dist') as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which('chromium'))
        journey(browser.new_context(viewport={'width': 320, 'height': 700}, has_touch=True,
                                    is_mobile=True, timezone_id='America/Santiago', locale='es-CL'), url)
        browser.close()
    print('OK · Perfil inicial, columnas independientes, programación semanal y suplementos')
