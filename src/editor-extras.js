function updateMathPreview(input){if(!input?.matches('input[type=text],textarea'))return;const relevant=/questions\.\d+\.(label|text|passage)$/.test(input.dataset.path||'');if(!relevant)return;let view=input.nextElementSibling;if(!view?.classList.contains('field-math-preview')){view=document.createElement('div');view.className='field-math-preview';view.setAttribute('data-user','');input.after(view);}view.hidden=!input.value.includes('$');view.innerHTML=LotoUI.math(input.value);}

function insertMath(value){let input=lastMathInput;if(!input?.isConnected||!/questions\.\d+\.(label|text|passage)$/.test(input.dataset.path||''))input=document.querySelector('textarea[data-path$=".text"]');if(!input)return toast('Выберите поле задания.');const start=input.selectionStart??input.value.length,end=input.selectionEnd??start;input.setRangeText(value,start,end,'end');input.focus();input.dispatchEvent(new Event('input',{bubbles:true}));}
function showMathHelp(){const templates=[['Дробь',String.raw`$\frac{x+1}{y-2}$`],['Степени и индексы','$x^{10}+a_{n+1}$'],['Корень',String.raw`$\sqrt[n]{a}$`],['Скобки',String.raw`$\left(\frac{a}{b}\right)$`],['Модуль',String.raw`$\left|x\right|$`],['Знаки',String.raw`$\times\;\cdot\;\div\;\pm\;\neq\;\leq\;\geq\;\infty\;\pi\;\approx$`],['Сумма',String.raw`$\sum_{i=1}^{n} i$`],['Предел',String.raw`$\lim_{x \to 0} f(x)$`],['Проценты',String.raw`$25\%$`],['Геометрия',String.raw`$\angle ABC=90^\circ,\quad a\parallel b,\quad a\perp b,\quad\overline{AB}$`],['Единицы',String.raw`$S=24\text{ см}^2$`],['Квадратное уравнение',String.raw`$$x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}$$`],['Система',String.raw`$$\begin{cases} x+y=5 \\ x-y=1 \end{cases}$$`]];modal('Математическая запись — LaTeX','<p>Вставьте шаблон в выбранное поле и замените значения. Эталон текстового ответа сравнивается как текст; выражения автоматически не вычисляются.</p><div class="math-template-list">'+templates.map(([name,code],i)=>`<button data-template="${i}"><strong>${E(name)}</strong><div data-user>${LotoUI.math(code)}</div><code data-user>${E(code)}</code></button>`).join('')+'</div>');document.querySelectorAll('[data-template]').forEach(b=>b.onclick=()=>{$('#dialog').close();insertMath(templates[Number(b.dataset.template)][1]);});}
async function copyEmbedText(field){
  const text=field.value;if(!text)return false;
  // Legacy path runs synchronously inside the click and works for local HTML files.
  field.focus();field.select();field.setSelectionRange(0,text.length);
  try{if(document.execCommand('copy'))return true;}catch{}
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return true;}}catch{}
  field.focus();field.select();return false;
}
async function optimizeProject(original,max,quality,onProgress=()=>{}){
  const copy=Loto.clone(original),used=new Set(copy.tickets.flatMap(t=>t.cells).filter(Boolean));
  copy.questions=copy.questions.filter(q=>used.has(q.id));
  const slots=LotoMedia.imageSlots(copy).filter(({owner,key})=>owner[key]),cache=new Map();
  let done=0;
  for(const slot of slots){
    const {owner,key,label,max:slotMax}=slot,src=owner[key],target=Math.min(Math.max(320,max),slotMax),cacheKey=target+':'+src;
    if(cache.has(cacheKey)){owner[key]=cache.get(cacheKey);onProgress(++done,slots.length);continue;}
    const {bytes,mime}=LotoMedia.bytesFromData(src),info=LotoMedia.inspect(bytes,mime);let candidate=src;
    if(mime==='image/gif'){
      // Prefer keeping smaller, original animations. Big GIFs can be
      // recompressed frame-by-frame without removing frames or changing time.
      if(bytes.length>100*1024){const limit=Math.min(target,bytes.length>700*1024?320:480);try{const blob=await LotoMedia.compressGif(bytes,limit);if(blob.size<bytes.length)candidate=await LotoMedia.readBlob(blob);}catch{/* keep valid original if a codec limit is reached */}}
    }else if(!info.animated){
      const img=await LotoMedia.image(src),ratio=Math.min(1,target/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));if(blob){const data=await LotoMedia.readBlob(blob);if(data.length<src.length)candidate=data;}canvas.width=canvas.height=0;
    }
    // APNG and animated WebP are deliberately left as-is. Canvas only
    // returns the currently decoded frame, so using it would destroy them.
    if(candidate.length<src.length)owner[key]=candidate;
    cache.set(cacheKey,owner[key]);onProgress(++done,slots.length);
  }
  return copy;
}
let embedPreferences={mode:'inline',url:'',width:1280,height:720,responsive:true};
function openEmbed(optimizeFirst=false){
  if(Loto.validate(project).length)return validationDialog();
  const sourceProject=Loto.clone(project),normalHTML=makeHTML(sourceProject);let currentHTML=normalHTML,optimized=false,busy=false;
  modal('Код для Genially',`<p>Подготовьте код игры, проверьте его и скопируйте в Genially.</p><label class="field"><span>Способ вставки</span><select id="embed-mode"><option value="inline" ${embedPreferences.mode==='inline'?'selected':''}>Игра целиком — код без ссылки</option><option value="url" ${embedPreferences.mode==='url'?'selected':''}>Ссылка на опубликованную игру (HTTPS)</option></select></label><label class="field" id="url-field"><span>HTTPS-адрес опубликованной игры</span><input id="publish-url" type="url" value="${E(embedPreferences.url)}" placeholder="https://example.com/loto.html"></label><div class="row"><label class="field"><span>Ширина, px</span><input id="embed-width" type="number" value="${embedPreferences.width}" min="360" max="2400"></label><label class="field"><span>Высота, px</span><input id="embed-height" type="number" value="${embedPreferences.height}" min="360" max="2400"></label></div><label class="checkbox"><input id="embed-responsive" type="checkbox" ${embedPreferences.responsive?'checked':''}>Адаптивная ширина</label><details id="embed-opt-settings" ${optimizeFirst?'open':''}><summary>Облегчить код для Genially</summary><label class="field"><span>Максимальная сторона изображения</span><select id="opt-size"><option value="1920">1920 px</option><option value="1280" selected>1280 px</option><option value="960">960 px</option></select></label><label class="field"><span>Качество изображений, %</span><input id="opt-quality" type="range" min="50" max="100" value="85"></label><p>Уменьшим изображения и сожмём встроенную игру. Кадры и задержки анимаций сохраняются. APNG и анимированные WebP не превращаются в статичные картинки. Ваш проект не изменится.</p><button id="run-opt" class="small-button wide">Облегчить код</button></details><div id="embed-size" class="note"></div><label class="field"><span>Код для вставки</span><textarea id="embed-code" readonly rows="5" spellcheck="false"></textarea></label><p id="embed-error" role="status"></p><div class="row"><button class="small-button primary" id="copy-embed">Копировать код</button><button class="small-button" id="check-embed">Проверить код</button></div><div class="row"><button class="small-button wide" id="download-embed">Скачать код .txt</button><button class="small-button wide" id="download-embed-html">Скачать игру HTML</button></div><div id="embed-test"></div><p id="embed-compatibility"></p>`);
  const liveButton=$('#run-opt'),isLive=()=>$('#run-opt')===liveButton&&$('#dialog').hasAttribute('open');
  const generate=()=>{embedPreferences={mode:$('#embed-mode').value,url:$('#publish-url').value,width:Number($('#embed-width').value),height:Number($('#embed-height').value),responsive:$('#embed-responsive').checked};$('#url-field').hidden=embedPreferences.mode!=='url';$('#embed-test').replaceChildren();try{const code=LotoUI.embedCode({...embedPreferences,html:currentHTML});$('#embed-code').value=code;$('#copy-embed').disabled=busy;$('#check-embed').disabled=busy;$('#download-embed').disabled=busy;$('#download-embed-html').disabled=busy;const before=new Blob([LotoUI.embedCode({...embedPreferences,html:normalHTML})]).size,after=new Blob([code]).size;$('#embed-size').textContent=`Код: ${(after/1024).toFixed(1)} КБ`+(optimized?` · до: ${(before/1024).toFixed(1)} КБ · уменьшение: ${Math.max(0,(1-after/before)*100).toFixed(1)}%`:'');const inline=embedPreferences.mode==='inline',large=inline&&after>900*1024,huge=inline&&after>2*1024*1024;
      $('#embed-error').textContent=(optimized?'Облегчённый код готов к копированию.':'Код готов к копированию.')+(large?' Внимание: код крупный, Genially может не принять его. Самый надёжный вариант — скачать HTML, разместить его по HTTPS и вставить ссылку. У платформы нет подтверждённого универсального лимита.':'');
      if(huge){$('#check-embed').disabled=true;$('#embed-error').textContent+=' Встроенный предпросмотр отключён из-за размера; проверьте скачанный HTML отдельно.';}}catch(err){$('#embed-code').value='';$('#copy-embed').disabled=true;$('#check-embed').disabled=true;$('#download-embed').disabled=true;$('#embed-error').textContent=err.message;}
    $('#embed-compatibility').textContent=embedPreferences.mode==='inline'?'Встроенный код использует iframe srcdoc. Если Genially удаляет его при сохранении, используйте режим HTTPS-ссылки. Окончательную проверку выполните в опубликованном Genially.':'Разместите скачанную HTML-игру по указанному HTTPS-адресу. Хостинг должен разрешать iframe. Оптимизация уменьшает саму игру; длина iframe-ссылки почти не меняется.';};
  ['embed-mode','publish-url','embed-width','embed-height','embed-responsive'].forEach(id=>$('#'+id).oninput=generate);
  $('#copy-embed').onclick=async()=>{const ok=await copyEmbedText($('#embed-code'));$('#embed-error').textContent=(ok?'Код скопирован. Вставьте его в Genially.':'Браузер запретил автоматическое копирование. Код выделен: нажмите Ctrl+C или Cmd+C, либо скачайте .txt.')+(embedPreferences.mode==='inline'&&new Blob([$('#embed-code').value]).size>900*1024?' Крупный код может быть отклонён платформой; в этом случае используйте HTTPS-ссылку.':'');if(ok)toast('Код для Genially скопирован.');};
  $('#check-embed').onclick=()=>{$('#embed-test').innerHTML=$('#embed-code').value;};
  $('#download-embed').onclick=()=>download('Код для Genially.txt',$('#embed-code').value,'text/plain');
  $('#download-embed-html').onclick=()=>download(optimized?'Лото — облегчённая.html':'Лото.html',currentHTML,'text/html');
  $('#run-opt').onclick=async()=>{if(busy)return;const b=liveButton;busy=true;b.disabled=true;b.textContent='Оптимизация…';['copy-embed','check-embed','download-embed','download-embed-html'].forEach(id=>$('#'+id).disabled=true);$('#embed-error').textContent='Подготавливаю облегчённый код…';let failure='';
    try{const copy=await optimizeProject(sourceProject,Number($('#opt-size').value),Number($('#opt-quality').value)/100,(n,total)=>{if(isLive())$('#embed-error').textContent='Обработка изображений: '+n+' / '+total;});if(!isLive())return;const packed=await packHTML(makeHTML(copy));if(!isLive())return;const originalPacked=packed.html;
      // Do not increase the code size if optimization offers no benefit.
      if(new Blob([originalPacked]).size<new Blob([normalHTML]).size){currentHTML=originalPacked;optimized=true;}else{currentHTML=normalHTML;optimized=false;failure='Изображения уже компактны: уменьшить код без потери материала не удалось. ';}
    }catch(err){failure='Ошибка оптимизации: '+err.message+'. Можно скачать исходный HTML. ';currentHTML=normalHTML;optimized=false;}
    finally{busy=false;if(isLive()){b.disabled=false;b.textContent='Облегчить код';generate();if(failure)$('#embed-error').textContent=failure+$('#embed-error').textContent;}}
  };
  generate();
  // One click in the editor toolbar opens the dialog AND starts optimization.
  if(optimizeFirst)return $('#run-opt').onclick();
}
