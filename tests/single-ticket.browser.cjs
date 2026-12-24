const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');const assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
 const p=await b.newPage({viewport:{width:1280,height:800}});const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());await p.goto(process.env.BASE_URL||'file://'+process.cwd()+'/index.html');await p.waitForFunction(()=>typeof project!=='undefined');
 const config=async({n,min,max,selection})=>p.evaluate(({n,min,max,selection})=>{project=LotoUI.migrate(Loto.demo());project.tickets=project.tickets.slice(0,n);Object.assign(project.rules,{min,max,ticketSelection:selection,mode:'free'});game.setProject(project,true);mode(false);},{n,min,max,selection});
 const hidden=async()=>{assert.equal(await p.locator('.choose-label').count(),0);assert.equal(await p.locator('.count-choices').count(),0);assert.ok(await p.locator('.start-play').isEnabled())};
 await config({n:1,min:1,max:1,selection:'random'});await hidden();await p.locator('.start-play').click();assert.equal(await p.evaluate(()=>game.session.tickets.length),1);
 await config({n:3,min:1,max:1,selection:'random'});await hidden();await p.locator('.start-play').click();assert.equal(await p.evaluate(()=>game.session.tickets.length),1);
 await config({n:1,min:1,max:1,selection:'manual'});await hidden();await p.locator('.start-play').click();assert.equal(await p.evaluate(()=>game.session.tickets[0].id),await p.evaluate(()=>project.tickets[0].id));
 const html=await p.evaluate(()=>makeHTML(project));fs.writeFileSync('/tmp/loto-single-ticket.html',html);
 await config({n:3,min:1,max:1,selection:'manual'});assert.equal(await p.locator('.manual-ticket').count(),3);assert.ok(await p.locator('.start-play').isDisabled());const key=await p.locator('.manual-ticket').nth(1).getAttribute('data-manual-ticket');await p.locator('.manual-ticket').nth(1).click();await p.locator('.start-play').click();assert.equal(await p.evaluate(()=>game.session.tickets[0].id),key);
 await config({n:3,min:1,max:3,selection:'random'});assert.equal(await p.locator('.count-choice').count(),3);await p.locator('[data-count="3"]').click();await p.locator('.start-play').click();assert.equal(await p.evaluate(()=>game.session.tickets.length),3);
 const off=await b.newPage({viewport:{width:1280,height:720}});off.on('pageerror',e=>errors.push(e.message));await off.context().setOffline(true);await off.goto('file:///tmp/loto-single-ticket.html');assert.equal(await off.locator('.choose-label').count(),0);await off.locator('.start-play').click();assert.equal(await off.evaluate(()=>game.session.tickets.length),1);assert.deepEqual(errors,[]);
 console.log('PASS: auto-select one ticket in random/manual modes; manual choice of several still required, multi-count settings unchanged, offline HTML.');
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)});
