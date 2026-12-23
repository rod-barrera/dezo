"""Flujo móvil de metas, recálculo de peso y controles de visibilidad."""
from pathlib import Path
from shutil import which
from playwright.sync_api import expect, sync_playwright
from local_build import serve
from smoke import launch, button


def journey(ctx, url):
    errors = []
    page = launch(ctx, url, errors)
    page.set_default_timeout(15000)
    modal = page.locator('dialog[open]').last

    def tap(name):
        button(modal, name).click()

    def unit(label):
        return modal.get_by_label('Unidad de ' + label)

    def profile_row(name):
        page.locator('.profile-item').filter(has_text=name).click()

    def change_weight(value):
        modal.get_by_label('Peso actual (kg)').fill(value)
        tap('Guardar perfil')

    button(page, 'Perfil').click()
    button(page, 'Configurar perfil').click()
    change_weight('75')
    profile_row('Calorías y macros')
    modal.get_by_text('Usar metas nutricionales').click()
    tap('Editar Meta única')
    modal.get_by_label('Calorías (kcal)').fill('')
    expect(unit('Carbohidratos').locator('[value=remaining]')).to_be_disabled()
    modal.get_by_label('Calorías (kcal)').fill('2000')
    for label, ratio in [('Proteínas','1,6'), ('Grasas','0,8')]:
        unit(label).select_option('kg')
        modal.get_by_label(label + ' (g/kg)').fill(ratio)
    unit('Carbohidratos').select_option('remaining')
    expect(modal).to_contain_text('245 g')
    unit('Proteínas').select_option('remaining')
    expect(modal).to_contain_text('245 g fijos')
    tap('Cancelar')
    expect(unit('Proteínas')).to_have_value('kg')
    expect(modal.get_by_label('Proteínas (g/kg)')).to_have_value('1,6')
    expect(unit('Carbohidratos')).to_have_value('remaining')
    unit('Proteínas').select_option('remaining')
    tap('Cambiar')
    expect(unit('Carbohidratos')).to_have_value('grams')
    expect(modal.get_by_label('Carbohidratos (g)')).to_have_value('245')
    expect(unit('Proteínas')).to_have_value('remaining')
    expect(modal.locator('output')).to_have_text('120 g')
    modal.get_by_label('Carbohidratos (g)').fill('246')
    expect(modal.locator('output')).to_have_text('119 g')
    modal.get_by_label('Carbohidratos (g)').fill('245')
    unit('Carbohidratos').select_option('remaining')
    tap('Cambiar')
    unit('Proteínas').select_option('kg')
    modal.get_by_label('Proteínas (g/kg)').fill('1,6')
    for width in (320, 390, 1280):
        page.set_viewport_size({'width':width, 'height':800})
        assert modal.locator('.app-dialog-body').evaluate('el => el.scrollWidth <= el.clientWidth + 1')
    tap('Guardar Meta única')
    expect(modal.locator('table')).to_contain_text('245 g')
    tap('Cerrar')
    for weight, choice, protein in [('78','Conservar metas y guardar perfil','120 g'), ('80','Guardar y recalcular','128 g')]:
        button(page, 'Editar perfil').click()
        change_weight(weight)
        tap(choice)
        profile_row('Calorías y macros')
        expect(modal.locator('table')).to_contain_text(protein)
        tap('Cerrar')
    profile_row('Preferencias del Diario')
    for label in ['Registrar hora de las comidas','Mostrar Guardadas en la navegación']:
        modal.get_by_text(label, exact=True).click()
    expect(modal.get_by_role('switch',name='Usar hora actual automáticamente')).to_have_count(1)
    tap('Cerrar')
    page.reload()
    expect(button(page,'Guardadas')).to_have_count(0)
    expect(page.locator('.diary-energy')).to_contain_text('128 g')
    expect(page.locator('.diary-energy')).not_to_contain_text('Meta única')
    button(page,'Añadir comida').click()
    expect(modal.get_by_text('Hora',exact=True).first).to_be_visible()
    tap('Cerrar')
    button(page,'Perfil').click()
    profile_row('Preferencias del Diario')
    modal.get_by_text('Registrar hora de las comidas', exact=True).click()
    modal.get_by_text('Permitir corregir días anteriores', exact=True).click()
    tap('Cerrar')
    button(page,'Diario').click()
    button(page,'Añadir comida').click()
    expect(modal.get_by_text('Hora',exact=True)).to_have_count(0)
    tap('Cerrar')
    button(page, 'Abrir calendario').click()
    page.get_by_role('button', name='17 de diciembre').click()
    button(page, 'Desbloquear día').click()
    button(page, 'Calorías y macros').click()
    modal.get_by_label('Calorías (kcal)').fill('2000')
    unit('Proteínas').select_option('kg')
    modal.get_by_label('Proteínas (g/kg)').fill('1,6')
    tap('Listo')
    button(page, 'Bloquear día').click()
    expect(modal).to_contain_text('128 g')
    tap('Guardar y bloquear')
    expect(page.locator('.diary-energy')).not_to_contain_text('Meta del día')
    assert not errors, errors


if __name__ == '__main__':
    with serve(Path(__file__).resolve().parents[1] / 'dist') as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which('chromium'))
        journey(browser.new_context(viewport={'width':390,'height':844}, has_touch=True,
                                    is_mobile=True, timezone_id='America/Santiago', locale='es-CL'), url)
        browser.close()
    print('OK · Macros, peso de referencia, recálculo y preferencias')
