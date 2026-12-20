#!/usr/bin/env python3
r"""The Hacked Edition's transmit rules, on the PC.

    python tests/txguard_host.py

1. Builds and runs tests/txguard_host.c (src/radio/radio.c, txlock.c and txguard.c with tests/radio_host.c's stand-in
   drivers) as the edition is built: REGION=0 (0.6: the amateur region chosen in the menu, BR by default),
   ENABLE_TX_UNLOCK=0, no local service. Every region is checked: inside, outside and at the edges.
2. Checks the build switches: features.mk has REGION 0 and no UNLOCKED, and FM broadcast transmit stays out even when
   make is asked for it.
3. Checks the app interface: an app's BK4819_WriteRegister and BK4819_SetFrequency are the guards (modules.def, api.S),
   and the FMTX_* calls are the empty stubs that refuse. With a built image (build/fw/firmware-nrfb.elf or
   firmware.elf) also that no FM transmitter code is linked in.
4. Reads the sources: only radio/radio.c's RADIO_StartTx, RADIO_CwPrepare and RADIO_CwKeyTx put the BK4819 in transmit
   or open the PA, and both entry points ask tx_refusal (TXLOCK_Check) on tx_freq() first.

Needs a host gcc and make.
"""
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')
fails = 0
passed = 0


def check(ok, what):
    global fails, passed
    if ok:
        passed += 1
    else:
        fails += 1
        print('FAIL: ' + what)


def run_c(rated=False):
    out = os.path.join(ROOT, 'build', 'host')
    os.makedirs(out, exist_ok=True)
    exe = os.path.join(out, 'txguard_host' + ('.exe' if os.name == 'nt' else ''))
    srcs = ['radio/radio.c', 'radio/txlock.c', 'radio/txguard.c', 'variant/nrfb.c', 'store/calib.c',
            'store/channels.c', 'radio/tones.c', 'app/battery.c', 'radio/scan.c', 'radio/dualwatch.c', 'radio/vox.c',
            'radio/dtmfseq.c', 'radio/ax25.c', 'radio/brband.c', 'radio/morse.c']
    subprocess.run(['gcc', '-std=c11', '-O1', '-Wall', '-Wextra', '-Werror', '-DRADIO_ENABLE_TX=1', '-DKIND_NRFB', '-DNRFB_RATED_TX=%d' % rated,
                    '-DTXLOCK_REGIONS=1', '-DTXLOCK_REGION=0', '-DTXLOCK_UNLOCK=0', '-DCHANNELS_HOST_TEST',
                    '-I', os.path.join(ROOT, 'tests', 'stubs'), '-I', os.path.join(ROOT, 'tests'), '-I', SRC,
                    os.path.join(ROOT, 'tests', 'txguard_host.c')] + [os.path.join(SRC, s) for s in srcs] +
                   ['-o', exe], check=True)
    r = subprocess.run([exe], capture_output=True, text=True)
    sys.stdout.write(r.stdout)
    check(r.returncode == 0, 'txguard_host.c rated=%s' % rated)
    if not rated:
        run_c(True)


def make_var(name, *args):
    make = shutil.which('make') or 'C:/msys64/usr/bin/make.exe'
    env = {k: v for k, v in os.environ.items() if k not in ('MAKEFLAGS', 'MFLAGS', 'MAKELEVEL', 'MAKEOVERRIDES')}
    r = subprocess.run([make, '-p', '-n', 'TOOLCHAIN=tc/bin', 'all'] + list(args), cwd=ROOT, capture_output=True,
                       text=True, env=env)
    for line in r.stdout.splitlines():
        m = re.match(r'^%s :?= ?(.*)$' % re.escape(name), line)
        if m:
            return m.group(1).strip()
    return None


def switches():
    fm = open(os.path.join(ROOT, 'features.mk')).read()
    check(re.search(r'^REGION\s*\?=\s*0\b', fm, re.M), 'features.mk: REGION ?= 0 (amateur region in the menu)')
    tl = open(os.path.join(SRC, 'radio', 'txlock.h')).read()
    check(re.search(r'#define TXLOCK_LOCAL 0\b', tl) is not None, 'txlock.h: no local service (TXLOCK_LOCAL 0)')
    check(re.search(r'#define REGION_DEFAULT REGION_BR\b', tl) is not None, 'txlock.h: BR by default')
    check(re.search(r'^ENABLE_TX_UNLOCK\s*\?=\s*0\b', fm, re.M), 'features.mk: ENABLE_TX_UNLOCK ?= 0')
    check(re.search(r'^override ENABLE_APP_FMTX := 0\s*$', fm, re.M), 'features.mk: FM transmit forced off')
    check(not re.search(r'^ENABLE_APP_FMTX\s*\?=', fm, re.M), 'features.mk: no FM transmit switch')
    flags = make_var('FEATURE_FLAGS', 'ENABLE_APP_FMTX=1') or ''
    check('-DAPP_FMTX_ENABLE=0' in flags, 'make ENABLE_APP_FMTX=1 still builds without FM transmit')
    check('-DTXLOCK_REGION=0' in flags and '-DTXLOCK_UNLOCK=0' in flags, 'the default build: region in the menu, no UNLOCKED')
    fw = make_var('FW_SRC', 'ENABLE_APP_FMTX=1') or ''
    check('fmtx.c' not in fw, 'fmtx.c is never built')


def interface():
    d = open(os.path.join(SRC, 'module', 'modules.def')).read()
    fns = {}
    for ln in d.splitlines():
        w = ln.split('#')[0].split()
        if len(w) >= 2 and w[0] == 'fn':
            n, _, to = w[1].partition('=')
            fns[n] = to or n
    check(fns.get('BK4819_WriteRegister') == 'TXGUARD_WriteRegister', 'apps write BK4819 registers through the guard')
    check(fns.get('BK4819_SetFrequency') == 'TXGUARD_SetFrequency', 'apps tune through the guard')
    raw = [n for n, t in fns.items() if t.startswith('BK4819_') and re.search(r'Tx|Pa\b|SetPa|Write|Frequency', t)]
    check(not raw, 'no raw BK4819 transmit or write call for apps: %s' % raw)
    api = open(os.path.join(SRC, 'module', 'api.S')).read()
    check('goto TXGUARD_WriteRegister' in api and 'goto TXGUARD_SetFrequency' in api, 'api.S jumps to the guards')
    check(not re.search(r'goto BK4819_(WriteRegister|SetFrequency)\b', api), 'api.S has no raw BK4819 write')
    # FMTX_*: a weak symbol with no body of ours, so the stub at the end of api.S (r0 = 0, rts) is what an app calls
    for n in [n for n in fns if n.startswith('FMTX_')]:
        check(re.search(r'\.weak %s\n' % n, api) is not None, '%s is a refusing stub' % n)
    nm = None
    for tc in (os.environ.get('TOOLCHAIN'), os.path.expanduser('~/bf-mini/toolchain/llvm/bin')):
        if tc and os.path.exists(os.path.join(tc, 'llvm-nm')):
            nm = os.path.join(tc, 'llvm-nm')
    elves = [p for p in (os.path.join(ROOT, 'build', 'fw', 'firmware-nrfb.elf'),
                         os.path.join(ROOT, 'build', 'fw', 'firmware.elf')) if os.path.exists(p)]
    if nm and elves:
        for elf in elves:
            syms = subprocess.run([nm, elf], capture_output=True, text=True).stdout
            check(not re.search(r'\bfm_emitter|\bfmtx_off\b', syms), '%s: no FM transmitter code' % elf)
            weak = re.findall(r'^(\w+) [Ww] FMTX_\w+$', syms, re.M)
            check(weak and all(a == weak[0] for a in weak), '%s: every FMTX_* is the same empty stub' % elf)
            check(re.search(r' T TXGUARD_WriteRegister$', syms, re.M) is not None, '%s: the guard is linked' % elf)
    else:
        print('     (no built image or llvm-nm: the image checks are skipped)')


def enclosing(text, pos):
    """the name of the C function a position in text is in (the last top-level definition before it)"""
    best = None
    for m in re.finditer(r'^[A-Za-z_][\w \*]*?\b(\w+)\([^;{]*\)\s*\n?\{', text, re.M):
        if m.start() > pos:
            break
        best = m.group(1)
    return best


def sources():
    keying = re.compile(r'BK4819_TxOn\s*\(|BK4819_TxPrepare\s*\(|BK4819_REG30_TX_ON|CW_PA_OFF_REG30|'
                        r'BK4819_SetPa\s*\((?!\s*0\s*,\s*0\s*\))|BK4819_REG_36\s*,')
    where = {}
    for base, _, files in os.walk(SRC):
        for f in files:
            if not f.endswith('.c'):
                continue
            p = os.path.join(base, f)
            rel = os.path.relpath(p, SRC).replace(os.sep, '/')
            if rel in ('driver/bk4819.c', 'radio/txguard.c'):
                continue
            text = open(p, encoding='utf-8', errors='replace').read()
            text = re.sub(r'/\*.*?\*/', lambda m: ' ' * len(m.group(0)), text, flags=re.S)
            text = re.sub(r'#define[^\n]*', lambda m: ' ' * len(m.group(0)), text)
            for m in keying.finditer(text):
                where.setdefault(rel, set()).add(enclosing(text, m.start()))
    check(set(where) <= {'radio/radio.c'}, 'transmit keyed only in radio/radio.c: %s' % sorted(where))
    fns = where.get('radio/radio.c', set())
    radio = open(os.path.join(SRC, 'radio', 'radio.c')).read()
    # cw_force_off closes the PA gate of a CW transmission already keyed (REG_30 without the PA bit, SetPa(0, 0))
    check(fns <= {'RADIO_StartTx', 'RADIO_CwPrepare', 'RADIO_CwKeyTx', 'cw_force_off'},
          'radio.c keys only in StartTx/CwPrepare/CwKeyTx: %s' % sorted(fns))
    off = re.search(r'static void cw_force_off\(void\)\s*\{(.*?)\n\}', radio, re.S).group(1)
    check('BK4819_SetPa(0, 0)' in off and 'CW_PA_OFF_REG30' in off, 'cw_force_off only turns the PA off')
    check(re.search(r'static const char \*tx_refusal\([^)]*\)\s*\{[^}]*?TXLOCK_Check\(f,', radio, re.S) is not None,
          'tx_refusal asks TXLOCK_Check')
    check(re.search(r'static uint32_t tx_freq\(void\)\s*\{\s*return gVfo\.tx_freq \? gVfo\.tx_freq : gVfo\.freq;', radio)
          is not None, 'tx_freq() is the channel\'s TX frequency (offset or split), else the receive one')
    st = re.search(r'bool RADIO_StartTx\(void\)\s*\{(.*?)\n\}', radio, re.S).group(1)
    check(st.find('!RADIO_TxAllowed()') >= 0 and st.find('!RADIO_TxAllowed()') < st.find('BK4819_TxOn()') and
          'BK4819_SetFrequency(tx_freq())' in st, 'RADIO_StartTx: checked on tx_freq() before it keys, then tuned there')
    check(re.search(r'RADIO_TxRefusal\(void\)\s*\{\s*return tx_refusal\(tx_freq\(\)', radio) is not None,
          'RADIO_TxRefusal checks tx_freq()')
    cw = re.search(r'bool RADIO_CwPrepare\(void\)\s*\{(.*?)\nfail:', radio, re.S).group(1)
    first = cw.find('RADIO_CwTxRefusalAt(tx_freq())')
    check(first >= 0 and first < cw.find('BK4819_TxPrepare(') and 'BK4819_SetFrequency(tx_freq())' in cw,
          'RADIO_CwPrepare: checked on tx_freq() before it prepares, then tuned there')
    key = re.search(r'bool RADIO_CwKeyTx\(bool on\)\s*\{(.*?)\n\}', radio, re.S).group(1)
    check('!RADIO_CwReady()' in key, 'RADIO_CwKeyTx keys only a prepared CW transmission')
    # the remote register writes (cable, Bluetooth) are only in a debugging build
    mon = open(os.path.join(SRC, 'app', 'monitor.c')).read()
    for m in re.finditer(r'BK4819_WriteRegister', mon):
        before = mon[:m.start()]
        check(before.rfind('#if DEBUGGING') > before.rfind('#endif'), 'monitor.c: register write only with DEBUGGING')
    fm = open(os.path.join(ROOT, 'features.mk')).read()
    check(re.search(r'^ENABLE_DEBUGGING\s*\?=\s*0\b', fm, re.M), 'features.mk: ENABLE_DEBUGGING ?= 0')


def main():
    run_c()
    switches()
    interface()
    sources()
    print('%d source and build checks passed, %d failed' % (passed, fails))
    print('ALL OK' if not fails else 'FAILED')
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main())
