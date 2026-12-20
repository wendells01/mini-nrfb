"""Include compatible older GitHub releases in the Pages selector."""
import hashlib
import sys
import json
from pathlib import Path
import re
import subprocess

index = Path('build/pages/firmware/index.json')
manifest = json.loads(index.read_text())
current = manifest['releases'][0]
if '--published' in sys.argv:
    if current['tag'] != 'v0.0.0-rc0':
        raise SystemExit('Expected temporary CI package')
    tmp = index.parent/current['tag']
    for name in ('mini-nrfb05.bin','SHA256SUMS'):
        (tmp/name).unlink()
    tmp.rmdir()
    manifest['releases'] = []
tags = subprocess.check_output(['gh', 'release', 'list', '--exclude-drafts', '--limit', '100',
                                '--json', 'tagName', '--jq', '.[].tagName'], text=True)
for tag in tags.splitlines():
    if tag == current['tag'] or not re.fullmatch(r'v\d+\.\d+\.\d+(?:-rc\d+)?', tag):
        continue
    out = index.parent/tag
    name = 'mini-nrfb05.bin'
    subprocess.run(['gh', 'release', 'download', tag, '--clobber', '-p', name, '-p', 'SHA256SUMS', '-D', out], check=True)
    image = (out/name).read_bytes()
    digest = hashlib.sha256(image).hexdigest()
    if (out/'SHA256SUMS').read_text().split() != [digest, name] or not (
            0x51F00 < len(image) <= 0x76F00 and
            image.count(b'OPENUV5R-UPDATE-MODE/1 writes=A000-7B000,F9000-FD000;') == 1):
        raise SystemExit(f'Invalid archive: {tag}')
    manifest['releases'].append(dict(tag=tag, target='nrfb05', prerelease='-' in tag,
                                     files=[dict(kind='nrfb', name=name, sha256=digest)]))
if not manifest['releases']:
    raise SystemExit('No verified releases')
index.write_text(json.dumps(manifest))
