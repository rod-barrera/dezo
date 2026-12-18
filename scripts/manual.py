"""Reúne los documentos y sus referencias locales en un HTML consultable sin red."""
import argparse
from base64 import b64encode
from html import escape, unescape
from pathlib import Path
import re
from subprocess import check_output

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs'
GROUPS = {
    'Dezo': [ROOT / 'DEZO.md', ROOT / 'CHANGELOG.md', ROOT / 'CONTRIBUTING.md', ROOT / 'README.md'],
    'Producto': sorted((DOCS / 'producto').glob('*.md')),
    'Reglas': sorted((DOCS / 'funcionalidad').glob('*.md')),
    'Calidad': sorted((DOCS / 'calidad').glob('*.md')),
    'Reconstrucción': sorted((DOCS / 'reconstruccion').glob('*.md')),
    'Arquitectura': sorted((DOCS / 'arquitectura').glob('*.md')),
    'Diseño': sorted((DOCS / 'diseno').glob('*.md')),
    'Decisiones': sorted((DOCS / 'decisiones').glob('*.md')),
}

STYLE = """
:root{color-scheme:dark;--bg:#161616;--card:#202020;--fg:#f5f5f5;--muted:#bbb;--line:#404040;--green:#a0e5be}
*{box-sizing:border-box}body{margin:0 auto;max-width:1240px;background:var(--bg);color:var(--fg);
font:16px/1.65 system-ui,sans-serif;overflow-wrap:anywhere}
nav{background:var(--card);padding:16px 24px}nav b,small{color:var(--muted);font-size:12px;
letter-spacing:.12em;text-transform:uppercase;display:block}nav b{margin-top:16px}nav a{display:block;
text-decoration:none;font-size:14px;padding:5px 0;color:var(--fg)}nav summary{font-size:20px;cursor:pointer}
a{color:var(--green);text-underline-offset:3px}a:hover{text-decoration:underline}
main{min-width:0;padding:0 clamp(16px,4vw,52px)}article{padding:36px 0;border-bottom:1px solid var(--line)}
h1,h2,h3{line-height:1.24;letter-spacing:-.025em}h1{font-size:clamp(29px,5vw,40px);margin:10px 0 20px}
h2{font-size:23px;margin-top:34px}h3{font-size:19px;margin-top:26px}
h3:target{color:var(--green)}ul,ol{padding-left:22px}li+li{margin-top:7px}
code{font-size:.9em;color:var(--green)}pre{background:var(--card);padding:16px;overflow:auto;
max-height:74vh;border-radius:12px}pre code{color:var(--fg)}img{max-width:100%;height:auto}
.scroll{overflow:auto;border:1px solid var(--line);border-radius:12px}
table{border-collapse:collapse;width:100%;min-width:520px;text-align:left;font-size:14px}
table:has(thead th:nth-child(2):last-child){min-width:0;table-layout:fixed}
td,th{padding:10px 14px;border-bottom:1px solid var(--line);vertical-align:top}th{background:var(--card)}
tr:last-child td{border:0}.source{display:none}.source:target{display:block}
@media(min-width:900px){body{display:grid;grid-template-columns:280px 1fr}
nav{position:sticky;top:0;height:100vh;overflow:auto}}
@media(max-width:899px){nav{max-height:34vh;overflow:auto}article{padding-top:20px}}
@media(max-width:540px){td,th{padding:8px}table{line-height:1.45}}
@media print{:root{color-scheme:light;--fg:#111;--bg:#fff;--green:#164733;--muted:#444;--line:#aaa;--card:#eee}
body{display:block}nav,article>a{display:none}article{break-before:page}article:first-child{break-before:auto}
tr,h1,h2,h3{break-inside:avoid}.scroll,pre{overflow:visible;max-height:none}pre{white-space:pre-wrap}}
"""


def key(path):
    return path.relative_to(ROOT).as_posix().replace('/', '-').replace('.', '-')


def image_data(path):
    return 'data:image/png;base64,' + b64encode(path.read_bytes()).decode()


def generate():
    sources = set()
    nav = []
    chapters = []
    for group, paths in GROUPS.items():
        nav.append(f'<b>{group}</b>')
        for path in paths:
            content = path.read_text(encoding='utf-8')
            title = escape(content.splitlines()[0].removeprefix('# '))
            if path == ROOT / 'README.md':
                title = 'Portada del repositorio'
            nav.append(f'<a href="#{key(path)}">{title}</a>')
            body = check_output(['pandoc', '-f', 'gfm', '-t', 'html5', '--wrap=none',
                                 '--id-prefix=' + key(path) + '-'], input=content, encoding='utf-8')

            def link(match):
                attribute, href = match.groups()
                if href.startswith(('https://', 'http://', '#')):
                    return match[0]
                target = (path.parent / unescape(href)).resolve()
                anchor = key(target)
                if attribute == 'src':
                    return f'src="{image_data(target)}"'
                if target.suffix != '.md':
                    sources.add(target)
                return f'href="#{anchor}"'

            body = re.sub(r'(href|src)="([^"]+)"', link, body)
            body = body.replace('<table>', '<div class="scroll"><table>').replace('</table>', '</table></div>')
            body = re.sub(r'<h3 id="[^"]+">([A-Z]{3}-\d{3}) ', r'<h3 id="\1">\1 ', body)
            body = re.sub(r'href="#docs-funcionalidad-[^"]+">([A-Z]{3}-\d{3})</a>', r'href="#\1">\1</a>', body)
            chapters.append(f'<article id="{key(path)}"><small>{group} · {escape(path.name)}</small>'
                            + body + '<a href="#indice">↑ Índice</a></article>')
    for path in sorted(sources):
        display = escape(path.relative_to(ROOT).as_posix())
        if path.suffix == '.png':
            content = f'<img alt="{display}" src="{image_data(path)}">'
        elif path.is_dir():
            content = '<pre>' + escape('\n'.join(sorted(p.name for p in path.iterdir()))) + '</pre>'
        else:
            content = '<pre>' + escape(path.read_text(encoding='utf-8')) + '</pre>'
        chapters.append(f'<article class="source" id="{key(path)}"><small>Referencia</small>'
                        f'<h2>{display}</h2>{content}<a href="#indice">↑ Índice</a></article>')
    result = ('<!doctype html><html lang="es-CL"><meta charset="utf-8">'
              '<meta name="viewport" content="width=device-width,initial-scale=1">'
              '<title>Dezo · Manual de Alimentación</title><style>' + STYLE + '</style><body>'
              '<nav id="indice"><details open><summary>Dezo · Manual</summary>' + ''.join(nav)
              + '</details></nav><main>' + ''.join(chapters) + '</main></body></html>')
    anchors = re.findall(r' id="([^"]+)"', result)
    if len(anchors) != len(set(anchors)):
        raise ValueError('Hay anclas duplicadas en el manual')
    missing = set(re.findall(r' href="#([^"]+)"', result)) - set(anchors)
    if missing:
        raise ValueError(f'Anclas sin destino en el manual {missing}')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.output.suffix.lower() != '.html':
        parser.error('Elige un archivo .html')
    args.output.write_text(generate(), encoding='utf-8')
    print(f'Manual generado en {args.output}')
