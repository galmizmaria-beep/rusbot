const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--no-sandbox']});
 try{
 const p=await browser.newPage({viewport:{width:1600,height:1000},acceptDownloads:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.BASE_URL||'http://127.0.0.1:8815/');await p.waitForTimeout(300);
 // Import the teacher project if provided (exact title/hero/background/tasks); otherwise use valid generated demo hero.
 if(process.env.HERO_PROJECT){await p.locator('#project-file').setInputFiles(process.env.HERO_PROJECT);await p.waitForFunction(()=>project.hero.image&&project.questions.length===15);}
 else await p.evaluate(()=>{const c=document.createElement('canvas');c.width=100;c.height=200;const x=c.getContext('2d');x.fillStyle='#fe5832';x.fillRect(10,10,80,180);change(()=>project.hero.image=c.toDataURL());});
 await p.locator('[data-section="Герой"]').click();
 const box=sel=>p.locator(sel).boundingBox(),show=async s=>{await p.locator('[data-screen="'+s+'"]').click();await p.waitForTimeout(100);},slide=async(path,v)=>{await p.locator('[data-path="'+path+'"]').evaluate((el,val)=>{el.value=val;el.dispatchEvent(new Event('input',{bubbles:true}));},v);await p.waitForTimeout(100);};
 const approx=(a,b)=>assert.ok(Math.abs(a-b)<2,`${a} vs ${b}`);
 const startCheckbox=p.locator('[data-hero-visible="start"]'),gameCheckbox=p.locator('[data-hero-visible="game"]');
 await show('start');const start=await box('.hero-portrait');await show('win');assert.equal(await p.locator('.hero-portrait').count(),0);assert.equal(await p.locator('.result-image').count(),0);await show('game');
 const hero=await box('.hero-portrait'),dialogue=await box('.hero-dialogue'),ticket=await box('.loto-ticket'),stage=await box('.game');
 await slide('hero.gamePosition.x',40);await slide('hero.gamePosition.y',15);
 let moved=await box('.hero-portrait');approx(moved.x-hero.x,stage.width*.4);approx(moved.y-hero.y,stage.height*.15);
 let unchanged=await box('.hero-dialogue');approx(unchanged.x,dialogue.x);approx(unchanged.y,dialogue.y);
 unchanged=await box('.loto-ticket');approx(unchanged.x,ticket.x);approx(unchanged.y,ticket.y);
 assert.equal(await p.evaluate(()=>project.design.layout.enabled),false,'hero move must not activate other object layout');
 const toggle=p.locator('[data-path="hero.gameDialogue"]');await toggle.uncheck();assert.equal(await p.locator('.hero-dialogue').count(),0);assert.ok(await p.locator('.hero-portrait').isVisible());unchanged=await box('.hero-portrait');approx(unchanged.x,moved.x);approx(unchanged.y,moved.y);
 await show('start');assert.ok(await p.locator('.hero-dialogue').isVisible());unchanged=await box('.hero-portrait');approx(unchanged.x,start.x);approx(unchanged.y,start.y);approx(unchanged.height,start.height);
 await show('win');assert.equal(await p.locator('.hero-portrait').count(),0);assert.equal(await p.locator('.hero-dialogue').count(),0);
 await startCheckbox.uncheck();assert.equal(await p.evaluate(()=>game.screen),'start');assert.equal(await p.locator('.hero-portrait').count(),0);assert.ok(await gameCheckbox.isChecked());
 await show('game');assert.ok(await p.locator('.hero-portrait').isVisible());await gameCheckbox.uncheck();assert.equal(await p.locator('.hero-portrait').count(),0);
 await startCheckbox.check();assert.equal(await p.locator('.hero-portrait').count(),1);assert.equal(await gameCheckbox.isChecked(),false);await show('game');assert.equal(await p.locator('.hero-portrait').count(),0);
 await gameCheckbox.check();assert.ok(await p.locator('.hero-portrait').isVisible());
 await p.locator('[data-section="Экраны"]').click();await p.locator('[data-hero-visible="start"]').uncheck();assert.equal(await p.locator('.hero-portrait').count(),0);await show('game');assert.equal(await p.locator('.hero-dialogue').count(),0);
 const json=await p.evaluate(()=>JSON.stringify(project)),html=await p.evaluate(()=>makeHTML(project));assert.ok(JSON.parse(json).hero.gamePosition.x===40);
 fs.writeFileSync('/tmp/loto-hero-export.html',html);
 await p.goto('file:///tmp/loto-hero-export.html');await p.context().setOffline(true);assert.equal(await p.locator('.hero-portrait').count(),0);await p.locator('.start-play').click();assert.ok(await p.locator('.hero-portrait').isVisible());assert.equal(await p.locator('.hero-dialogue').count(),0);
 assert.deepEqual(errors,[]);console.log('PASS: independent game/title hero and dialogue, exact stage movement, ticket unchanged, final unchanged, JSON and offline export; no JS errors.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
