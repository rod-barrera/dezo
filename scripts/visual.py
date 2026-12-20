"""Capturas de Dezo con un respaldo ficticio. Consulta docs/diseno/REFERENCIAS_VISUALES.md."""
import argparse
import json
import shutil
from hashlib import sha256
from pathlib import Path

from local_build import serve
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
VIEWPORTS = [(320, 700), (390, 844), (1280, 900)]
NOW = "2026-12-18T15:00:00Z"


def sample_backup():
    # Ejemplos de presentación. Las cifras no son datos de una persona ni recomendaciones.
    foods = [
        ("Plátano", "", "g", 89, 1, 23, 0),
        ("Avena instantánea", "Campo", "g", 380, 13, 66, 7),
        ("Leche descremada", "Valle", "ml", 35, 3, 5, 0),
        ("Pan integral", "Campo", "g", 249, 10, 43, 4),
        ("Pechuga de pollo", "", "g", 165, 31, 0, 4),
        ("Arroz", "", "g", 130, 3, 28, 0),
        ("Palta", "", "g", 160, 2, 9, 15),
    ]
    catalog = [
        dict(id=str(i), name=name, brand=brand, unit=unit,
             nutrition=dict(calories=kcal, protein=p, carbs=c, fat=f, sugar=0, sodium=0))
        for i, (name, brand, unit, kcal, p, c, f) in enumerate(foods)
    ]

    def entries(key, portions):
        return [dict(id=f"{key}-{i}", foodId=str(i), quantity=q, unit=catalog[i]["unit"])
                for i, q in portions]

    today = "2026-12-18"
    meals = [
        dict(id="m1", name="Preentreno", time="07:00", date=today,
             entries=entries("m1", [(0, 120), (1, 65), (2, 150)])),
        dict(id="m2", name="Postentreno", time="09:40", date=today,
             entries=entries("m2", [(3, 110), (6, 70)])),
        dict(id="m3", name="Almuerzo", time="13:30", date=today,
             entries=entries("m3", [(4, 220), (5, 245), (6, 90)])),
    ]
    for day in range(10, 18):
        meals.append(dict(id=f"d{day}", name="Cena", time="20:00", date=f"2026-12-{day}",
                          entries=entries(f"d{day}", [(4, 120), (5, 130)])))

    data = dict(
        profile=dict(name="Demo", objective="maintenance", trainingType="Fuerza"),
        diaryPreferences=dict(macroDecimals=True, correctPast=True), currentWeightKg=None,
        foods=catalog, meals=meals, trackedNutrients=[], dailyGoals={},
        goalPresets=dict(training=None, rest=None),
        templates=[dict(id="t", name="Desayuno habitual", time=None,
                        entries=entries("t", [(1, 65), (2, 150)]))],
        supplements=dict(
            catalog=[dict(id="a", name="Magnesio"), dict(id="b", name="Omega 3")],
            intakes=[dict(id="i", supplementId="b", date=today, time="08:00")],
        ),
        goalPlans={"2026-12-01": dict(
            dayType=dict(mode="weekly", days={
                d: "training" if d in ("mon", "wed", "fri") else "rest"
                for d in ("mon", "tue", "wed", "thu", "fri", "sat", "sun")}),
            nutrition=dict(mode="by-day", presets=dict(
                training=dict(calories=1800, protein=105, carbs=190, fat=36),
                rest=dict(calories=1600, protein=105, carbs=180, fat=45))),
            supplements={i: dict(mode="general", value=True) for i in ("a", "b")},
        )},
    )
    return json.dumps(dict(app="dezo", version=21, exportedAt=NOW, data=data)).encode()


def capture(page, url, directory):
    errors = []
    hashes = {}
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(6000)
    page.clock.set_fixed_time(NOW)
    page.goto(url)

    def click(label):
        page.get_by_role("button", name=label, exact=True).click()

    def shot(name):
        if name in ("sin-meta", "diario"):
            # Tras cada carga, volver del selector fuerza un repintado de la cabecera.
            # Chromium puede suavizar el borde del logo de dos formas al arrancar.
            page.locator(".section-switcher-trigger").click()
            click("Cerrar")
        page.mouse.move(0, 0)
        page.evaluate("document.fonts.ready")
        page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
        key = f"{name}-{page.viewport_size['width']}.png"
        issues = page.evaluate("""() => {
          const result = []
          for (const el of document.querySelectorAll('html, dialog[open] .app-dialog-body, .diary-macro-grid dd')) {
            if (el.scrollWidth > el.clientWidth + 1) result.push('Desborde en ' + el.tagName + ' ' + el.className)
          }
          return result
        }""")
        if issues or errors:
            raise RuntimeError(f"{key} · {issues + errors}")
        png = page.screenshot(path=directory / key, animations="disabled", caret="hide")
        hashes[key] = sha256(png).hexdigest()

    # El flujo normal de restauración valida el ejemplo y escribe en una base temporal.
    page.locator(".diary-day").wait_for()
    shot("sin-meta")
    click("Perfil")
    click("Respaldos")
    page.locator("input[type=file]").set_input_files({
        "name": "demo.json", "mimeType": "application/json", "buffer": sample_backup()})
    click("Restaurar respaldo")
    page.locator(".diary-meal").first.wait_for()
    page.reload()
    page.locator(".diary-meal").first.wait_for()
    shot("diario")
    click("Alimentos de Preentreno")
    shot("desplegada")
    page.locator(".diary-food-amount").first.click()
    page.locator("dialog h2:focus").wait_for()
    shot("cantidad")
    page.keyboard.press("Tab")
    page.locator(".app-dialog-close:focus").wait_for()
    page.keyboard.press("Escape")
    page.locator(".supplement-toggle").click()
    click("Magnesio, pendiente. Registrar toma")
    page.locator("dialog summary").click()
    click("Ahora")
    shot("hora")
    click("Cerrar")
    click("Abrir calendario")
    shot("calendario")
    page.get_by_role("grid").locator("button[aria-current=date]").focus()
    page.keyboard.press("ArrowLeft")
    page.keyboard.press("Enter")
    click("Desbloquear día")
    shot("desbloqueado")
    page.locator(".diary-goal-toggle").click()
    page.locator(".diary-correction-status button").click()
    shot("revision")
    click("Descartar cambios")
    for tab in ("Alimentos", "Guardadas", "Perfil"):
        click(tab)
        shot(tab.lower())
    page.locator(".section-switcher-trigger").click()
    shot("secciones")
    return hashes


def run(browser, build, directory):
    directory.mkdir(parents=True, exist_ok=True)
    hashes = {}
    with serve(build) as url:
        for width, height in VIEWPORTS:
            page = browser.new_page(
                viewport={"width": width, "height": height}, device_scale_factor=1,
                locale="es-CL", timezone_id="America/Santiago", is_mobile=width < 600,
                has_touch=width < 600, reduced_motion="reduce", service_workers="block")
            try:
                hashes.update(capture(page, url, directory))
            finally:
                page.close()
    return hashes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", type=Path, default=ROOT / "dist")
    parser.add_argument("--baseline", type=Path, help="Compilación anterior para comparar")
    parser.add_argument("--output", type=Path, required=True, help="Directorio de resultados")
    parser.add_argument("--chromium", default=shutil.which("chromium"))
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=["--disable-gpu", "--disable-partial-raster"])
        report = {"chromium": browser.version, "fecha": NOW}
        if args.baseline:
            report["antes"] = run(browser, args.baseline, args.output / "antes")
        after = report["despues"] = run(browser, args.dist, args.output / "despues")
        changed = [key for key in after if after[key] != report.get("antes", after)[key]]
        if args.baseline:
            report["diferencias"] = changed
        (args.output / "resultado.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
        browser.close()
        print(f"{len(after)} capturas por compilación en {args.output}")
        if changed:
            raise SystemExit("Revisar diferencias en " + ", ".join(changed))
        if args.baseline:
            print("Todas las capturas son idénticas entre ambas compilaciones.")


if __name__ == "__main__":
    main()
