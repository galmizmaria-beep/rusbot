const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1600,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(process.env.BASE_URL||'http://127.0.0.1:8815/');await page.waitForTimeout(300);
 if(process.env.HERO_PROJECT){await page.locator('#project-file').setInputFiles(process.env.HERO_PROJECT);await page.waitForFunction(()=>project.hero.image&&project.questions.length===15);}
 else await page.evaluate(()=>{const c=document.createElement('canvas');c.width=100;c.height=200;c.getContext('2d').fillRect(5,5,90,190);change(()=>project.hero.image=c.toDataURL());});
 assert.deepEqual(await page.evaluate(()=>project.hero.startPosition),{x:0,y:0,scale:100},'older projects retain the original title placement');
 const show=async s=>{await page.locator('[data-screen="'+s+'"]').click();await page.waitForTimeout(120);};
 const slider=async(key,value)=>{await page.locator('[data-path="hero.startPosition.'+key+'"]').evaluate((el,val)=>{el.value=val;el.dispatchEvent(new Event('input',{bubbles:true}));},value);await page.waitForTimeout(100);};
 const box=s=>page.locator(s).boundingBox(),near=(a,b)=>assert.ok(Math.abs(a-b)<2,`${a} vs ${b}`),same=(a,b)=>{for(const k of ['x','y','width','height'])near(a[k],b[k]);};
 await page.locator('[data-section="Герой"]').click();
 for(const k of ['x','y','scale'])assert.equal(await page.locator('[data-path="hero.startPosition.'+k+'"]').count(),1);
 await show('game');const gameHero=await box('.hero-portrait'),ticket=await box('.loto-ticket'),gameDialogue=await box('.hero-dialogue'),oldGamePosition=await page.evaluate(()=>project.hero.gamePosition);
 await show('start');const base=await box('.hero-portrait'),title=await box('.start-screen h1'),dialogue=await box('.hero-dialogue'),button=await box('.start-play'),stage=await box('.game');
 await show('game');await slider('x',28);await slider('y',22);assert.equal(await page.evaluate(()=>game.screen),'start');
 let moved=await box('.hero-portrait');near(moved.x-base.x,stage.width*.28);near(moved.y-base.y,stage.height*.22);
 same(await box('.start-screen h1'),title);same(await box('.hero-dialogue'),dialogue);same(await box('.start-play'),button);
 await slider('scale',150);let sized=await box('.hero-portrait');assert.ok(Math.abs(sized.width/base.width-1.5)<.03);assert.ok(Math.abs(sized.height/base.height-1.5)<.03);same(await box('.start-play'),button);
 await slider('x',90);await slider('y',95);same(await box('.start-screen h1'),title);same(await box('.hero-dialogue'),dialogue);same(await box('.start-play'),button);
 await show('game');same(await box('.hero-portrait'),gameHero);same(await box('.loto-ticket'),ticket);same(await box('.hero-dialogue'),gameDialogue);assert.deepEqual(await page.evaluate(()=>project.hero.gamePosition),oldGamePosition);assert.equal(await page.evaluate(()=>project.design.layout.enabled),false);
 await show('win');assert.equal(await page.locator('.hero-portrait').count(),0);
 await page.locator('[data-section="Экраны"]').click();for(const k of ['x','y','scale'])assert.equal(await page.locator('[data-path="hero.startPosition.'+k+'"]').count(),1);
 await page.locator('#reset-start-hero').click();same(await box('.hero-portrait'),base);assert.deepEqual(await page.evaluate(()=>project.hero.startPosition),{x:0,y:0,scale:100});
 await slider('x',Math.round((button.x+button.width/2-base.x-base.width/2)/stage.width*100));await slider('y',Math.round((button.y+button.height/2-base.y-base.height/2)/stage.height*100));
 const data=await page.evaluate(()=>({project:JSON.parse(JSON.stringify(project)),html:makeHTML(project)}));assert.ok(data.project.hero.startPosition.x||data.project.hero.startPosition.y);
 await page.locator('[data-hero-visible="start"]').uncheck();assert.equal(await page.locator('.hero-portrait').count(),0);await page.locator('[data-hero-visible="start"]').check();assert.deepEqual(await page.evaluate(()=>project.hero.startPosition),data.project.hero.startPosition);
 fs.writeFileSync('/tmp/loto-title-position-export.html',data.html);await page.goto('file:///tmp/loto-title-position-export.html');await page.context().setOffline(true);assert.deepEqual(await page.evaluate(()=>project.hero.startPosition),data.project.hero.startPosition);assert.equal(await page.locator('.hero-portrait img').evaluate(e=>getComputedStyle(e).pointerEvents),'none');await page.locator('.start-play').click();assert.equal(await page.evaluate(()=>game.screen),'game');assert.deepEqual(await page.evaluate(()=>project.hero.gamePosition),oldGamePosition);assert.deepEqual(errors,[]);
 console.log('PASS title hero: exact X/Y, independent scale, text/dialogue/button unchanged even at extreme offsets, game untouched, controls on both tabs, reset, visibility, JSON and offline click-through.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
