/* IndexedDB stores media-rich drafts. A synchronous localStorage write-ahead
   journal protects the latest edit while its IndexedDB transaction commits. */
const LotoStorage = (() => {
  let opening, db, lastStamp=0;
  const previous=new Map();
  function database(){if(db)return Promise.resolve(db);if(!opening)opening=new Promise((resolve,reject)=>{if(typeof indexedDB==='undefined'||!indexedDB)return reject(Error('IndexedDB unavailable'));const request=indexedDB.open('loto-studio',1);request.onupgradeneeded=()=>request.result.createObjectStore('drafts');request.onsuccess=()=>{db=request.result;db.onversionchange=()=>{db.close();db=null;opening=null;};resolve(db);};request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('Storage blocked'));}).catch(error=>{opening=null;throw error;});return opening;}
  async function readIDB(key){const handle=await database();return new Promise((resolve,reject)=>{const tx=handle.transaction('drafts','readonly'),r=tx.objectStore('drafts').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
  function writeIDB(key,record){
    const enqueue=handle=>new Promise((resolve,reject)=>{let tx;try{tx=handle.transaction('drafts','readwrite',{durability:'strict'});}catch{tx=handle.transaction('drafts','readwrite');}tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(tx.error||Error('Storage failed'));tx.objectStore('drafts').put(record,key);if(typeof tx.commit==='function')tx.commit();});
    // If already opened, create the transaction in the input event itself,
    // rather than waiting for a debounce, timeout or Promise chain.
    return db?enqueue(db):database().then(enqueue);
  }
  const localKey=key=>'loto-draft-v2:'+key;
  function readLocal(key){try{return JSON.parse(localStorage.getItem(localKey(key))||'null');}catch{return null;}}
  function patchDiff(a,b,path=[],ops=[]){
    if(a===b)return ops;
    if(path.length>60||typeof a!==typeof b||!a||!b||typeof a!=='object'||Array.isArray(a)!==Array.isArray(b)){ops.push([path,b]);return ops;}
    if(Array.isArray(a)&&a.length!==b.length){ops.push([path,b]);return ops;}
    for(const k of Object.keys(a))if(!Object.prototype.hasOwnProperty.call(b,k))ops.push([[...path,k]]);
    for(const k of Object.keys(b))patchDiff(a[k],b[k],[...path,k],ops);
    return ops;
  }
  function applyPatch(data,ops){let copy=JSON.parse(JSON.stringify(data));for(const [path,value] of ops){if(!Array.isArray(path)||path.some(k=>['__proto__','prototype','constructor'].includes(k)))throw Error('Invalid journal');if(!path.length){copy=value;continue;}let target=copy;for(let i=0;i<path.length-1;i++)target=target[path[i]];if(value===undefined)delete target[path.at(-1)];else target[path.at(-1)]=value;}return copy;}
  function recover(primary,local){
    if(local?.data!==undefined&&(!primary||local.savedAt>primary.savedAt))return local;
    if(!primary||!Array.isArray(local?.deltas))return primary;
    let record=primary;
    try{for(const entry of local.deltas){if(entry.savedAt<=record.savedAt)continue;if(entry.base!==record.savedAt)break;record={savedAt:entry.savedAt,data:applyPatch(record.data,entry.ops)};}}catch{}
    return record;
  }
  async function get(key){let primary=null;try{primary=await readIDB(key);}catch{}const record=recover(primary,readLocal(key));if(record){lastStamp=Math.max(lastStamp,record.savedAt||0);if(!previous.has(key)||previous.get(key).savedAt<=record.savedAt)previous.set(key,record);}return record?.data??null;}
  function journal(key,record,base,serialized){
    try{localStorage.setItem(localKey(key),serialized);return true;}catch{}
    // Large images can exceed Web Storage quota. Once that media is in IDB,
    // store only the changed fields (for example one edited title or answer).
    if(!base)return false;
    try{
      const local=readLocal(key),deltas=Array.isArray(local?.deltas)?local.deltas:[];
      if(local?.data&&local.savedAt===base.savedAt)return false; // no durable base known yet
      if(deltas.length&&deltas.at(-1).savedAt!==base.savedAt)return false;
      const ops=patchDiff(base.data,record.data);deltas.push({base:base.savedAt,savedAt:record.savedAt,ops});
      localStorage.setItem(localKey(key),JSON.stringify({savedAt:record.savedAt,deltas}));return true;
    }catch{return false;}
  }
  function pruneJournal(key,savedAt){try{const local=readLocal(key);if(!local)return;if(local.savedAt<=savedAt){localStorage.removeItem(localKey(key));return;}if(Array.isArray(local.deltas)){local.deltas=local.deltas.filter(d=>d.savedAt>savedAt);localStorage.setItem(localKey(key),JSON.stringify(local));}}catch{}}
  function put(key,data){
    const record={savedAt:(lastStamp=Math.max(Date.now(),lastStamp+1,Number(readLocal(key)?.savedAt||0)+1)),data:JSON.parse(JSON.stringify(data))};
    const base=previous.get(key),serialized=JSON.stringify(record),safe=journal(key,record,base,serialized);previous.set(key,record);
    return writeIDB(key,record).then(()=>{pruneJournal(key,record.savedAt);return 'indexeddb';},()=>{
      // A newer operation may already have stored a newer journal. Never
      // overwrite it with an older draft if the database refuses this write.
      if(safe||Number(readLocal(key)?.savedAt||0)>=record.savedAt)return 'local';
      throw Error('Браузер не смог сохранить черновик. Скачайте проект кнопкой «Сохранить проект».');
    });
  }
  async function editorDraft(){const draft=await get('editor');if(draft)return draft;try{const p=JSON.parse(localStorage.getItem('loto-studio-v1')||'null');return p?{project:p,scratch:null}:null;}catch{return null;}}
  function isDraft(p){return p?.version===1&&p.design&&p.hero&&p.rules&&p.screens&&Array.isArray(p.questions)&&Array.isArray(p.tickets)&&p.questions.every(q=>q&&typeof q.id==='string'&&Array.isArray(q.options)&&q.options.every(o=>o&&typeof o.id==='string')&&Array.isArray(q.answers))&&p.tickets.every(t=>t&&typeof t.id==='string'&&Array.isArray(t.cells)&&Number.isInteger(t.cols)&&Number.isInteger(t.rows));}
  return {get,put,editorDraft,isDraft};
})();
