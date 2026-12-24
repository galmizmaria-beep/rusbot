/* Browser geometry and interaction regression for ticket-sized formulation. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:1600,height:1000},acceptDownloads:true});p.setDefaultTimeout(7500);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto(process.env.BASE_URL||'http://127.0.0.1:8910');await p.waitForFunction(()=>typeof project!=='undefined');
  const peek=p.locator('.task-peek'),ticket=p.locator('.loto-ticket'),answer=p.locator('.answer-zone');
  async function edges(page=p){const a=await page.locator('.task-peek').boundingBox(),b=await page.locator('.loto-ticket').boundingBox();assert.ok(a&&b);for(const k of ['x','y','width','height'])assert.ok(Math.abs(a[k]-b[k])<1.5,k+': '+a[k]+' versus '+b[k]);return a;}
  async function notCovered(){const a=await peek.boundingBox(),b=await answer.boundingBox();assert.ok(a.y>=b.y+b.height-1,'peek overlaps answer zone');}
  const keys=()=>p.evaluate(()=>[...document.querySelectorAll('[data-cell][data-q]')].filter(e=>e.dataset.q).map(e=>e.dataset.cell));
  await p.locator('[data-screen="question"]').click();await edges();await notCovered();assert.ok(await ticket.getAttribute('inert')!==null);await p.locator('.peek-close').click();assert.ok(await peek.isHidden());assert.equal(await ticket.getAttribute('inert'),null);
  const firstKeys=await keys();assert.equal(firstKeys.length,15);
  for(const key of [firstKeys[0],firstKeys[7],firstKeys.at(-1)]){await p.locator('[data-cell="'+key+'"]').click();await edges();await notCovered();await p.locator('.peek-close').click();}
  await p.locator('[data-cell="'+firstKeys[0]+'"]').click();
  await p.locator('[data-ticket-page="1"]').click();assert.ok(await peek.isHidden());assert.equal(await ticket.getAttribute('inert'),null);
  await p.evaluate(()=>{project.design.questionSize=30;project.design.layout.enabled=true;project.design.layout.question={x:-40,y:-40,scale:150};project.design.layout.tickets={x:4,y:0,scale:80};game.setProject(project,true);game.show('question');});await edges();
  await p.setViewportSize({width:1180,height:900});await p.waitForTimeout(100);await edges();
  await p.setViewportSize({width:1600,height:1000});await p.waitForTimeout(100);await edges();
  await p.evaluate(()=>{project.design.layout.enabled=false;project.questions.find(q=>q.id===game.active.id).text='Длинный текст для задания. '.repeat(350);game.setProject(project,true);});
  assert.ok(await p.locator('.peek-fit').evaluate(e=>e.scrollHeight>e.clientHeight));await p.locator('.peek-fit').evaluate(e=>e.scrollTop=e.scrollHeight);assert.ok(await p.locator('.peek-fit').evaluate(e=>e.scrollTop>0));assert.equal(await p.locator('.task-peek-content').evaluate(e=>getComputedStyle(e).transform),'none');await edges();console.log('✓ fixed ticket edges and scrolling in real editor');
  // Set a simple multi-answer item and a text input item, then solve through actual controls.
  await p.evaluate(()=>{project=LotoUI.migrate(Loto.demo());project.rules.lives=3;project.rules.min=project.rules.max=1;project.tickets=project.tickets.slice(0,1);const t=project.tickets[0],ids=t.cells.filter(Boolean);const q=project.questions.find(q=>q.id===ids[0]);q.type='multiple';q.options.forEach((o,i)=>o.correct=i<2);q.text='Отметьте два ответа';const q2=project.questions.find(q=>q.id===ids[1]);q2.type='text';q2.answers=['правильно'];q2.text='Введите ответ';const q3=project.questions.find(q=>q.id===ids[2]);q3.showDetails=false;game.setProject(project,true);mode(false);});
  await p.locator('.start-play').click();const k=await keys();
  await p.locator('[data-cell="'+k[0]+'"]').click();await edges();await notCovered();
  const ids=await p.evaluate(()=>project.questions.find(q=>q.id===game.active.id).options.map(o=>o.id));
  await p.locator('[data-answer="'+ids[2]+'"]').click();assert.ok(await peek.isVisible());await p.locator('.check').click();assert.ok(await peek.isVisible());assert.equal(await p.evaluate(()=>game.session.lives),2);
  await p.locator('[data-answer="'+ids[2]+'"]').click();await p.locator('[data-answer="'+ids[0]+'"]').click();await p.locator('[data-answer="'+ids[1]+'"]').press('Space');assert.ok(await peek.isVisible());await p.locator('.check').click();assert.ok(await peek.isHidden());assert.equal(await ticket.getAttribute('inert'),null);
  await p.locator('[data-cell="'+k[1]+'"]').click();await edges();await p.locator('.written-answer').fill('правильно');assert.ok(await peek.isVisible());await p.locator('.check').click();assert.ok(await peek.isHidden());
  await p.locator('[data-cell="'+k[2]+'"]').click();assert.ok(await peek.isHidden());
  console.log('✓ real multi-answer click + keyboard, wrong retry, text input and hidden prompt');
  const html=await p.evaluate(()=>makeHTML(project));const file='/tmp/loto-peek-standalone.html';fs.writeFileSync(file,html);
  const offline=await browser.newPage({viewport:{width:1280,height:720}});offline.on('pageerror',e=>errors.push(e.message));await offline.context().setOffline(true);await offline.goto('file://'+file);await offline.locator('.start-play').click();await offline.locator('[data-cell="'+k[0]+'"]').click();await edges(offline);await offline.locator('[data-answer="'+ids[0]+'"]').click();await offline.locator('[data-answer="'+ids[1]+'"]').click();assert.ok(await offline.locator('.task-peek').isVisible());await offline.locator('.check').click();assert.ok(await offline.locator('.task-peek').isHidden());
  assert.deepEqual(errors,[]);console.log('✓ offline HTML keeps the same behavior; no JS errors');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
