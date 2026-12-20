"""Bundle the existing channel editor and pinned catalog, without stock images."""
import json
import shutil
from pathlib import Path

def bundle(root, texts, pt):
    for font in ('inter.woff2', 'OFL-Inter.txt'):
        shutil.copy(Path('site/static/fonts')/font, root)
    shutil.copy('site/src/img/hero/hero-mini-560.webp', root/'mini.webp')
    shutil.copy('nrfb/style.css', root)
    shutil.copy('nrfb/central.js', root/'js')
    for name in ('canais-core', 'canais-mini', 'canais-ui','editor-canais-mini'):
        shutil.copy(Path('site/static/js')/(name+'.js'),root/'js')
    for name in ('radio','remote','patch','updater'):
        shutil.copy(Path('web/lib')/(name+'.js'),root/'ferramenta/lib')
    for key,values in texts.items():
        if key.startswith('ed.'):
            pt[key] = values['pt'].replace('144-148 e 430-440','136-174 e 400-480')
    source = Path('site/src/canais.md').read_text()
    controls = source[source.index('<div id="ed-sem-serial"'):source.index('## Como funciona')]
    page = Path('nrfb/index.html').read_text().replace('<!--wizard-->', Path('nrfb/body.html').read_text())
    (root/'index.html').write_text(page.replace('<!--cps-->',controls).replace('TEXTS', json.dumps(pt)))
    path = Path('build/qa-apps/apps')
    dest = root/'apps'
    dest.mkdir(exist_ok=True)
    shutil.copy(path/'LICENSE.md',dest)
    catalog = []
    summaries = json.loads(Path('nrfb/apps-pt.json').read_text())
    for file in sorted(path.glob('*/manifest.json')):
        m = json.loads(file.read_text())
        key = file.parent.name
        app = {k:m[k] for k in ('title','name','version','category','system','warning','author','mod','description') if k in m}
        app['key'] = key
        app['summary'] = summaries[key]
        sources = m.get('sources') or [m['source']]
        app['rf'] = any('APP_RF' in (file.parent/Path(n).name).read_text() for n in sources)
        if m.get('picture'):
            shutil.copy(file.parent/Path(m['picture']).name, dest/(key+'.png'))
            app['picture'] = True
        catalog.append(app)
    if len(catalog) != 56:
        raise ValueError('Unexpected app catalog. Check pinned checkout.')
    (dest/'index.json').write_text(json.dumps(catalog, ensure_ascii=False))
