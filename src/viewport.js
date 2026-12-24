const LotoViewport = (() => {
  const WIDTH=1280,HEIGHT=720;
  // Content changes never participate in stage geometry.
  function fit(root){const box=root.parentElement;if(!box?.classList.contains('game-viewport'))return;const width=box.clientWidth,height=box.clientHeight;if(!width||!height)return;const scale=Math.min(width/WIDTH,height/HEIGHT);root.style.width=WIDTH+'px';root.style.height=HEIGHT+'px';root.style.transform=`translate(-50%,-50%) scale(${scale})`;root.style.setProperty('--viewport-scale',scale);fitContents(root);root.layoutTaskPeek?.();}
  // Fit actual answer typography, not only a transformed overlong line. Every
  // option has a text wrapper (including ordinary wooden barrels).
  function fitAnswerCopies(root){
    root.querySelectorAll?.('[data-answer-copy]').forEach(label=>{
      const box=label.parentElement;if(!box?.clientWidth||!box?.clientHeight)return;
      Object.assign(label.style,{transform:'none',fontSize:'',width:'',maxHeight:'',overflow:'visible'});
      const computed=typeof getComputedStyle==='function'?getComputedStyle(box):{};
      const textStyle=typeof getComputedStyle==='function'?getComputedStyle(label):{};
      const padX=(parseFloat(computed.paddingLeft)||0)+(parseFloat(computed.paddingRight)||0);
      const padY=(parseFloat(computed.paddingTop)||0)+(parseFloat(computed.paddingBottom)||0);
      const mini=box.classList?.contains('mini-barrel'),wood=box.classList?.contains('wood');
      const card=root.classList?.contains('answers-card'),object=root.classList?.contains('answers-object');
      // Move only the answer text. For an individual PNG, keep its existing
      // image/label layout at zero; a nonzero offset may bring the label onto
      // the artwork, but must never move the image or its click target.
      const owner=wood?box:box.parentElement?.classList?.contains('individual-object')?box.parentElement:null;
      const offsetX=Number(root.style?.getPropertyValue?.('--answer-offset-x'))||0;
      const offsetY=Number(root.style?.getPropertyValue?.('--answer-offset-y'))||0;
      let dx=0,dy=0,remainingWidth=Infinity,remainingHeight=Infinity;
      if(owner&&(offsetX||offsetY)){
        const w=owner.clientWidth,h=owner.clientHeight;
        const x=wood?w/2:box.offsetLeft+box.clientWidth/2,y=wood?h/2:box.offsetTop+box.clientHeight/2;
        const marginX=Math.min(6,w*.06),marginY=Math.min(6,h*.06);
        const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
        // Respect the requested percentage unless the label would leave the
        // physical object completely; keep space for readable/scrollable text.
        const edgeX=Math.min(w/2,marginX+8),edgeY=Math.min(h/2,marginY+8);
        const cx=clamp(x+w*offsetX/100,edgeX,w-edgeX),cy=clamp(y+h*offsetY/100,edgeY,h-edgeY);
        dx=cx-x;dy=cy-y;
        // Limit the fitted text dimensions around its new centre, rather
        // than cropping the words when shifting towards the object's edge.
        remainingWidth=2*Math.min(cx-marginX,w-marginX-cx);
        remainingHeight=2*Math.min(cy-marginY,h-marginY-cy);
      }
      if(owner&&owner!==box)box.style.overflow=(offsetX||offsetY)?'visible':'';

      // Keep inscription in the central area of the artwork, away from rounded edges.
      let width=box.clientWidth-padX,height=box.clientHeight-padY;
      if(wood&&!card){width=Math.min(width,box.clientWidth*(object ? .54 : .82));height=Math.min(height,box.clientHeight*(object ? .32 : .76));}
      width=Math.max(1,Math.floor(Math.min(width,remainingWidth)));height=Math.max(1,Math.floor(Math.min(height,remainingHeight)));
      label.style.width=width+'px';
      const original=Math.max(1,parseFloat(textStyle.fontSize)||parseFloat(computed.fontSize)||22),minimum=Math.min(original,mini?7:10);
      const fits=()=>label.scrollWidth<=width+1&&label.scrollHeight<=height+1;
      if(!fits()){
        let lo=minimum,hi=original;label.style.fontSize=minimum+'px';
        if(fits()){
          // Reflow on font size changes so long words can use extra lines.
          for(let n=0;n<6;n++){const m=(lo+hi)/2;label.style.fontSize=m+'px';if(fits())lo=m;else hi=m;}
          label.style.fontSize=lo+'px';
        }
      }
      // Very long text at the readability floor remains fully available by
      // scrolling rather than being clipped or scaled into illegibility.
      label.style.maxHeight=height+'px';label.style.overflow=fits()?'visible':'auto';
      if(dx||dy)label.style.transform=`translate(${dx}px,${dy}px)`;
    });
  }
  function fitContents(root){fitAnswerCopies(root);root.querySelectorAll?.('[data-fit-box]').forEach(box=>{const body=box.firstElementChild;if(!body||!box.clientWidth||!box.clientHeight)return;if(box.classList.contains('answer-fit')&&root.classList?.contains('large-barrels')){body.style.width='';body.style.transform='none';return;}const style=typeof getComputedStyle==='function'?getComputedStyle(box):{};const width=box.clientWidth-(parseFloat(style.paddingLeft)||0)-(parseFloat(style.paddingRight)||0),height=box.clientHeight-(parseFloat(style.paddingTop)||0)-(parseFloat(style.paddingBottom)||0);body.style.width=width+'px';body.style.transform='none';
      // A moved title portrait is a visual overlay, not part of fitting title contents.
      const portrait=body.classList?.contains('start-screen')?body.querySelector('.hero-portrait'):null,oldTranslate=portrait?.style.translate,oldScale=portrait?.style.scale;
      if(portrait){portrait.style.translate='none';portrait.style.scale='none';}
      const contentWidth=body.scrollWidth,contentHeight=body.scrollHeight,scale=Math.min(1,width/Math.max(1,contentWidth),height/Math.max(1,contentHeight));
      if(portrait){portrait.style.translate=oldTranslate||'';portrait.style.scale=oldScale||'';body.style.setProperty('--hero-start-fit-scale',scale);}
      const centered=box.classList.contains('answer-fit');const x=centered?(width-body.scrollWidth*scale)/2:0,y=centered?(height-body.scrollHeight*scale)/2:0;body.style.transform=centered?`translate(${x}px,${y}px) scale(${scale})`:`scale(${scale})`;});root.querySelectorAll?.('.ticket-cell>[data-q-label]').forEach(label=>{const cell=label.parentElement;label.style.transform='none';const scale=Math.min(1,(cell.clientWidth-10)/Math.max(1,label.scrollWidth),(cell.clientHeight-16)/Math.max(1,label.scrollHeight));if(scale>0)label.style.transform=`scale(${scale})`;});}
  function mount(root){let scheduled=false;const schedule=()=>{if(scheduled)return;scheduled=true;const request=typeof requestAnimationFrame==='function'?requestAnimationFrame:fn=>setTimeout(fn,0);request(()=>{scheduled=false;fit(root);});};root.fitToViewport=schedule;if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(schedule);observer.observe(root.parentElement);}window.addEventListener('resize',schedule);root.addEventListener('load',schedule,true);root.addEventListener('loadedmetadata',schedule,true);document.fonts?.ready.then(schedule);schedule();return schedule;}
  return {fit,fitContents,mount,WIDTH,HEIGHT};
})();
