// canais-ui.js: a tabela do editor de canais. O mesmo arquivo nos dois sites; o que muda de um rádio para o outro
// vem num "adaptador" (editor-canais-mini.js, editor-canais-uv32.js): abrir o backup, ler e gravar pelo cabo.
import {
  CTCSS, MODES, chirpToRows, rowsToChirp, checkRow, enforceTx, txOf, inTxBand, mhzText, parseMhz, emptyRow, repeaterRow,
} from './canais-core.js';

const HX = window.HX_T || {};
export const T = (k, ...a) => String(HX[k] != null ? HX[k] : k).replace(/\{(\d)\}/g, (_, i) => a[+i]);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function baixa(bytes, nome, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: tipo }));
  a.download = nome; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export const lerArquivo = f => new Promise((ok, erro) => {
  const r = new FileReader(); r.onload = () => ok(new Uint8Array(r.result)); r.onerror = erro; r.readAsArrayBuffer(f);
});
export const agora = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
export function msg(t, tipo = '') { const e = $('ed-msg'); e.textContent = t; e.className = 'msg' + (tipo ? ' ' + tipo : ''); }

export function editor(ad) {
  const st = { rows: [], base: null, nome: '' };
  const tbody = $('ed-linhas');

  function nota(r) {
    const { erros, notas } = checkRow(r, ad.limits);
    const txt = [...erros.map(e => T('ed.e_' + e)), ...notas.filter(n => n !== 'rx-only' || r.forced).map(n => T('ed.n_' + n))];
    if (r.forced) txt.unshift(T('ed.n_forced'));
    return { erro: erros.length > 0, rx: !txOf(r), txt: txt.join(' ') };
  }

  function linhaHtml(r, i) {
    const tom = r.tone === 'DTCS'
      ? `<input class="curto" data-c="dtcs" value="${esc(r.dtcs)}" inputmode="numeric" maxlength="3" aria-label="${T('ed.c_dtcs')}">`
      : r.tone ? `<select data-c="${r.tone === 'Tone' ? 'rtone' : 'ctone'}" aria-label="${T('ed.c_tone_hz')}">${CTCSS.map(t =>
        `<option${t === (r.tone === 'Tone' ? r.rtone : r.ctone) ? ' selected' : ''}>${t.toFixed(1)}</option>`).join('')}</select>` : '';
    const tons = ['', 'Tone', 'TSQL', 'DTCS', ...(r.tone === 'Cross' ? ['Cross'] : [])];
    const dup = ['', '+', '-', 'off', ...(r.duplex === 'split' ? ['split'] : [])];
    const zonas = ad.zones ? `<td>${ad.zoneCell(r, i)}</td>` : '';
    return `<tr data-i="${i}">
<td>${esc(r.slotLabel ?? i + 1)}</td>
<td><input class="nome" data-c="name" value="${esc(r.name)}" maxlength="${ad.limits.nameMax}" aria-label="${T('ed.c_name')}"></td>
<td><input class="num" data-c="freq" value="${mhzText(r.freq)}" inputmode="decimal" aria-label="${T('ed.c_rx')}"></td>
<td><select data-c="duplex" aria-label="${T('ed.c_duplex')}">${dup.map(d => `<option value="${d}"${d === r.duplex ? ' selected' : ''}>${T('ed.d_' + (d || 'simplex'))}</option>`).join('')}</select></td>
<td><input class="num" data-c="offset" value="${r.duplex === 'off' || (!r.offset && r.duplex === '') ? '' : mhzText(r.offset)}" inputmode="decimal" aria-label="${T('ed.c_offset')}"${r.duplex === '' || r.duplex === 'off' ? ' disabled' : ''}></td>
<td><select data-c="tone" aria-label="${T('ed.c_tone')}">${tons.map(t => `<option value="${t}"${t === r.tone ? ' selected' : ''}>${T('ed.t_' + (t || 'none'))}</option>`).join('')}</select> ${tom}</td>
<td><select data-c="mode" aria-label="${T('ed.c_mode')}">${MODES.filter(m => ad.modes.includes(m)).map(m => `<option${m === r.mode ? ' selected' : ''}>${m}</option>`).join('')}</select></td>
<td><select data-c="power" aria-label="${T('ed.c_power')}">${ad.powers.map(p => `<option value="${p}"${p === r.power ? ' selected' : ''}>${T('ed.p_' + (p || 'def'))}</option>`).join('')}</select></td>
<td><input type="checkbox" data-c="scan"${r.skip ? '' : ' checked'} aria-label="${T('ed.c_scan')}"></td>
${zonas}<td><span class="ed-nota"></span></td>
<td><button type="button" class="x" data-del aria-label="${T('ed.del')}">×</button></td></tr>`;
  }

  function marca(tr, r) {
    const n = nota(r);
    tr.classList.toggle('ed-erro', n.erro);
    tr.classList.toggle('ed-rx', !n.erro && n.rx);
    tr.querySelector('.ed-nota').textContent = n.txt;
  }

  function resumo() {
    const n = st.rows.length, rx = st.rows.filter(r => !txOf(r)).length;
    const erros = st.rows.filter(r => checkRow(r, ad.limits).erros.length).length;
    const forc = st.rows.filter(r => r.forced).length;
    $('ed-resumo').innerHTML = n ? [T('ed.s_count', n), T('ed.s_rx', rx), forc ? T('ed.s_forced', forc) : '',
      erros ? T('ed.s_err', erros) : ''].filter(Boolean).map(s => `<span>${esc(s)}</span>`).join('') : '';
    $('ed-csv').disabled = !n;
    if ($('ed-salvar')) $('ed-salvar').disabled = !(st.base && ad.saveBackup);
    if ($('ed-gravar')) $('ed-gravar').disabled = !((st.base || ad.writeNoBase) && n && ad.write && !erros && $('ed-ok').checked);
  }

  function desenha() {
    tbody.innerHTML = st.rows.length ? st.rows.map(linhaHtml).join('')
      : `<tr><td colspan="13" class="ed-vazio">${T('ed.empty')}</td></tr>`;
    tbody.querySelectorAll('tr[data-i]').forEach(tr => marca(tr, st.rows[+tr.dataset.i]));
    resumo();
  }

  tbody.addEventListener('change', e => {
    const tr = e.target.closest('tr[data-i]');
    if (!tr || tr.dataset.replacing) return;
    const r = st.rows[+tr.dataset.i], c = e.target.dataset.c, v = e.target.value;
    r.dirty = true;
    if (c === 'name') r.name = v.slice(0, ad.limits.nameMax);
    else if (c === 'freq') r.freq = parseMhz(v);
    else if (c === 'offset') r.offset = parseMhz(v);
    else if (c === 'duplex') { r.duplex = v; if ((v === '+' || v === '-') && !r.offset) r.offset = r.freq >= 40000000 ? 500000 : 60000; }
    else if (c === 'tone') { r.tone = v; r.toneDirty = true; }
    else if (c === 'rtone' || c === 'ctone') { r[c] = parseFloat(v); r.toneDirty = true; }
    else if (c === 'dtcs') { r.dtcs = v.replace(/\D/g, '').padStart(3, '0').slice(-3); r.toneDirty = true; }
    else if (c === 'mode') r.mode = v;
    else if (c === 'power') r.power = v;
    else if (c === 'scan') r.skip = !e.target.checked;
    else if (c === 'zone' && ad.setZone) ad.setZone(r, v);
    // Uma frequência efetiva fora da tabela TX vira só recepção.
    const tx = txOf(r);
    r.forced = false;
    if (tx && !inTxBand(tx)) { r.duplex = 'off'; r.forced = true; }
    if (['duplex', 'tone'].includes(c) || r.forced) {
      // Replacing a focused input can itself dispatch change before removal.
      tr.dataset.replacing = '1';
      tr.outerHTML = linhaHtml(r, +tr.dataset.i);
      marca(tbody.querySelector(`tr[data-i="${tr.dataset.i}"]`), r);
    } else {
      if (c === 'freq' || c === 'offset') e.target.value = mhzText(r[c]);
      marca(tr, r);
    }
    resumo();
  });
  tbody.addEventListener('click', e => {
    const b = e.target.closest('[data-del]');
    if (!b) return;
    st.rows.splice(+b.closest('tr').dataset.i, 1);
    desenha();
  });

  function carrega(rows, base, nome) {
    for (const r of rows) r.name = String(r.name || '').slice(0, ad.limits.nameMax);
    // o que foi importado antes de abrir o backup (CSV, repetidoras) entra junto, nos lugares livres
    const pendentes = base && !st.base ? st.rows.filter(r => r.slot == null) : [];
    st.rows = rows.concat(pendentes.slice(0, Math.max(0, ad.limits.count - rows.length))); st.base = base; st.nome = nome;
    const n = enforceTx(st.rows);
    desenha();
    msg(T('ed.loaded', rows.length, nome) + (pendentes.length ? ' ' + T('ed.imported', pendentes.length, T('ed.new')) : '') + (n ? ' ' + T('ed.forced_n', n) : ''), 'bom');
  }
  function junta(novas, origem) {
    const n = enforceTx(novas);
    const max = ad.limits.count;
    for (const r of novas) r.name = String(r.name || '').slice(0, ad.limits.nameMax);
    const cabe = novas.slice(0, Math.max(0, max - st.rows.length));
    st.rows.push(...cabe.map(r => ({ ...r, slotLabel: T('ed.new') })));
    desenha();
    msg(T('ed.imported', cabe.length, origem) + (n ? ' ' + T('ed.forced_n', n) : '') +
      (cabe.length < novas.length ? ' ' + T('ed.full', max) : ''), cabe.length ? 'bom' : 'ruim');
  }

  $('ed-abrir').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const bytes = await lerArquivo(f);
      if (/\.csv$/i.test(f.name)) {
        const rows = chirpToRows(new TextDecoder().decode(bytes));
        if (st.base || st.rows.length) junta(rows, f.name);
        else carrega(rows.map(r => ({ ...r, slotLabel: T('ed.new') })), null, f.name);
        return;
      }
      const { rows, base } = ad.open(bytes, f.name);
      carrega(rows, base, f.name);
    } catch (err) {
      msg(T('ed.open_fail', T('ed.why_' + err.message) !== 'ed.why_' + err.message ? T('ed.why_' + err.message) : err.message), 'ruim');
    }
  });
  $('ed-novo').addEventListener('click', () => {
    if (st.rows.length >= ad.limits.count) return msg(T('ed.full', ad.limits.count), 'ruim');
    st.rows.push(emptyRow({ freq: 14552000, name: 'SIMPLEX', slotLabel: T('ed.new'), dirty: true, toneDirty: true }));
    desenha();
    tbody.querySelector('tr:last-child input.nome')?.focus();
  });
  $('ed-csv').addEventListener('click', () => {
    baixa(new TextEncoder().encode(rowsToChirp(st.rows)), `${ad.file}-canais-${agora()}.csv`, 'text/csv');
  });
  $('ed-salvar')?.addEventListener('click', () => {
    try { ad.saveBackup(st.rows, st.base); } catch (err) { msg(err.message, 'ruim'); }
  });
  $('ed-ler')?.addEventListener('click', async () => {
    try {
      const { rows, base } = await ad.read(t => msg(t));
      carrega(rows, base, T('ed.from_radio'));
    } catch (err) { msg(T('ed.radio_fail', ad.traduz ? ad.traduz(err.message) : err.message), 'ruim'); }
  });
  $('ed-ok')?.addEventListener('change', resumo);
  $('ed-gravar')?.addEventListener('click', async () => {
    const b = $('ed-gravar');
    b.disabled = true;
    try {
      const r = await ad.write(st.rows, st.base, t => msg(t));
      msg(r, 'bom');
    } catch (err) { msg(T('ed.radio_fail', ad.traduz ? ad.traduz(err.message) : err.message), 'ruim'); }
    resumo();
  });

  // vindo da página de repetidoras: as escolhidas esperam no localStorage
  try {
    const vem = JSON.parse(localStorage.getItem('hx-repetidoras') || 'null');
    if (vem && Array.isArray(vem.lista) && vem.lista.length) {
      localStorage.removeItem('hx-repetidoras');
      junta(vem.lista.map((p, i) => repeaterRow(p, i + 1)), T('ed.from_rpt'));
    }
  } catch { /* nada guardado */ }
  if (!('serial' in navigator)) {
    for (const id of ['ed-ler', 'ed-gravar']) if ($(id)) { $(id).title = T('ed.no_serial'); if (id === 'ed-ler') $(id).disabled = true; }
    if ($('ed-sem-serial')) $('ed-sem-serial').hidden = false;
  }
  desenha();
  return st;
}
