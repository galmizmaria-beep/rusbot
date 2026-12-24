import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url),ctx=vm.createContext({});
const core=await fs.readFile(new URL('src/core.js',root),'utf8'),media=await fs.readFile(new URL('src/media.js',root),'utf8'),teacher=await fs.readFile(new URL('src/teacher-tools.js',root),'utf8');
vm.runInContext(core+'\n'+media+'\n'+teacher,ctx);
const run=code=>vm.runInContext(code,ctx);
let passed=0;
function test(name,fn){fn();passed++;console.log('✓ '+name);}
test('Удаление задания превращает только затронутый классический билет в учебный',()=>{
  assert.equal(run(`(()=>{const p=Loto.demo(),id=p.tickets[0].cells[0],used=p.tickets.filter(t=>t.cells.includes(id));LotoTeacher.deleteQuestion(p,id);return used.every(t=>t.template==='learning'&&!t.cells.includes(id))&&p.tickets.filter(t=>!used.includes(t)).every(t=>t.template==='classic')&&!p.questions.some(q=>q.id===id)&&!Loto.validate(p).length})()`),true);
});
test('Диапазон учитывает фактическое количество билетов, обе границы и командный режим',()=>{
  assert.equal(run(`(()=>{const p=Loto.demo();p.rules.min=5;LotoTeacher.fitTicketRange(p,'rules.min');if(p.rules.min!==3||p.rules.max!==3)return false;p.rules.max=1;LotoTeacher.fitTicketRange(p,'rules.max');if(p.rules.min!==1||p.rules.max!==1)return false;p.rules.mode='team';LotoTeacher.fitTicketRange(p,'rules.mode');return p.rules.min===2&&p.rules.max===2})()`),true);
});
test('TSV: выбор, несколько, ввод, порядок, устная работа, аудио-черновик',()=>{
  assert.equal(run(`(()=>{const r=LotoTeacher.parse(LotoTeacher.example);return !r.errors.length&&r.tasks.length===6&&r.warnings.length===1&&r.tasks[0].options[1].correct&&r.tasks[1].options.filter(o=>o.correct).length===2&&r.tasks[2].answers[0]==='молоко'&&r.tasks[3].options.map(o=>o.text).join(',')==='арбуз,берёза,гора'&&r.tasks[4].type==='passage'&&!r.tasks[5].answerRequired})()`),true);
});
test('CSV: корректная обработка кавычек, запятых, переноса, перевода строки Windows',()=>{
  const text='Тип,Клетка,Задание,Варианты,Ключ,Бочонок,Пояснение\r\nmultiple,Гласные,"Выберите буквы,\r\nкоторые нужны",а | б | о,"1,3",,"Пример ""слова"""';
  ctx.text=text;
  assert.equal(run(`(()=>{const r=LotoTeacher.parse(text);return !r.errors.length&&r.tasks[0].text.includes('буквы,\\nкоторые')&&r.tasks[0].options[2].correct&&r.tasks[0].explanation==='Пример "слова"'})()`),true);
});
test('CSV с ; и текстовым ключом, несколько допустимых эталонов',()=>{
  ctx.text='Тип;Клетка;Задание;Варианты;Ключ\ntext;Столица;Назовите город;;Москва | г. Москва\nsingle;Сумма;2+2;3 | 4;=4';
  assert.equal(run(`(()=>{const r=LotoTeacher.parse(text);return !r.errors.length&&r.tasks[0].answers.length===2&&r.tasks[1].options[1].correct})()`),true);
});
test('Ошибки номеров, повторов и строк останавливают добавление',()=>{
  assert.equal(run(`LotoTeacher.parse('single\\tА\\tБ\\tда | нет\\t3').errors.length`),1);
  assert.equal(run(`LotoTeacher.parse('multiple\\tА\\tБ\\tда | нет\\t1,1').errors.length`),1);
  assert.equal(run(`LotoTeacher.parse(LotoTeacher.example,5).errors.length`),1);
});
test('Распределение не изменяет проект до применения, пропускает занятые и классические пустоты',()=>{
  assert.equal(run(`(()=>{const p=Loto.demo(),q=Loto.question(500),b=JSON.stringify(p.tickets);p.questions.push(q);const plan=LotoTeacher.plan(p,{tickets:[p.tickets[0].id],questions:[q.id],create:false});return !plan.placed&&plan.remaining===1&&JSON.stringify(p.tickets)===b})()`),true);
});
test('Создание нового билета сохраняет существующие ID и вложенные картинки',()=>{
  assert.equal(run(`(()=>{const p=Loto.demo(),q=Loto.question(500),image='data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=';q.labelMedia.image=image;p.questions.push(q);const b=JSON.stringify(p.tickets),plan=LotoTeacher.plan(p,{tickets:[p.tickets[0].id],questions:[q.id,q.id,p.questions[0].id],create:true});if(plan.placed!==1||!LotoTeacher.applyPlan(p,plan))return false;return p.tickets.length===4&&p.tickets[3].cells.includes(q.id)&&JSON.stringify(p.tickets.slice(0,3))===b&&p.questions.find(x=>x.id===q.id).labelMedia.image===image&&LotoTeacher.unassigned(p).length===0&&!Loto.validate(p).length})()`),true);
});
test('Распределение в выбранный классический билет только с явным переключателем',()=>{
  assert.equal(run(`(()=>{const p=Loto.demo(),q=Loto.question(500);p.questions.push(q);const tid=p.tickets[0].id,old=[...p.tickets[0].cells];const plan=LotoTeacher.plan(p,{tickets:[tid],questions:[q.id],convert:true});LotoTeacher.applyPlan(p,plan);return p.tickets[0].template==='learning'&&old.every((id,i)=>!id||p.tickets[0].cells[i]===id)&&p.tickets[0].cells.includes(q.id)&&!Loto.validate(p).length})()`),true);
});
test('Устаревший предпросмотр не перезаписывает правки',()=>{
  assert.throws(()=>run(`(()=>{const p=Loto.demo(),q=Loto.question(500);p.questions.push(q);const plan=LotoTeacher.plan(p,{questions:[q.id],create:true});p.tickets[0].cells[0]=null;LotoTeacher.applyPlan(p,plan)})()`),/Проект изменился/);
});
console.log('Проверено '+passed+' сценариев массового добавления и распределения.');
