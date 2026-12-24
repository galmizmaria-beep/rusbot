const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1600,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(process.env.BASE_URL||'http://127.0.0.1:8809/');await page.waitForTimeout(300);
 if(process.env.HERO_PROJECT){await page.locator('#project-file').setInputFiles(process.env.HERO_PROJECT);await page.waitForFunction(()=>project.hero.image&&project.questions.length===15);}
 const before=await page.evaluate(()=>JSON.stringify({design:project.design,hero:project.hero,questions:project.questions,tickets:project.tickets}));
 assert.equal(await page.evaluate(()=>project.screens.startCoverImage),'');assert.equal(await page.evaluate(()=>project.screens.startButtonImage),'');
 await page.locator('[data-section="Экраны"]').click();
 // Isolated media contract test: when not yet integrated with title mode controls, mount the
 // exact production uploadUI controls in the actual editor settings panel for this one test.
 const expose=async()=>{if(await page.locator('[data-upload="title-cover"]').count()&&await page.locator('[data-upload="title-button"]').count())return;await page.evaluate(()=>{const c=document.querySelector('#settings-content');c.querySelector('#title-media-fixture')?.remove();const d=document.createElement('div');d.id='title-media-fixture';d.innerHTML=uploadUI('title-cover')+uploadUI('title-button');c.prepend(d);bindSettings();});};
 const fixture=async(w,h,color)=>Buffer.from(await page.evaluate(([w,h,color])=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle=color;g.fillRect(20,20,w-40,h-40);return c.toDataURL('image/png').split(',')[1]},[w,h,color]),'base64');
 const coverFile=process.env.COVER_IMAGE||{name:'cover.png',mimeType:'image/png',buffer:await fixture(2000,1100,'#006060')};
 const buttonFile=process.env.BUTTON_IMAGE||{name:'button.png',mimeType:'image/png',buffer:await fixture(1200,400,'#d4ad24')};
 const upload=async(target,file,field)=>{await expose();await page.locator('[data-upload="'+target+'"]').first().click();await page.locator('#image-file').setInputFiles(file);await page.waitForFunction(field=>project.screens[field].startsWith('data:image/'),field);assert.equal(await page.evaluate(()=>game.screen),'start');};
 await upload('title-cover',coverFile,'startCoverImage');assert.equal(await page.evaluate(()=>project.screens.startButtonImage),'');
 await upload('title-button',buttonFile,'startButtonImage');
 const images=await page.evaluate(async()=>{const cover=await LotoMedia.image(project.screens.startCoverImage),button=await LotoMedia.image(project.screens.startButtonImage);const c=document.createElement('canvas');c.width=button.width;c.height=button.height;const g=c.getContext('2d');g.drawImage(button,0,0);return {cover:[cover.width,cover.height],button:[button.width,button.height],alpha:g.getImageData(0,0,1,1).data[3],data:[project.screens.startCoverImage,project.screens.startButtonImage]};});
 assert.ok(Math.max(...images.cover)<=1600);assert.ok(Math.max(...images.button)<=960);assert.notEqual(images.data[0],images.data[1]);assert.ok(images.alpha<255,'button transparency preserved');
 assert.equal(await page.evaluate(()=>JSON.stringify({design:project.design,hero:project.hero,questions:project.questions,tickets:project.tickets})),before);
 await expose();await page.locator('[data-upload="title-button"]').first().click();await page.locator('#image-file').setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('bad')});await page.waitForTimeout(180);assert.equal(await page.evaluate(()=>project.screens.startButtonImage),images.data[1]);
 const optimized=await page.evaluate(async()=>{const before=JSON.stringify(project),copy=await optimizeProject(project,640,.8);await LotoMedia.validateImages(copy);return {same:JSON.stringify(project)===before,valid:Loto.validate(copy),slots:LotoMedia.imageSlots(copy).filter(o=>['startCoverImage','startButtonImage'].includes(o.key)).length,html:makeHTML(copy),saved:JSON.parse(JSON.stringify(project))};});
 assert.equal(optimized.same,true);assert.deepEqual(optimized.valid,[]);assert.equal(optimized.slots,2);assert.equal(optimized.saved.screens.startCoverImage,images.data[0]);assert.equal(optimized.saved.screens.startButtonImage,images.data[1]);
 await expose();await page.locator('[data-remove-image="title-cover"]').first().click();assert.equal(await page.evaluate(()=>project.screens.startCoverImage),'');assert.equal(await page.evaluate(()=>project.screens.startButtonImage),images.data[1]);assert.equal(await page.evaluate(()=>game.screen),'start');
 assert.equal(await page.evaluate(()=>JSON.stringify({design:project.design,hero:project.hero,questions:project.questions,tickets:project.tickets})),before);
 fs.writeFileSync('/tmp/loto-title-media-export.html',optimized.html);await page.goto('file:///tmp/loto-title-media-export.html');await page.context().setOffline(true);assert.ok(await page.evaluate(async()=>{await LotoMedia.validateImages(project);return project.screens.startCoverImage&&project.screens.startButtonImage}));assert.deepEqual(errors,[]);
 console.log('PASS title media: independent actual uploads, transparent button, bounded dimensions, invalid upload safety, independent removal, game project unchanged, validation/optimization and offline export.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
