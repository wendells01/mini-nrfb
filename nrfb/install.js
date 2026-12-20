// Assistente "Instalar pelo navegador" do UV-5R Mini Hacked Edition.
// Usa o código de protocolo do gravador do projeto (publicado em ferramenta/lib/): nada aqui fala com o rádio
// por conta própria. Passos: 1 backup (obrigatório, conferido), 2 instalar, 3 atualizar (na outra página),
// 4 restaurar canais ou voltar ao firmware de fábrica.
import { WebSerialLink, flashRadio, APP_BAUD } from '../ferramenta/lib/flasher.js';
import { KINDS, sha256, prepareImage, applyPatch, ufwcheck, checkImage, needsRescueWarning } from '../ferramenta/lib/ufw.js';
import { fetchStock, fetchPatch } from '../ferramenta/lib/fetchstock.js';
import {
  PROG_BAUD, readCodeplug, end, toBackup, fromBackup, csvFromCodeplug, changedBlocks, writeChanges, sameCodeplug,
} from '../ferramenta/lib/cps.js';

// Serialize file reads, downloads and cable operations. Keep Stop usable.
function exclusive(fn) {
  return async event => {
    const main = document.querySelector('main');
    if (main.inert) return;
    main.inert = true;
    try { await fn(event); } finally { main.inert = false; libera(); }
  };
}
const $ = id => document.getElementById(id);
// Textos no idioma da página (window.HX_T, de strings.json). Endereços a partir da raiz do site (este arquivo fica
// em js/), para a mesma página funcionar em /, /en/ e /es/.
const HX = window.HX_T || {};
const T = (k, ...a) => String(HX[k] != null ? HX[k] : k).replace(/\{(\d)\}/g, (_, i) => a[+i]);
const NUM = (HX._langs && HX._langs[HX._lang] && HX._langs[HX._lang].num) || 'pt-BR';
const SITE = new URL('../', import.meta.url).href;
const TOOL = SITE + 'ferramenta/';
const LOADER_BAUD = 9600;   // o mais lento e seguro (tools/uv5r_flasher.py --loader-baud)
const st = { lido: null, backupOk: false, img: null, checks: null, crcs: null, app: null, manifesto: null, stockProprio: null };

function msg(id, t, tipo = '') { const e = $(id); e.textContent = t; e.className = 'msg' + (tipo ? ' ' + tipo : ''); }
function baixa(bytes, nome, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: tipo }));
  a.download = nome; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const agora = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
const lerArquivo = f => new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(new Uint8Array(r.result)); r.onerror = erro; r.readAsArrayBuffer(f); });

async function comCabo(baud, tarefa) {
  if (!('serial' in navigator)) throw new Error(T('mini.no_serial'));
  const porta = await navigator.serial.requestPort();
  const link = new WebSerialLink(porta);
  await link.open(baud);
  try { return await tarefa(link); } finally { await link.close(); }
}

let factory = null;
function invalidate() {
  factory = null;
  $("c-resgate").checked = false;
  st.img = st.checks = st.crcs = null;
  $('c-tipo').checked = $('c-risco').checked = false;
  $('l-checks').textContent = $('m-preparar').textContent = '';
  libera();
}
$('s-versao').addEventListener('change', invalidate);
function libera() {
  const p2 = $('passo-instalar');
  p2.dataset.estado = st.backupOk ? 'aberto' : 'bloqueado';
  $('fs-instalar').disabled = !st.backupOk;
  $('passo-backup').dataset.estado = st.backupOk ? 'feito' : 'aberto';
  const pode = $('s-tipo').value === 'nrfb05' && st.backupOk && st.img && st.checks && st.checks.every(c => c[1]) && st.crcs && st.crcs.ok &&
    (!needsRescueWarning(st.checks) || $('c-resgate').checked) && $('c-risco').checked && $('c-tipo').checked;
  $('b-gravar').disabled = !pode;
  $('b-restaurar').disabled = !(st.backupOk && backupRestaurar && $('c-canais').checked);
  $('b-base').disabled = !((st.backupOk || backupRestaurar) && $('s-tipo-volta').value === 'nrfb05' && $('c-volta').checked);
  $('b-volta').disabled = $('b-base').disabled || !factory;
}

/* ------------------------------------------------------------------ 1. backup */
$('b-ler').addEventListener('click', exclusive(async () => {
  st.lido = null; st.backupOk = false; $('f-confere').value = ''; invalidate();
  const p = $('p-ler'); p.hidden = false; p.value = 0;
  msg('m-ler', T('mini.pick_port'));
  try {
    const cp = await comCabo(PROG_BAUD, async link => {
      msg('m-ler', T('mini.reading'));
      const c = await readCodeplug(link, { progress: v => { p.value = v; } });
      await end(link);
      return c;
    });
    st.lido = cp;
    const json = JSON.stringify(toBackup(cp, T('mini.backup_note')), null, 1);
    baixa(new TextEncoder().encode(json), `uv5r-mini-backup-${agora()}.json`, 'application/json');
    baixa(new TextEncoder().encode(csvFromCodeplug(cp)), `uv5r-mini-canais-${agora()}.csv`, 'text/csv');
    msg('m-ler', T('mini.read_done'), 'bom');
  } catch (e) {
    msg('m-ler', T('inst.failed', e.message), 'ruim');
  }
}));

$('f-confere').addEventListener('change', exclusive(async ev => {
  st.backupOk = false; invalidate();
  const f = ev.target.files[0];
  if (!f) return;
  try {
    const cp = fromBackup(JSON.parse(new TextDecoder().decode(await lerArquivo(f))));
    if (!st.lido) throw new Error(T('mini.read_first'));
    if (!sameCodeplug(cp, st.lido)) throw new Error(T('mini.not_same'));
    st.backupOk = true;
    msg('m-confere', T('mini.backup_ok'), 'bom');
  } catch (e) {
    st.backupOk = false;
    msg('m-confere', e.message, 'ruim');
  }
  libera();
}));

/* ------------------------------------------------------------------ 2. instalar */
async function carregaVersoes() {
  const s = $('s-versao');
  try {
    const r = await fetch(SITE + 'firmware/index.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    st.manifesto = await r.json();
    const rel = st.manifesto.releases || [];
    if (!rel.length) throw new Error('vazio');
    s.innerHTML = rel.map((v, i) => `<option value="${i}">${v.tag}${v.prerelease ? T('inst.testing') : ''}${i === 0 ? T('inst.newest') : ''}</option>`).join('');
  } catch {
    s.innerHTML = `<option value="">${T('inst.no_release')}</option>`;
  }
}

function arquivoDaVersao(tipo) {
  const v = st.manifesto && st.manifesto.releases[+$('s-versao').value];
  if (!v) return null;
  if (tipo !== 'nrfb05' || v.target !== tipo) return null;
  const quer = 'nrfb';
  const f = v.files.find(x => x.kind === quer);
  return f ? { v, f } : null;
}

async function baixaStock(tipo, prog) {
  if (tipo !== 'nrfb05') throw new Error('Variante incompatível');
  if (st.stockProprio) {
    const s = await sha256(st.stockProprio);
    if (s !== KINDS[tipo].stockSha) throw new Error(T('mini.stock_sha', KINDS[tipo].stockFile));
    return st.stockProprio;
  }
  return fetchStock(tipo, (g, t) => prog(g / (t || g)));
}

$('f-stock').addEventListener('change', exclusive(async ev => {
  const f = ev.target.files[0];
  invalidate(); st.stockProprio = null;
  st.stockProprio = f ? await lerArquivo(f) : null;
}));

$('b-preparar').addEventListener('click', exclusive(async () => {
  invalidate();
  const tipo = $('s-tipo').value, p = $('p-preparar');
  $('l-checks').textContent = '';
  if (tipo !== 'nrfb05' || !st.backupOk) { msg('m-preparar', T('mini.pick_type'), 'ruim'); return; }
  const esc = arquivoDaVersao(tipo);
  if (!esc) { msg('m-preparar', T('mini.no_file'), 'ruim'); return; }
  p.hidden = false; p.value = 0;
  try {
    msg('m-preparar', T('mini.downloading', esc.f.name));
    const r = await fetch(`${SITE}firmware/${esc.v.tag}/${esc.f.name}`);
    if (!r.ok) throw new Error(`${esc.f.name}: ${r.status}`);
    const app = new Uint8Array(await r.arrayBuffer());
    if (await sha256(app) !== esc.f.sha256) throw new Error(T('mini.sha_mismatch', esc.f.name));
    p.value = .1;
    msg('m-preparar', T('mini.dl_stock'));
    const stock = await baixaStock(tipo, v => { p.value = .1 + .7 * v; });
    msg('m-preparar', T('mini.dl_patch'));
    const patch = await fetchPatch(tipo, TOOL);
    p.value = .9;
    const { img, crcs, checks } = await prepareImage(stock, patch, app, tipo);
    Object.assign(st, { img, crcs, checks, app });
    p.value = 1;
    const linhas = [...crcs.res.map(([w, ok]) => [w, ok, '']), ...checks];
    $('l-checks').innerHTML = linhas.map(([w, ok, d]) => `<li>${ok ? '✓' : '✗'} ${w}${d ? ' · ' + d : ''}</li>`).join('');
    if (needsRescueWarning(checks)) msg('m-preparar', 'Confira os resultados e confirme o risco de recuperação abaixo.', 'ruim');
    else if (!checks.every(c => c[1]) || !crcs.ok) msg('m-preparar', T('mini.check_failed'), 'ruim');
    else msg('m-preparar', T('mini.ready', img.length.toLocaleString(NUM)), 'bom');
  } catch (e) {
    msg('m-preparar', T('inst.failed', e.message), 'ruim');
  }
  libera();
}));
['c-resgate', 'c-canais', 'c-risco', 'c-tipo', 'c-volta', 's-tipo-volta'].forEach(id => $(id).addEventListener('change', libera));
$('s-tipo').addEventListener('change', invalidate);

let parar = false;
async function grava(img, ids) {
  libera();
  if ($(ids[0]).disabled || !img) throw new Error('Gravação bloqueada');
  if (!ufwcheck(img, ids[0] === 'b-gravar' ? st.app : null).ok) {
    msg(ids[1], T('mini.img_checks'), 'ruim');
    invalidate();
    return;
  }
  const [bt, m, p, lg] = ids.map($);
  const log = t => { lg.hidden = false; lg.textContent += t + '\n'; lg.scrollTop = lg.scrollHeight; };
  lg.textContent = ''; p.hidden = false; p.value = 0; parar = false;
  bt.disabled = true; $('b-cancelar').hidden = ids[0] !== 'b-gravar';
  msg(m.id, T('mini.pick_port_update'));
  try {
    const [ok, texto] = await comCabo(APP_BAUD, link => flashRadio(link, img, {
      loaderBaud: LOADER_BAUD, log, progress: v => { p.value = v; }, cancelled: () => parar,
    }));
    log(texto);
    msg(m.id, T(ok ? 'mini.done' : 'mini.not_finished', texto), ok ? 'bom' : 'ruim');
  } catch (e) {
    log(e.message);
    msg(m.id, T('mini.stopped', e.message), 'ruim');
    if (/open/i.test(e.message)) log(T('mini.port_busy'));
  }
  $('c-resgate').checked = $('c-volta').checked = $('c-tipo').checked = false;
  $('b-cancelar').hidden = true;
  libera();
}
$('b-gravar').addEventListener('click', exclusive(() => grava(st.img, ['b-gravar', 'm-gravar', 'p-gravar', 'log-gravar'])));
$('b-cancelar').addEventListener('click', () => { parar = true; });

/* ------------------------------------------------------------------ 4. restaurar e voltar */
let backupRestaurar = null;
$('f-restaurar').addEventListener('change', exclusive(async ev => {
  const f = ev.target.files[0];
  $('c-canais').checked = $('c-volta').checked = false;
  backupRestaurar = null; $('b-restaurar').disabled = true;
  if (!f) return;
  try {
    backupRestaurar = fromBackup(JSON.parse(new TextDecoder().decode(await lerArquivo(f))));

    msg('m-restaurar', T('mini.restore_read'), 'bom');
  } catch (e) { msg('m-restaurar', e.message, 'ruim'); }
}));
$('b-restaurar').addEventListener('click', exclusive(async () => {
  if ($('b-restaurar').disabled) return;
  const p = $('p-restaurar'); p.hidden = false; p.value = 0;
  try {
    const n = await comCabo(PROG_BAUD, async link => {
      msg('m-restaurar', T('mini.reading'));
      const radio = await readCodeplug(link, { progress: v => { p.value = v / 2; } });
      const mudancas = changedBlocks(radio, backupRestaurar);
      if (!mudancas.length) { await end(link); return 0; }
      msg('m-restaurar', T('mini.writing_blocks', mudancas.length));
      await writeChanges(link, mudancas, { progress: v => { p.value = .5 + v / 2; } });
      await end(link);
      return mudancas.length;
    });
    p.value = 1;
    msg('m-restaurar', n ? T('mini.restored', n) : T('mini.same'), 'bom');
  } catch (e) { msg('m-restaurar', T('inst.failed', e.message), 'ruim'); }
}));

$('b-volta').addEventListener('click', exclusive(() => grava(factory, ['b-volta', 'm-volta', 'p-volta', 'log-volta'])));
$('b-base').addEventListener('click', exclusive(async () => {
  factory = null;
  const tipo = $('s-tipo-volta').value;
  if (tipo !== 'nrfb05' || $('b-base').disabled) return;
  try {
    msg('m-volta', T('mini.dl_stock_loader'));
    const stock = await baixaStock(tipo, () => {});
    const patch = await fetchPatch(tipo, TOOL);
    const img = await applyPatch(patch, stock);
    const crcs = ufwcheck(img), checks = await checkImage(img, stock, tipo);
    if (!crcs.ok || !checks.every(c => c[1])) throw new Error(T('mini.img_checks'));
    factory = img;
    msg('m-volta', 'Imagem de fábrica conferida. Entre em UPDATE e clique em Gravar.', 'bom');
  } catch (e) { msg('m-volta', T('inst.failed', e.message), 'ruim'); }
}));

if (!('serial' in navigator)) $('sem-serial').hidden = false;
carregaVersoes();
libera();
