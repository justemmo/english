// Картотека английского: экраны, тренировки, формы
"use strict";
/* ---------- views ---------- */
function render(){
  const v=S.view==='session'?'train':S.view;
  document.querySelectorAll('#tabs button,#btabs button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.v===v)));
  $('#topics').innerHTML=topics().map(t=>`<option value="${esc(t)}">`).join('');
  if(S.view==='session')return renderSes();
  main.innerHTML=S.view==='vocab'?vVocab():S.view==='gram'?vGram():S.view==='train'?vTrain():vHome();
}
const BOX=`<svg class="boxpic" viewBox="0 0 260 190" aria-hidden="true"><ellipse cx="130" cy="178" rx="104" ry="8" fill="#000" opacity=".16"/><g transform="rotate(-10 110 70)"><rect x="52" y="22" width="118" height="86" rx="6" fill="#ffcf3f"/><path d="M64 46h94M64 62h80M64 76h88" stroke="#e6ad12" stroke-width="3" stroke-linecap="round"/></g><g transform="rotate(8 160 74)"><rect x="104" y="28" width="118" height="86" rx="6" fill="#3a6df0"/><path d="M118 52h88M118 66h70" stroke="#8eaaff" stroke-width="3" stroke-linecap="round"/></g><rect x="74" y="14" width="118" height="90" rx="6" fill="#fff"/><path d="M74 38h118" stroke="#e8472b" stroke-width="3"/><path d="M88 54h86M88 68h86M88 82h60" stroke="#cfdcf5" stroke-width="2"/><text x="88" y="32" font-family="Onest,sans-serif" font-weight="800" font-size="15" fill="#17171b">reluctant</text><rect x="36" y="98" width="188" height="74" rx="10" fill="#1b1b1f"/><path d="M36 108a10 10 0 0 1 10-10h168a10 10 0 0 1 10 10v6H36z" fill="#2c2c33"/><rect x="112" y="128" width="36" height="12" rx="6" fill="#fff" opacity=".85"/></svg>`;
function actGrid(){
  const W=15,t=today()+432e5,dow=(new Date(t).getDay()+6)%7,st=t-(dow+(W-1)*7)*DAY;let h='';
  for(let c=0;c<W;c++)for(let r=0;r<7;r++){const d=st+(c*7+r)*DAY;if(d>t){h+='<i class="f"></i>';continue}const n=S.meta.days[dkey(d)]||0;const l=n===0?'':n<10?'l1':n<25?'l2':'l3';h+=`<i class="${l}${dkey(d)===dkey(t)?' td':''}" title="${dkey(d)}: ${n}"></i>`}
  return h;
}
function streak(){let d=today()+432e5,n=0;if(!S.meta.days[dkey(d)])d-=DAY;while(S.meta.days[dkey(d)]){n++;d-=DAY}return n}
function modeTiles(src,topic){
  return MODES.map(m=>{const n=poolCount(m.k,src,topic);return`<button class="mode" data-a="start" data-m="${m.k}" ${n?'':'disabled'}><span class="mp">${m.p}</span><b>${m.n}</b><small>${m.d}</small><em>${n?plural(n,'запись','записи','записей'):'нет подходящих записей'}</em></button>`}).join('');
}
function vHome(){
  const a=all();
  if(!a.length&&S.sync==='wait')return`<section class="hero"><div class="hin"><div><h1>Открываю картотеку…</h1><p class="lead">Загружаю твои записи из облака.</p></div>${BOX}</div></section>`;
  if(!a.length)return`<section class="hero"><div class="hin"><div><h1>Картотека пока пуста</h1><p class="lead">Добавь первые слова и правила: по одному, списком или файлом из Excel и Quizlet. ${CFG&&!S.user?'Войди в аккаунт, чтобы записи были и на телефоне, и на компьютере.':''}</p><div class="acts"><button class="btn w" data-a="add-word">Добавить слово</button><button class="btn ghost" data-a="add-gram">Добавить правило</button><button class="btn ghost" data-a="import">Импорт списка</button>${CFG&&!S.user?'<button class="btn ghost" data-a="account">Войти</button>':''}</div><p class="small">Хочешь сначала посмотреть, как всё работает? <button class="link" data-a="sample-set">Загрузить пример набора</button>: 8 слов и 3 правила, их потом легко удалить.</p></div>${BOX}</div></section>`;
  const due=a.filter(isDue),hard=a.filter(isHard),nw=due.filter(isNew);
  const words=a.filter(i=>i.kind==='word').length,rules=a.length-words,learned=a.filter(i=>i.srs&&i.srs.int>=21).length;
  let r=0,w=0;a.forEach(i=>{r+=(i.st&&i.st.r)||0;w+=(i.st&&i.st.w)||0});
  const sk=streak();const src=due.length?'due':'all';
  return`<section class="hero"><div class="hin"><div><h1>Сегодня к повторению</h1><div class="big">${due.length}</div><p class="lead">${due.length?`Из них новых ${nw.length}, на повторение ${due.length-nw.length}.`:'Всё повторено. Можно потренироваться со всеми записями или добавить новые.'}${hard.length?` С ошибками: ${hard.length}.`:''}</p>
  <div class="acts">${due.length?`<button class="btn w" data-a="start" data-m="mix" data-s="due">Начать повторение</button>`:`<button class="btn w" data-a="start" data-m="mix" data-s="all">Тренироваться</button>`}${hard.length?`<button class="btn ghost" data-a="start" data-m="mix" data-s="hard">Мои ошибки</button>`:''}<button class="btn ghost" data-a="start" data-m="cards" data-s="${src}">Карточки</button></div></div>
  <div class="act"><h3>Занятия за 15 недель <span>${sk?'серия '+plural(sk,'день','дня','дней'):'начни серию сегодня'}</span></h3><div class="grid7">${actGrid()}</div></div></div></section>
  <div class="wrap"><div class="sec"><h2>Тренировки</h2><span class="muted">${src==='due'?'по записям, которые пора повторить':'по всем записям'}</span></div><div class="modes">${modeTiles(src,'').replace(/data-m="/g,`data-s="${src}" data-m="`)}</div>
  <div class="stats"><div class="stat"><b>${words}</b><span>слов и выражений</span></div><div class="stat"><b>${rules}</b><span>${plural(rules,'правило','правила','правил').replace(/^\d+ /,'')} грамматики</span></div><div class="stat"><b>${learned}</b><span>выучено надолго (повтор через 3+ недели)</span></div><div class="stat"><b>${r+w?Math.round(r*100/(r+w))+'%':'–'}</b><span>верных ответов</span></div></div>
  <div class="data"><p>${S.user?'Картотека хранится в облаке: открой этот сайт на телефоне или компьютере под тем же аккаунтом, и записи будут там.':CFG?'Сейчас записи хранятся только в этом браузере. Войди в аккаунт, чтобы они были и на телефоне, и на компьютере.':'Записи хранятся в этом браузере. Синхронизацию между устройствами можно включить через Firebase, см. инструкцию.'}</p><div class="acts">${CFG&&!S.user?'<button class="btn red" data-a="account">Войти</button>':''}<button class="btn" data-a="import">Импорт</button><button class="btn" data-a="backup">Экспорт и резервная копия</button></div></div></div>`;
}
function itemCard(it){
  if(it.kind==='gram')return`<button class="it g" data-a="open" data-id="${esc(it.id)}"><span class="tab">правило</span><span class="t">${esc(it.title)}</span><span class="fchips">${(it.pats||[]).map(p=>`<code>${esc(p.f)}</code>`).join('')}</span><span class="meta">${it.topic?`<span>${esc(it.topic)}</span>`:''}<span>${dueLabel(it)}</span>${isHard(it)?'<span class="hard">есть ошибки</span>':''}</span></button>`;
  return`<button class="it" data-a="open" data-id="${esc(it.id)}"><span class="tab">${TYPES[it.type]||'слово'}</span><span class="t">${esc(it.term)}${it.ipa?`<span class="ipa">${esc(it.ipa)}</span>`:''}</span><span class="tr">${esc(it.tr||it.def||'')}</span><span class="meta">${it.topic?`<span>${esc(it.topic)}</span>`:''}<span>${dueLabel(it)}</span>${isHard(it)?'<span class="hard">есть ошибки</span>':''}</span></button>`;
}
function vocabList(){
  const q=norm(S.f.q);let a=all().filter(i=>i.kind==='word');
  if(S.f.type==='hard')a=a.filter(isHard);else if(S.f.type)a=a.filter(i=>(i.type||'word')===S.f.type);
  if(S.f.topic)a=a.filter(i=>i.topic===S.f.topic);
  if(q)a=a.filter(i=>norm([i.term,i.tr,i.def,i.topic].join(' ')).includes(q));
  a.sort((x,y)=>(y.created||0)-(x.created||0));
  const tot=a.filter(i=>i.kind==='word').length;
  if(!a.length)return`<div class="empty">${all().some(i=>i.kind==='word')?'Ничего не нашлось. Попробуй другой запрос или фильтр.':'Здесь будут твои слова, фразовые глаголы, сочетания и идиомы.'}<div class="acts"><button class="btn red" data-a="add-word">Добавить слово</button><button class="btn" data-a="import">Импорт списка</button></div></div>`;
  return`<p class="muted" style="margin:0 0 4px">${plural(tot,'запись','записи','записей')}</p><div class="list">${a.slice(0,S.limit).map(itemCard).join('')}</div>${a.length>S.limit?`<div class="row"><button class="btn" data-a="more">Показать ещё ${a.length-S.limit}</button></div>`:''}`;
}
function vVocab(){
  const need=all().filter(i=>i.kind==='word'&&(!i.ipa||!i.def||!(i.ex||[]).length||!i.tr)).length;
  const tps=topics();
  return`<div class="wrap"><div class="sec"><h2>Лексика</h2><div class="acts"><button class="btn ai-only" data-a="ai-bulk" ${need?'':'disabled'} title="Найти в словаре транскрипцию, толкование и примеры, где их нет">${IC.ai} Дополнить из словаря ${need||''}</button><button class="btn" data-a="import">Импорт</button><button class="btn red" data-a="add-word">+ Слово</button></div></div>
  <div class="tools"><input class="search" id="q" type="search" placeholder="Поиск по слову, переводу, теме" value="${esc(S.f.q)}" autocomplete="off"><select class="sel" id="ftopic" aria-label="Тема"><option value="">Все темы</option>${tps.map(t=>`<option${S.f.topic===t?' selected':''}>${esc(t)}</option>`).join('')}</select></div>
  <div class="chips">${[['','Все'],...Object.entries(TYPESP),['hard','С ошибками']].map(([k,v])=>`<button class="chip" data-a="ftype" data-k="${k}" aria-pressed="${S.f.type===k}">${v}</button>`).join('')}</div>
  <div id="vlist">${vocabList()}</div></div>`;
}
function vGram(){
  const q=norm(S.gq);let a=all().filter(i=>i.kind==='gram');
  if(q)a=a.filter(i=>norm([i.title,i.topic,i.expl,...(i.pats||[]).map(p=>p.f+' '+p.m)].join(' ')).includes(q));
  a.sort((x,y)=>(y.created||0)-(x.created||0));
  const has=all().some(i=>i.kind==='gram');
  return`<div class="wrap"><div class="sec"><h2>Грамматика</h2><div class="acts"><button class="btn red" data-a="add-gram">+ Правило</button></div></div>
  <p class="muted" style="margin:-6px 0 16px;max-width:64ch">Правило объединяет одну или несколько формул. У каждой формулы есть значение, примеры и типичные ошибки, из них строятся упражнения.</p>
  ${has?`<div class="tools"><input class="search" id="gq" type="search" placeholder="Поиск по правилам и формулам" value="${esc(S.gq)}" autocomplete="off"></div>`:''}
  <div id="glist">${a.length?`<div class="list">${a.map(itemCard).join('')}</div>`:`<div class="empty">${has?'Ничего не нашлось.':'Добавь первое правило, например «Used to / be used to / get used to».'}<div class="acts"><button class="btn red" data-a="add-gram">Добавить правило</button></div></div>`}</div></div>`;
}
function vTrain(){
  const a=all(),tps=topics();
  const c={due:a.filter(isDue).length,hard:a.filter(isHard).length,new:a.filter(isNew).length,all:a.length};
  const src=[['due','Пора повторить'],['hard','Мои ошибки'],['new','Новые'],['all','Все записи']];
  return`<div class="wrap"><div class="sec"><h2>Тренировка</h2><label class="toggle"><input type="checkbox" id="auto" ${S.auto?'checked':''}> Озвучивать слово после ответа</label></div>
  <div class="tools"><div class="chips" style="margin:0">${src.map(([k,v])=>`<button class="chip" data-a="tsrc" data-k="${k}" aria-pressed="${S.tsrc===k}">${v} ${c[k]}</button>`).join('')}</div>${tps.length?`<select class="sel" id="ttopic" aria-label="Тема"><option value="">Все темы</option>${tps.map(t=>`<option${S.ttopic===t?' selected':''}>${esc(t)}</option>`).join('')}</select>`:''}</div>
  <div class="modes">${modeTiles(S.tsrc,S.ttopic)}</div>
  ${a.length?'':'<p class="muted" style="margin-top:18px">Сначала добавь слова или правила, и упражнения станут доступны.</p>'}</div>`;
}

/* ---------- session ---------- */
function renderSes(){
  const s=S.ses;if(!s){S.view='train';return render()}
  if(s.end){
    const ok=s.res.filter(r=>r.ok).length,bad=s.res.filter(r=>!r.ok);
    const ids=[...new Set(bad.map(r=>r.id))];
    main.innerHTML=`<div class="ses"><div class="icard"><div class="kind"><span>${esc(MNAME[s.m])}: итог</span></div><div class="res"><div class="big">${ok} из ${s.res.length}</div><p class="muted">${!bad.length?'Без единой ошибки. Отлично!':ok/s.res.length>=.7?'Хороший результат. Ошибки вернутся на повторение скоро.':'Ошибки вернутся на повторение через 10 минут, так они запомнятся лучше.'}</p>
    ${ids.length?`<div class="mist">${ids.map(id=>{const it=S.items.get(id);return it?`<div>${it.kind==='gram'?`<b>${esc(it.title)}</b>`:`<b>${esc(it.term)}</b> <span class="muted">${esc(it.tr||'')}</span>`}</div>`:''}).join('')}</div>`:''}
    <div class="row">${ids.length?`<button class="btn red" data-a="redo" autofocus>Повторить ошибки</button>`:''}<button class="btn${ids.length?'':' red'}" data-a="again">Ещё раунд</button><button class="btn" data-a="quit">Готово</button></div></div></div></div>`;
    const f=main.querySelector('[autofocus]');if(f)f.focus();return;
  }
  const t=cur(),st=s.st,n=s.tasks.length;
  const it=t.t==='match'?null:curIt();
  if(t.t!=='match'&&!it){next();return}
  const g=it&&it.kind==='gram';
  const label={card:'Карточка',letters:'Собери слово по буквам',spell:'Напиши слово',choice:t.rev?'Выбери слово':'Выбери перевод',gap:'Заполни пропуск',order:'Собери предложение',error:'Есть ли ошибка?',match:'Соедини пары'}[t.t];
  main.innerHTML=`<div class="ses"><div class="sbar"><button class="x" data-a="quit" aria-label="Закончить">${IC.x}</button><div class="prog"><i style="width:${Math.round(s.i/n*100)}%"></i></div><span class="cnt">${s.i+1} / ${n}</span></div>
  <div class="icard${g?' gc':''}"><div class="kind"><span>${label}</span><span>${it&&it.topic?esc(it.topic):''}</span></div>${taskBody(t,st,it)}</div></div>`;
  afterSes();
}
function prompt4(it){return`<div class="w" style="font-size:clamp(24px,4.6vw,36px)">${esc(it.tr||it.def)}</div>${it.tr&&it.def?`<div class="s">${esc(it.def)}</div>`:''}<div class="s">${TYPES[it.type]||'слово'}${it.term.trim().includes(' ')?', '+plural(it.term.trim().split(/\s+/).length,'слово','слова','слов'):''}</div>`}
function fbHTML(ok,txt){return`<div class="fb ${ok?'ok':'bad'}"><p><strong>${ok?'Верно!':'Не совсем.'}</strong> ${txt||''}</p><button class="btn pri" data-a="next" id="nextb">Дальше</button></div>`}
function taskBody(t,st,it){
  const T=it&&it.term;
  switch(t.t){
  case'card':{
    let front,back;
    if(it.kind==='gram'){front=`<div class="w">${esc(it.title)}</div><div class="s">Вспомни формулы и их значение</div>`;back=(it.pats||[]).map(p=>`<div class="gm"><b>${esc(p.f)}</b> <span class="muted">${esc(p.m||'')}</span>${p.ex&&p.ex[0]?`<div>${hl(p.ex[0])}</div>`:''}</div>`).join('')}
    else if(t.dir==='ru'){front=`<div class="w">${esc(it.tr)}</div><div class="s">${TYPES[it.type]||'слово'}</div>`;back=`<div><b style="font-size:22px">${esc(T)}</b> ${it.ipa?`<span class="ipa muted">${esc(it.ipa)}</span>`:''} ${spk(T,1)}</div>${it.def?`<div class="muted">${esc(it.def)}</div>`:''}${(it.ex||[]).slice(0,2).map(e=>`<div>${hl(e,T)}</div>`).join('')}`}
    else{front=`<div class="w">${esc(T)}</div>${it.ipa?`<div class="s ipa">${esc(it.ipa)}</div>`:''}<div>${spk(T)}</div>`;back=`<div style="font-size:20px;font-weight:600">${esc(it.tr||'')}</div>${it.def?`<div class="muted">${esc(it.def)}</div>`:''}${(it.ex||[]).slice(0,2).map(e=>`<div>${hl(e,T)}</div>`).join('')}`}
    return`<div class="q">${front}</div>${st.flip?`<div class="back">${back}</div><div class="grades">${[['Снова',0],['Трудно',1],['Хорошо',2],['Легко',3]].map(([l,gr])=>`<button class="g${gr}" data-a="grade" data-g="${gr}">${l}<small>${ivl(it,gr)}</small></button>`).join('')}</div>`:`<div class="row" style="margin-top:28px"><button class="btn pri" data-a="flip" id="flipb">Показать ответ</button></div>`}`;
  }
  case'letters':{
    const done=st.ans;let slots='';
    [...T].forEach((c,i)=>{if(c===' ')slots+='<span class="slot sp"></span>';else if(!/[a-z]/i.test(c))slots+=`<span class="slot fx">${esc(c)}</span>`;else slots+=`<span class="slot${i<st.pos?' f':''}${i===st.pos&&!done?' nx':''}">${i<st.pos||done?esc(c):''}</span>`});
    return`<div class="q">${prompt4(it)}</div><div class="slots${st.shake?' no':''}" id="slots">${slots}</div>${done?fbHTML(st.ok,(st.ok?'':`Ошибок: ${st.miss}. `)+`<b>${esc(T)}</b> ${it.ipa?`<span class="ipa">${esc(it.ipa)}</span>`:''} ${spk(T,1)}`):`<div class="tiles">${st.tiles.map((x,i)=>`<button class="tile${x.u?' u':''}${st.flash===i?' no':''}" data-a="tile" data-i="${i}">${esc(x.c)}</button>`).join('')}</div><div class="row"><span class="muted" style="align-self:center;font-size:14px">${st.miss?'Ошибок: '+st.miss:'Можно печатать с клавиатуры'}</span><button class="btn" data-a="giveup">Не знаю</button></div>`}`;
  }
  case'spell':{
    const done=st.ans;
    return`<div class="q">${prompt4(it)}${st.hint?`<div class="s">Начинается на «${esc(T.slice(0,st.hint))}»</div>`:''}<input class="inp${done?(st.ok?' ok':' no'):''}" id="ans" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" ${done?'disabled':''} value="${esc(st.val||'')}" aria-label="Ответ"></div>${done?fbHTML(st.ok,(st.ok?'':'Правильно: ')+`<b>${esc(T)}</b> ${it.ipa?`<span class="ipa">${esc(it.ipa)}</span>`:''} ${spk(T,1)}`):`<div class="row"><button class="btn" data-a="hint" ${st.hint>=T.length-1?'disabled':''}>Подсказка</button><button class="btn pri" data-a="check">Проверить</button></div>`}`;
  }
  case'choice':{
    const done=st.ans;
    return`<div class="q">${t.rev?`<div class="w" style="font-size:clamp(24px,4.6vw,36px)">${esc(it.tr)}</div><div class="s">${TYPES[it.type]||'слово'}</div>`:`<div class="w">${esc(T)}</div>${it.ipa?`<div class="s ipa">${esc(it.ipa)}</div>`:''}<div>${spk(T)}</div>`}</div>
    <div class="opts">${st.opts.map(id=>{const o=S.items.get(id);if(!o)return'';const cls=done?(id===it.id?' ok':id===st.pick?' bad':''):'';return`<button class="opt${cls}" data-a="opt" data-id="${esc(id)}" ${done?'disabled':''}>${esc(t.rev?o.term:o.tr)}</button>`}).join('')}</div>${done?fbHTML(st.ok,`<b>${esc(T)}</b>: ${esc(it.tr)}`):''}`;
  }
  case'gap':{
    const done=st.ans,parts=t.sent.split('_____');
    const hint=it.kind==='gram'?(t.f?'Формула: '+esc(t.f):''):esc(it.tr||it.def||'');
    return`<div class="q"><div class="sent">${esc(parts[0])}<input class="gapin${done?(st.ok?' ok':' no'):''}" id="ans" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" ${done?'disabled':''} value="${esc(st.val||'')}" aria-label="Пропуск" style="width:${Math.max(4,t.ans.length+2)}ch">${esc(parts.slice(1).join('_____'))}</div>${hint?`<div class="s">${hint}</div>`:''}</div>${done?fbHTML(st.ok,`${hl(t.full,T)} ${spk(t.full,1)}`):`<div class="row"><button class="btn" data-a="giveup">Не знаю</button><button class="btn pri" data-a="check">Проверить</button></div>`}`;
  }
  case'order':{
    const done=st.ans;
    return`<div class="q"><div class="s">${it.kind==='gram'?esc(it.title):esc(T)+(it.tr?': '+esc(it.tr):'')}</div></div><div class="oline${done?(st.ok?' okl':' nol'):''}">${st.line.map((o,j)=>`<button class="wtile" data-a="oback" data-j="${j}" ${done?'disabled':''}>${esc(o.x)}</button>`).join('')||'<span class="muted">Нажимай на слова по порядку</span>'}</div>${done?fbHTML(st.ok,(st.ok?'':'Правильно: ')+`${esc(t.sent)} ${spk(t.sent,1)}`):`<div class="tiles">${st.pool.map((o,j)=>`<button class="wtile" data-a="opick" data-j="${j}">${esc(o.x)}</button>`).join('')}</div><div class="row"><button class="btn" data-a="oclear" ${st.line.length?'':'disabled'}>Сбросить</button><button class="btn pri" data-a="check" ${st.pool.length?'disabled':''}>Проверить</button></div>`}`;
  }
  case'error':{
    const done=st.ans,s2=t.show==='w'?t.w:t.r;
    return`<div class="q"><div class="sent">${esc(s2)}</div><div class="s">${esc(it.title)}</div></div>${done?fbHTML(st.ok,`<span class="err">${t.show==='w'?`<s>${esc(t.w)}</s> → <b>${esc(t.r)}</b>`:'Предложение верное.'}</span>${t.f?` Формула: ${esc(t.f)}`:''}`):`<div class="opts"><button class="opt" data-a="verdict" data-v="r">Верно</button><button class="opt" data-a="verdict" data-v="w">Есть ошибка</button></div>`}`;
  }
  case'match':{
    const done=st.done.length===st.L.length;
    const L=st.L.map(id=>{const o=S.items.get(id);return o?`<button class="mt${st.done.includes(id)?' d':''}${st.sel===id?' sel':''}${st.fl===id?' no':''}" data-a="ml" data-id="${esc(id)}" ${st.done.includes(id)?'disabled':''}>${esc(o.term)}</button>`:''}).join('');
    const R=st.R.map(id=>{const o=S.items.get(id);return o?`<button class="mt${st.done.includes(id)?' d':''}${st.fr===id?' no':''}" data-a="mr" data-id="${esc(id)}" ${st.done.includes(id)?'disabled':''}>${esc(o.tr)}</button>`:''}).join('');
    return`<div class="match"><div>${L}</div><div>${R}</div></div>${done?fbHTML(!st.bad.length,st.bad.length?'Ошибки в парах: '+st.bad.map(id=>esc((S.items.get(id)||{}).term||'')).join(', '):'Все пары с первого раза.'):'<p class="muted" style="text-align:center;margin:16px 0 0;font-size:14px">Выбери слово слева, затем перевод справа</p>'}`;
  }}
  return'';
}
function afterSes(){
  const s=S.ses;if(!s||s.end)return;const st=s.st;
  if(st.ans||(cur().t==='match'&&st.done.length===st.L.length)){const b=$('#nextb');if(b)b.focus({preventScroll:true});return}
  const a=$('#ans');if(a&&matchMedia('(hover:hover)').matches)a.focus({preventScroll:true});
  const f=$('#flipb');if(f)f.focus({preventScroll:true});
  st.flash=null;st.shake=0;st.fl=null;st.fr=null;
}
function letter(ch,ti){
  const s=S.ses,st=s.st,T=curIt().term;if(st.ans)return;
  skipFixed(T,st);const need=T[st.pos].toLowerCase();
  if(ti==null){ti=st.tiles.findIndex(x=>!x.u&&x.c===ch)}
  if(ch===need&&ti>=0){st.tiles[ti].u=1;st.pos++;skipFixed(T,st);if(st.pos>=T.length)return finish(st.miss===0);renderSes()}
  else{st.miss++;if(ti!=null&&ti>=0)st.flash=ti;else st.shake=1;renderSes()}
}
function check(){
  const s=S.ses,t=cur(),st=s.st,it=curIt();if(st.ans)return;
  if(t.t==='spell'){const v=$('#ans').value;if(!v.trim())return;st.val=v;finish(norm(v)===norm(it.term))}
  else if(t.t==='gap'){const v=$('#ans').value;if(!v.trim())return;st.val=v;finish(norm(v)===norm(t.ans))}
  else if(t.t==='order'){if(st.pool.length)return;finish(norm(st.line.map(o=>o.x).join(' '))===norm(t.sent))}
}
function matchPick(side,id){
  const st=S.ses.st;
  if(side==='l'){st.sel=st.sel===id?null:id;return renderSes()}
  if(!st.sel){st.fr=id;return renderSes()}
  if(st.sel===id){st.done.push(id);st.sel=null;if(st.done.length===st.L.length){for(const x of st.L){const it=S.items.get(x);if(it){const ok=!st.bad.includes(x);record(it,ok);S.ses.res.push({id:x,ok})}}}}
  else{if(!st.bad.includes(st.sel))st.bad.push(st.sel);st.fl=st.sel;st.fr=id;st.sel=null}
  renderSes();
}

/* ---------- details & forms ---------- */
function openItem(id){
  const it=S.items.get(id);if(!it)return;
  const stat=it.st?`Ответов: верных ${it.st.r||0}, ошибок ${it.st.w||0}. `:'';
  const foot=`<div class="foot"><button class="btn danger l" data-a="del" data-id="${esc(id)}">Удалить</button><button class="btn" data-a="edit" data-id="${esc(id)}">Изменить</button><button class="btn red" data-a="drill" data-id="${esc(id)}">Потренировать</button></div>`;
  if(it.kind==='gram'){
    openModal(`<div class="det gm">${mhead(esc(it.title))}${it.topic?`<p class="muted" style="margin-top:-6px">${esc(it.topic)}</p>`:''}${it.expl?`<p>${esc(it.expl).replace(/\n/g,'<br>')}</p>`:''}
    ${(it.pats||[]).map(p=>`<div class="pt"><h3>${esc(p.f)}</h3>${p.m?`<p class="mn">${esc(p.m)}</p>`:''}${(p.ex||[]).length?`<ul>${p.ex.map(e=>`<li>${hl(e)} ${spk(e,1)}</li>`).join('')}</ul>`:''}${(p.err||[]).length?`<div class="lab">Типичные ошибки</div><ul class="err">${p.err.map(x=>`<li><s>${esc(x.w)}</s> → <b>${esc(x.r)}</b></li>`).join('')}</ul>`:''}</div>`).join('')}
    <p class="lab">${stat}${dueLabel(it)}</p>${foot}</div>`);return;
  }
  openModal(`<div class="det">${mhead('<span class="tw">'+esc(it.term)+' '+spk(it.term)+'</span>')}<div style="margin-top:-8px">${it.ipa?`<span class="ipa">${esc(it.ipa)}</span> · `:''}<span class="muted">${TYPES[it.type]||'слово'}${it.topic?', '+esc(it.topic):''}</span></div>
  ${it.tr?`<p class="trl">${esc(it.tr)}</p>`:''}${it.def?`<p class="def">${esc(it.def)}</p>`:''}
  ${(it.ex||[]).length?`<div class="lab">Примеры</div><ul>${it.ex.map(e=>`<li>${hl(e,it.term)} ${spk(e,1)}</li>`).join('')}</ul>`:''}
  <p class="lab">${stat}${dueLabel(it)}</p>${foot}</div>`);
}
function fWord(it){
  it=it||{type:'word',ex:[],topic:S.lastTopic};
  openModal(`<form class="form" id="fw" data-id="${esc(it.id||'')}">${mhead(it.id?'Изменить запись':'Новое слово или выражение')}
  <label>Слово или выражение<span class="inrow"><input id="w-term" required value="${esc(it.term||'')}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="например, put off" autofocus><button type="button" class="btn ai-only" data-a="ai-word">${IC.ai} Из словаря</button></span><small>Кнопка «Из словаря» подставит перевод, транскрипцию, толкование, примеры и запись произношения, если найдёт. Всё можно поправить.</small></label>
  <div class="g2"><label>Тип<select id="w-type">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}"${(it.type||'word')===k?' selected':''}>${v}</option>`).join('')}</select></label><label>Тема или набор<input id="w-topic" list="topics" value="${esc(it.topic||'')}" placeholder="например, Unit 5"></label></div>
  <label>Перевод<input id="w-tr" value="${esc(it.tr||'')}" placeholder="откладывать, переносить" autocomplete="off"><span id="trv"></span></label>
  <div class="g2"><label>Транскрипция<input id="w-ipa" class="ipa" value="${esc(it.ipa||'')}" placeholder="/pʊt ˈɒf/"></label><label>Толкование на английском<input id="w-def" value="${esc(it.def||'')}" placeholder="to delay doing something"></label></div>
  <label>Примеры, по одному на строку<textarea id="w-ex" rows="3" placeholder="We've put off the trip until spring.">${esc((it.ex||[]).join('\n'))}</textarea><small>Слово в примере найдётся само. Если оно стоит в другой форме, выдели его квадратными скобками: She [went] home.</small></label>
  <div class="foot"><button type="button" class="btn l" data-a="close">Отмена</button>${it.id?'':'<button type="button" class="btn" data-a="save-word" data-more="1">Сохранить и ещё</button>'}<button type="submit" class="btn red">Сохранить</button></div></form>`);
}
function saveWord(more){
  const f=$('#fw');if(!f)return;const v=id=>(f.querySelector(id).value||'').trim();
  const term=v('#w-term');if(!term){f.querySelector('#w-term').focus();return toast('Впиши слово')}
  const id=f.dataset.id;const old=id?S.items.get(id):null;
  if(!old&&all().some(i=>i.kind==='word'&&norm(i.term)===norm(term))&&!f.dataset.dup){f.dataset.dup=1;return toast('Такое слово уже есть. Нажми ещё раз, чтобы добавить всё равно',3500)}
  const it={...(old||{id:uid(),kind:'word',created:Date.now()}),term,type:v('#w-type'),tr:v('#w-tr'),ipa:v('#w-ipa'),def:v('#w-def'),ex:lines(f.querySelector('#w-ex').value),topic:v('#w-topic')};
  if(f.dataset.audio)it.audio=f.dataset.audio;if(old&&norm(old.term)!==norm(term)&&!f.dataset.audio)delete it.audio;
  S.lastTopic=it.topic;put(it);toast(old?'Сохранено':'Добавлено: '+term);
  if(more)fWord(null);else{closeModal();}
  if(S.view!=='session')render();
}
function patHTML(p,i){
  return`<div class="pat" data-i="${i}"><div class="ph"><span>Формула ${i+1}</span><button type="button" class="btn danger" data-a="rm-pat" data-i="${i}" style="min-height:36px">Убрать</button></div>
  <div class="g2"><label>Шаблон<input class="p-f" value="${esc(p.f||'')}" placeholder="be used to + V-ing"></label><label>Значение<input class="p-m" value="${esc(p.m||'')}" placeholder="привык к чему-то"></label></div>
  <label>Примеры, по одному на строку<textarea class="p-ex" rows="3" placeholder="I'm [used to getting up] early.">${esc((p.ex||[]).join('\n'))}</textarea><small>Часть по формуле выдели [квадратными скобками], она станет пропуском в упражнении.</small></label>
  <label>Типичные ошибки<textarea class="p-err" rows="2" placeholder="I'm used to get up early. => I'm used to getting up early.">${esc((p.err||[]).map(x=>x.w+' => '+x.r).join('\n'))}</textarea><small>Формат: неправильно => правильно</small></label></div>`;
}
function fGram(it){
  it=it||{pats:[{}],topic:S.lastTopic};
  openModal(`<form class="form" id="fg" data-id="${esc(it.id||'')}">${mhead(it.id?'Изменить правило':'Новое правило')}
  <label>Название правила<span><input id="g-title" required value="${esc(it.title||'')}" placeholder="Used to / be used to / get used to" autofocus></span></label>
  <label>Тема или набор<input id="g-topic" list="topics" value="${esc(it.topic||'')}" placeholder="например, Unit 5"></label>
  <label>Объяснение<textarea id="g-expl" rows="3" placeholder="Своими словами: когда и зачем используется">${esc(it.expl||'')}</textarea></label>
  <div id="pats" style="display:grid;gap:12px">${(it.pats&&it.pats.length?it.pats:[{}]).map(patHTML).join('')}</div>
  <div><button type="button" class="btn" data-a="add-pat">+ Ещё формула</button></div>
  <div class="foot"><button type="button" class="btn l" data-a="close">Отмена</button><button type="submit" class="btn red">Сохранить</button></div></form>`);
}
function readGram(){
  const f=$('#fg');const pats=[...f.querySelectorAll('.pat')].map(p=>({f:p.querySelector('.p-f').value.trim(),m:p.querySelector('.p-m').value.trim(),ex:lines(p.querySelector('.p-ex').value),err:lines(p.querySelector('.p-err').value).map(l=>{const k=l.split(/\s*(?:=>|→|->)\s*/);return{w:(k[0]||'').trim(),r:(k[1]||'').trim()}}).filter(x=>x.w&&x.r)}));
  return{id:f.dataset.id,title:f.querySelector('#g-title').value.trim(),topic:f.querySelector('#g-topic').value.trim(),expl:f.querySelector('#g-expl').value.trim(),pats};
}
function saveGram(){
  const d=readGram();if(!d.title){$('#g-title').focus();return toast('Впиши название правила')}
  d.pats=d.pats.filter(p=>p.f||p.ex.length||p.err.length);
  const old=d.id?S.items.get(d.id):null;
  const it={...(old||{id:uid(),kind:'gram',created:Date.now()}),title:d.title,topic:d.topic,expl:d.expl,pats:d.pats};
  S.lastTopic=it.topic;put(it);closeModal();toast(old?'Сохранено':'Правило добавлено');render();
}

