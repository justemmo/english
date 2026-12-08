// Картотека английского: словарь, импорт и экспорт, события, запуск
"use strict";
/* ---------- dictionary fill (Free Dictionary + MyMemory) ---------- */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function getJSON(url){const c=new AbortController();const tm=setTimeout(()=>c.abort(),9000);try{const r=await fetch(url,{signal:c.signal});return r.ok?await r.json():null}catch(e){return null}finally{clearTimeout(tm)}}
/* Wiktionary: translations grouped by sense, IPA, definitions, usage examples */
const noStress=s=>String(s||'').replace(/[\u0300\u0301]/g,'');
const wclean=s=>String(s||'').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/'''([^']+?)'''/g,'[$1]').replace(/''/g,'').replace(/<[^>]*>/g,'').replace(/\{\{[^{}]*\}\}/g,'').replace(/\s+/g,' ').replace(/\s+([,.;:!?])/g,'$1').trim();
async function wiktPage(title){
  const j=await getJSON('https://en.wiktionary.org/w/api.php?action=parse&format=json&formatversion=2&redirects=1&prop=wikitext&origin=*&page='+encodeURIComponent(title));
  const wt=j&&j.parse&&j.parse.wikitext;if(typeof wt!=='string')return null;
  const sec=wt.split(/\n(?===[^=])/).find(x=>/^==\s*English\s*==/.test(x));return sec||null;
}
function wiktParse(en){
  const groups=[],sees=[];let gloss;
  const params=s=>s.split('|').map(x=>x.trim()).filter(x=>x&&!/^[a-z0-9_-]+=/i.test(x));
  for(const line of en.split('\n')){
    let m;
    if((m=line.match(/\{\{trans-top(?:-also)?\|?([^}]*)\}\}/))){gloss=wclean(params(m[1])[0]||'');continue}
    if(/\{\{checktrans-top/.test(line)){gloss=undefined;continue}
    if((m=line.match(/\{\{trans-see\|([^}]*)\}\}/))){const p=params(m[1]);groups.push({gloss:wclean(p[0]||''),see:wclean(p[1]||p[0]||''),words:[]});continue}
    if(/\{\{trans-bottom\}\}/.test(line)){gloss=undefined;continue}
    if(gloss!==undefined&&/^\*:?\s*Russian\s*:/.test(line)){
      const w=[...line.matchAll(/\{\{t{1,2}\+?(?:-check|check)?\|ru\|((?:[^|}\[]|\[\[[^\]]*\]\])+)/g)].map(x=>noStress(wclean(x[1]))).filter(Boolean);
      if(w.length)groups.push({gloss,words:[...new Set(w)]});
    }
  }
  const ex=[...en.matchAll(/\{\{uxi?\|en\|((?:[^{}|\[]|\[\[[^\]]*\]\])+)/g)].map(x=>wclean(x[1])).filter(s=>s.split(' ').length>=3&&s.length<160);
  const ipa=(en.match(/\{\{IPA\|en\|(\/[^|}]+\/)/)||[])[1]||'';
  const def=wclean(((en.match(/^#\s(?![:*]).*$/m)||[''])[0]).replace(/^#\s*/,'').replace(/\{\{(?:lb|lbl|label)\|en\|[^}]*\}\}/g,''));
  return{groups,sees,ex,ipa,def};
}
async function wikt(term){
  const q=term.trim();let en=await wiktPage(q.toLowerCase());if(!en&&q!==q.toLowerCase())en=await wiktPage(q);
  if(!en)return null;
  const r=wiktParse(en);
  let n=0;
  for(const g of r.groups){
    if(!g.see||n++>=3)continue;
    const sp=await wiktPage(g.see);if(!sp)continue;
    const sg=wiktParse(sp).groups.filter(x=>!x.see);
    const gw=new Set(g.gloss.toLowerCase().split(/\W+/).filter(x=>x.length>3));
    const best=sg.find(x=>x.gloss.toLowerCase().split(/\W+/).some(t=>gw.has(t)))||sg[0];
    if(best)g.words=best.words;
  }
  r.groups=r.groups.filter(g=>g.words.length);
  return r;
}
async function lookup(term,needTr){
  const out={groups:[],more:[]};const q=term.trim().toLowerCase();
  const [d,t,w]=await Promise.all([
    getJSON('https://api.dictionaryapi.dev/api/v2/entries/en/'+encodeURIComponent(q)),
    getJSON('https://api.mymemory.translated.net/get?q='+encodeURIComponent(q)+'&langpair=en|ru'),
    wikt(term).catch(()=>null)
  ]);
  let dex=[];
  if(Array.isArray(d)&&d.length){
    const phs=d.flatMap(e=>e.phonetics||[]);
    const ipa=(d.find(e=>e.phonetic)||{}).phonetic||((phs.find(p=>p.text&&/uk/.test(p.audio||''))||phs.find(p=>p.text)||{}).text)||'';
    out.ipa=ipa&&!/^[\/\[]/.test(ipa)?'/'+ipa+'/':ipa;
    const aus=phs.map(p=>p.audio).filter(a=>/^https:\/\//.test(a||''));
    out.audio=aus.find(a=>/-uk\.mp3$/.test(a))||aus[0]||'';
    const defs=d.flatMap(e=>(e.meanings||[]).flatMap(m=>(m.definitions||[]).map(x=>({...x,pos:m.partOfSpeech}))));
    out.def=defs.length?defs[0].definition:'';
    dex=defs.map(x=>x.example).filter(Boolean);
    if(q.includes(' ')&&defs.some(x=>x.pos==='verb'))out.type='phrasal';
    else if(q.includes(' ')&&defs.some(x=>x.pos==='idiom'))out.type='idiom';
  }
  if(w){
    out.groups=w.groups;
    if(!out.ipa&&w.ipa)out.ipa=w.ipa;
    if(!out.def&&w.def)out.def=w.def;
  }
  const seen=new Set(),ex=[];
  for(const e of [...(w?w.ex:[]),...dex]){const k=norm(plain(e));if(!seen.has(k)){seen.add(k);ex.push(e)}}
  out.ex=ex.slice(0,3);
  if(t){
    const inG=new Set(out.groups.flatMap(g=>g.words.map(norm)));
    const c=[t.responseData&&t.responseData.translatedText,...(t.matches||[]).filter(m=>+m.quality>=60||m.quality===undefined).map(m=>m.translation)]
      .map(x=>String(x||'').trim().toLowerCase().replace(/[.!…]+$/,'')).filter(x=>x&&x.length<40&&/[а-яё]/i.test(x)&&!/[a-z]{3}/i.test(x));
    out.more=[...new Set(c)].filter(x=>!inG.has(norm(x))).slice(0,5);
  }
  const first=out.groups.length?out.groups[0].words.slice(0,2):out.more.slice(0,1);
  out.tr=needTr===false?'':first.join(', ');
  return out;
}
const trList=s=>String(s||'').split(/\s*[,;]\s*/).map(x=>x.trim()).filter(Boolean);
function trVariants(r){
  const el=$('#trv');if(!el)return;
  const cur=new Set(trList(($('#w-tr')||{}).value).map(norm));
  const chip=w=>`<button type="button" class="chip" data-a="trpick" data-t="${esc(w)}" aria-pressed="${cur.has(norm(w))}">${esc(w)}</button>`;
  const gs=r.groups.slice(0,8).map(g=>`<div class="trg">${g.gloss?`<small>${esc(g.gloss)}</small>`:''}<div>${g.words.slice(0,8).map(chip).join('')}</div></div>`);
  if(r.more.length)gs.push(`<div class="trg"><small>${r.groups.length?'Ещё варианты (машинный перевод)':'Машинный перевод'}</small><div>${r.more.map(chip).join('')}</div></div>`);
  el.innerHTML=gs.length?`<div class="trv"><p>Нажми на подходящие переводы, они добавятся в поле. Серым подписано значение по-английски.</p>${gs.join('')}</div>`:'';
}
function trSync(){const cur=new Set(trList(($('#w-tr')||{}).value).map(norm));document.querySelectorAll('[data-a=trpick]').forEach(b=>b.setAttribute('aria-pressed',String(cur.has(norm(b.dataset.t)))))}
function trPick(w){const f=$('#w-tr');if(!f)return;let a=trList(f.value);const i=a.findIndex(x=>norm(x)===norm(w));if(i>=0)a.splice(i,1);else a.push(w);f.value=a.join(', ');trSync()}
async function aiWord(btn){
  const f=$('#fw'),term=f.querySelector('#w-term').value.trim();if(!term){f.querySelector('#w-term').focus();return toast('Сначала впиши слово')}
  if(!navigator.onLine)return toast('Нужен интернет, чтобы заглянуть в словарь');
  const set=(id,val)=>{const el=f.querySelector(id);if(el&&!el.value.trim()&&val)el.value=val};
  btn.disabled=true;btn.lastChild.textContent=' Ищу…';
  const r=await lookup(term,!f.querySelector('#w-tr').value.trim());
  btn.disabled=false;btn.lastChild.textContent=' Из словаря';
  if(!$('#fw'))return;
  if(r.type&&f.querySelector('#w-type').value==='word')f.querySelector('#w-type').value=r.type;
  set('#w-tr',r.tr);set('#w-ipa',r.ipa);set('#w-def',r.def);if(r.ex.length)set('#w-ex',r.ex.join('\n'));
  if(r.audio)f.dataset.audio=r.audio;
  trVariants(r);
  const any=r.groups.length||r.more.length||r.ipa||r.def;
  toast(!any?'В словаре такого не нашлось. Проверь написание или заполни вручную':r.groups.length>1||r.more.length?'Выбери подходящие переводы под полем «Перевод»':'Заполнено из словаря. Проверь перевод',4000);
}
let bulkRun=false;
async function aiBulk(){
  if(bulkRun)return;if(!navigator.onLine)return toast('Нужен интернет');
  const todo=all().filter(i=>i.kind==='word'&&(!i.ipa||!i.def||!(i.ex||[]).length||!i.tr));if(!todo.length)return;
  bulkRun=true;let done=0,got=0;
  for(const it0 of todo){
    toast(`Смотрю в словаре: ${done+1} из ${todo.length}…`,60000);
    const r=await lookup(it0.term,!it0.tr);const it=S.items.get(it0.id);done++;
    if(it){const n={...it};let ch=false;
      for(const k of ['tr','ipa','def','audio'])if(!n[k]&&r[k]){n[k]=r[k];ch=true}
      if(!(n.ex||[]).length&&r.ex&&r.ex.length){n.ex=r.ex;ch=true}
      if(ch){put(n);got++}}
    if(done%5===0&&S.view==='vocab')$('#vlist').innerHTML=vocabList();
    await sleep(350);
  }
  bulkRun=false;toast(`Готово: дополнено ${got} из ${todo.length}. Чего нет в словаре, допиши вручную`,4500);if(S.view==='vocab')render();
}
function download(name,text,type){try{const b=new Blob([text],{type});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}catch(e){copy(text)}}

/* ---------- import / export ---------- */
function splitCSV(line,d){const out=[];let cur='',q=false;for(let i=0;i<line.length;i++){const c=line[i];if(q){if(c==='"'){if(line[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}else if(c==='"')q=true;else if(c===d){out.push(cur);cur=''}else cur+=c}out.push(cur);return out.map(s=>s.trim())}
function parseText(txt,isFile){
  const ls=String(txt||'').split(/\r?\n/).filter(l=>l.trim());if(!ls.length)return[];
  let d=null;
  if(isFile){const f=ls[0];const c={'\t':f.split('\t').length,';':f.split(';').length,',':f.split(',').length};d=Object.keys(c).sort((a,b)=>c[b]-c[a])[0];if(c[d]<2)d=null}
  const rows=ls.map(l=>{
    if(d)return splitCSV(l,d);
    if(l.includes('\t'))return l.split('\t').map(s=>s.trim());
    const m=l.match(/^(.+?)\s+[—–-]\s+(.+)$/)||l.match(/^(.+?)\s*[;=:]\s*(.+)$/)||l.match(/^(.+?)\s*,\s*(.+)$/);
    return m?[m[1].trim(),m[2].trim()]:[l.trim()];
  });
  if(rows.length&&/^(term|word|слово|термин|english|английский)$/i.test(rows[0][0]||''))rows.shift();
  return rows.filter(r=>r[0]).map(r=>({term:r[0],tr:r[1]||'',ipa:r[2]||'',def:r[3]||'',ex:r[4]?r[4].split(/\s*\|\s*/).filter(Boolean):[]}));
}
let impRows=[],impCards=null;
/* Блок карточек от Claude: {"cards":[{слово…},{"kind":"gram",…}]} */
function parseCards(txt){
  const s=String(txt||'').trim();if(!/^[\[{]/.test(s))return null;
  let j;try{j=JSON.parse(s)}catch(e){return{err:1,words:[],rules:[]}}
  const arr=Array.isArray(j)?j:(j&&(j.cards||j.items));if(!Array.isArray(arr))return{err:1,words:[],rules:[]};
  const str=x=>typeof x==='string'?x.trim():'';const strs=x=>Array.isArray(x)?x.map(str).filter(Boolean):[];
  const words=[],rules=[];
  for(const c of arr){
    if(!c||typeof c!=='object')continue;
    if(c.kind==='gram'||(c.title&&Array.isArray(c.pats))){
      const pats=(Array.isArray(c.pats)?c.pats:[]).map(p=>({f:str(p&&p.f),m:str(p&&p.m),ex:strs(p&&p.ex),err:(Array.isArray(p&&p.err)?p.err:[]).map(x=>({w:str(x&&x.w),r:str(x&&x.r)})).filter(x=>x.w&&x.r)})).filter(p=>p.f);
      if(str(c.title))rules.push({kind:'gram',title:str(c.title),topic:str(c.topic),expl:str(c.expl),pats});
    }else if(str(c.term))words.push({kind:'word',term:str(c.term),type:TYPES[c.type]?c.type:'word',tr:str(c.tr),ipa:str(c.ipa),def:str(c.def),ex:strs(c.ex),topic:str(c.topic)});
  }
  return{words,rules};
}
function cardsPreview(c){
  impCards=c;impRows=[];
  const b=$('#impb'),el=$('#imp-prev');
  if(c.err){el.innerHTML='<p class="muted" style="font-size:14px;margin:0">Похоже на блок карточек, но он скопирован не полностью. Скопируй его ещё раз целиком, от первой до последней скобки.</p>';b.disabled=true;b.textContent='Добавить';return}
  const hw=new Set(all().filter(i=>i.kind==='word').map(i=>norm(i.term))),hg=new Set(all().filter(i=>i.kind==='gram').map(i=>norm(i.title)));
  const nw=c.words.filter(w=>!hw.has(norm(w.term))),ng=c.rules.filter(r=>!hg.has(norm(r.title)));
  const dup=c.words.length-nw.length+c.rules.length-ng.length,n=nw.length+ng.length;
  el.innerHTML=`<div class="prev">${nw.map(w=>`<div><b>${esc(w.term)}</b><span class="muted">${esc(w.tr)}</span></div>`).join('')}${ng.map(r=>`<div><b>${esc(r.title)}</b><span class="muted">правило, ${plural(r.pats.length,'формула','формулы','формул')}</span></div>`).join('')}</div><p class="muted" style="font-size:14px;margin:6px 0 0">Блок от Claude: ${plural(nw.length,'слово','слова','слов')}, ${plural(ng.length,'правило','правила','правил')}${dup?`. Уже есть и будут пропущены: ${dup}`:''}. Тема и тип берутся из карточек.</p>`;
  b.disabled=!n;b.textContent=n?'Добавить '+n:'Добавить';
}
function impInput(txt,isFile){const c=parseCards(txt);if(c)cardsPreview(c);else{impCards=null;impPreview(parseText(txt,isFile))}}
function fImport(){
  impCards=null;impRows=[];
  openModal(`<div class="form">${mhead('Импорт слов')}
  <label>Вставь список по одной записи на строку или блок карточек от Claude<textarea id="imp" rows="7" placeholder="reluctant — неохотный&#10;put off — откладывать&#10;break the ice — растопить лёд"></textarea><small>Подойдут разделители « — », « - », «;», «=», табуляция. Из Excel можно скопировать столбцы прямо сюда: слово, перевод, транскрипция, толкование, пример. В Quizlet: «Экспорт», между термином и определением «Табуляция», между карточками «Новая строка». Блок от Claude вставляй целиком, как скопировал.</small></label>
  <label>Или выбери файл (.csv, .txt или .json от Claude)<input type="file" id="impf" accept=".csv,.txt,.tsv,.json,text/csv,text/plain,application/json"></label>
  <div class="g2"><label>Тема или набор<input id="imp-topic" list="topics" value="${esc(S.lastTopic||'')}" placeholder="например, Unit 5"></label><label>Тип<select id="imp-type">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label></div>
  <div id="imp-prev"></div>
  <div class="foot"><button type="button" class="btn l" data-a="close">Отмена</button><button type="button" class="btn red" data-a="do-import" id="impb" disabled>Добавить</button></div></div>`);
  setTimeout(()=>{const t=$('#imp');if(t)t.focus()},30);
}
function impPreview(rows){
  impRows=rows;const ex=new Set(all().filter(i=>i.kind==='word').map(i=>norm(i.term)));
  const fresh=rows.filter(r=>!ex.has(norm(r.term))),dup=rows.length-fresh.length;
  $('#imp-prev').innerHTML=rows.length?`<div class="prev">${rows.slice(0,6).map(r=>`<div><b>${esc(r.term)}</b><span class="muted">${esc(r.tr)}</span></div>`).join('')}${rows.length>6?`<div class="muted">и ещё ${rows.length-6}</div>`:''}</div><p class="muted" style="font-size:14px;margin:6px 0 0">${plural(fresh.length,'новая запись','новые записи','новых записей')}${dup?`, ${dup} уже есть и будут пропущены`:''}</p>`:'';
  const b=$('#impb');b.disabled=!fresh.length;b.textContent=fresh.length?'Добавить '+fresh.length:'Добавить';
}
function doImport(){
  const ex=new Set(all().filter(i=>i.kind==='word').map(i=>norm(i.term)));
  const topic=$('#imp-topic').value.trim(),type=$('#imp-type').value;let n=0;const t0=Date.now();
  if(impCards&&!impCards.err){
    const hg=new Set(all().filter(i=>i.kind==='gram').map(i=>norm(i.title)));let k=0,nw=0,ng=0;
    impCards.words.forEach(w=>{if(ex.has(norm(w.term)))return;ex.add(norm(w.term));put({...w,id:uid(),created:t0-(k++),topic:w.topic||topic});nw++});
    impCards.rules.forEach(r=>{if(hg.has(norm(r.title)))return;hg.add(norm(r.title));put({...r,id:uid(),created:t0-(k++),topic:r.topic||topic});ng++});
    impCards=null;closeModal();toast('Добавлено: '+plural(nw,'слово','слова','слов')+', '+plural(ng,'правило','правила','правил'),4000);
    S.view=ng&&!nw?'gram':'vocab';S.f={q:'',type:'',topic:''};location.hash=S.view;render();return;
  }
  impRows.forEach((r,j)=>{if(ex.has(norm(r.term)))return;ex.add(norm(r.term));put({id:uid(),kind:'word',created:t0-j,type,topic,...r});n++});
  S.lastTopic=topic;closeModal();toast('Добавлено '+plural(n,'слово','слова','слов')+'. Транскрипцию и примеры можно дописать кнопкой «Дополнить из словаря»',4500);S.view='vocab';S.f={q:'',type:'',topic:''};location.hash='vocab';render();
}
function fBackup(){
  openModal(`<div class="form">${mhead('Экспорт и резервная копия')}
  <p style="margin:0">Таблица со словами для Excel или Google Таблиц: слово, перевод, транскрипция, толкование, примеры.</p>
  <div class="acts"><button class="btn" data-a="dl-csv">Скачать таблицу .csv</button><button class="btn" data-a="copy-tsv">Скопировать для вставки в таблицу</button></div>
  <p style="margin:8px 0 0">Полная резервная копия: все слова, правила и прогресс повторения.</p>
  <div class="acts"><button class="btn" data-a="dl-json">Скачать резервную копию</button><button class="btn" data-a="copy-json">Скопировать</button></div>
  <label>Восстановить из копии<input type="file" id="restf" accept=".json,application/json"><textarea id="rest" rows="3" placeholder="…или вставь сюда текст резервной копии"></textarea><small>Подходит и копия из версии внутри Claude. Записи с такими же номерами заменятся, остальные останутся.</small></label>
  <div class="foot"><button class="btn red" data-a="restore">Восстановить</button></div></div>`);
}
const csvCell=x=>{x=String(x||'');return /[;"\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x};
async function copy(text){
  try{await navigator.clipboard.writeText(text);toast('Скопировано')}
  catch(e){openModal(`<div class="form">${mhead('Скопируй вручную')}<textarea rows="10" readonly id="cpy">${esc(text)}</textarea><div class="foot"><button class="btn" data-a="close">Закрыть</button></div></div>`);setTimeout(()=>{const t=$('#cpy');if(t){t.focus();t.select()}},40)}
}
function sampleSet(){
  const T='Пример набора',t0=Date.now();let k=0;
  const W=[
   ['reluctant','word','неохотный, нежелающий','/rɪˈlʌktənt/','not willing to do something',['She was [reluctant] to leave the party early.','Many people are [reluctant] to change their habits.']],
   ['put off','phrasal','откладывать, переносить','/pʊt ˈɒf/','to delay doing something until later',["We've [put off] the trip until spring.","Don't [put off] your homework until Sunday."]],
   ['make a decision','collocation','принять решение','/meɪk ə dɪˈsɪʒn/','to decide something after thinking',['I need to [make a decision] by Friday.','It took him a week to [make a decision].']],
   ['break the ice','idiom','растопить лёд, начать разговор','/breɪk ði aɪs/','to make people feel more relaxed at the start',['He told a joke to [break the ice].','Games are a good way to [break the ice] at a party.']],
   ['thorough','word','тщательный, основательный','/ˈθʌrə/','careful and complete, paying attention to every detail',['The doctor gave me a [thorough] check-up.','We need a [thorough] review of the report.']],
   ['look forward to','phrasal','с нетерпением ждать','/lʊk ˈfɔːwəd tə/','to feel happy about something that is going to happen',["I'm [looking forward to] seeing you.",'She [looks forward to] the weekend all week.']],
   ['occasionally','word','время от времени, иногда','/əˈkeɪʒnəli/','sometimes, but not often',['We [occasionally] eat out on weekends.','He [occasionally] forgets his keys.']],
   ['take into account','collocation','учитывать, принимать во внимание','/teɪk ˈɪntə əˈkaʊnt/','to consider something when making a decision',["Please [take into account] that the shop closes at six.",'You should [take into account] the cost of travel.']]
  ];
  W.forEach(([term,type,tr,ipa,def,ex])=>put({id:uid(),kind:'word',created:t0-(k++),term,type,tr,ipa,def,ex,topic:T}));
  const G=[
   {title:'Used to / be used to / get used to',expl:'Used to + глагол описывает прошлые привычки, которых сейчас нет. Be used to + -ing значит «привык», а get used to + -ing значит «привыкаю, привыкну».',pats:[
     {f:'used to + V',m:'раньше (а теперь нет)',ex:['I [used to play] tennis every weekend.',"She [didn't use to like] coffee."],err:[{w:'I used to playing tennis every weekend.',r:'I used to play tennis every weekend.'},{w:"She didn't used to like coffee.",r:"She didn't use to like coffee."}]},
     {f:'be used to + V-ing',m:'привык к чему-то',ex:["I'm [used to getting up] early.","He [isn't used to driving] on the left."],err:[{w:"I'm used to get up early.",r:"I'm used to getting up early."}]},
     {f:'get used to + V-ing',m:'привыкать',ex:["You'll soon [get used to living] here.",'It took me a month to [get used to working] from home.'],err:[{w:"You'll soon get used to live here.",r:"You'll soon get used to living here."}]}]},
   {title:"It's high time",expl:"После It's (high) time + подлежащее ставится Past Simple, хотя речь о настоящем. Значение: давно пора что-то сделать.",pats:[
     {f:"It's (high) time + subject + Past Simple",m:'давно пора',ex:["It's high time we [went] home.","It's time you [started] revising."],err:[{w:"It's high time we go home.",r:"It's high time we went home."}]},
     {f:"It's time + to + V",m:'пора (без упрёка)',ex:["It's time [to leave]."],err:[{w:"It's time leave.",r:"It's time to leave."}]}]},
   {title:'I wish',expl:'I wish + Past Simple выражает сожаление о настоящем. I wish + Past Perfect выражает сожаление о прошлом.',pats:[
     {f:'I wish + Past Simple',m:'жаль, что сейчас не так',ex:['I wish I [had] more free time.','I wish I [knew] the answer.'],err:[{w:'I wish I have more free time.',r:'I wish I had more free time.'}]},
     {f:'I wish + Past Perfect',m:'жаль, что тогда так вышло',ex:['I wish I [had studied] harder at school.','She wishes she [had taken] the job.'],err:[{w:'I wish I studied harder last year.',r:'I wish I had studied harder last year.'}]}]}
  ];
  G.forEach(g=>put({id:uid(),kind:'gram',created:t0-(k++),topic:T,...g}));
  toast('Пример набора добавлен');render();
}

/* ---------- events ---------- */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-a],[data-v]');
  if(e.target===ov){closeModal();return}
  if(!b)return;
  if(b.dataset.v&&!b.dataset.a){S.ses=null;S.view=b.dataset.v;location.hash=S.view;render();window.scrollTo(0,0);return}
  const a=b.dataset.a,id=b.dataset.id,s=S.ses;
  switch(a){
  case'close':closeModal();break;
  case'add-menu':openModal(`<div>${mhead('Добавить')}<div class="modes"><button class="mode" data-a="add-word"><span class="mp"><i>put off</i></span><b>Слово или выражение</b><small>Слово, фразовый глагол, сочетание или идиома</small></button><button class="mode" data-a="add-gram"><span class="mp"><i class="b">be used to + V-ing</i></span><b>Правило грамматики</b><small>Одна или несколько формул с примерами</small></button><button class="mode" data-a="import"><span class="mp"><i class="o">word — слово</i></span><b>Импорт списка</b><small>Сразу много слов: текстом, из Excel или Quizlet</small></button></div></div>`);break;
  case'add-word':fWord();break;
  case'add-gram':fGram();break;
  case'import':fImport();break;
  case'backup':fBackup();break;
  case'sample-set':sampleSet();break;
  case'open':openItem(id);break;
  case'edit':{const it=S.items.get(id);if(it)it.kind==='gram'?fGram(it):fWord(it);break}
  case'del':if(b.dataset.sure){const it=S.items.get(id);del(id);closeModal();toast('Удалено: '+(it?it.term||it.title:''));render()}else{b.dataset.sure=1;b.textContent='Точно удалить?';b.classList.add('red');b.classList.remove('danger')}break;
  case'drill':closeModal();start('mix','all','',[id,id,id]);break;
  case'speak':speak(b.dataset.t);break;
  case'save-word':saveWord(!!b.dataset.more);break;
  case'add-pat':{const d=readGram();d.pats.push({});fGram(d);setTimeout(()=>{const p=[...modal.querySelectorAll('.p-f')].pop();if(p){p.focus();p.scrollIntoView({block:'center'})}},40);break}
  case'rm-pat':{const d=readGram();d.pats.splice(+b.dataset.i,1);if(!d.pats.length)d.pats=[{}];fGram(d);break}
  case'ai-word':aiWord(b);break;
  case'trpick':trPick(b.dataset.t);break;
    case'ai-bulk':aiBulk();break;
  case'do-import':doImport();break;
  case'copy-tsv':copy(['term\ttranslation\ttranscription\tdefinition\texamples',...all().filter(i=>i.kind==='word').map(i=>[i.term,i.tr,i.ipa,i.def,(i.ex||[]).map(plain).join(' | ')].map(x=>String(x||'').replace(/[\t\n]/g,' ')).join('\t'))].join('\n'));break;
  case'dl-csv':download('kartoteka-slova.csv','\ufeff'+[['term','translation','transcription','definition','examples'],...all().filter(i=>i.kind==='word').map(i=>[i.term,i.tr,i.ipa,i.def,(i.ex||[]).map(plain).join(' | ')])].map(r=>r.map(csvCell).join(';')).join('\r\n'),'text/csv;charset=utf-8');break;
  case'dl-json':download('kartoteka-'+dkey(Date.now())+'.json',JSON.stringify({app:'kartoteka',v:1,items:all(),meta:S.meta},null,1),'application/json');break;
  case'account':fAccount();break;
  case'google':case'signin':case'signup':case'reset':case'signout':authDo(a);break;
  case'install':if(installEv){installEv.prompt();installEv.userChoice.finally(()=>{installEv=null;closeModal()})}break;
  case'copy-json':copy(JSON.stringify({app:'kartoteka',v:1,items:all(),meta:S.meta}));break;
  case'restore':{try{const j=JSON.parse($('#rest').value);const arr=Array.isArray(j)?j:j.items;if(!Array.isArray(arr))throw 0;let n=0;arr.forEach(it=>{if(it&&it.id&&(it.kind==='word'||it.kind==='gram')){put({...it});n++}});if(j.meta&&j.meta.days){for(const [k,v] of Object.entries(j.meta.days))S.meta.days[k]=Math.max(v,S.meta.days[k]||0);persist(S.meta)}closeModal();toast('Восстановлено '+plural(n,'запись','записи','записей'));render()}catch(err){toast('Не похоже на резервную копию')}break}
  case'more':S.limit+=200;$('#vlist').innerHTML=vocabList();break;
  case'ftype':S.f.type=b.dataset.k;S.limit=120;render();break;
  case'tsrc':S.tsrc=b.dataset.k;render();break;
  case'start':start(b.dataset.m,b.dataset.s||S.tsrc,b.dataset.s?'':S.ttopic);break;
  case'quit':S.ses=null;S.view='train';location.hash='train';render();break;
  case'again':{const o=s;start(o.m,o.src,o.topic);break}
  case'redo':{const ids=[...new Set(s.res.filter(r=>!r.ok).map(r=>r.id))];start(s.m==='match'&&ids.length<3?'mix':s.m,'all','',ids);break}
  case'next':next();break;
  case'flip':s.st.flip=1;renderSes();break;
  case'grade':{const it=curIt(),g=+b.dataset.g;grade(it,g);it.st=it.st||{r:0,w:0};g?it.st.r++:it.st.w++;it.st.lw=g===0;put(it);bumpDay();s.res.push({id:it.id,ok:g>0});next();break}
  case'tile':{const i=+b.dataset.i,x=s.st.tiles[i];if(x&&!x.u)letter(x.c,i);break}
  case'giveup':{const t=cur();if(t.t==='letters'){s.st.pos=curIt().term.length;s.st.miss=Math.max(1,s.st.miss)}if(t.t==='gap')s.st.val='';finish(false);break}
  case'hint':{s.st.val=($('#ans')||{}).value||'';s.st.hint=(s.st.hint||0)+1;renderSes();break}
  case'check':check();break;
  case'opt':{const ok=id===cur().id;s.st.pick=id;finish(ok);break}
  case'verdict':{const t=cur();finish(b.dataset.v===t.show);break}
  case'opick':{const o=s.st.pool.splice(+b.dataset.j,1)[0];s.st.line.push(o);if(!s.st.pool.length)check();else renderSes();break}
  case'oback':{const o=s.st.line.splice(+b.dataset.j,1)[0];s.st.pool.push(o);renderSes();break}
  case'oclear':s.st.pool.push(...s.st.line);s.st.line=[];renderSes();break;
  case'ml':matchPick('l',id);break;
  case'mr':matchPick('r',id);break;
  }
});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='fw')saveWord(false);if(e.target.id==='fg')saveGram()});
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.id==='q'){S.f.q=t.value;S.limit=120;$('#vlist').innerHTML=vocabList()}
  else if(t.id==='gq'){S.gq=t.value;const p=t.selectionStart;render();const n=$('#gq');if(n){n.focus();n.setSelectionRange(p,p)}}
  else if(t.id==='imp')impInput(t.value,false);
  else if(t.id==='w-tr')trSync();
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='ftopic'){S.f.topic=t.value;render()}
  else if(t.id==='ttopic'){S.ttopic=t.value;render()}
  else if(t.id==='auto'){S.auto=t.checked;try{localStorage.setItem(LS+'-auto',t.checked?'1':'0')}catch(err){}}
  else if(t.id==='restf'&&t.files&&t.files[0]){const r=new FileReader();r.onload=()=>{$('#rest').value=String(r.result||'')};r.readAsText(t.files[0])}
  else if(t.id==='impf'&&t.files&&t.files[0]){const r=new FileReader();r.onload=()=>{const txt=String(r.result||'');$('#imp').value=txt;impInput(txt,true)};r.readAsText(t.files[0])}
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!ov.hidden){closeModal();return}
  if(e.key==='Enter'&&(e.target.id==='pw'||e.target.id==='em')){e.preventDefault();authDo('signin');return}
  if(S.view!=='session'||!S.ses||S.ses.end||!ov.hidden)return;
  const t=cur(),st=S.ses.st;if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key==='Enter'){
    if(st.ans||(t.t==='match'&&st.done.length===st.L.length)){e.preventDefault();next();return}
    if(t.t==='spell'||t.t==='gap'){e.preventDefault();check();return}
    if(t.t==='card'&&!st.flip){e.preventDefault();st.flip=1;renderSes();return}
  }
  if(t.t==='card'&&st.flip&&/^[1-4]$/.test(e.key)){const b=document.querySelector(`[data-a=grade][data-g="${+e.key-1}"]`);if(b)b.click();return}
  if(t.t==='card'&&!st.flip&&e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();st.flip=1;renderSes();return}
  if(t.t==='letters'&&!st.ans&&e.key.length===1&&/[a-z]/i.test(e.key)){e.preventDefault();letter(e.key.toLowerCase(),null)}
});
const isField=el=>el&&(el.tagName==='TEXTAREA'||el.tagName==='SELECT'||(el.tagName==='INPUT'&&!['checkbox','radio','button','file','submit'].includes(el.type)));
let kbt;
document.addEventListener('focusin',e=>{if(isField(e.target)){clearTimeout(kbt);document.body.classList.add('kb')}});
document.addEventListener('focusout',()=>{clearTimeout(kbt);kbt=setTimeout(()=>{if(!isField(document.activeElement))document.body.classList.remove('kb')},120)});
if(window.visualViewport)visualViewport.addEventListener('resize',()=>{const open=window.innerHeight-visualViewport.height>140;if(open)document.body.classList.add('kb');else if(!isField(document.activeElement))document.body.classList.remove('kb')});
function route(){const h=location.hash.slice(1);if(['home','vocab','gram','train'].includes(h)&&S.view!=='session'){S.view=h;render()}}
window.addEventListener('hashchange',route);

/* ---------- boot ---------- */
loadLocal();
const h0=location.hash.slice(1);if(['vocab','gram','train'].includes(h0))S.view=h0;
render();
setTimeout(()=>{
  document.body.classList.add('ai');
  connect();
  if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
},0);