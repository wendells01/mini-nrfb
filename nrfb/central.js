import { TX_BANDS } from './canais-core.js';
import { baixa } from './canais-ui.js';
import { WebSerialLink } from '../ferramenta/lib/flasher.js';
import { PIC_BYTES, PROG_BAUD, pictureFrom, drawRgb565, readPicture, writePicture } from '../ferramenta/lib/radio.js';
import { SerialRemote } from '../ferramenta/lib/remote.js';
import { radioInfo } from '../ferramenta/lib/updater.js';

const $ = id => document.getElementById(id);
const main = document.querySelector('main');
const links = Array.from(document.querySelectorAll('nav a'));
function showPage() {
  const tab = links.find(a => a.hash === location.hash) || links[0];
  for (const a of links) a.setAttribute('aria-current', a === tab ? 'page' : 'false');
  for (const el of document.querySelectorAll('[data-tab]')) el.hidden = el.dataset.tab !== tab.hash.slice(1);
  window.scrollTo(0,0);
}
window.addEventListener('hashchange', showPage);
showPage();
const serial = 'serial' in navigator;
$('browser').textContent = serial ? 'Web Serial disponível · Chrome ou Edge no computador' : 'Sem Web Serial. Use Chrome ou Edge no computador para conectar o cabo.';
$('browser').className = serial ? 'available' : 'notice';
const version = $('s-versao');
function refreshVersion() {
  const tag = version.selectedOptions[0]?.textContent.match(/^v[0-9.]+(?:-rc\d+)?/)?.[0];
  if (tag) $('version').textContent = tag + ' ↗';
}
new MutationObserver(refreshVersion).observe(version,{childList:true});
version.addEventListener('change', refreshVersion);
refreshVersion();

// Keep the original Moretes editor reusable. Configure the fork before loading its adapter.
TX_BANDS.splice(0, TX_BANDS.length, [13600000,17400000], [40000000,48000000]);
await import('./editor-canais-mini.js');
const headings = Array.from(document.querySelectorAll(".ed-tabela th"), el => el.textContent);
function labelCells() { for (const row of $("ed-linhas").rows) for (const cell of row.cells) cell.dataset.label = headings[cell.cellIndex] || ""; }
new MutationObserver(labelCells).observe($("ed-linhas"), {childList:true});
labelCells();
const categoryNames = {Tools:'Utilitários',Listen:'Escuta',Games:'Jogos',Bluetooth:'Bluetooth',Digital:'Digital'};
let catalog = [], installed = new Set();
function renderApps() {
  const q = $('search').value.trim().toLowerCase();
  const cards = catalog.filter(a => (!$('category').value || a.category === $('category').value)
      && [a.title,a.name,a.summary,a.description,categoryNames[a.category]].join(' ').toLowerCase().includes(q));
  $('count').textContent = cards.length + ' de ' + catalog.length;
  $('catalog').replaceChildren();
  for (const a of cards) {
    const card = document.createElement('article');
    const img = document.createElement('img');
    if (a.picture) {
      img.alt = ''; img.src = 'apps/' + a.key + '.png'; img.loading = 'lazy';
      card.append(img);
    }
    const body = document.createElement('div');
    function line(tag, text) {
      const el = document.createElement(tag); el.textContent = text; body.append(el); return el;
    }
    line('small', (categoryNames[a.category] || a.category) + ' · v' + a.version);
    line('h3', a.title);
    line('p',a.summary);
    if (installed.has(a.name)) line('strong','No rádio');
    if (a.mod) line('strong',a.key === 'pager-decoder' ? 'FLEX exige modificação física' : 'Exige modificação física');
    if (a.rf || ['aprs','cwbeacon','rickroll','rns_tnc','text','aestext','tonecall'].includes(a.key)) line('strong','Pode transmitir');
    const details = line('details','');
    const summary = document.createElement('summary'); summary.textContent = 'Notas originais (EN)';
    details.append(summary,document.createTextNode([a.description,a.warning,a.mod,a.author].filter(Boolean).join(' ')));
    const source = line('a','Código-fonte ↗');
    source.href = 'https://github.com/MegaTheLEGEND/UV-5R-Mini-Apps/tree/86e2c0260cab7d8a792dc350905717cb95f79715/' + a.key;
    source.target = '_blank'; source.rel = 'noopener';
    card.append(body); $('catalog').append(card);
  }
  if (!cards.length) $('catalog').textContent = 'Nenhum app encontrado.';
}
$('search').oninput = $('category').onchange = renderApps;
fetch('apps/index.json').then(r => r.json()).then(data => {
  catalog = data;
  for (const key of new Set(data.map(a => a.category))) $('category').add(new Option(categoryNames[key] || key,key));
  renderApps();
}).catch(() => { $('catalog').textContent = 'Falha ao abrir o catálogo. Recarregue a página.'; });

$('inspect').disabled = !serial;
$('inspect').onclick = async () => {
  const link = new SerialRemote();
  main.inert = true;
  installed.clear(); renderApps();
  $('inventory').textContent = 'Selecione o cabo do rádio em modo normal.';
  try {
    await link.open();
    const info = await radioInfo(link);
    installed = new Set(info.all.map(m => m.name));
    $('inventory').textContent = 'Módulos informados pelo rádio · ' + (Array.from(installed).join(', ') || 'nenhum');
    renderApps();
  } catch (e) { $('inventory').textContent = 'Não foi possível ler os apps. ' + e.message; }
  finally { await link.close().catch(()=>{}); main.inert = false; }
};

let original, preview;
const status = $('pic-status'), bar = $('pic-progress');
function controls() {
  $('send-pic').disabled = !(serial && original && preview && original.some((v,i)=>preview[i] !== v));
  $('save-pic').disabled = !preview;
  $('read-pic').disabled = !serial;
}
function draw(bytes) {
  preview = bytes;
  drawRgb565($('pic'), bytes);
  controls();
}
controls();
$('source-pic').onchange = $('fit').onchange = async () => {
  const file = $('source-pic').files[0];
  if (!file) return;
  main.inert = true;
  try {
    const bytes = /\.bin$/i.test(file.name) ? new Uint8Array(await file.arrayBuffer())
      : await pictureFrom(file, $('fit').checked ? 'contain' : 'cover');
    if (bytes.length !== PIC_BYTES) throw new Error('O arquivo RGB565 precisa ter 32.768 bytes.');
    draw(bytes);
    status.textContent = file.name + (original ? ' · Prévia pronta.' : ' · Salve o original antes de enviar.');
  } catch (e) {
    preview = null;
    $('pic').getContext('2d').clearRect(0,0,128,128);
    status.textContent = 'Arquivo inválido. ' + e.message;
  } finally { main.inert = false; controls(); }
};
$('save-pic').onclick = () => baixa(preview,'abertura-128x128.bin','application/octet-stream');
async function pictureJob(write) {
  if (write && ($('send-pic').disabled || !confirm('Confirme que salvou o original e está com o mesmo NRFB V0.05. Substituir a imagem?'))) return;
  main.inert = true;
  bar.hidden = false; bar.value = 0;
  let link;
  try {
    link = new WebSerialLink(await navigator.serial.requestPort());
    await link.open(PROG_BAUD);
    status.textContent = 'Lendo a imagem do rádio…';
    const current = await readPicture(link, {progress:p=>{bar.value = write ? p/3 : p;}});
    if (write) {
      if (!original.every((v,i)=>v===current[i])) throw new Error('A imagem original mudou. Faça um novo backup.');
      status.textContent = 'Gravando e conferindo…';
      await writePicture(link, preview, {progress:p=>{bar.value=(1+2*p)/3;}});
      original = null;
      status.textContent = 'Imagem gravada e conferida por releitura.';
    } else {
      original = current;
      baixa(original,'abertura-original-'+Date.now()+'.bin','application/octet-stream');
      if (!preview) draw(current);
      status.textContent = 'Original lido. Confira o download antes de enviar.';
    }
  } catch(e) { original = null; status.textContent = 'Operação interrompida. ' + e.message; }
  finally { await link?.close(); main.inert = false; controls(); }
}
$('read-pic').onclick = () => pictureJob(false);
$('send-pic').onclick = () => pictureJob(true);
