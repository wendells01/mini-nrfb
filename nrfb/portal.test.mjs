// Run with Playwright and a local HTTP server pointing at build/pages.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const host = process.env.PORTAL_URL || 'http://127.0.0.1:18766/';
const browser = await chromium.launch({headless:true});
try {
  for (const width of [360,1366]) {
    const page = await browser.newPage({viewport:{width,height:850}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response',r=>{ if(r.status()>=400) errors.push(r.url()); });
    page.on('dialog', d => d.accept());
    // All serial endpoints are replaced before the controller starts. Never open a physical port.
    await page.addInitScript(() => {
      const picture = new Uint8Array(32768);
      window.pictureWrites = 0;
      Object.defineProperty(navigator,'serial',{value:{requestPort:async()=>{
        let out;
        return {
          open: async()=>{}, close: async()=>{},
          readable:new ReadableStream({start(c){out=c;}}),
          writable:new WritableStream({write(frame){
            const at = (frame[1]<<8) | frame[2];
            if(frame.length===16) out.enqueue(Uint8Array.of(6));
            else if(frame[0]===81) out.enqueue(Uint8Array.from([...frame,...picture.slice(at,at+128)]));
            else if(frame[0]===80){picture.set(frame.slice(4),at);window.pictureWrites++;out.enqueue(Uint8Array.of(6));}
          }})
        };
      }}});
    });
    await page.goto(host,{waitUntil:'networkidle'});
    const el = sel=>page.locator(sel);
    const tab = async name=>{
      await el('nav a[href="#'+name+'"]').click();
      await el('[data-tab="'+name+'"]').first().waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    };
    assert.ok(await el('#b-gravar').isDisabled());
    await tab('cps');
    await el('#ed-novo').click();
    await el('[data-c=freq]').fill('170,190');
    await el('[data-c=freq]').dispatchEvent('change');
    assert.equal(await el('[data-c=duplex]').inputValue(),'');
    const [csv] = await Promise.all([page.waitForEvent('download'),el('#ed-csv').click()]);
    const bytes=await readFile(await csv.path());
    assert.match(bytes.toString(),/170\.190000,,/);
    await el('[data-del]').click();
    await el('#ed-abrir').setInputFiles({name:'teste.csv',mimeType:'text/csv',buffer:bytes});
    await el('[data-c=freq]').waitFor();
    assert.equal(Number(await el('[data-c=freq]').inputValue()),170.19);
    await el('[data-c=freq]').fill('174.01');
    await el('[data-c=freq]').dispatchEvent('change');
    assert.equal(await el('[data-c=duplex]').inputValue(),'off');
    assert.ok(await el('#ed-gravar').isDisabled());
    await tab('apps');
    assert.equal(await el('article').count(),56);
    await el('#search').fill('APRS');
    assert.ok(await el('article').count()>=1);
    await tab('boot');
    await el('#source-pic').setInputFiles('site/src/img/hero/hero-mini-560.webp');
    await page.waitForFunction(()=>!document.querySelector('#save-pic').disabled);
    assert.ok(await el('#send-pic').isDisabled());
    const [original] = await Promise.all([page.waitForEvent('download'),el('#read-pic').click()]);
    assert.equal((await readFile(await original.path())).length,32768);
    await el('#send-pic').click();
    await page.getByText('Imagem gravada e conferida por releitura.').waitFor({timeout:5000});
    assert.equal(await page.evaluate(()=>window.pictureWrites),256);
    await tab('recuperar');
    assert.ok(await el('#b-volta').isDisabled());
    assert.deepEqual(errors,[]);
    console.log(width, 'px: CPS, CSV, apps, boot image and locks OK');
    await page.close();
  }
} finally { await browser.close(); }
