const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--no-sandbox']});
 try{
 const p=await browser.newPage({viewport:{width:1600,height:1000},acceptDownloads:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.BASE_URL||'http://127.0.0.1:8815/');await p.waitForTimeout(300);
 if(process.env.HERO_PROJECT){await p.locator('#project-file').setInputFiles(process.env.HERO_PROJECT);await p.waitForFunction(()=>project.hero.image&&project.questions.length===15);}
 else await p.evaluate(()=>{const c=document.createElement('canvas');c.width=100;c.height=200;c.getContext('2d').fillRect(5,5,90,190);change(()=>project.hero.image=c.toDataURL());});
 const original=await p.evaluate(()=>project.hero.image);
 const fixture=async color=>Buffer.from(await p.evaluate(color=>{const c=document.createElement('canvas');c.width=700;c.height=1000;const g=c.getContext('2d');g.fillStyle=color;g.fillRect(10,10,680,980);return c.toDataURL('image/png').split(',')[1]},color),'base64');
 const winFile=process.env.WIN_IMAGE||{name:'win.png',mimeType:'image/png',buffer:await fixture('#3d984a')};
 const loseFile=process.env.LOSE_IMAGE||{name:'lose.png',mimeType:'image/png',buffer:await fixture('#a64d51')};
 const show=async s=>{await p.locator('[data-screen="'+s+'"]').click();await p.waitForTimeout(100);};
 const checkClean=async()=>{assert.equal(await p.locator('.end-screen h1').count(),1);assert.equal(await p.locator('.end-screen>p').count(),1);assert.equal(await p.locator('.end-screen .hero-dialogue').count(),0);assert.equal(await p.locator('.end-screen .hero-portrait').count(),0);assert.equal(await p.locator('.end-screen .game-kicker').count(),0);assert.equal(await p.locator('.end-stats').count(),1);assert.equal(await p.locator('.again').count(),1);assert.equal(await p.locator('.home').count(),1);};
 await p.locator('[data-section="Экраны"]').click();await show('win');await checkClean();assert.equal(await p.locator('.result-image').count(),0);
 await show('lose');await checkClean();assert.equal(await p.locator('.result-image').count(),0);
 for(const [screen,file] of [['win',winFile],['lose',loseFile]]){
  await p.locator('[data-upload="result-'+screen+'"]').click();await p.locator('#image-file').setInputFiles(file);
  await p.waitForFunction(screen=>project.screens[screen+'Image'].startsWith('data:image/'),screen);await checkClean();assert.equal(await p.evaluate(()=>game.screen),screen);
  assert.equal(await p.locator('.result-image').count(),1);await p.locator('.result-image').evaluate(e=>e.decode());assert.ok(await p.locator('.result-image').evaluate(e=>e.naturalWidth>0&&e.naturalHeight>0));
  assert.equal(await p.locator('.end-screen').evaluate(e=>e.firstElementChild.className),'result-image');
 }
 const win=await p.evaluate(()=>project.screens.winImage),lose=await p.evaluate(()=>project.screens.loseImage);assert.notEqual(win,lose);assert.equal(await p.evaluate(()=>project.hero.image),original);
 await p.locator('[data-path="screens.winImageSize"]').evaluate(e=>{e.value=330;e.dispatchEvent(new Event('input',{bubbles:true}));});
 assert.equal(await p.evaluate(()=>game.screen),'win');assert.equal(await p.locator('.result-image').evaluate(e=>getComputedStyle(e).height),'330px');assert.equal(await p.evaluate(()=>project.screens.loseImageSize),240);
 await show('lose');assert.equal(await p.locator('.result-image').getAttribute('src'),lose);await show('start');assert.equal(await p.locator('.result-image').count(),0);assert.equal(await p.locator('.hero-portrait img').getAttribute('src'),original);
 await show('game');assert.equal(await p.locator('.result-image').count(),0);assert.equal(await p.locator('.hero-portrait img').getAttribute('src'),original);
 // Corrupt upload cannot overwrite existing image.
 await p.locator('[data-upload="result-lose"]').click();await p.locator('#image-file').setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('bad')});await p.waitForTimeout(150);assert.equal(await p.evaluate(()=>project.screens.loseImage),lose);
 const result=await p.evaluate(async()=>{const before=JSON.stringify(project),copy=await optimizeProject(project,640,.8);await LotoMedia.validateImages(copy);return {same:JSON.stringify(project)===before,valid:Loto.validate(copy),slots:LotoMedia.imageSlots(copy).filter(o=>['winImage','loseImage'].includes(o.key)).length,html:makeHTML(copy)};});
 assert.equal(result.same,true);assert.deepEqual(result.valid,[]);assert.equal(result.slots,2);fs.writeFileSync('/tmp/loto-result-export.html',result.html);
 await p.locator('[data-remove-image="result-win"]').click();assert.equal(await p.evaluate(()=>project.screens.winImage),'');assert.equal(await p.evaluate(()=>project.screens.loseImage),lose);assert.equal(await p.locator('.result-image').count(),0);
 await p.goto('file:///tmp/loto-result-export.html');await p.context().setOffline(true);await p.locator('.start-play').click();await p.evaluate(()=>game.show('win'));await checkClean();await p.locator('.result-image').evaluate(e=>e.decode());assert.ok(await p.locator('.result-image').isVisible());await p.evaluate(()=>game.show('lose'));await checkClean();await p.locator('.result-image').evaluate(e=>e.decode());assert.ok(await p.locator('.result-image').isVisible());assert.deepEqual(errors,[]);
 console.log('PASS: independent result images, clean finals, upload/compression/size/removal, invalid image safety, import/optimization/export offline, no JS errors.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
