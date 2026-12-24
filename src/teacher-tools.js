/* Editor-only bulk task and non-destructive ticket tools. No runtime dependencies. */
const LotoTeacher=(()=>{
  function fitTicketRange(p,changed=''){
    const cap=Math.max(1,Math.min(6,p.tickets.length));
    const lower=p.rules.mode==='team'&&cap>=2?2:1;
    const clamp=n=>Math.max(lower,Math.min(cap,Math.round(Number(n)||lower)));
    const r=p.rules;r.min=clamp(r.min);r.max=clamp(r.max);
    if(r.min>r.max){if(changed==='rules.min')r.max=r.min;else r.min=r.max;}
    return {min:r.min,max:r.max,cap,lower};
  }
  function deleteQuestion(p,id){
    for(const t of p.tickets)t.cells.forEach((value,i)=>{if(value===id)Loto.assignCell(p,t.id,i,null);});
    p.questions=p.questions.filter(q=>q.id!==id);
  }

  const types={
    single:'single','один ответ':'single','один':'single','выбор':'single',
    multiple:'multiple','несколько ответов':'multiple','несколько':'multiple','множественный':'multiple',
    text:'text','ввод ответа':'text','ввод':'text','текстовый':'text',
    order:'order','по порядку':'order','порядок':'order','сортировка':'order',
    passage:'passage','готовый текст':'passage','устный':'passage','устная работа':'passage',
    audio:'audio','аудиозадание':'audio','аудио':'audio'
  };
  const columns={
    type:['тип','type'],label:['клетка','подпись клетки','label'],text:['задание','вопрос','task','question','text'],
    options:['варианты','ответы','options'],key:['ключ','правильный ответ','правильные ответы','key','correct'],
    stamp:['бочонок','подпись бочонка','stamp'],explanation:['пояснение','комментарий','explanation'],
    audio:['аудио','audio','audio data']
  };
  function delimiterFor(text){
    const hits={'\t':0,';':0,',':0};let quoted=false;
    for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"')i++;else quoted=!quoted;}else if(!quoted){if(c==='\n'||c==='\r')break;if(c in hits)hits[c]++;}}
    return hits['\t']?'\t':hits[';']>hits[',']?';':',';
  }
  function table(raw,delimiter){
    const text=String(raw).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    const d=delimiter||delimiterFor(text.trimStart());let value='',row=[],rows=[],quoted=false,line=1,start=1;
    const endField=()=>{row.push(value);value='';};
    const endRow=()=>{endField();if(row.some(v=>v.trim()))rows.push({values:row,line:start});row=[];start=line+1;};
    for(let i=0;i<text.length;i++){const c=text[i];
      if(c==='"'&&(quoted||!value)){if(quoted&&text[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}
      else if(c===d&&!quoted)endField();
      else if(c==='\n'){if(quoted)value+='\n';else endRow();line++;}
      else value+=c;
    }
    if(quoted)throw Error('Строка '+start+': не закрыта кавычка.');
    if(value||row.length)endRow();
    return rows;
  }
  function list(text){
    const value=String(text||'');let part='',out=[];
    for(let i=0;i<value.length;i++){if(value[i]==='|'&&value[i-1]!=='\\'){if(part.trim())out.push(part.trim());part='';}else part+=value[i];}
    if(part.trim())out.push(part.trim());return out;
  }
  function indices(key,options,requireAll=false){
    const tokens=String(key).trim().split(/[,;|\s]+/).filter(Boolean);
    let result=[];
    if(tokens.length&&tokens.every(x=>/^\d+$/.test(x))){
      result=tokens.map(x=>Number(x)-1);
      if(result.some(i=>i<0||i>=options.length))throw Error('Ключ содержит номер вне списка вариантов.');
    }else{
      const names=list(key).map(x=>x.replace(/^=/,''));
      result=names.map(name=>{
        const matches=options.map((o,i)=>[o,i]).filter(([o])=>o===name);
        if(matches.length!==1)throw Error('Ключ «'+name+'» должен однозначно совпадать с вариантом или укажите его номер.');
        return matches[0][1];
      });
    }
    if(!result.length||new Set(result).size!==result.length||requireAll&&result.length!==options.length)throw Error('Проверьте полноту и уникальность номеров в ключе.');
    return result;
  }
  function parse(raw,limit=1000,delimiter){
    if(String(raw).length>24*1024*1024)throw Error('Таблица слишком велика. Разделите её на части.');
    const rows=table(raw,delimiter),errors=[],warnings=[],tasks=[];
    if(!rows.length)return {tasks,errors:['Вставьте хотя бы одну строку задания.'],warnings};
    const order=Object.keys(columns);let map=Object.fromEntries(order.map((k,i)=>[k,i]));
    const header=rows[0].values.map(v=>v.trim().toLowerCase());let headerWidth=0;
    if(header.some(x=>columns.type.includes(x))&&header.some(x=>columns.text.includes(x))){
      headerWidth=header.length;
      map={};for(const k of order){const matches=header.map((x,i)=>columns[k].includes(x)?i:-1).filter(i=>i>=0);if(matches.length>1)errors.push('В заголовке повторены столбцы «'+k+'».');if(matches.length)map[k]=matches[0];}
      ['type','label','text'].forEach(k=>{if(map[k]===undefined)errors.push('Нет обязательного столбца: '+columns[k][0]+'.');});
      const ignored=rows[0].values.filter((_,i)=>!Object.values(map).includes(i));if(ignored.length)warnings.push('Не распознаны столбцы: '+ignored.join(', ')+'. Эти столбцы не добавляются.');
      rows.shift();
    }
    if(!rows.length)errors.push('Нет строк с заданиями под заголовком.');
    if(rows.length>limit)errors.push('Можно добавить не более '+Math.max(0,limit)+' заданий (максимум 1000 в проекте).');
    if(errors.length)return {tasks,errors,warnings};
    for(const {values,line} of rows){
      try{
        if(values.slice(headerWidth||order.length).some(v=>v.trim()))throw Error('Лишние столбцы. Если внутри CSV-ячейки есть разделитель, заключите её в кавычки.');
        const read=k=>String(values[map[k]]??'').trim();
        const rawType=read('type').toLowerCase(),type=Object.prototype.hasOwnProperty.call(types,rawType)?types[rawType]:null;
        if(!type)throw Error('Неизвестный тип «'+rawType+'».');
        const label=read('label'),text=read('text');
        if(!label||!text)throw Error('Заполните подпись клетки и задание.');
        const options=list(read('options')),key=read('key');
        const q=Loto.question(1);
        Object.assign(q,{type,label,text,stamp:read('stamp'),explanation:read('explanation'),options:[],answers:[],media:{image:'',audio:''},labelMedia:{image:''}});
        if(type==='text'){
          q.answers=list(key||read('options'));
          if(!q.answers.length)throw Error('Укажите допустимый ответ в столбце «Ключ».');
          q.stamp||=q.answers[0];
        }else if(type==='passage'){
          if(options.length||key)throw Error('Устная работа не требует ключа и вариантов.');
          q.passage=text;q.stamp||='✓';
        }else if(type==='audio'&&!options.length&&!key){
          q.answerRequired=false;q.stamp||='✓';
        }else{
          if(options.length<2||options.length>8)throw Error('Введите 2–8 вариантов через |.');
          if(new Set(options).size!==options.length)throw Error('Варианты ответа не должны совпадать.');
          let right=type==='order'&&!key?options.map((_,i)=>i):indices(key,options,type==='order');
          if((type==='single'||type==='audio')&&right.length!==1)throw Error('Укажите один правильный ответ.');
          if(type==='order'){
            q.options=right.map(i=>({id:Loto.uid(),text:options[i],correct:false}));
            q.stamp||=q.options.map(o=>o.text).join(' → ');
          }else{
            q.options=options.map((o,i)=>({id:Loto.uid(),text:o,correct:right.includes(i)}));
            q.stamp||=right.map(i=>options[i]).join(', ');
          }
        }
        if(type==='audio'){
          const audio=read('audio');
          if(audio&&!LotoMedia.validAudio(audio))throw Error('Допустима только встроенная аудиозапись data:audio/…; внешние ссылки не поддерживаются.');
          if(audio)q.media.audio=audio;
          else warnings.push('Строка '+line+': прикрепите аудиозапись после импорта, перед экспортом.');
        }else if(read('audio'))throw Error('Аудиозапись в таблице предусмотрена для типа audio.');
        if(q.options.length<2)q.options=[{id:Loto.uid(),text:'Вариант 1',correct:true},{id:Loto.uid(),text:'Вариант 2',correct:false}];
        if(tasks.some(other=>other.label===q.label&&other.text===q.text))warnings.push('Строка '+line+': повторяются подпись и формулировка; задание будет добавлено отдельно.');
        tasks.push(q);
      }catch(error){errors.push('Строка '+line+': '+error.message);}
    }
    return {tasks,errors,warnings};
  }
  const example=[
    ['Тип','Клетка','Задание','Варианты','Ключ','Бочонок','Пояснение'],
    ['single','Часть речи','Выберите существительное','бежать | дом | быстрый','2','дом','Существительное отвечает на вопрос «что?».'],
    ['multiple','Гласные','Отметьте гласные буквы','а | б | о | т','1,3','а, о',''],
    ['text','Безударная гласная','Впишите слово: м_локо','','молоко','молоко',''],
    ['order','По алфавиту','Расположите слова по алфавиту','гора | арбуз | берёза','2,3,1','',''],
    ['passage','Чтение','Прочитайте отрывок и перескажите его.','','','✓',''],
    ['audio','Аудирование','Прослушайте запись.','','','✓','']
  ].map(row=>row.join('\t')).join('\n');
  const assigned=p=>new Set(p.tickets.flatMap(t=>t.cells).filter(Boolean));
  function unassigned(p){const used=assigned(p);return p.questions.filter(q=>!used.has(q.id));}
  function signature(p){return JSON.stringify([p.tickets.map(({id,name,template,rows,cols,cells})=>({id,name,template,rows,cols,cells})),p.questions.map(q=>q.id),p.rules.min,p.rules.max]);}
  function plan(p,{tickets=[],questions=[],expand=false,convert=false,create=false}={}){
    const base=signature(p),changes=[],available=new Set(unassigned(p).map(q=>q.id));
    const ids=[...new Set(questions)].filter(id=>available.has(id));
    const queue=[...ids];
    const chosen=new Set(tickets),targets=p.tickets.filter(t=>chosen.has(t.id)).map(t=>({...t,cells:[...t.cells]}));
    function slots(t){return t.template==='classic'&&!convert?[]:t.cells.map((id,i)=>id===null?i:-1).filter(i=>i>=0);}
    // Distribute in round-robin order to avoid filling the first ticket only.
    function fill(){
      let worked=true;
      while(queue.length&&worked){worked=false;for(const t of targets){
        if(!queue.length)break;
        const i=slots(t)[0];if(i===undefined)continue;
        if(t.template==='classic')t.template='learning';
        t.cells[i]=queue.shift();worked=true;
      }}
    }
    fill();
    if(expand){
      let worked=true;
      while(queue.length&&worked){worked=false;
        for(const t of targets){
          if(t.template==='classic'&&!convert||t.cells.length>=45)continue;
          if(t.rows<5){t.rows++;t.cells.push(...Array(t.cols).fill(null));}
          else if(t.cols<9){const old=t.cells,cols=t.cols++;t.cells=Array.from({length:t.rows*t.cols},(_,i)=>i%t.cols===cols?null:old[Math.floor(i/t.cols)*cols+i%t.cols]);}
          else continue;
          t.template='learning';worked=true;if(t.cells.some(id=>id===null))fill();
          if(!queue.length)break;
        }
      }
    }
    const names=new Set(p.tickets.map(t=>t.name));let newNumber=1;
    while(create&&queue.length&&p.tickets.length+targets.filter(t=>!p.tickets.some(old=>old.id===t.id)).length<6){
      while(names.has('Билет '+newNumber))newNumber++;
      const name='Билет '+newNumber++;names.add(name);
      // New tickets use a compact 3-column educational grid (up to 45 places).
      let n=Math.min(45,queue.length),cols=Math.max(2,Math.min(9,Math.ceil(n/5))),rows=Math.max(2,Math.ceil(n/cols));
      const t={id:Loto.uid(),name,template:'learning',rows,cols,cells:Array(rows*cols).fill(null)};
      targets.push(t);fill();
    }
    for(const t of targets){
      const old=p.tickets.find(x=>x.id===t.id);
      if(!old||t.rows!==old.rows||t.cols!==old.cols||t.template!==old.template||JSON.stringify(t.cells)!==JSON.stringify(old.cells)){
        changes.push({old,t,added:t.cells.filter(Boolean).length-(old?.cells.filter(Boolean).length||0)});
      }
    }
    return {base,changes,placed:ids.length-queue.length,remaining:queue.length,selected:ids.length};
  }
  function applyPlan(p,preview){
    if(signature(p)!==preview.base)throw Error('Проект изменился. Обновите предпросмотр.');
    if(!preview.placed)return false;
    const oldCount=p.tickets.length;
    for(const {old,t} of preview.changes){
      if(old){const i=p.tickets.findIndex(x=>x.id===t.id);p.tickets[i]=t;}
      else p.tickets.push(t);
    }
    if(p.rules.max===oldCount)p.rules.max=p.tickets.length;
    fitTicketRange(p);
    return true;
  }
  return {fitTicketRange,deleteQuestion,parse,table,example,unassigned,signature,plan,applyPlan};
})();

function syncTicketRangeControls(){
  const cap=Math.max(1,Math.min(6,project.tickets.length)),lower=project.rules.mode==='team'&&cap>=2?2:1, {min,max}=project.rules;
  for(const [name,value] of [['min',min],['max',max]]){const el=document.querySelector('[data-path="rules.'+name+'"]');if(el){el.min=String(lower);el.max=String(cap);el.value=String(value);}}
}
function teacherToolButtons(){return '<button class="small-button wide" id="bulk-tasks">Вставить таблицу заданий</button><button class="small-button wide" id="distribute-tasks">Распределить задания по билетам</button>';}
function openBulkImport(){
  modal('Массовый импорт заданий',`<p>Скопируйте таблицу из Excel или Google Sheets, либо вставьте CSV (запятые или точки с запятой). Каждая строка — новое задание. Существующие задания и картинки сохранятся.</p>
  <p class="note">Столбцы: тип, клетка (короткая подпись), задание, варианты, ключ, бочонок, пояснение. Варианты разделяются знаком |. Ключ — номера верных вариантов с 1, через запятую; для ввода — допустимые ответы через |. Для порядка введите номера в правильной последовательности (либо оставьте ключ пустым, если варианты уже по порядку). Для устного и аудио без ответа варианты и ключ пустые. Аудио можно прикрепить после импорта.</p>
  <button class="small-button wide" id="bulk-example">Подставить пример таблицы</button>
  <label class="field"><span>Разделитель столбцов</span><select id="bulk-delimiter"><option value="">Автоматически</option><option value="tab">Табуляция (TSV)</option><option value=";">Точка с запятой</option><option value=",">Запятая (CSV)</option></select></label>
  <label class="field"><span>Таблица</span><textarea rows="9" id="bulk-input" placeholder="Вставьте таблицу здесь"></textarea></label>
  <button class="small-button wide" id="bulk-preview">Проверить таблицу</button>
  <div id="bulk-result" role="status"></div>
  <div class="dialog-actions"><button class="small-button primary" id="bulk-add" disabled>Добавить в банк</button><button class="small-button" id="bulk-add-distribute" disabled>Добавить и распределить</button></div>`);
  let parsed=null,base=null;
  const invalidate=()=>{parsed=null;$('#bulk-result').textContent='Нажмите «Проверить таблицу» для предпросмотра.';$('#bulk-add').disabled=$('#bulk-add-distribute').disabled=true;};
  $('#bulk-input').oninput=$('#bulk-delimiter').oninput=invalidate;
  $('#bulk-example').onclick=()=>{$('#bulk-input').value=LotoTeacher.example;$('#bulk-delimiter').value='tab';invalidate();};
  $('#bulk-preview').onclick=()=>{
    try{const delimiter=$('#bulk-delimiter').value;parsed=LotoTeacher.parse($('#bulk-input').value,1000-project.questions.length,delimiter==='tab'?'\t':delimiter);base=LotoTeacher.signature(project);
      $('#bulk-result').innerHTML=parsed.errors.length?'<p class="note warning">Таблица не добавлена. Исправьте ошибки:</p><ul>'+parsed.errors.map(e=>'<li>'+E(e)+'</li>').join('')+'</ul>':`<p>Готово к добавлению: <b>${parsed.tasks.length}</b> заданий.</p><ol>${parsed.tasks.slice(0,15).map(q=>`<li><strong>${E(q.label)}</strong> · ${E(Loto.types[q.type])} — ${E(q.stamp)}</li>`).join('')}</ol>${parsed.tasks.length>15?'<p>… и остальные задания.</p>':''}${parsed.warnings.length?'<ul class="note warning">'+parsed.warnings.map(x=>'<li>'+E(x)+'</li>').join('')+'</ul>':''}`;
      $('#bulk-add').disabled=$('#bulk-add-distribute').disabled=!!parsed.errors.length||!parsed.tasks.length;
    }catch(error){invalidate();$('#bulk-result').textContent=error.message;}
  };
  function save(distribute){
    if(!parsed||parsed.errors.length||!parsed.tasks.length)return;
    if(base!==LotoTeacher.signature(project)){invalidate();$('#bulk-result').textContent='Проект изменился. Проверьте таблицу ещё раз.';return;}
    const newIds=parsed.tasks.map(q=>q.id);
    change(()=>{project.questions.push(...parsed.tasks);selectedQ=newIds[0];cellContext=null;},'',true);
    $('#dialog').close();section='Задания';renderSettings();game.focusQuestion(selectedQ);toast('Добавлено заданий: '+newIds.length+'. Старые задания сохранены.');
    if(distribute)openDistribution(newIds);
  }
  $('#bulk-add').onclick=()=>save(false);$('#bulk-add-distribute').onclick=()=>save(true);
}
function openDistribution(preferredIds=null){
  const pool=LotoTeacher.unassigned(project);
  if(!pool.length){modal('Распределение заданий','<p>Все задания банка уже размещены на билетах. Создайте новые задания или удалите связь с клеткой, чтобы распределить их без повторов.</p>');return;}
  const wanted=new Set(preferredIds||pool.map(q=>q.id));
  modal('Распределить задания по билетам',`<p>Распределение добавит только задания, которые ещё не используются ни в одном билете. Занятые клетки, картинки и ключи останутся как есть. Изменения можно отменить.</p>
  <h4>Куда распределить</h4>
  <div id="distribution-tickets">${project.tickets.map(t=>`<label class="checkbox"><input type="checkbox" data-distribute-ticket="${E(t.id)}" ${t.id===selectedTicket?'checked':''}>${E(t.name)} · ${t.cells.filter(Boolean).length}/${t.cells.length}${t.template==='classic'?' (классический)':''}</label>`).join('')}</div>
  <label class="checkbox"><input type="checkbox" id="dist-convert">Разрешить заполнить пустые места классических билетов (перевести их в учебный шаблон)</label>
  <label class="checkbox"><input type="checkbox" id="dist-expand">При нехватке клеток расширять выбранные учебные билеты (до 5 × 9)</label>
  <label class="checkbox"><input type="checkbox" id="dist-create" checked>При нехватке места создавать новые учебные билеты (до 6 всего)</label>
  <h4>Задания без билета: ${pool.length}</h4>
  <div class="row"><button class="small-button" id="dist-all">Выбрать все</button><button class="small-button" id="dist-none">Снять выбор</button></div>
  <div class="question-list">${pool.map(q=>`<label class="checkbox"><input type="checkbox" data-distribute-question="${E(q.id)}" ${wanted.has(q.id)?'checked':''}>${E(q.label)} · ${E(Loto.types[q.type])}</label>`).join('')}</div>
  <button class="small-button wide" id="dist-preview">Посмотреть распределение</button>
  <div id="dist-result" role="status"></div><div class="dialog-actions"><button id="dist-apply" class="small-button primary" disabled>Распределить</button></div>`);
  let preview=null;
  const invalidate=()=>{preview=null;$('#dist-result').textContent='Нажмите «Посмотреть распределение».';$('#dist-apply').disabled=true;};
  $('#dialog-body').querySelectorAll('input[type="checkbox"]').forEach(el=>el.oninput=invalidate);
  for(const [id,value] of [['dist-all',true],['dist-none',false]])$('#'+id).onclick=()=>{$('#dialog-body').querySelectorAll('[data-distribute-question]').forEach(el=>el.checked=value);invalidate();};
  $('#dist-preview').onclick=()=>{
    const choice=attr=>Array.from($('#dialog-body').querySelectorAll('['+attr+']:checked')).map(el=>el.getAttribute(attr));
    preview=LotoTeacher.plan(project,{tickets:choice('data-distribute-ticket'),questions:choice('data-distribute-question'),expand:$('#dist-expand').checked,convert:$('#dist-convert').checked,create:$('#dist-create').checked});
    $('#dist-result').innerHTML=`<p>Разместится: <b>${preview.placed}</b> из ${preview.selected} выбранных. ${preview.remaining?'Останется в банке: '+preview.remaining+'.':''}</p><ul>${preview.changes.map(({old,t,added})=>`<li>${E(t.name)}: +${added}, сетка ${t.rows} × ${t.cols}${!old?' (новый билет)':old.template!==t.template?' (учебный шаблон)':''}</li>`).join('')}</ul>${!preview.placed?'<p class="note warning">Нет свободных клеток. Выберите учебные билеты, разрешите расширение или создание новых билетов.</p>':''}`;
    $('#dist-apply').disabled=!preview.placed;
  };
  $('#dist-apply').onclick=()=>{
    if(!preview?.placed)return;
    if(preview.base!==LotoTeacher.signature(project)){invalidate();$('#dist-result').textContent='Проект изменился. Посмотрите распределение ещё раз.';return;}
    change(()=>LotoTeacher.applyPlan(project,preview),'',true);
    selectedTicket=preview.changes[0]?.t.id||selectedTicket;selectedCell=Math.max(0,project.tickets.find(t=>t.id===selectedTicket)?.cells.findIndex(Boolean)||0);
    $('#dialog').close();section='Билеты';focusCell(selectedTicket,selectedCell,false);renderSettings();
    toast('Распределено заданий: '+preview.placed+'. Занятые клетки сохранены.');
  };
}
