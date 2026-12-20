// Exercise the real controller with fake DOM, serial transport and image preparation.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {needsRescueWarning, sha256} from '../web/lib/ufw.js';
import {blankCodeplug,fromBackup,toBackup,sameCodeplug} from '../web/lib/cps.js';
const ui = {};
for (const [,id] of readFileSync('nrfb/body.html','utf8').matchAll(/id="([^"]+)"/g))
  ui[id] = {id,dataset:{},value:'',checked:false,addEventListener(name,fn){this[name]=fn;}};
ui['b-cancelar'] = {addEventListener(){}};
const main = {}, cp = blankCodeplug(), bin = Uint8Array.of(1,2,3);
const release = {tag:'v1',target:'nrfb05',files:[{kind:'nrfb',name:'x',sha256:await sha256(bin)}]};
let flashes = 0, valid = true;
const ctx = {
  URL,TextDecoder,TextEncoder,window:{},navigator:{serial:{requestPort:async()=>({})}},
  document:{getElementById:id=>ui[id],querySelector:()=>main},
  WebSerialLink:class {async open(){} async close(){}}, PROG_BAUD:1,APP_BAUD:2,
  readCodeplug:async()=>cp,end:async()=>{},toBackup,fromBackup,sameCodeplug,csvFromCodeplug:()=>'',sha256,
  fetch:async()=>({ok:true,json:async()=>({releases:[release]}),arrayBuffer:async()=>bin}),
  FileReader:class {readAsArrayBuffer(data){this.result=data;this.onload();}},
  fetchStock:async()=>bin, fetchPatch:async()=>({}), needsRescueWarning,
  prepareImage:async()=>({img:bin,crcs:{ok:true,res:[]},checks:[['Kind',valid,''],['Update mode',true,'Open-UV5R update mode']]}),
  applyPatch:async()=>bin, checkImage:async()=>[['Kind',true,'']],ufwcheck:()=>({ok:true}),
  flashRadio:async()=>{flashes++;return [true,'done'];}
};
const src=readFileSync('nrfb/install.js','utf8');
runInNewContext('function baixa(){}\n'+src.slice(src.indexOf('function exclusive'))
  .replace('import.meta.url','"https://example.org/js/install.js"')
  .replace(/function baixa\(bytes[^]*?\n}/,''),ctx);
const click = id=>ui[id].click();
const mark = id=>{ui[id].checked=true;ui[id].change();};
const file = async data=>ui['f-confere'].change({target:{files:[new TextEncoder().encode(JSON.stringify(data))]}});
ui['s-tipo-volta'].value='nrfb05';mark('c-volta');
assert.ok(ui['b-volta'].disabled && ui['b-base'].disabled);
await click('b-ler');
await file({});
assert.ok(ui['fs-instalar'].disabled);
await file(toBackup(cp,'test'));
assert.equal(ui['fs-instalar'].disabled,false);
ui['s-tipo'].value='nrfb';
await click('b-preparar');
assert.ok(ui['b-gravar'].disabled);
ui['s-tipo'].value='nrfb05';
for(valid of [false,true]) {
  await click('b-preparar');mark('c-tipo');mark('c-risco');
  assert.ok(ui['b-gravar'].disabled);
  mark('c-resgate');assert.equal(ui['b-gravar'].disabled,!valid);
}
await click('b-gravar');assert.equal(flashes,1);
assert.ok(ui['b-gravar'].disabled);
mark('c-volta');await click('b-base');assert.equal(flashes,1);
assert.equal(ui['b-volta'].disabled,false);
await click('b-volta');assert.equal(flashes,2);
console.log('Wizard: backup, wrong target, failed checks, explicit recovery risk, install, return OK');
