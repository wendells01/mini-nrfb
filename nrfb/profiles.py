"""Compile the actual lock with several service policies on the host."""
import subprocess, tempfile
from pathlib import Path

src = Path('src/radio')
with tempfile.TemporaryDirectory() as d:
    root = Path(d)
    (root/'txlock.c').write_bytes((src/'txlock.c').read_bytes())
    for policy, ranges, expected in [
        (0, '{ 0, 0 }', [1,1,1,1,0]),
        (1, '{ 0, 0 }', [0]*5),
        (2, '{ 0, 0 }', [0]*5),
        (2, '{ 14500000, 14501000 }, { 17019000, 17019000 }', [0,1,1,0,0]),
        (2, '{ 14500000, 14501000 }, { 8, 1 }', [0]*5),
        (9, '{ 0, 0 }', [0]*5),
    ]:
        (root/'service_profile.h').write_text((src/'service_profile.h').read_text().replace('{ 0, 0 }', ranges))
        checks = ''.join(f'if ((!TXLOCK_Check({f},1,1)) != {ok}) return 1;\n'
                         for f,ok in zip([14499999,14500000,14501000,14501001,17019000], expected))
        (root/'test.c').write_text('#include "radio/txlock.h"\nint main(void){\n'+checks+'return 0;}')
        subprocess.run(['cc','-Isrc',f'-DSERVICE_PROFILE={policy}',root/'test.c',root/'txlock.c','-o',root/'test'],check=True)
        subprocess.run([root/'test'],check=True)
print('30 profile cases passed')
