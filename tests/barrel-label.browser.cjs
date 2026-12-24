/* Move answer inscription inside its own object, never the object's hit area. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:1600,height:1000}});p.setDefaultTimeout(9000);const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto(process.env.BASE_URL||'file://'+process.cwd()+'/index.html');await p.waitForFunction(()=>typeof project!=='undefined');
  if(process.env.HERO_PROJECT){await p.locator('#project-file').setInputFiles(process.env.HERO_PROJECT);await p.waitForFunction(()=>project.hero.image&&project.questions.length===15);}
  const oldSettings=await p.evaluate(()=>{let old=Loto.clone(project);delete old.design.answerOffsetX;delete old.design.answerOffsetY;const valid=Loto.validate(old);const normalized=LotoUI.migrate(old);const invalid=Loto.clone(normalized);invalid.design.answerOffsetX=31;return {valid,x:normalized.design.answerOffsetX,y:normalized.design.answerOffsetY,invalid:Loto.validate(invalid).length};});
  assert.deepEqual(oldSettings,{valid:[],x:0,y:0,invalid:1});
  await p.evaluate(()=>{const q=project.questions[0];change(()=>{q.type='multiple';q.showDetails=true;q.text='Выберите два ответа';q.options=[
    {id:'label-0',text:'15',correct:true,media:{image:'',audio:''}},
    {id:'label-1',text:'$\\frac{123456789}{987654321}$',correct:true,media:{image:'',audio:''}},
    {id:'label-2',text:'Очень длинный ответ. '.repeat(60),correct:false,media:{image:'',audio:''}}];
    project.design.answerAnimation='none';project.design.barrelSize=220;project.design.answerStyle='object';project.design.answerOffsetX=0;project.design.answerOffsetY=0;},'',true);game.show('start');});
  await p.locator('[data-section="Бочонки"]').click();
  const slider=async(key,v)=>{await p.locator('[data-path="design.answerOffset'+key+'"]').evaluate((el,val)=>{el.value=val;el.dispatchEvent(new Event('input',{bubbles:true}));},v);await p.waitForTimeout(100);};
  // Sliders show an actual answer task immediately even when adjusted from title.
  await slider('X',0);assert.ok(await p.locator('.answer-zone [data-answer="label-0"]').isVisible());
  const geometry=async(page=p,selector='[data-answer="label-0"]')=>page.locator(selector).evaluate(el=>{const b=el.getBoundingClientRect(),l=el.querySelector('.answer-copy'),r=l.getBoundingClientRect(),stage=document.querySelector('.game').getBoundingClientRect();return {barrel:[b.x,b.y,b.width,b.height],relative:[(r.x+r.width/2-b.x-b.width/2)/b.width,(r.y+r.height/2-b.y-b.height/2)/b.height],transform:getComputedStyle(l).transform,scroll:l.scrollHeight,shown:l.clientHeight,overflow:l.style.overflow,stageScale:stage.width/1280};});
  const base=await geometry();
  await slider('X',-13);await slider('Y',7);const moved=await geometry();
  for(let i=0;i<4;i++)assert.ok(Math.abs(base.barrel[i]-moved.barrel[i])<1.5,'barrel moved '+i);
  assert.ok(Math.abs(moved.relative[0]-base.relative[0]+.13)<.015);
  assert.ok(Math.abs(moved.relative[1]-base.relative[1]-.07)<.015);
  assert.ok(await p.locator('.task-peek').isVisible());
  assert.equal(await p.locator('.answer-copy .katex').count(),1);
  const long=await geometry(p,'[data-answer="label-2"]');assert.ok(long.scroll<=long.shown+1||long.overflow==='auto');
  await p.locator('#reset-answer-offset').click();await p.waitForTimeout(100);
  const reset=await geometry();assert.ok(Math.abs(reset.relative[0]-base.relative[0])<.01);assert.ok(Math.abs(reset.relative[1]-base.relative[1])<.01);
  await slider('X',-12);await slider('Y',-8);
  const snapshot=await p.evaluate(()=>({p:Loto.clone(project),html:makeHTML(project)}));
  assert.equal(snapshot.p.design.answerOffsetX,-12);assert.equal(snapshot.p.design.answerOffsetY,-8);assert.deepEqual(await p.evaluate(()=>Loto.validate(project)),[]);
  const file='/tmp/loto-label-offline.html';fs.writeFileSync(file,snapshot.html);
  const off=await browser.newPage({viewport:{width:1280,height:720}});off.on('pageerror',e=>errors.push(e.message));await off.context().setOffline(true);await off.goto('file://'+file);await off.locator('.start-play').click();const k=await off.evaluate(()=>{const t=game.session.tickets.find(t=>t.cells.includes(project.questions[0].id));return t.id+':'+t.cells.indexOf(project.questions[0].id)});await off.locator('[data-cell="'+k+'"]').click();const offline=await geometry(off);assert.equal(offline.transform.startsWith('matrix('),true);assert.ok(Math.abs(offline.relative[0]-base.relative[0]+.12)<.02);
  await off.locator('[data-answer="label-0"]').click();await off.locator('[data-answer="label-1"]').click();await off.locator('.check').click();assert.equal(await off.evaluate(()=>game.session.done.size),1);
  // Ticket stamps are not answer variants and stay centered regardless of the offset.
  assert.equal(await off.locator('.mini-barrel [data-answer-copy]').evaluate(l=>getComputedStyle(l).transform),'none');
  await p.evaluate(()=>{const q=project.questions[0];change(()=>{project.design.answerStyle='card';q.type='order';q.options=q.options.slice(0,2);},'',true);game.focusQuestion(q.id);});
  await p.waitForTimeout(100);const order=p.locator('.order-item .wood').first();
  const orderMoved=await order.locator('.answer-copy').evaluate(l=>getComputedStyle(l).transform);assert.notEqual(orderMoved,'none');await p.locator('[data-move="0,1"]').click();assert.ok(await p.locator('.task-peek').isVisible());
  // Individual option artwork remains in the same place when the inscription is moved.
  await p.evaluate(()=>{const q=project.questions[0];change(()=>{q.type='multiple';project.design.answerStyle='object';project.design.answerOffsetX=0;project.design.answerOffsetY=0;
    q.options[0].media.image=project.design.barrelImage||'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yj1sAAAAASUVORK5CYII=';},'',true);game.focusQuestion(q.id);});
  await p.waitForTimeout(100);const indiv=p.locator('.individual-object').first(),img=indiv.locator('.answer-object-image'),img0=await img.boundingBox();await slider('X',-8);await slider('Y',-15);const img1=await img.boundingBox();
  for(const key of ['x','y','width','height'])assert.ok(Math.abs(img0[key]-img1[key])<1.5,'individual image moved '+key);
  assert.notEqual(await indiv.locator('.answer-copy').evaluate(l=>getComputedStyle(l).transform),'none');
  await p.locator('#reset-answer-offset').click();await p.waitForTimeout(100);assert.equal(await indiv.locator('.answer-copy').evaluate(l=>getComputedStyle(l).transform),'none');
  assert.deepEqual(errors,[]);console.log('PASS: precise inscription shifts, stable answer objects, reset, formula & long text, old migration/validation, order/cards, individual image, offline game/stamp; zero JS errors.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
