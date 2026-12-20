"""Run at repo root after a full NRFB build."""
import hashlib, json, re, shutil, sys
from pathlib import Path

tag = sys.argv[1]
if not re.fullmatch(r'v\d+\.\d+\.\d+(?:-rc\d+)?', tag):
    sys.exit('invalid release tag')
root = Path('build/pages')
fw = Path('build/fw/firmware-nrfb.bin').read_bytes()
if b'136-174/400-480' not in fw or b'FAIXAS TX' not in fw:
    sys.exit('expected fixed NRFB factory TX windows')
if not 0 < Path('build/fw/system-nrfb.bin').stat().st_size <= 0x4C000:
    sys.exit('invalid system layout')
if not 0x52000-0x100 < len(fw) <= 0x77000-0x100 or fw.count(
        b'OPENUV5R-UPDATE-MODE/1 writes=A000-7B000,F9000-FD000;') != 1:
    sys.exit('invalid NRFB application or update map')
folder = root/'firmware'/tag
folder.mkdir(parents=True, exist_ok=True)
name = 'mini-nrfb05.bin'
(folder/name).write_bytes(fw)
digest = hashlib.sha256(fw).hexdigest()
(folder/'SHA256SUMS').write_text(f'{digest}  {name}\n')
release = dict(tag=tag, target='nrfb05', prerelease='-' in tag,
               files=[dict(kind='nrfb', name=name, sha256=digest)])
(root/'firmware/index.json').write_text(json.dumps(dict(releases=[release])))
lib = root/'ferramenta/lib'
lib.mkdir(parents=True, exist_ok=True)
for module in ('flasher', 'ufw', 'fetchstock', 'cps'):
    shutil.copy(f'web/lib/{module}.js', lib)
(root/'js').mkdir(exist_ok=True)
shutil.copy('nrfb/install.js', root/'js')
shutil.copy('LICENSE.md', root)
shutil.copy('build/sdk/LICENSE.jieli', root)
texts = json.loads(Path('site/strings.json').read_text())['js']
pt = {k:v['pt'] for k,v in texts.items() if k.startswith(('mini.', 'inst.'))}
page = Path('nrfb/index.html').read_text().replace('<!--wizard-->', Path('nrfb/body.html').read_text())
(root/'index.html').write_text(page.replace('TEXTS', json.dumps(pt)))
print(tag, len(fw), digest)
vendor = lib.parent/'vendor/mm9pdy'
vendor.mkdir(parents=True, exist_ok=True)
for fn in ('LICENSE.md','uv5rmini-fw-to-stock-nrfb-v0.05-hw1.7-1.1.2.patch.json'):
    shutil.copy(Path('web/vendor/mm9pdy')/fn, vendor)
