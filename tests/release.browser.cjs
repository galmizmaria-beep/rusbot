/* Run against a built copy: BASE_URL=http://127.0.0.1:8799 CHROME_PATH=/path/to/chromium node tests/release.browser.cjs */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1600,height:1000},acceptDownloads:true});page.setDefaultTimeout(7000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto(process.env.BASE_URL||'http://127.0.0.1:8799/');await page.waitForFunction(()=>typeof project!=='undefined');
 const tab=name=>page.locator('[data-section="'+name+'"]').click();
 const read=fn=>page.evaluate(fn);
 const valid=()=>read(()=>Loto.validate(project));
 const reset=()=>read(()=>{project=LotoUI.migrate(Loto.demo());game.setProject(project,true);mode(true);selectedTicket=project.tickets[0].id;selectedQ=project.questions[0].id;cellContext=null;renderSettings();});
 for(const name of ['Дизайн','Билеты','Задания','Бочонки','Герой','Правила','Экраны']) {await tab(name);assert.ok(await page.locator('#settings-content [data-path]').count(),name);}
 for(const s of ['start','game','question','win','lose']) {await page.locator('[data-screen="'+s+'"]').click();assert.equal(await read(()=>game.screen),s);}
 console.log('✓ 7 разделов, 5 окон');
 await page.locator('#test-mode').click();await page.locator('[data-count="3"]').click();await page.locator('.start-play').click();assert.equal(await read(()=>game.session.total),45);
 async function answer(){
   const data=await read(()=>{let t=game.session.tickets[game.ticketPage];let ci=t.cells.findIndex((id,i)=>id&&!game.session.done.has(t.id+':'+i));if(ci<0)return null;return {key:t.id+':'+ci,q:project.questions.find(q=>q.id===t.cells[ci])};});
   if(!data)return false;await page.locator('[data-cell="'+data.key+'"]').click();if(await page.locator('.task-peek').isVisible())await page.locator('.peek-close').click();
   let q=data.q;
   if(q.type==='text')await page.locator('.written-answer').fill(q.answers[0]);
   else if(q.type==='order'){for(let i=0;i<q.options.length;i++){for(let j=await page.evaluate(({key,id})=>game.session.drafts[key].indexOf(id),{key:data.key,id:q.options[i].id});j>i;j--)await page.locator('[data-move="'+j+',-1"]').click();}}
   else for(const o of q.options.filter(o=>o.correct))await page.locator('[data-answer="'+o.id+'"]').click();
   await page.locator('.check').click();return true;
 }
 for(let k=0;k<3;k++){if(k)await page.locator('[data-ticket-page="'+k+'"]').click();while(await read(()=>game.session.status==='playing')&&await answer());}
 assert.deepEqual(await read(()=>({status:game.session.status,done:game.session.done.size,total:game.session.total,lives:game.session.lives})),{status:'win',done:45,total:45,lives:3});
 console.log('✓ прежний свободный режим: 45/45, победа, без потери жизней');
 await reset();await tab('Задания');await page.locator('#delete-question').click();await page.locator('#remove-item').click();assert.deepEqual(await valid(),[]);console.log('✓ удаление вопроса из классического билета');
 await reset();await tab('Правила');await page.locator('[data-path="rules.max"]').fill('6');await page.locator('[data-path="rules.min"]').fill('5');assert.deepEqual(await valid(),[]);assert.ok(await read(()=>project.rules.max<=project.tickets.length&&project.rules.min<=project.rules.max));console.log('✓ разрешённый диапазон билетов');
 await reset();await tab('Билеты');for(let i=0;i<2;i++){await page.locator('[data-delete-ticket]').first().click();await page.locator('#remove-item').click();}const last=page.locator('[data-delete-ticket]').first();if(await last.isEnabled()) {await last.click();if(await page.locator('#remove-item').isVisible())await page.locator('#remove-item').click();}assert.equal(await read(()=>project.tickets.length),1);console.log('✓ последний билет защищён');
 await reset();await tab('Дизайн');await page.locator('[data-path="title"]').fill('Проверка сохранения');await page.waitForFunction(()=>document.querySelector('#save-status').textContent.includes('ЧЕРНОВИК СОХРАНЁН')||document.querySelector('#save-status').textContent.toLowerCase().includes('сохранён'));
 await page.locator('[data-path="title"]').fill('Последняя правка');await page.reload();await page.locator('#restore-draft').click();assert.equal(await read(()=>project.title),'Последняя правка');console.log('✓ последняя правка при немедленном обновлении');
 const invalid=await read(()=>{let p=Loto.clone(project);p.title='Не загружать';p.questions[0].labelMedia.image='data:image/png;base64,AAAA';return JSON.stringify(p);});
 await page.locator('#project-file').setInputFiles({name:'invalid.loto.json',mimeType:'application/json',buffer:Buffer.from(invalid)});await page.waitForFunction(()=>document.querySelector('#dialog').open);assert.equal(await read(()=>project.title),'Последняя правка');await page.locator('#dialog-close').click();console.log('✓ повреждённое изображение не перезаписывает проект');
 await page.locator('#optimize').click();await page.waitForFunction(()=>document.querySelector('#embed-code')?.value&&document.querySelector('#run-opt')?.disabled===false&&/облегч|оптимиз/i.test(document.querySelector('#embed-error')?.textContent));assert.ok((await page.locator('#embed-code').inputValue()).includes('iframe'));await page.locator('#check-embed').click();await page.waitForFunction(()=>document.querySelector('#embed-test iframe'));await page.waitForTimeout(500);assert.ok((await Promise.all(page.frames().map(f=>f.locator('h1').allTextContents()))).flat().includes('Последняя правка'));await page.locator('#dialog-close').click();console.log('✓ облегчение и запуск iframe в браузере');
 const dl=page.waitForEvent('download');await page.locator('#export').click();const output=await dl;const local='/tmp/loto-release-offline.html';await output.saveAs(local);const offline=await browser.newPage();await offline.context().setOffline(true);await offline.goto('file://'+local);assert.equal(await offline.locator('h1').innerText(),'Последняя правка');await offline.locator('.start-play').click();assert.ok(await offline.locator('[data-cell]').count());console.log('✓ автономная HTML-версия офлайн');
 assert.deepEqual(errors,[]);console.log('✓ без JavaScript-ошибок');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
