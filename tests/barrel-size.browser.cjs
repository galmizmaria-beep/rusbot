const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
 const p=await browser.newPage({viewport:{width:1600,height:1000}});p.setDefaultTimeout(9000);const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 await p.goto(process.env.BASE_URL||'file://'+process.cwd()+'/index.html');await p.waitForFunction(()=>typeof project!=='undefined');
 if(process.env.HERO_PROJECT){await p.locator('#project-file').setInputFiles(process.env.HERO_PROJECT);await p.waitForFunction(()=>project.hero.image&&project.questions.length===15);}
 const text='Когда мы вернулись в архив, который недавно отремонтировали, мы обнаружили пропавшие документы.';
 const long='Очень длинный ответ. '.repeat(40);
 const setup=await p.evaluate(({text,long})=>{
  const q=project.questions[0];change(()=>{q.type='multiple';q.showDetails=true;q.text='Выберите все подходящие варианты.';q.options=Array.from({length:8},(_,i)=>({id:'sizing-'+i,text:i===0?text:i===7?long:i===1?'$\\frac{123456789}{987654321}$':('Ответ '+(i+1)),correct:i===0||i===7,media:{image:'',audio:''}}));project.design.answerAnimation='none';project.design.answerSize=26;},'',true);game.focusQuestion(q.id);return q.id;
 },{text,long});
 const size=async v=>{await p.locator('[data-section="Бочонки"]').click();await p.locator('[data-path="design.barrelSize"]').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));},v);await p.waitForTimeout(120);};
 const values=async(page=p)=>page.evaluate(()=>{
  const fit=document.querySelector('.answer-fit'),body=fit.querySelector('.answer-inputs'),el=document.querySelector('[data-answer="sizing-0"]'),label=el.querySelector('.answer-copy'),w=document.querySelector('[data-answer="sizing-7"] .answer-copy'),ticket=document.querySelector('.loto-ticket').getBoundingClientRect(),peek=document.querySelector('.task-peek').getBoundingClientRect(),zone=document.querySelector('.answer-zone').getBoundingClientRect();
  return {barrel:el.clientWidth,barrelHeight:el.clientHeight,visibleWidth:el.getBoundingClientRect().width,scale:document.querySelector('.game').getBoundingClientRect().width/1280,font:parseFloat(getComputedStyle(label).fontSize),labelText:label.textContent,labelH:label.clientHeight,labelScroll:label.scrollHeight,longH:w.clientHeight,longScroll:w.scrollHeight,longOverflow:getComputedStyle(w).overflow,bodyTransform:getComputedStyle(body).transform,scroll:fit.scrollWidth-fit.clientWidth,edges:[Math.abs(ticket.x-peek.x),Math.abs(ticket.y-peek.y),Math.abs(ticket.width-peek.width),Math.abs(ticket.height-peek.height)],overlap:peek.y<zone.bottom-1};
 });
 await size(120);const prev=await values();
 await size(260);const big=await values();console.log({prev,big});
 assert.ok(big.barrel>=250&&big.barrelHeight>=250,'actual barrel size not increased');
 assert.ok(big.visibleWidth/big.scale>=250,'enlarged barrel group still being scaled');
 assert.equal(big.bodyTransform==='none'||big.bodyTransform==='matrix(1, 0, 0, 1, 0, 0)',true);
 assert.equal(big.labelText,text);assert.ok(big.font>=prev.font);assert.ok(big.labelScroll<=big.labelH+1,'normal long text not fully fitted');
 assert.ok(big.longScroll<=big.longH+1||big.longOverflow==='auto','very long answer clipped');
 assert.ok(big.scroll>100,'many big answers must be scrollable');
 assert.ok(big.edges.every(x=>x<2));assert.equal(big.overlap,false);
 assert.equal(await p.locator('[data-path="design.barrelSize"]').getAttribute('max'),'260');assert.deepEqual(await p.evaluate(()=>Loto.validate(project)),[]);
 await p.screenshot({path:'/tmp/loto22-barrels.png'});
 // Both correct choices can be clicked even with horizontal scrolling, with the prompt still over the ticket.
 await p.locator('#test-mode').click();await p.locator('.start-play').click();const key=await p.evaluate(id=>{const t=game.session.tickets.find(t=>t.cells.includes(id));return t.id+':'+t.cells.indexOf(id)},setup);
 await p.locator('[data-cell="'+key+'"]').click();await p.locator('[data-answer="sizing-0"]').click();await p.locator('[data-answer="sizing-7"]').click();assert.ok(await p.locator('.task-peek').isVisible());await p.locator('.check').click();assert.equal(await p.evaluate(()=>game.session.done.size),1);
 // Exercise both traditional barrels and wide cards, plus order move controls with a large size.
 await p.locator('#edit-mode').click();await p.evaluate(id=>{const q=project.questions.find(q=>q.id===id);change(()=>{q.type='order';q.options=q.options.slice(0,4);project.design.answerStyle='barrel';},'',true);game.focusQuestion(q.id)},setup);
 await p.waitForTimeout(150);assert.ok(await p.locator('.order-item .wood').first().evaluate(e=>e.clientWidth>=250));await p.locator('[data-move="0,1"]').click();assert.ok(await p.locator('.task-peek').isVisible());
 await p.evaluate(()=>change(()=>project.design.answerStyle='card'));await p.waitForTimeout(150);assert.ok(await p.locator('.order-item .wood').first().evaluate(e=>e.clientWidth>=500));
 // Save/reload model and standalone without network; the max is accepted.
 const out=await p.evaluate(()=>({p:Loto.clone(project),html:makeHTML(project)}));assert.equal(out.p.design.barrelSize,260);fs.writeFileSync('/tmp/loto22-barrels-offline.html',out.html);
 const off=await browser.newPage({viewport:{width:1280,height:720}});off.on('pageerror',e=>errors.push(e.message));await off.context().setOffline(true);await off.goto('file:///tmp/loto22-barrels-offline.html');await off.locator('.start-play').click();await off.locator('[data-cell="'+key+'"]').click();assert.ok(await off.locator('.order-item .wood').first().evaluate(e=>e.clientWidth>=500));assert.deepEqual(errors,[]);
 console.log('PASS: 260 px actual barrels, full long inscription or scroll, 8 choices selectable, order/card modes, exact ticket peek, offline export; zero JS errors.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
