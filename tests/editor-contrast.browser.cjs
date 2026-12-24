/* Browser regression for the collapsible dark editor settings and native select styles. */
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
function contrast(fg,bg){
 const luminance=(rgb)=>rgb.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{const f=v/255;return f<=.04045?f/12.92:Math.pow((f+.055)/1.055,2.4);}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
 const a=luminance(fg),b=luminance(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
 try{
  for(const colorScheme of ['light','dark']){
   const p=await browser.newPage({viewport:{width:1600,height:1000},colorScheme});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(process.env.BASE_URL||'http://127.0.0.1:8809/');
   await p.waitForFunction(()=>typeof project!=='undefined');
   for(const section of ['Дизайн','Экраны']){
    await p.locator('[data-section="'+section+'"]').click();
    const details=p.locator('.layout-details');
    assert.ok(await details.count()>0);
    for(const element of await details.all()){
     const summary=element.locator('summary');
     const colors=()=>element.evaluate(el=>({bg:getComputedStyle(el).backgroundColor,fg:getComputedStyle(el.querySelector('summary')).color,open:el.open,text:el.querySelector('summary').textContent.trim()}));
     const before=await colors();assert.ok(before.text);assert.ok(contrast(before.fg,before.bg)>=4.5,before.text+' closed contrast');
     await summary.click();
     const after=await colors();
     assert.notEqual(after.open,before.open);assert.ok(contrast(after.fg,after.bg)>=4.5,after.text+' open contrast');
     // Re-toggle to ensure native details functionality remains unchanged.
     await summary.click();
     assert.equal((await colors()).open,before.open);
    }
   }
   await p.locator('[data-section="Дизайн"]').click();
   const checks=await p.locator('.settings select,.preview-toolbar select').evaluateAll(selects=>selects.map(s=>({scheme:getComputedStyle(s).colorScheme,fg:getComputedStyle(s).color,bg:getComputedStyle(s).backgroundColor,options:[...s.options].map(o=>({fg:getComputedStyle(o).color,bg:getComputedStyle(o).backgroundColor}))})));
   assert.ok(checks.length>=3);
   for(const s of checks){assert.equal(s.scheme,'dark');assert.ok(contrast(s.fg,s.bg)>=4.5);for(const opt of s.options)assert.ok(contrast(opt.fg,opt.bg)>=4.5);}
   // Verify the settings still actually select a new value.
   const font=p.locator('[data-path="design.font"]');const prev=await font.inputValue();const target=await font.locator('option').evaluateAll((opts,prev)=>opts.find(x=>x.value!==prev).value,prev);await font.selectOption(target);assert.equal(await p.evaluate(()=>project.design.font),target);
   assert.deepEqual(errors,[]);await p.close();console.log('✓ editor collapsibles, headings and select options contrast pass with '+colorScheme+' OS appearance');
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
