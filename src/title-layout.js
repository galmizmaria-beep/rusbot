/* Title-only layouts. Logical coordinates are percentages of the fixed 1280 × 720 stage. */
const LotoTitle=(()=>{
  const el=(x,y,scale=100,show=true)=>({x,y,scale,show});
  const defaults=()=>({mode:'standard',cover:{button:el(50,83),description:el(50,72,100,false),rules:el(50,94,100,false),choice:el(50,65)},free:{title:el(63,20),description:el(63,42),hero:el(22,67),name:el(22,31,100,false),speech:el(22,42,100,false),button:el(64,78),rules:el(64,91,100,false),choice:el(64,62),shadow:false}});
  const labels={title:'Название',description:'Описание',hero:'Персонаж',name:'Имя героя',speech:'Реплика героя',button:'Кнопка «Играть»',rules:'Жизни, таймер и правила',choice:'Выбор билетов'};
  const object=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
  function ensure(screens){
    if(!screens)return;const d=defaults();screens.startLayout??=d;
    const l=screens.startLayout;if(!object(l))return;l.mode??='standard';
    for(const mode of ['cover','free']){
      l[mode]??=d[mode];if(!object(l[mode]))continue;
      for(const [key,value] of Object.entries(d[mode])){
        l[mode][key]??=value;
        if(object(value)&&object(l[mode][key]))for(const [field,v] of Object.entries(value))l[mode][key][field]??=v;
      }
    }
  }
  function current(p){const l=p.screens.startLayout;return l?.mode==='cover'||l?.mode==='free'?l.mode:'standard';}
  function custom(p){return current(p)!=='standard';}
  function markup(game,chooser,rules,disabled){
    const p=game.p,h=p.hero,mode=current(p),cfg=p.screens.startLayout[mode],esc=Loto.esc;
    const piece=(key,body,force=false)=>{
      const o=cfg[key];if(!o||(!o.show&&!force)||!body)return '';
      const x=Math.max(0,Math.min(100,Number(o.x)||0)),y=Math.max(0,Math.min(100,Number(o.y)||0)),scale=Math.max(30,Math.min(200,Number(o.scale)||100));
      return `<div class="title-element title-${key}${key==='hero'&&cfg.shadow?' title-hero-shadow':''}" data-title-element="${key}" style="left:${x}%;top:${y}%;--title-element-scale:${scale/100}">${body}${game.edit?'<span class="title-drag-hint" aria-hidden="true">↔ '+esc(labels[key])+'</span>':''}</div>`;
    };
    const customImage=p.screens.startButtonImage,visual=cfg.button.show;
    const button=`<button class="gold-button start-play title-play-button ${visual?(customImage?'title-play-image':''):'title-play-hotspot'}" aria-label="${esc(game.label('startButton'))}" ${disabled?'disabled':''}>${visual?(customImage?'<img src="'+esc(customImage)+'" alt="">':esc(game.label('startButton'))+' <span>→</span>'):''}</button>`;
    const hero=h.image?`<img class="title-hero-image" src="${esc(h.image)}" alt="${esc(h.name||game.t('helper'))}" style="opacity:${h.opacity/100};transform:scaleX(${h.flip?-1:1})">`:'';
    const free=mode==='free';
    return `<div class="title-canvas title-mode-${mode}">${free?piece('hero',hero)+piece('name',h.name?'<strong>'+esc(h.name)+'</strong>':'')+piece('speech','<span>'+esc(game.heroText('hello'))+'</span>')+piece('title','<h1 data-title>'+esc(p.title)+'</h1>'):''}${piece('description','<p data-description>'+esc(p.description)+'</p>')}${piece('choice',chooser,true)}${piece('button',button,true)}${piece('rules',rules)}<p class="game-message title-message" role="status"></p></div>`;
  }
  function bind(game){
    const canvas=game.root.querySelector('.title-canvas');if(!canvas)return;
    // The reconciler preserves nodes between editor and student preview. Remove
    // editing-only handlers before letting the student click the real controls.
    canvas.querySelectorAll('[data-title-element]').forEach(node=>{node.onpointerdown=node.onpointermove=node.onpointerup=node.onpointercancel=node.onlostpointercapture=null;});
    if(!game.edit){game.titleDragSuppress=0;return;}
    const mode=current(game.p);if(mode==='standard')return;
    canvas.querySelectorAll('[data-title-element]').forEach(node=>{
      const key=node.dataset.titleElement;let state=null;
      node.onpointerdown=e=>{
        if(e.button!==undefined&&e.button!==0)return;
        // A ticket selection control is interactive; use its little drag handle or the surrounding area.
        if(key==='choice'&&e.target.closest?.('button'))return;
        const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
        const pos=game.p.screens.startLayout[mode][key];state={id:e.pointerId,x:e.clientX,y:e.clientY,rect,oldX:pos.x,oldY:pos.y,nextX:pos.x,nextY:pos.y,drag:false};
        node.setPointerCapture?.(e.pointerId);
      };
      node.onpointermove=e=>{
        if(!state||e.pointerId!==state.id)return;
        const dx=e.clientX-state.x,dy=e.clientY-state.y;
        if(!state.drag&&Math.hypot(dx,dy)<4)return;
        state.drag=true;e.preventDefault?.();
        state.nextX=Math.max(0,Math.min(100,Math.round((state.oldX+dx/state.rect.width*100)*10)/10));
        state.nextY=Math.max(0,Math.min(100,Math.round((state.oldY+dy/state.rect.height*100)*10)/10));
        node.style.left=state.nextX+'%';node.style.top=state.nextY+'%';
      };
      node.onpointerup=e=>{
        if(!state||e.pointerId!==state.id)return;
        const s=state;state=null;node.releasePointerCapture?.(e.pointerId);
        if(s.drag){game.titleDragSuppress=Date.now()+350;e.preventDefault?.();game.onMoveTitle(mode,key,{x:s.nextX,y:s.nextY});}
      };
      const cancel=()=>{if(state){node.style.left=state.oldX+'%';node.style.top=state.oldY+'%';state=null;}};
      node.onpointercancel=cancel;node.onlostpointercapture=cancel;
    });
  }
  return {defaults,ensure,current,custom,markup,bind,labels};
})();
