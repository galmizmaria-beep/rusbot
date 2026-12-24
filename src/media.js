const LotoMedia = (() => {
  const imagePattern=/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
  const audioPattern=/^data:audio\/(mpeg|wav|ogg|mp4|webm);base64,[A-Za-z0-9+/=]+$/;
  const validImage=s=>!s||typeof s==='string'&&imagePattern.test(s)&&s.length<=14*1024*1024;
  const validAudio=s=>!s||typeof s==='string'&&audioPattern.test(s)&&s.length<=21*1024*1024;
  const readBlob=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Не удалось прочитать файл.'));reader.readAsDataURL(blob);});
  function signature(bytes,fileType=''){const ascii=(a,b)=>String.fromCharCode(...bytes.slice(a,b));if(bytes[0]===137&&ascii(1,4)==='PNG')return 'image/png';if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';if(ascii(0,3)==='GIF')return 'image/gif';if(ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP')return 'image/webp';if(ascii(0,4)==='RIFF'&&ascii(8,12)==='WAVE')return 'audio/wav';if(ascii(0,3)==='ID3'||bytes[0]===255&&(bytes[1]&224)===224)return 'audio/mpeg';if(ascii(0,4)==='OggS')return 'audio/ogg';if(ascii(4,8)==='ftyp')return 'audio/mp4';if(bytes[0]===26&&bytes[1]===69&&bytes[2]===223&&bytes[3]===163&&fileType.startsWith('audio/'))return 'audio/webm';throw Error('Неподдерживаемый формат. Изображения: PNG, JPEG, WebP, GIF. Аудио: MP3, WAV, OGG, M4A, WebM.');}
  function image(src){return new Promise((resolve,reject)=>{const img=new Image();let timer=setTimeout(()=>reject(Error('Не удалось декодировать изображение.')),15000);const finish=(error)=>{clearTimeout(timer);if(error||!img.naturalWidth||!img.naturalHeight)reject(Error('Изображение повреждено.'));else resolve(img);};img.onload=()=>{if(typeof img.decode==='function')img.decode().then(()=>finish(),finish);else finish();};img.onerror=finish;img.src=src;});}
  // Inspect container boundaries, not byte-substring matches within pixel data.
  function inspect(bytes,mime=signature(bytes)){
    const ascii=(a,n)=>String.fromCharCode(...bytes.subarray(a,a+n)),u32=(i,little=false)=>{if(i+4>bytes.length)throw Error('Изображение обрезано.');return new DataView(bytes.buffer,bytes.byteOffset+i,4).getUint32(0,little);};
    let animated=false;
    if(mime==='image/png'){
      if(bytes.length<33||ascii(0,8)!=='\x89PNG\r\n\x1a\n')throw Error('PNG повреждён.');
      let pos=8,header=false,data=false,end=false;
      while(pos+12<=bytes.length){const n=u32(pos),type=ascii(pos+4,4);if(n>bytes.length-pos-12)throw Error('PNG обрезан.');
        if(!header){if(type!=='IHDR'||n!==13||!u32(pos+8)||!u32(pos+12))throw Error('PNG повреждён.');header=true;}if(type==='acTL')animated=true;if(type==='IDAT')data=true;pos+=12+n;if(type==='IEND'){if(n!==0)throw Error('PNG повреждён.');end=true;break;}}
      if(!data||!end)throw Error('PNG обрезан.');
    }else if(mime==='image/webp'){
      if(bytes.length<20||ascii(0,4)!=='RIFF'||ascii(8,4)!=='WEBP')throw Error('WebP повреждён.');
      const end=u32(4,true)+8;if(end>bytes.length||end<20)throw Error('WebP обрезан.');let pos=12,frame=false;
      while(pos+8<=end){const type=ascii(pos,4),n=u32(pos+4,true);if(n>end-pos-8)throw Error('WebP обрезан.');if(type==='ANIM'||type==='ANMF'||type==='VP8X'&&(bytes[pos+8]&2))animated=true;if(['VP8 ','VP8L','ANMF'].includes(type))frame=true;pos+=8+n+(n%2);}
      if(pos!==end||!frame)throw Error('WebP повреждён.');
    }else if(mime==='image/gif'){
      if(bytes.length<14||!['GIF87a','GIF89a'].includes(ascii(0,6))||!(bytes[6]|bytes[7]<<8)||!(bytes[8]|bytes[9]<<8))throw Error('GIF повреждён.');
      let pos=13,frames=0,ended=false;
      if(bytes[10]&128)pos+=3*(2<< (bytes[10]&7));
      const skipBlocks=()=>{while(pos<bytes.length){const size=bytes[pos++];if(size===0)return;if(pos+size>bytes.length)throw Error('GIF обрезан.');pos+=size;}throw Error('GIF обрезан.');};
      while(pos<bytes.length){const tag=bytes[pos++];if(tag===59){ended=true;break;}if(tag===33){if(pos>=bytes.length)throw Error('GIF обрезан.');pos++;skipBlocks();continue;}if(tag!==44||pos+9>bytes.length)throw Error('GIF повреждён.');const flags=bytes[pos+8];pos+=9;if(flags&128)pos+=3*(2<<(flags&7));if(pos>=bytes.length)throw Error('GIF обрезан.');pos++;skipBlocks();frames++;}
      if(!ended||!frames)throw Error('GIF обрезан.');animated=frames>1;
    }else if(mime==='image/jpeg'){
      let end=false;for(let i=bytes.length-2;i>2;i--)if(bytes[i]===255&&bytes[i+1]===217){end=true;break;}if(!end)throw Error('JPEG обрезан.');
    }
    return {animated};
  }
  function bytesFromData(src){if(!validImage(src)||!src)throw Error('Некорректный формат или размер изображения.');let raw;try{raw=atob(src.slice(src.indexOf(',')+1));}catch{throw Error('Данные изображения повреждены.');}const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)),mime=src.slice(5,src.indexOf(';'));let actual;try{actual=signature(bytes);}catch{throw Error('Изображение повреждено: формат файла не распознан.');}if(actual!==mime)throw Error('Формат файла не соответствует указанному типу.');return {bytes,mime};}
  function imageSlots(p){
    const slots=[],add=(owner,key,label,max=1280)=>{if(owner&&Object.prototype.hasOwnProperty.call(owner,key))slots.push({owner,key,label,max});};
    add(p?.design,'background','Фон игры',1600);add(p?.design,'barrelImage','Изображение бочонка',480);add(p?.hero,'image','Герой',640);add(p?.screens,'startCoverImage','Обложка титульного листа',1600);add(p?.screens,'startButtonImage','Картинка кнопки старта',960);add(p?.screens,'winImage','Картинка победы',960);add(p?.screens,'loseImage','Картинка поражения',960);
    if(p?.design?.sceneBackgrounds){for(const [key,label] of [['start','Титульный фон'],['game','Фон игрового поля'],['win','Фон победы'],['lose','Фон поражения']])add(p.design.sceneBackgrounds,key,label,1600);}
    (p?.questions||[]).forEach((q,i)=>{const label='Задание '+(i+1);add(q?.labelMedia,'image',label+' — изображение клетки',320);add(q?.media,'image',label+' — иллюстрация',960);(q?.options||[]).forEach((o,j)=>add(o?.media,'image',label+', ответ '+(j+1),480));if(Array.isArray(q?.pdf?.pages))q.pdf.pages.forEach((_,j)=>add(q.pdf.pages,j,label+', PDF страница '+(j+1),1600));});
    return slots;
  }
  async function validateImages(p,onProgress=()=>{}){
    const slots=imageSlots(p).filter(({owner,key})=>owner[key]!==undefined&&owner[key]!==null&&owner[key]!=='');const seen=new Set();let done=0;
    for(const {owner,key,label} of slots){const src=owner[key];if(!seen.has(src)){try{const {bytes,mime}=bytesFromData(src);inspect(bytes,mime);await image(src);seen.add(src);}catch(error){throw Error(label+': '+error.message);}}onProgress(++done,slots.length);}
  }
  async function compressGif(bytes,max=640,onProgress=()=>{}){
    const gif=GifDecoder.parseGIF(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),frames=gif.frames.filter(f=>f.image),w=gif.lsd.width,h=gif.lsd.height;
    if(!w||!h||!frames.length)throw Error('GIF не содержит кадров.');
    if(w*h>16000000||frames.length>350||w*h*frames.length>160000000)throw Error('GIF слишком большой для обработки. Используйте до 350 кадров и более компактное разрешение.');
    const ratio=Math.min(1,max/Math.max(w,h)),ow=Math.max(1,Math.round(w*ratio)),oh=Math.max(1,Math.round(h*ratio));
    const composed=new Uint8ClampedArray(w*h*4);
    const encoder=GifEncoder.GIFEncoder();let previous=null,snapshot=null,repeat=-1;for(let i=0;i<bytes.length-16;i++){const marker=String.fromCharCode(...bytes.subarray(i,i+11));if((marker==='NETSCAPE2.0'||marker==='ANIMEXTS1.0')&&bytes[i+11]===3){repeat=bytes[i+13]|bytes[i+14]<<8;break;}}const hasTransparency=frames.some(f=>f.gce?.extras?.transparentColorGiven);
    for(let i=0;i<frames.length;i++){
      if(previous?.disposalType===2){const d=previous.dims;for(let y=d.top;y<Math.min(h,d.top+d.height);y++)composed.fill(0,(y*w+d.left)*4,(y*w+Math.min(w,d.left+d.width))*4);}
      if(previous?.disposalType===3&&snapshot)composed.set(snapshot);
      const frame=GifDecoder.decompressFrame(frames[i],gif.gct,true);snapshot=frame.disposalType===3?composed.slice():null;
      for(let y=0;y<frame.dims.height;y++)for(let x=0;x<frame.dims.width;x++){const px=x+frame.dims.left,py=y+frame.dims.top,src=(y*frame.dims.width+x)*4;if(px>=w||py>=h||!frame.patch[src+3])continue;composed.set(frame.patch.subarray(src,src+4),(py*w+px)*4);}
      const rgba=new Uint8ClampedArray(ow*oh*4);for(let y=0;y<oh;y++)for(let x=0;x<ow;x++){const src=(Math.min(h-1,Math.floor(y*h/oh))*w+Math.min(w-1,Math.floor(x*w/ow)))*4;rgba.set(composed.subarray(src,src+4),(y*ow+x)*4);}
      const palette=GifEncoder.quantize(rgba,hasTransparency?255:256,{format:'rgba4444',oneBitAlpha:true});let ti=palette.findIndex(c=>c[3]===0);if(ti>0)[palette[0],palette[ti]]=[palette[ti],palette[0]];else if(ti<0&&hasTransparency){palette.unshift([0,0,0,0]);ti=0;}
      const index=GifEncoder.applyPalette(rgba,palette,'rgba4444');encoder.writeFrame(index,ow,oh,{palette,delay:frames[i].gce?frames[i].gce.delay*10:frame.delay??100,repeat,transparent:ti>=0,transparentIndex:0,dispose:ti>=0?2:1});previous=frame;onProgress(i+1,frames.length);await new Promise(r=>setTimeout(r,0));
    }
    encoder.finish();return new Blob([encoder.bytes()],{type:'image/gif'});
  }
  async function prepare(file,{max=1280,onProgress=()=>{}}={}){const bytes=new Uint8Array(await file.arrayBuffer()),mime=signature(bytes,file.type);if(bytes.length>(mime.startsWith('audio/')?15:10)*1024*1024)throw Error(mime.startsWith('audio/')?'Аудиозапись должна быть не больше 15 МБ.':'Изображение должно быть не больше 10 МБ.');const original=new Blob([bytes],{type:mime});let result=original;
    if(mime.startsWith('image/')){const info=inspect(bytes,mime),img=await image(await readBlob(original));if(img.width*img.height>40000000)throw Error('Максимум 40 мегапикселей.');
      if(mime==='image/gif'){try{result=await compressGif(bytes,Math.min(max,640),onProgress);}catch{result=original;}}
      else if(!info.animated){const ratio=Math.min(1,max/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);result=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.85))||original;}
    }
    if(result.size>=original.size)result=original;return {data:await readBlob(result),before:original.size,after:result.size,mime:result.type};
  }
  function html(media,{compact=false}={}){if(!media)return '';return (media.image?`<img class="task-image ${compact?'compact':''}" src="${Loto.esc(media.image)}" alt="Иллюстрация" loading="eager">`:'')+(media.audio?`<audio class="task-audio" controls preload="metadata" src="${Loto.esc(media.audio)}" aria-label="Аудиозапись"></audio>`:'');}
  return {validImage,validAudio,signature,inspect,bytesFromData,imageSlots,validateImages,image,readBlob,prepare,compressGif,html};
})();
