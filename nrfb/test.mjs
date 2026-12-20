import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {frame, flashRadio, CMD_BAUD, CMD_DATA, CMD_RESULT, CMD_LENGTH} from '../web/lib/flasher.js';
import {jlCrypt, sha256, prepareImage, updateModeStatus} from '../web/lib/ufw.js';
const app = new Uint8Array(readFileSync('build/fw/firmware-nrfb.bin'));
assert.equal(updateModeStatus(app, null, 'nrfb05')[0], 'ours');
assert.equal(updateModeStatus(app, null, 'nrf')[0], 'none');
const corrupt = app.slice();
corrupt[0] ^= 1;
assert.notEqual(await sha256(app), await sha256(corrupt));
await assert.rejects(prepareImage(corrupt, {}, app, 'nrfb05'), /stock/i);
const bad = new TextEncoder().encode('OPENUV5R-UPDATE-MODE/1 writes=95000-FD000;');
assert.equal(updateModeStatus(bad,null,'nrfb05')[0], 'none');
// A synthetic directory drives the original serial state machine, never a real port.
const img = new Uint8Array(0x4000);
const header = new Uint8Array(64), file = new Uint8Array(80);
header[8] = 1;
file.set(new TextEncoder().encode('flash.bin'),64);
file[9] = 1;
img.set(jlCrypt(header));
img.set(jlCrypt(file),64);
const words = (...values) => new Uint8Array(new Uint32Array(values).buffer);
async function session(last) {
  const queue = [frame(CMD_BAUD), frame(CMD_LENGTH,words(1024)),
                 frame(CMD_DATA,words(0x3100,512)),last];
  const progress = [];
  const link = {setBaud:async()=>{},write:async()=>{},radioOff:()=>true,
    read:async()=>queue.shift() || new Uint8Array()};
  const [ok] = await flashRadio(link,img,{replyDelay:0,progress:v=>progress.push(v)});
  assert.equal(progress[0],0.5);
  return ok;
}
assert.equal(await session(null),false);
assert.equal(await session(frame(CMD_RESULT, Uint8Array.of(0x88))),false);
await assert.rejects(session(frame(CMD_DATA,words(img.length,512))),/outside/);
assert.equal(await session(frame(CMD_RESULT,Uint8Array.of(0))),true);
console.log('NRFB05: variant, corrupted stock, layout, interruption, failure, bounds and loader resumption OK');
