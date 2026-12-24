// Optional actual-Chromium regression. Serve the built repository over HTTP.
// BASE_URL=http://127.0.0.1:8809 PLAYWRIGHT_MODULE=playwright CHROME_PATH=/path/to/chromium node tests/save-media-browser.mjs
import assert from 'node:assert/strict';
import {Buffer} from 'node:buffer';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--no-sandbox']});
const context=await browser.newContext(),errors=[];
const setup=page=>{page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());};
const base=process.env.BASE_URL||'http://127.0.0.1:8809';
try{
 const page=await context.newPage();setup(page);await page.goto(base);
 await page.locator('[data-section="Дизайн"]').click();
 async function reloadTitle(title){await page.evaluate(title=>{const el=document.querySelector('[data-path="title"]');el.value=title;el.dispatchEvent(new Event('input',{bubbles:true}));location.reload()},title);await page.waitForLoadState();await page.locator('#restore-draft').click();assert.equal(await page.evaluate(()=>project.title),title);}
 for(let i=0;i<5;i++)await reloadTitle('Immediate '+i);
 const size=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=1800;canvas.height=1600;const ctx=canvas.getContext('2d'),image=ctx.createImageData(canvas.width,canvas.height);let seed=194;for(let i=0;i<image.data.length;i+=4){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;image.data[i]=seed&255;image.data[i+1]=seed>>>8&255;image.data[i+2]=seed>>>16&255;image.data[i+3]=255;}ctx.putImageData(image,0,0);const data=canvas.toDataURL();change(()=>project.design.background=data);return data.length;});
 assert.ok(size>5*1024*1024&&size<14*1024*1024);
 await page.waitForFunction(()=>document.querySelector('#save-status').textContent.includes('Черновик сохранён'),{},{timeout:20000});
 for(let i=0;i<3;i++)await reloadTitle('Large immediate '+i);
 assert.equal(await page.evaluate(()=>project.design.background.length),size);
 await page.evaluate(()=>{const el=document.querySelector('[data-path="title"]');el.value='Last close';el.dispatchEvent(new Event('input',{bubbles:true}));});await page.close({runBeforeUnload:false});
 const p=await context.newPage();setup(p);await p.goto(base);await p.locator('#restore-draft').click();assert.equal(await p.evaluate(()=>project.title),'Last close');
 console.log('✓ Immediate reload and close/reopen, including >5 MB draft');
 await p.evaluate(()=>change(()=>project.design.background=''));await p.waitForFunction(()=>document.querySelector('#save-status').textContent.includes('Черновик сохранён'));
 const good=await p.evaluate(()=>JSON.stringify(project));
 for(const [name,body] of [['question','p.questions[0].media.image=v'],['label','p.questions[0].labelMedia.image=v'],['option','p.questions[0].options[0].media.image=v'],['barrel','p.design.barrelImage=v'],['scene','p.design.sceneBackgrounds={win:v}'],['pdf','p.questions[0].type="passage";p.questions[0].pdf={id:"pdf",name:"bad",pages:[v]}']]){
   const json=await p.evaluate(body=>{const p=Loto.clone(project),v='data:image/png;base64,AAAA';eval(body);p.title='BAD';return JSON.stringify(p)},body);
   await p.locator('#project-file').setInputFiles({name:'bad.loto.json',mimeType:'application/json',buffer:Buffer.from(json)});
   await p.waitForFunction(()=>document.querySelector('#dialog').open&&document.querySelector('#dialog-title').textContent.includes('Не удалось открыть'));
   assert.equal(await p.evaluate(()=>JSON.stringify(project)),good,name);await p.locator('#dialog-close').click();
 }
 console.log('✓ Corrupt imports rejected and existing project unchanged (6 image slots)');
 await p.locator('[data-section="Герой"]').click();
 const animations={png:'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAACGFjVEwAAAACAAAAAPONk3AAAAAaZmNUTAAAAAAAAAAIAAAACAAAAAAAAAAAAAMAFAAAnjZneAAAABxJREFUeJxj/F/B8J8BChg7GBgZ0AATusDwVAAAE/0DEOwIuMsAAAAaZmNUTAAAAAEAAAAGAAAACAAAAAAAAAAAAAEABQAA9hwBHQAAABxmZEFUAAAAAnicY2RAAv8rGP7D2EwMOMDglAAAz9QChooW4J4AAAAASUVORK5CYII=',webp:'UklGRtwAAABXRUJQVlA4WAoAAAASAAAABwAABwAAQU5JTQYAAAAAAAAAAABBTk1GSgAAAAAAAAAAAAIAAAcAAJYAAANWUDggMgAAADABAJ0BKgMACAABQCYloAADcAD+5Yc//+8+f/9z5//3Pn/F7//9zgf/7Bx//cHH8SAAQU5NRl4AAAABAAAAAAADAAAHAADIAAAAQUxQSAsAAAABDzD/ERGiDhH9DwBWUDggMgAAADQBAJ0BKgQACAAAACYloAADcAD+5Yc//+8+f/9z5//3Pn/F7//9zgf/7Bx//cHH8SAA'};
 for(const [mime,bytes] of Object.entries(animations)){
   const source='data:image/'+mime+';base64,'+bytes;await p.locator('[data-upload="hero"]').click();await p.locator('#image-file').setInputFiles({name:'hero.'+mime,mimeType:'image/'+mime,buffer:Buffer.from(bytes,'base64')});await p.waitForFunction(src=>project.hero.image===src,source);
   const before=await p.evaluate(()=>JSON.stringify(project)),optimized=await p.evaluate(()=>optimizeProject(project,960,.8).then(q=>q.hero.image));assert.equal(optimized,source);assert.equal(await p.evaluate(()=>JSON.stringify(project)),before);
 }
 console.log('✓ Animated APNG/WebP survive upload and optimization bit-for-bit');
 await p.locator('#optimize').click();await p.waitForFunction(()=>!document.querySelector('#run-opt').disabled&&document.querySelector('#embed-error').textContent.includes('Облегчённый'),{},{timeout:30000});
 await p.locator('#check-embed').click();await p.waitForFunction(()=>document.querySelector('#embed-test iframe').contentDocument.querySelector('iframe')?.contentDocument?.querySelector('#game'),{},{timeout:30000});assert.equal(errors.length,0);
 console.log('✓ Toolbar starts optimization without second click; optimized iframe works');
} finally {await browser.close();}
