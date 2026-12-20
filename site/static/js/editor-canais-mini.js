// Editor de canais do UV-5R Mini: a tabela (canais-ui.js) com o adaptador do Mini (canais-mini.js) e o protocolo de
// programação da ferramenta (ferramenta/lib/cps.js e flasher.js). Gravar no rádio usa o mesmo caminho da ferramenta:
// lê o rádio, confere que ele é o do backup, grava só os blocos que mudaram e lê de volta cada um.
import * as cps from '../ferramenta/lib/cps.js';
import { WebSerialLink } from '../ferramenta/lib/flasher.js';
import { editor, T, baixa, agora } from './canais-ui.js';
import { makeMini } from './canais-mini.js';

const mini = makeMini(cps);

async function comCabo(tarefa) {
  const panel = document.querySelector('main[data-central]');
  if (panel) panel.inert = true;
  try { return await conectar(tarefa); }
  finally { if (panel) panel.inert = false; }
}

async function conectar(tarefa) {
  if (!('serial' in navigator)) throw new Error(T('ed.no_serial'));
  const porta = await navigator.serial.requestPort();
  const link = new WebSerialLink(porta);
  await link.open(cps.PROG_BAUD);
  try { return await tarefa(link); } finally { await link.close(); }
}

// só canais e zonas: o resto do rádio tem de estar igual ao do backup
function mesmoRadio(a, b) {
  return ['channels', 'zones', 'vfo', 'settings', 'dtmf'].every(k => a[k].length === b[k].length && a[k].every((v, i) => v === b[k][i]));
}

editor({
  file: 'uv5r-mini',
  limits: mini.limits,
  modes: ['FM', 'NFM', 'AM', 'USB'],
  powers: ['High', 'Low'],
  zones: true,
  zoneCell: r => `<small>${r.zone ? r.zone.replace(/[&<>"]/g, '') : ''}</small>`,
  open: (bytes, nome) => { if (/\.img$/i.test(nome)) throw new Error('img'); return mini.open(bytes); },
  saveBackup(rows, base) {
    const cp = mini.apply(rows, base);
    baixa(new TextEncoder().encode(JSON.stringify(cps.toBackup(cp, T('ed.backup_note')), null, 1)),
      `uv5r-mini-backup-editado-${agora()}.json`, 'application/json');
  },
  async read(diz) {
    return comCabo(async link => {
      diz(T('ed.reading'));
      const cp = await cps.readCodeplug(link);
      await cps.end(link);
      return { rows: mini.rowsOf(cp), base: cp };
    });
  },
  async write(rows, base, diz) {
    const novo = mini.apply(rows, base);
    return comCabo(async link => {
      diz(T('ed.reading'));
      const radio = await cps.readCodeplug(link);
      if (!mesmoRadio(radio, base)) { await cps.end(link); throw new Error(T('ed.changed')); }
      const blocos = cps.changedBlocks(radio, novo);
      if (!blocos.length) { await cps.end(link); return T('ed.nothing'); }
      if (!confirm(T('ed.confirm', blocos.length))) { await cps.end(link); return T('ed.cancelled'); }
      diz(T('ed.writing', blocos.length));
      await cps.writeChanges(link, blocos, { readBack: true });
      await cps.end(link);
      return T('ed.written', blocos.length);
    });
  },
});
