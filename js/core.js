// Картотека английского: данные, синхронизация, повторение, упражнения
"use strict";
const $=s=>document.querySelector(s);
const main=$('#main'),ov=$('#ov'),modal=$('#modal');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const DAY=864e5;
const today=()=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime()};
const dkey=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const norm=s=>String(s||'').toLowerCase().replace(/[’‘`]/g,"'").replace(/[.,!?;:"«»]/g,'').replace(/\s+/g,' ').trim();
const plain=e=>String(e||'').replace(/[\[\]]/g,'');
const plural=(n,a,b,c)=>{const m=n%10,h=n%100;return n+' '+(m===1&&h!==11?a:m>=2&&m<=4&&(h<12||h>14)?b:c)};
const lines=s=>String(s||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
const TYPES={word:'слово',phrasal:'фразовый глагол',collocation:'сочетание',idiom:'идиома'};
const TYPESP={word:'Слова',phrasal:'Фразовые',collocation:'Сочетания',idiom:'Идиомы'};
const IC={
 spk:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
 ai:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7"/></svg>',
 x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
};
const spk=(t,sm)=>`<button type="button" class="spk${sm?' sm':''}" data-a="speak" data-t="${esc(plain(t))}" aria-label="Произнести">${IC.spk}</button>`;

/* ---------- state & storage ---------- */
const S={items:new Map(),meta:{id:'meta',kind:'meta',days:{}},view:'home',f:{q:'',type:'',topic:''},gq:'',tsrc:'due',ttopic:'',sync:'wait',col:null,user:null,ses:null,lastTopic:'',auto:false,limit:120};
const LS='kartoteka-v1';
try{S.auto=localStorage.getItem(LS+'-auto')==='1'}catch(e){}
function loadLocal(){try{const j=JSON.parse(localStorage.getItem(LS)||'null');if(j){for(const it of j.items||[])if(it&&it.id)S.items.set(it.id,it);if(j.meta&&j.meta.days)S.meta=j.meta}}catch(e){}}
function saveLocal(){try{localStorage.setItem(LS,JSON.stringify({items:[...S.items.values()],meta:S.meta}))}catch(e){}}
function persist(obj){
  saveLocal();if(!S.col)return;
  const o=JSON.parse(JSON.stringify(obj));
  const p=o.__del?S.col.doc(o.id).delete():S.col.doc(o.id).set(o);
  p.then(()=>{if(S.sync==='err')setSync('cloud')}).catch(()=>setSync('err'));
}
function put(it){it.updated=Date.now();if(!S.col)it._unsynced=1;else delete it._unsynced;S.items.set(it.id,it);persist(it)}
function del(id){S.items.delete(id);saveLocal();if(S.col)persist({id,__del:1})}
let mtm;function bumpDay(){const k=dkey(Date.now());S.meta.days[k]=(S.meta.days[k]||0)+1;saveLocal();clearTimeout(mtm);mtm=setTimeout(()=>persist(S.meta),2500)}

function setSync(k){
  S.sync=k;const el=$('#sync');el.dataset.s=k;
  const t={cloud:'Синхронизировано',wait:'Подключение…',local:'Только на этом устройстве',out:'Войти',err:'Нет связи, сохраню позже'}[k];
  el.querySelector('span').textContent=t;el.title=t+'. Нажми, чтобы открыть настройки аккаунта';
  if(k!=='wait'&&S.view==='home'&&S.view!=='session')render();
}
const CFG=window.FIREBASE_CONFIG&&window.FIREBASE_CONFIG.apiKey?window.FIREBASE_CONFIG:null;
let firstServer=true;
function connect(){
  if(!CFG||!window.firebase){setSync('local');return}
  try{firebase.initializeApp(CFG);S.auth=firebase.auth();S.fs=firebase.firestore()}catch(e){console.warn(e);setSync('local');return}
  try{S.fs.enablePersistence({synchronizeTabs:true}).catch(()=>{})}catch(e){}
  S.auth.getRedirectResult().catch(e=>toast(authMsg(e),5000));
  const tm=setTimeout(()=>{if(S.sync==='wait')setSync('err')},12000);
  S.auth.onAuthStateChanged(u=>{
    clearTimeout(tm);
    if(S.unsub){S.unsub();S.unsub=null}
    S.user=u||null;S.col=null;firstServer=true;
    if(!ov.hidden&&modal.querySelector('#acct'))fAccount();
    if(!u){setSync('out');return}
    setSync('wait');
    S.col=S.fs.collection('users').doc(u.uid).collection('items');
    S.unsub=S.col.onSnapshot(snap=>applyRemote(snap),err=>{console.warn(err);setSync('err')});
  });
}
function applyRemote(snap){
  const cache=!!(snap.metadata&&snap.metadata.fromCache);
  const remote=new Map();let meta=null;
  snap.docs.forEach(d=>{const o=d.data()||{};const id=d.id||o.id;if(!id)return;if(id==='meta')meta={...o};else remote.set(id,{...o,id})});
  if(cache&&!remote.size&&!meta)return;
  if(!cache&&firstServer){
    firstServer=false;
    for(const it of S.items.values())if(it._unsynced&&!remote.has(it.id)){delete it._unsynced;remote.set(it.id,it);persist(it)}
    if(!meta&&Object.keys(S.meta.days||{}).length)setTimeout(()=>persist(S.meta),500);
  }
  if(meta){const d={...(meta.days||{})};for(const [k,v] of Object.entries(S.meta.days||{}))d[k]=Math.max(v,d[k]||0);S.meta={...meta,id:'meta',kind:'meta',days:d}}
  S.items=remote;saveLocal();
  if(!cache||!navigator.onLine)setSync(navigator.onLine?'cloud':'err');
  if(S.view!=='session')render();
}
function authMsg(e){const c=(e&&e.code)||'';return{
 'auth/invalid-email':'Неверный формат почты','auth/missing-password':'Введи пароль','auth/weak-password':'Пароль слишком короткий, нужно от 6 символов',
 'auth/email-already-in-use':'Такой аккаунт уже есть. Нажми «Войти»','auth/invalid-credential':'Неверная почта или пароль','auth/wrong-password':'Неверная почта или пароль','auth/user-not-found':'Аккаунт не найден. Нажми «Создать аккаунт»',
 'auth/too-many-requests':'Слишком много попыток, подожди немного','auth/network-request-failed':'Нет связи с интернетом','auth/popup-closed-by-user':'Окно входа закрыто',
 'auth/unauthorized-domain':'Этот адрес сайта не добавлен в Firebase: Authentication → Settings → Authorized domains','auth/operation-not-allowed':'Этот способ входа не включён в Firebase: Authentication → Sign-in method'}[c]||('Не получилось: '+(e&&e.message||c))}
let installEv=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEv=e});
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function fAccount(){
  const u=S.user;let body;
  if(!CFG)body=`<p>Синхронизация пока не настроена, поэтому записи хранятся только в этом браузере. Чтобы слова были общими на телефоне и компьютере, впиши настройки Firebase в файл <b>config.js</b>, как описано в инструкции README.</p><p class="muted">Пока можно переносить записи через «Экспорт и резервная копия».</p>`;
  else if(u)body=`<p>Ты вошёл как <b>${esc(u.email||u.displayName||'пользователь')}</b>. Записи синхронизируются между всеми устройствами, где ты вошёл в этот аккаунт.</p><div class="foot" style="justify-content:flex-start"><button class="btn" data-a="signout">Выйти из аккаунта</button></div>`;
  else body=`<p style="margin:0">Войди, чтобы записи сохранялись в облаке и были одинаковыми на телефоне и компьютере. Записи, которые ты уже добавил на этом устройстве, перенесутся в аккаунт.</p>
  <div><button class="btn red" data-a="google" style="width:100%">Войти через Google</button></div>
  <p class="muted" style="margin:0;text-align:center">или по почте</p>
  <label>Почта<input id="em" type="email" autocomplete="email" inputmode="email"></label>
  <label>Пароль<input id="pw" type="password" autocomplete="current-password" minlength="6"></label>
  <div class="foot"><button class="btn l" data-a="reset">Забыл пароль</button><button class="btn" data-a="signup">Создать аккаунт</button><button class="btn pri" data-a="signin">Войти</button></div>`;
  const inst=standalone()?'':`<div class="pt"><h3 style="font-size:18px;margin-bottom:6px">Установить как приложение</h3>${installEv?`<button class="btn" data-a="install">Установить на это устройство</button>`:`<p class="muted" style="margin:0;font-size:15px">На iPhone: в Safari нажми «Поделиться» → «На экран Домой». На Android: меню браузера ⋮ → «Добавить на главный экран» или «Установить приложение». На компьютере в Chrome или Edge: значок установки в адресной строке.</p>`}</div>`;
  openModal(`<div class="form det" id="acct">${mhead('Аккаунт и синхронизация')}${body}${inst}</div>`);
}
async function authDo(a){
  const em=($('#em')||{}).value,pw=($('#pw')||{}).value;
  try{
    if(a==='google'){const p=new firebase.auth.GoogleAuthProvider();try{await S.auth.signInWithPopup(p)}catch(e){if(['auth/popup-blocked','auth/operation-not-supported-in-this-environment','auth/cancelled-popup-request'].includes(e.code))await S.auth.signInWithRedirect(p);else throw e}}
    else if(a==='signin')await S.auth.signInWithEmailAndPassword((em||'').trim(),pw||'');
    else if(a==='signup')await S.auth.createUserWithEmailAndPassword((em||'').trim(),pw||'');
    else if(a==='reset'){if(!(em||'').trim())return toast('Впиши почту, и я пришлю ссылку для нового пароля');await S.auth.sendPasswordResetEmail(em.trim());return toast('Письмо для смены пароля отправлено',4000)}
    else if(a==='signout'){await S.auth.signOut();closeModal();return toast('Ты вышел из аккаунта')}
    closeModal();toast('Вход выполнен');
  }catch(e){toast(authMsg(e),5000)}
}

/* ---------- item helpers ---------- */
const all=()=>[...S.items.values()];
const isNew=it=>!it.srs;
const isDue=it=>!it.srs||it.srs.due<=Date.now();
const isHard=it=>!!(it.st&&it.st.lw)||((it.srs&&it.srs.lapses)||0)>=3;
const topics=()=>[...new Set(all().map(i=>i.topic).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
const wordsTr=()=>all().filter(i=>i.kind==='word'&&(i.tr||'').trim());
function termRe(t){const w=String(t||'').trim().split(/\s+/).filter(Boolean).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+"[\\w']*");if(!w.length)return /$^/;return new RegExp('\\b'+w.join("\\s+(?:[\\w']+\\s+)?"),'i')}
function exList(it){return it.kind==='gram'?(it.pats||[]).flatMap(p=>(p.ex||[]).map(e=>({e,f:p.f}))):(it.ex||[]).map(e=>({e}))}
function gapsOf(it){
  const out=[];
  for(const {e,f} of exList(it)){
    const m=e.match(/\[([^\]]+)\]/);
    if(m){out.push({sent:plain(e.slice(0,m.index))+'_____'+plain(e.slice(m.index+m[0].length)),ans:m[1],full:e,f});continue}
    if(it.kind==='word'){const mm=e.match(termRe(it.term));if(mm)out.push({sent:e.slice(0,mm.index)+'_____'+e.slice(mm.index+mm[0].length),ans:mm[0],full:e})}
  }
  return out;
}
const sentsOf=it=>exList(it).map(x=>plain(x.e).replace(/\s+/g,' ').trim()).filter(s=>{const n=s.split(' ').length;return n>=3&&n<=14});
const errsOf=it=>it.kind==='gram'?(it.pats||[]).flatMap(p=>(p.err||[]).filter(x=>x.w&&x.r).map(x=>({w:x.w,r:x.r,f:p.f}))):[];
function hl(e,term){
  e=String(e||'');
  if(/\[[^\]]+\]/.test(e))return e.split(/(\[[^\]]+\])/).map(p=>/^\[[^\]]*\]$/.test(p)?'<mark>'+esc(p.slice(1,-1))+'</mark>':esc(p)).join('');
  const mm=term?e.match(termRe(term)):null;
  return mm?esc(e.slice(0,mm.index))+'<mark>'+esc(mm[0])+'</mark>'+esc(e.slice(mm.index+mm[0].length)):esc(e);
}
function grade(it,g){
  const s=it.srs?{...it.srs}:{ease:2.5,int:0,reps:0,lapses:0,due:0};
  if(g===0){s.reps=0;s.int=0;s.lapses=(s.lapses||0)+1;s.ease=Math.max(1.3,s.ease-.2);s.due=Date.now()+10*6e4}
  else{
    s.reps++;
    if(s.reps===1)s.int=g===3?4:1;
    else if(s.reps===2)s.int=g===1?2:g===3?7:3;
    else s.int=Math.max(s.int+1,Math.round(s.int*s.ease*(g===1?.6:g===3?1.3:1)));
    s.ease=Math.max(1.3,s.ease+(g===1?-.15:g===3?.15:0));
    s.due=today()+s.int*DAY+3*36e5;
  }
  it.srs=s;
}
function ivl(it,g){const c={srs:it.srs?{...it.srs}:null};grade(c,g);if(g===0)return'10 мин';const n=c.srs.int;return n<31?n+' дн':n<365?Math.round(n/30)+' мес':Math.round(n/365*10)/10+' г'}
function record(it,ok){
  it.st=it.st||{r:0,w:0};ok?it.st.r++:it.st.w++;it.st.lw=!ok;
  if(!ok)grade(it,0);else if(isDue(it))grade(it,2);
  put(it);bumpDay();
}
function dueLabel(it){
  if(!it.srs)return'<span class="due">новое</span>';
  const d=it.srs.due-Date.now();if(d<=0)return'<span class="due">пора повторить</span>';
  const n=Math.ceil((it.srs.due-today())/DAY);return n<=1?'повтор завтра':'повтор через '+plural(n,'день','дня','дней');
}

/* ---------- speech ---------- */
let voice=null;
function pickVoice(){try{const v=speechSynthesis.getVoices();voice=v.find(x=>/en[-_]GB/i.test(x.lang)&&/google|natural|neural|premium|enhanced/i.test(x.name))||v.find(x=>/en[-_]GB/i.test(x.lang))||v.find(x=>/en[-_]US/i.test(x.lang))||v.find(x=>/^en/i.test(x.lang))||null}catch(e){}}
try{pickVoice();speechSynthesis.onvoiceschanged=pickVoice}catch(e){}
let au=null;
function speak(t){
  t=plain(t);if(!t)return;
  const it=all().find(i=>i.kind==='word'&&i.audio&&norm(i.term)===norm(t));
  if(it&&/^https:\/\//.test(it.audio)){try{if(au)au.pause();au=new Audio(it.audio);au.play().catch(()=>tts(t));return}catch(e){}}
  tts(t);
}
function tts(t){try{const u=new SpeechSynthesisUtterance(t);u.lang=voice?voice.lang:'en-GB';if(voice)u.voice=voice;u.rate=.95;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){toast('Этот браузер не умеет произносить текст')}}

/* ---------- toast & modal ---------- */
let tt;function toast(m,ms){const el=$('#toast');el.textContent=m;el.hidden=false;clearTimeout(tt);tt=setTimeout(()=>el.hidden=true,ms||2600)}
function openModal(h){modal.innerHTML=h;ov.hidden=false;document.body.style.overflow='hidden';const f=modal.querySelector('[autofocus]');if(f)setTimeout(()=>f.focus(),30)}
function closeModal(){ov.hidden=true;modal.innerHTML='';document.body.style.overflow=''}
const mhead=t=>`<div class="mh"><h2>${t}</h2><button type="button" class="x" data-a="close" aria-label="Закрыть">${IC.x}</button></div>`;

/* ---------- modes ---------- */
const MODES=[
 {k:'mix',n:'Смешанная',d:'Разные задания вперемешку по тем записям, что пора повторить',p:'<i>a</i><i class="b">___</i><i class="o">is it</i><i class="g">ok</i>'},
 {k:'cards',n:'Карточки',d:'Вспомни ответ и оцени себя. Трудное вернётся быстрее',p:'<i class="o">put off</i><i class="g">отложить</i>'},
 {k:'letters',n:'По буквам',d:'Собери слово из перемешанных букв, без единой ошибки',p:'<i>w</i><i>o</i><i>r</i><i>d</i>'},
 {k:'spell',n:'Написать слово',d:'Видишь перевод и пишешь слово целиком',p:'<span>отказ →</span><u></u>'},
 {k:'match',n:'Сопоставление',d:'Соедини пять слов с их переводами',p:'<i class="o">dog</i><span>—</span><i class="o">собака</i>'},
 {k:'choice',n:'Выбор перевода',d:'Один верный ответ из четырёх',p:'<i class="o">кот</i><i class="g">кошка</i><i class="o">мышь</i>'},
 {k:'gap',n:'Пропуски',d:'Впиши слово или конструкцию в предложение',p:'<span>It’s time we</span><u></u><span>home</span>'},
 {k:'order',n:'Собери фразу',d:'Расставь слова предложения по порядку',p:'<i class="o">used</i><i class="o">I’m</i><i class="o">to</i><i class="o">it</i>'},
 {k:'error',n:'Найди ошибку',d:'Верно или с ошибкой? Для правил грамматики',p:'<s>I’m used to get up</s>'}
];
const MNAME=Object.fromEntries(MODES.map(m=>[m.k,m.n]));
function canDo(m,it){
  const w=it.kind==='word';
  if(m==='cards')return true;
  if(m==='gap')return gapsOf(it).length>0;
  if(m==='order')return sentsOf(it).length>0;
  if(m==='error')return !w&&errsOf(it).length>0;
  if(!w)return false;
  if(m==='letters')return /[a-z]/i.test(it.term||'')&&(it.term||'').length<=26&&!!((it.tr||'').trim()||(it.def||'').trim());
  if(m==='spell')return !!((it.tr||'').trim()||(it.def||'').trim());
  if(m==='match')return !!(it.tr||'').trim()&&wordsTr().length>=3;
  if(m==='choice')return !!(it.tr||'').trim()&&wordsTr().length>=4;
  return false;
}
function mixModes(it){const ms=['letters','spell','choice','gap','order','error'].filter(m=>canDo(m,it));if(it.kind==='gram'||!ms.length)ms.push('cards');return ms}
function srcItems(src,topic,ids){
  let a=ids?ids.map(id=>S.items.get(id)).filter(Boolean):all();
  if(!ids){if(topic)a=a.filter(i=>i.topic===topic);if(src==='due')a=a.filter(isDue);else if(src==='hard')a=a.filter(isHard);else if(src==='new')a=a.filter(isNew)}
  return a;
}
function poolCount(m,src,topic){const a=srcItems(src,topic);return m==='mix'?a.filter(i=>mixModes(i).length).length:a.filter(i=>canDo(m,i)).length}
function mkTask(m,it){
  if(m==='cards')return{t:'card',id:it.id,dir:it.kind==='word'&&(it.tr||'').trim()&&Math.random()<.5?'ru':'en'};
  if(m==='gap')return{t:'gap',id:it.id,...pick(gapsOf(it))};
  if(m==='order')return{t:'order',id:it.id,sent:pick(sentsOf(it))};
  if(m==='error'){const e=pick(errsOf(it));return{t:'error',id:it.id,...e,show:Math.random()<.55?'w':'r'}}
  if(m==='choice')return{t:'choice',id:it.id,rev:Math.random()<.4};
  return{t:m,id:it.id};
}
const SIZE=12;
function start(m,src,topic,ids){
  let a=srcItems(src,topic,ids);let tasks=[];
  if(m==='match'){
    const ws=shuffle(a.filter(i=>canDo('match',i))).slice(0,15);
    if(ws.length<3&&!ids){const extra=shuffle(wordsTr().filter(i=>!ws.includes(i)));while(ws.length<3&&extra.length)ws.push(extra.pop())}
    if(ws.length>=3){const g=[];for(let i=0;i<ws.length;i+=5)g.push(ws.slice(i,i+5));if(g.length>1&&g[g.length-1].length<3){const l=g.pop();g[g.length-1].push(...l)}tasks=g.map(x=>({t:'match',ids:x.map(i=>i.id)}))}
  }else{
    let c=a.filter(i=>m==='mix'?mixModes(i).length:canDo(m,i));
    c=src==='due'&&!ids?c.sort((x,y)=>(x.srs?x.srs.due:9e15)-(y.srs?y.srs.due:9e15)):shuffle(c);
    tasks=shuffle(c.slice(0,SIZE)).map(it=>mkTask(m==='mix'?pick(mixModes(it)):m,it));
  }
  if(!tasks.length){toast(m==='match'||m==='choice'?'Нужно хотя бы 3–4 слова с переводом':m==='error'?'Добавь к правилам примеры ошибок':'Нет подходящих записей. Выбери «Все записи» или добавь примеры');return}
  S.ses={m,src,topic,tasks,i:0,res:[],st:{}};S.view='session';initTask();render();window.scrollTo(0,0);
}
const cur=()=>S.ses.tasks[S.ses.i];
const curIt=()=>S.items.get(cur().id);
function initTask(){
  const t=cur(),st={};S.ses.st=st;
  if(t.t==='letters'){const it=curIt();st.tiles=shuffle([...it.term].filter(c=>/[a-z]/i.test(c)).map(c=>({c:c.toLowerCase(),u:0})));st.pos=0;st.miss=0;skipFixed(it.term,st)}
  if(t.t==='order'){const w=t.sent.split(' ');let s=shuffle(w.map((x,i)=>({x,i})));if(w.length>1)for(let k=0;k<5&&s.every((o,j)=>o.x===w[j]);k++)s=shuffle(s);st.pool=s;st.line=[]}
  if(t.t==='choice'){const it=curIt();const others=shuffle(wordsTr().filter(i=>i.id!==it.id&&norm(i.tr)!==norm(it.tr)&&norm(i.term)!==norm(it.term))).slice(0,3);st.opts=shuffle([it,...others]).map(i=>i.id)}
  if(t.t==='match'){st.L=shuffle(t.ids);st.R=shuffle(t.ids);st.done=[];st.bad=[];st.sel=null}
}
function skipFixed(term,st){while(st.pos<term.length&&!/[a-z]/i.test(term[st.pos]))st.pos++}
function finish(ok,extra){
  const s=S.ses,t=cur();s.st.ans=1;s.st.ok=ok;Object.assign(s.st,extra||{});
  const it=curIt();if(it){record(it,ok);s.res.push({id:it.id,ok})}
  if(S.auto&&it&&it.kind==='word')speak(it.term);
  renderSes();
}
function next(){const s=S.ses;s.i++;if(s.i>=s.tasks.length){s.end=1}else initTask();renderSes();window.scrollTo(0,0)}

