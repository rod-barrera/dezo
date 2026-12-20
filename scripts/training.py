"""Recorrido de la beta en un origen aislado de Chromium."""
from pathlib import Path
from shutil import which
import json
from playwright.sync_api import expect, sync_playwright
from local_build import serve
from smoke import launch, button


def journey(ctx, url):
    errors = []
    page = launch(ctx, url, errors)
    dialog = page.get_by_role('dialog')

    def tap(name):
        button(page, name).click()

    def enter():
        page.locator('.section-switcher-trigger').click()
        dialog.get_by_text('Entrenamiento', exact=True).click()
        expect(page.locator('.training')).to_be_visible()

    enter()
    tap('Planificar mi semana')
    page.locator('.train-row').nth(4).click()
    dialog.get_by_label('Grupos musculares').fill('Pecho y tríceps')
    tap('Nuevo ejercicio')
    dialog.get_by_label('Nombre').fill('Press de banca')
    dialog.get_by_label('Grupo muscular').fill('Pecho')
    dialog.get_by_label('Equipo o variante').fill('Barra')
    tap('Crear ejercicio')
    tap('Guardar rutina')
    expect(dialog).to_have_count(0)
    tap('Diario')
    expect(page.locator('.train-hero')).to_contain_text('Pecho y tríceps')
    tap('Día anterior')
    tap('Añadir ejercicio')
    tap('Press de banca · Barra')
    tap('Añadir serie')
    dialog.get_by_label('Peso (kg)').fill('52,5')
    dialog.get_by_label('Reps').fill('8')
    tap('Guardar serie')
    tap('Finalizar sesión')
    tap('Confirmar sesión')
    expect(page.locator('.diary-streak-count strong')).to_have_text('1')
    tap('Día siguiente')
    tap('Añadir serie')
    expect(dialog).to_contain_text('52,5 kg × 8')
    dialog.get_by_label('Peso (kg)').fill('55')
    tap('Guardar serie')
    expect(page.locator('.train-clock')).to_be_visible()
    page.clock.set_fixed_time('2026-12-18T12:01:30')
    page.reload()
    enter()
    tap('Añadir serie')
    expect(dialog.get_by_label('Pausa (s)')).to_have_value('90')
    tap('Guardar serie')
    expect(page.locator('.train-card')).to_contain_text('90 s')
    for width in [320, 390, 1200]:
        page.set_viewport_size({'width': width, 'height': 844})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    tap('Finalizar sesión')
    tap('Confirmar sesión')
    expect(page.locator('.diary-streak-count strong')).to_have_text('2')
    tap('Ejercicios')
    page.locator('.train-row').click()
    expect(dialog.locator('.train-row')).to_have_count(2)
    tap('Cerrar')
    tap('Perfil')
    page.get_by_label('Tipo de entrenamiento').select_option(label='Fuerza')
    expect(page.get_by_label('Tipo de entrenamiento')).to_have_value('Fuerza')
    with page.expect_download() as download:
        tap('Exportar')
    backup = json.loads(download.value.path().read_text())
    assert backup['version'] == 21
    assert backup['data']['profile']['trainingType'] == 'Fuerza'
    assert backup['data']['training']['sessions']['2026-12-18']['done']
    page.locator('input[type=file]').set_input_files(download.value.path())
    button(dialog, 'Restaurar respaldo').click()
    expect(page.locator('.diary-day')).to_be_visible()
    expect(page.locator('.diary-streak-count strong')).to_have_text('0')
    enter()
    expect(page.locator('.diary-streak-count strong')).to_have_text('2')
    assert not errors, errors


if __name__ == '__main__':
    with serve(Path(__file__).resolve().parents[1] / 'dist') as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which('chromium'))
        journey(browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True,
                                    is_mobile=True, timezone_id='America/Santiago', locale='es-CL'), url)
        browser.close()
    print('OK · Rutina, sesión libre, comparación, descanso, persistencia, racha y respaldo')
