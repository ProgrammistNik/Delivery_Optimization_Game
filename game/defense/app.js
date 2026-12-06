import * as E from './engine.js?v=0.14.0';

const $ = selector => document.querySelector(selector);
const button = (action,text,extra='') => `<button data-action="${action}" ${extra}>${text}</button>`;
const fmt = value => Number(value).toFixed(1);
const TEAM = ['Альфа','Бета'];
const CELL = ['Север → Альфа','Север → Бета','Юг → Альфа','Юг → Бета'];
let state=E.create(),menu=true,tab='supply',selected=1,anchor=null,cells=[],quantity='',feedback='',lesson=0,risk=0,last=0,paint=0;
let save=null;
try{save=JSON.parse(localStorage.getItem('last-line-v14'));}catch{}

function persist(){
  try{save={...E.clone(state),ui:{tab,selected,anchor,cells:[...cells],quantity,lesson,risk}};localStorage.setItem('last-line-v14',JSON.stringify(save));}catch{}
}
function notice(text){feedback=text;$('#feedback').textContent=text;}
function resultFor(j,id,plan=E.evaluate(state)){
  const arrival=plan.journeys[j].arrivals.find(a=>a.id===id).time;
  return {arrival,deadline:state.config.deadlines[j][id],late:arrival>state.config.deadlines[j][id]+1e-8};
}

function board(){
  const s=state,planning=s.phase==='plan',plan=s.plan&&s.phase!=='plan'?s.plan:E.evaluate(s);
  const paths=s.routes.map((route,j)=>`<polyline class="route team-${j}" points="${[E.HOME[j],...route.map(id=>E.POINTS[j][id]),E.HOME[j]].map(p=>p.join(',')).join(' ')}"/>`).join('');
  const candidate=s.preview?`<polyline class="candidate" points="${[E.HOME[s.preview.j],...s.preview.routes[s.preview.j].map(id=>E.POINTS[s.preview.j][id]),E.HOME[s.preview.j]].map(p=>p.join(',')).join(' ')}"/>`:'';
  const posts=E.POINTS.flatMap((row,j)=>row.slice(0,s.config.count).map((p,id)=>{
    const key=`${j}:${id}`,outcome=s.resolved.find(e=>e.type==='attack'&&e.j===j&&e.id===id),charged=s.charged.includes(key),r=resultFor(j,id,plan);
    const status=outcome?(outcome.blocked?'Защищено':`Прорыв −${outcome.damage}`):charged?'Заряжено':planning?`Атака ${r.deadline} с`:`Удар через ${Math.max(0,Math.ceil(r.deadline-s.time))}`;
    return `<g data-action="map-stop" data-team="${j}" data-id="${id}" role="button" tabindex="${planning?0:-1}" aria-label="${TEAM[j]}: ${E.NAMES[j][id]}" class="post team-${j} ${outcome?(outcome.blocked?'safe':'hit'):charged?'safe':r.late?'danger':''}"><circle class="hit-area" cx="${p[0]}" cy="${p[1]}" r="34"/><circle cx="${p[0]}" cy="${p[1]}" r="24"/><path d="M${p[0]-11} ${p[1]+7}v-16h22v16z M${p[0]} ${p[1]-9}v-13"/><text x="${p[0]}" y="${p[1]+(j===0&&id===3?-46:43)}">${E.NAMES[j][id]}</text><text class="caption" x="${p[0]}" y="${p[1]+(j===0&&id===3?-28:62)}">${status}</text>${planning?`<text class="ordinal" x="${p[0]}" y="${p[1]+6}">${s.routes[j].indexOf(id)+1}</text>`:''}</g>`;
  })).join('');
  const drones=[0,1].map(j=>{const [x,y]=planning?E.HOME[j]:E.position(s,j);return `<g class="drone team-${j}" transform="translate(${x} ${y})"><path d="M-15 -12L15 12M-15 12L15 -12"/><circle cx="-17" cy="-13" r="7"/><circle cx="17" cy="-13" r="7"/><circle cx="-17" cy="13" r="7"/><circle cx="17" cy="13" r="7"/><rect x="-9" y="-9" width="18" height="18" rx="4"/><text y="-32">${TEAM[j]}</text></g>`;}).join('');
  const jams=plan.journeys.flatMap(r=>r.legs.filter(l=>l.jam>1).map(l=>`<path class="jammed" d="M${l.from.join(' ')}L${l.to.join(' ')}"/>`)).join('');
  const attacks=s.config.deadlines.flatMap((row,j)=>row.map((time,id)=>{
    if(planning||s.time<time-7||s.time>time+.7)return '';
    const p=E.POINTS[j][id],f=Math.min(1,Math.max(0,(s.time-time+7)/7)),x=980+(p[0]-980)*f,y=p[1]+Math.sin(f*Math.PI)*20;
    const stopped=s.resolved.find(e=>e.type==='attack'&&e.j===j&&e.id===id)?.blocked;
    return `<path class="attack ${stopped?'blocked':''}" d="M${x+16} ${y}h-26m10-8-10 8 10 8"/>${s.time>=time?`<circle class="impact ${stopped?'blocked':''}" cx="${p[0]}" cy="${p[1]}" r="${25+(s.time-time)*50}"/>`:''}`;
  })).join('');
  $('#map').innerHTML=`<defs><linearGradient id="terrain" x2="1" y2="1"><stop stop-color="#102b36"/><stop offset="1" stop-color="#27283e"/></linearGradient><pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="#7996a110"/></pattern></defs><rect width="1000" height="640" fill="url(#terrain)"/><rect width="1000" height="640" fill="url(#grid)"/><path class="river" d="M195 0L210 160 185 330 225 480 195 640"/><path class="road" d="M270 140L540 95 785 190 635 295 350 275M280 480L530 565 795 465 640 365 350 385"/><rect class="base" x="28" y="290" width="130" height="65" rx="8"/><text class="base-label" x="93" y="317">УБЕЖИЩЕ</text><text class="base-hp" x="93" y="340">${s.hp} / 100</text>${jams}${paths}${candidate}${posts}${drones}${attacks}<text class="map-key" x="510" y="34">${planning?'ПЛАНИРОВАНИЕ · ВРЕМЯ СТОИТ':s.phase!=='battle'?'ВОЛНА ЗАВЕРШЕНА':s.paused?'ВОЛНА НА ПАУЗЕ':`ВОЛНА В ДВИЖЕНИИ · ${fmt(s.time)} с`}</text>`;
}

function guide(){
  if(!state.training)return '';
  let title='',text='';
  if(!state.supplySent){
    const zero=state.x.flat().indexOf(0),route=[zero,zero^1,zero^3,zero^2];
    title=cells.length<4?'1. Освободи энергию для дронов':'1. Сохрани все заряды';
    text=cells.length===0?'Убежище защищают заряженные позиции. Подвоз сейчас слишком дорогой. Нажми пустую поставку Юг → Бета: откроем более дешёвый путь.':cells.length===1?'Юг уже отдал все заряды. Нажми Юг → Альфа со знаком минус: заберём столько же для нового пути.':cells.length<4?'Теперь компенсируй обмен. Чередуй склад и отряд, плюс и минус. У каждого получателя должно остаться по 7 зарядов.':`В поставках со знаком минус ${state.x.flat()[cells[1]]} и ${state.x.flat()[cells[3]]} зарядов. Введи меньшее число: один старый путь освободится. Это шаг транспортного симплекса.`;
    return `<section class="guide"><span>Учимся на настоящей волне</span><h2>${title}</h2><p>${text}</p>${button('hint','Показать следующий путь',`class="subtle" data-cell="${route[cells.length]??''}"`)}</section>`;
  }
  if(lesson<2){title='2. Успей зарядить оборону';text=lesson===0?'Подвоз сэкономил 36 энергии, но Бета теперь стартует в 11 с. Открой Маршруты. У Беты обменяй Завод и Порт, затем рассчитай шаг. Порт начнёт получать помощь раньше.':'Первый обмен помог, но Сад ещё под угрозой. У Беты обменяй Сад и Завод. Проверь времена доставки и атаки, затем рассчитай шаг.';}
  else if(risk===0){title='3. Что делает нагрев';text='Холодный поиск почти не принимает ухудшения. Выбери Альфу и обменяй Радар ↔ Мост. Он хуже: рассчитай его без нагрева. Текущий удачный путь сохранится.';}
  else if(risk===1){title='3. Допусти исследование';text='Ухудшение отклонено. Нажми Нагреть поиск и снова проверь Радар ↔ Мост у Альфы. Иногда худший шаг открывает путь к другому решению. Нагрев даёт шанс, а не бесплатное улучшение.';}
  else if(risk===2){title='3. Сохрани результат поиска';text='После шага температура снизилась. Лучший найденный план хранится отдельно от текущего. Нажми Вернуть лучший: на вылет отправим проверенный вариант.';}
  else {title='4. Проверь план в бою';text='В строках позиций видно, когда придёт заряд и когда ударит враг. Запусти волну: заряженная позиция отразит атаку, опоздавшая пропустит урон в убежище. В следующей волне решения будут самостоятельными.';}
  return `<section class="guide"><span>Обучение · ${risk===3?'последний шаг':'время стоит'}</span><h2>${title}</h2><p>${text}</p></section>`;
}

function supply(){
  const s=state,history=s.history.find(h=>h.method==='transport'),cycle=E.inspectCycle(s.x,cells);
  return `<h2>Заряды к стартовым площадкам</h2><p class="muted">Обменяй поставки, сохранив запасы и потребности. Экономия пойдёт на полёт.</p><div class="supply-grid"><span>Склад ↓<br>Дрон →</span><b>Альфа<small>нужно ${s.config.demand[0]}</small></b><b>Бета<small>нужно ${s.config.demand[1]}</small></b>${s.x.map((row,i)=>`<b>${i?'Юг':'Север'}<small>есть ${s.config.supply[i]}</small></b>${row.map((q,j)=>{const id=i*2+j,k=cells.indexOf(id);return button('cell',`<span>${k>=0?`${k+1}. ${k%2?'−':'+'}`:CELL[id]}</span><strong>${q}</strong><small>тариф ${s.config.cost[i][j]} · путь ${[[1,2],[8,11]][i][j]} с</small>`,`data-cell="${id}" class="shipment ${k>=0?(k%2?'minus':'plus'):''}" ${s.supplySent?'disabled':''} aria-label="${CELL[id]}, ${q} зарядов"`);}).join('')}`).join('')}</div>${s.supplySent?`<div class="outcome"><b>Подвоз ${history.before} → ${history.after} энергии</b><p>Старт Альфы: ${history.readyBefore[0]} → ${history.readyAfter[0]} с<br>Старт Беты: ${history.readyBefore[1]} → ${history.readyAfter[1]} с</p></div>${button('route','Теперь выбрать маршруты →','class="primary wide"')}`:`${cycle.complete?`<label for="quantity">Сколько переносим по каждому пути?</label><input id="quantity" type="number" min="1" step="1" inputmode="numeric" value="${quantity}" placeholder="Минимум из двух минусов">${button('supply-send','Подтвердить подвоз','class="primary wide"')}`:'<p class="micro">Пустой путь → минус → плюс → минус. По диагонали идти нельзя.</p>'}${cells.length?button('cycle-reset','Собрать заново','class="subtle"'):''}${button('route','Сравнить маршруты с этим подвозом','class="subtle wide"')}`}<details><summary>Почему баланс сохраняется?</summary><p>Один склад меняет получателя, другой компенсирует обмен. При +θ −θ +θ −θ суммы строк и столбцов сохраняются. θ - минимум из двух уменьшаемых объёмов.</p>${history?`<p>Изменение на единицу ${history.unitDelta}; общий расход изменился на ${history.change}. Нулевая поставка вошла в базис, одна прежняя освободилась.</p>`:''}<p>Это минимизация стоимости подвоза. Она не гарантирует лучший план всей обороны: поздняя готовность меняет условия маршрута.</p></details>`;
}

function routePanel(){
  const s=state,plan=E.evaluate(s),r=plan.journeys[selected];
  const lastResult=s.last?`<div class="outcome ${s.last.accepted?'':'rejected'}"><b>${s.last.accepted?'Шаг принят':'Шаг отклонён'}</b><p>${s.last.delta<=0?`Критерий улучшился на ${fmt(-s.last.delta)}.`:`Временное ухудшение ${fmt(s.last.delta)}. Шанс принятия ${(s.last.probability*100).toFixed(0)}%.`} ${s.last.accepted?'Маршрут обновлён.':'Маршрут сохранён.'}</p></div>`:'';
  return `<div class="team-tabs">${TEAM.map((t,j)=>button('team',`${t} · старт ${E.readiness(s.x)[j]} с`,`data-team="${j}" class="${selected===j?'selected':''}"`)).join('')}</div><h2>${s.preview?'Предложен новый порядок':anchor===null?'Выбери две остановки':'Теперь выбери вторую остановку'}</h2><p class="muted">Выбирай позиции на карте или в списке. Дрон посещает их по порядку и возвращается. Обмен двух остановок - шаг поиска.</p><ol class="stops">${s.routes[selected].map((id,i)=>{const q=resultFor(selected,id,plan);return `<li>${button('stop',`<span class="stop-number">${i+1}</span><span class="stop-copy"><b>${E.NAMES[selected][id]} · ${E.charges(s,selected,id)} зар.</b><small>Доставка ${fmt(q.arrival)} с · атака ${q.deadline} с</small><em>${q.late?`Опоздаем на ${fmt(q.arrival-q.deadline)} с · риск −${s.config.damage[selected][id]} HP`:`Успеваем · защитим от ${s.config.damage[selected][id]} урона`}</em></span>`,`data-id="${id}" class="stop ${q.late?'late':'ontime'} ${anchor===id?'chosen':''}" aria-label="${E.NAMES[selected][id]}, остановка ${i+1}" ${s.preview?'disabled':''}`)}</li>`;}).join('')}</ol>${s.preview?`<div class="candidate-copy"><b>${E.NAMES[s.preview.j][s.preview.a]} ↔ ${E.NAMES[s.preview.j][s.preview.b]}</b><p>${s.preview.routes[s.preview.j].map(id=>E.NAMES[s.preview.j][id]).join(' → ')}</p><small>Пунктир - предложение. Расчёт потратит 1 попытку и применит правило отжига.</small></div>${button('calculate','Рассчитать обмен','class="primary wide"')}${button('cancel','Отменить предложение','class="subtle wide"')}`:lastResult}<div class="search-tools"><span>Расчёты <b>${s.scans} / 12</b><br><small>T = ${fmt(Math.max(.1,s.temperature*.78**s.step))}</small></span>${button('heat',s.temperature>1?'Нагреть снова':'Нагреть поиск',`class="secondary" ${s.scans<=0?'disabled':''}`)}</div>${button('best','Вернуть лучший','class="subtle wide" '+(!s.best?'disabled':''))}<details><summary>Как работает имитация отжига?</summary><p>Критерий: энергия полёта + урон от опозданий + 0.12 × сумма (секунды опоздания × сила атаки). Меньше - лучше. Урон в бою зависит от того, успела ли защита, поэтому отдельно смотри сроки.</p><p>Улучшение принимается всегда. Ухудшение Δ принимается, если случайное u меньше exp(−Δ/T). Каждый расчёт охлаждает T на 22%. Нагрев не возвращает попытки. Лучший маршрут хранится отдельно.</p>${s.last?`<p class="formula">Δ=${fmt(s.last.delta)}, T=${fmt(s.last.temperature)}, P=${s.last.probability.toFixed(3)}, u=${s.last.u.toFixed(3)}.</p>`:''}<p>Оранжевые участки текущего пути расходуют в 1.8 раза больше энергии. Помехи включаются периодически; состояние определяется временем входа на участок. Более короткий путь не всегда дешевле. Нагрев полезен, если соседние обмены не улучшают план.</p></details><div class="micro">Оранжевая полоса на карте - участок с помехами.<br>Путь ${TEAM[selected]}: ${fmt(r.fuel)} энергии · возврат ${fmt(r.time)} с</div>`;
}

function panel(){
  const s=state,p=E.evaluate(s);
  $('#status').innerHTML=`<span>Волна ${s.wave+1} / 3</span><strong>${s.hp} <small>HP убежища</small></strong>${button('help','Как играть','class="subtle"')}${button('menu','Меню','class="subtle"')}`;
  if(menu){$('#panel').innerHTML='';return;}
  if(s.phase==='battle'){
    $('#panel').innerHTML=`<span class="eyebrow">План выполняется</span><h1>${s.config.name}</h1><p>Смотри, какие позиции получили заряд до удара. Дроны и защита работают сами.</p>${button('pause',s.paused?'Продолжить волну':'Пауза','class="primary wide"')}${button('speed',s.speed===1?'Ускорить ×3':'Обычная скорость','class="secondary wide"')}<div id="battle-log" aria-live="polite"></div><p class="micro">При уходе с вкладки время останавливается.</p>`;battleLog();return;
  }
  if(s.phase!=='plan'){$('#panel').innerHTML='';return;}
  $('#panel').classList.toggle('training',s.training);$('#panel').classList.toggle('ready',!s.training||risk===3);
  $('#panel').innerHTML=`${guide()}<div class="wave-heading"><span class="eyebrow">${s.training?'Учебная волна':`Волна ${s.wave+1} / 3`}</span><h1>${s.config.name}</h1><p>${s.wave===0?'Заряди позиции до атаки и сохрани убежище.':s.wave===1?'Враг бьёт по Порту уже на 9-й секунде. Тарифы и запасы изменились.':'Последний натиск. Защити десять позиций; короткий путь не всегда экономит энергию.'}</p></div><nav>${button('supply','1. Подвоз',`class="${tab==='supply'?'active':''}"`)}${button('route','2. Маршруты',`class="${tab==='route'?'active':''}"`)}</nav>${tab==='supply'?supply():routePanel()}<details><summary>Повторить подготовку</summary><p>План и 12 расчётов сбросятся. HP вернётся к началу этой волны.</p>${button('retry','Начать волну заново','class="secondary wide"')}</details><div class="launch"><div class="fuel ${p.remaining<0?'negative':''}"><b>${p.remaining<0?`Не хватает ${fmt(-p.remaining)}`:`Запас ${fmt(p.remaining)}`}</b><small>Подвоз ${E.shipmentCost(s.x,s.config.cost)} + полёт ${fmt(p.fuel)} / ${s.config.budget} энергии</small></div>${button('launch','3. Запустить волну →',`class="primary wide" ${p.remaining<-.001||s.preview||s.training&&risk<3?'disabled':''}`)}${p.remaining<0?'<p class="micro">Сэкономь на подвозе или маршруте. Невыполнимый полёт не запускается.</p>':''}</div>`;
  $('#feedback').textContent=feedback;
}
function battleLog(){
  const attacks=state.resolved.filter(e=>e.type==='attack');
  $('#battle-log').innerHTML=`<h2>${attacks.length} / ${state.config.count*2} атак</h2>${state.resolved.slice(-5).reverse().map(e=>`<p class="log ${e.type==='attack'&&!e.blocked?'bad':''}"><b>${fmt(e.time)} с · ${E.NAMES[e.j][e.id]}</b><br>${e.type==='delivery'?`Дрон доставил ${e.charges} зар.`:e.blocked?'Защита отбила атаку':`Заряд не успел. Убежище −${e.damage} HP`}</p>`).join('')}`;
}
function render(){panel();board();$('#feedback').textContent=feedback;}

function mainMenu(){
  feedback='';$('#feedback').textContent='';
  if(state.phase==='battle')state.paused=true;
  menu=true;
  $('#overlay').innerHTML=`<div class="menu-card"><span class="eyebrow">Точная доставка · игровой эпизод 0.14</span><h1>Последний<br>рубеж</h1><p>Удержи убежище в трёх волнах. Доставляй заряды к обороне раньше противника.</p>${button('learn','Начать с обучения','class="primary wide"')}${button('new','Играть самостоятельно','class="secondary wide"')}${save?button('continue','Продолжить сохранённую волну','class="subtle wide"'):''}<small>Сначала подвоз, затем маршруты, потом бой.<br>На подготовку нет таймера.</small></div>`;
  render();
}
function resetUi(){window.scrollTo({top:0});tab='supply';selected=1;anchor=null;cells=[];quantity='';feedback='';lesson=0;risk=0;$('#overlay').innerHTML='';$('#feedback').textContent='';}
function start(training){state=E.create(0,100,training);menu=false;resetUi();persist();render();}

function finish(){
  feedback='';$('#feedback').textContent='';
  const s=state,attacks=s.resolved.filter(e=>e.type==='attack'),missed=attacks.filter(e=>!e.blocked),won=s.phase==='won';
  persist();
  $('#overlay').innerHTML=`<div class="menu-card result-card"><span class="eyebrow">${s.training?'Учебная волна завершена':`Волна ${s.wave+1} завершена`}</span><h1>${s.phase==='lost'?'Оборона прорвана':won?'Убежище выстояло':'Волна отбита'}</h1><div class="result-hp">${s.hp}<small> HP осталось</small></div><p>${attacks.length-missed.length} атак отражено. ${missed.length?'Опоздания стоили '+(s.initialHp-s.hp)+' HP.':'Все заряды прибыли вовремя.'}</p>${missed.length?`<div class="missed">${missed.map(e=>{const r=resultFor(e.j,e.id,s.plan);return `<p><b>${E.NAMES[e.j][e.id]} · −${e.damage} HP</b><br>Атака ${e.time} с, доставка ${fmt(r.arrival)} с</p>`;}).join('')}</div>`:'<p>Порядок доставки обеспечил защиту до атак.</p>'}${s.training?'<p>Теперь попробуй без указаний: у следующей волны другие запасы, тарифы и ранний удар по Порту. Кнопка Как играть останется доступна.</p>':''}${s.phase==='result'?button('next',s.training?'Следующая волна: самостоятельно →':'Готовить следующую волну →','class="primary wide"'):''}${button('retry','Переиграть эту волну','class="secondary wide"')}${button('menu','В главное меню','class="subtle wide"')}</div>`;
  render();
}
function help(){
  if(state.phase==='battle'){state.paused=true;panel();board();}
  $('#help').innerHTML=`<h2>Удержи убежище в трёх волнах</h2><ol><li><b>Подвоз.</b>Склады отправляют заряды двум дронам. Выбери пустую поставку и замкни прямоугольник + − + −. Перенеси минимум из двух минусов. Так сохраняются запасы и потребности.</li><li><b>Маршрут.</b>Нажми две остановки одного дрона и Рассчитать обмен. Сравни доставку с атакой: позиция должна получить заряд вовремя.</li><li><b>Поиск.</b>Если улучшения закончились, нагрей поиск и исследуй другой порядок. Отжиг иногда принимает ухудшение. Лучший найденный путь можно вернуть.</li><li><b>Волна.</b>Когда хватает энергии, запускай. Заряженная позиция отражает атаку. При опоздании убежище теряет указанные HP. Потери переходят в следующую волну.</li></ol><p>Победа - сохранить хотя бы 1 HP после третьей волны. Поражение - 0 HP. Расчётов 12 на волну, нагрев их не пополняет. На подготовку нет таймера.</p><p>В каждой волне другие сроки атак и условия подвоза. Постарайся пройти все три без потерь, затем сравни результат с первой попыткой.</p>${button('close','Вернуться к игре','class="primary wide"')}`;
  $('#help').showModal();
}

document.addEventListener('click',event=>{
  const b=event.target.closest('[data-action]');if(!b||b.disabled)return;
  const a=b.dataset.action;
  if(a==='learn'){start(true);return;}if(a==='new'){start(false);return;}
  if(a==='menu'){mainMenu();return;}if(a==='help'){help();return;}if(a==='close'){$('#help').close();return;}
  if(a==='continue'&&save){
    state=E.clone(save);const ui=state.ui;delete state.ui;menu=false;resetUi();
    if(ui){tab=ui.tab;selected=ui.selected;anchor=ui.anchor;cells=ui.cells;quantity=ui.quantity;lesson=ui.lesson;risk=ui.risk;}
    else if(state.training){state=E.create(0,100,true);}else tab=state.supplySent?'route':'supply';
    if(['result','won','lost'].includes(state.phase))finish();else render();return;
  }
  if(menu)return;
  if(a==='retry'){const old=state;state=E.create(old.wave,old.initialHp,old.training);resetUi();persist();render();return;}
  if(a==='next'){const n=E.next(state);if(!n)return;state=n;resetUi();persist();render();return;}
  if(a==='pause'&&state.phase==='battle'){state.paused=!state.paused;panel();board();return;}
  if(a==='speed'&&state.phase==='battle'){state.speed=state.speed===1?3:1;panel();return;}
  if(state.phase!=='plan')return;
  feedback='';
  if(a==='supply'||a==='route'){tab=a;anchor=null;state.preview=null;}
  if(a==='cell'){
    const draft=[...cells,Number(b.dataset.cell)],check=E.inspectCycle(state.x,draft);
    if(!check.ok){notice(check.error);return;}cells=draft;quantity='';
  }
  if(a==='hint'){
    const id=Number(b.dataset.cell);
    if(cells.length<4){document.querySelector(`[data-action="cell"][data-cell="${id}"]`)?.focus();notice(`Следующий путь: ${CELL[id]}. Посмотри, чей запас или потребность он компенсирует.`);}else notice('Найди меньший объём в двух поставках с минусом.');return;
  }
  if(a==='cycle-reset'){cells=[];quantity='';}
  if(a==='supply-send'){
    const r=E.sendSupply(state,cells,Number(quantity));if(!r.ok){notice(r.error);return;}
    feedback=`Подвоз дешевле на ${-r.change}. Время старта изменилось - проверь маршруты.`;
  }
  if(a==='team'){selected=Number(b.dataset.team);anchor=null;state.preview=null;}
  if(a==='stop'||a==='map-stop'){
    if(state.scans<=0){notice('Расчёты закончились. Верни лучший план и запускай волну или открой Повторить подготовку.');return;}
    if(a==='map-stop'){tab='route';const j=Number(b.dataset.team);if(selected!==j){selected=j;anchor=null;}state.preview=null;}
    const id=Number(b.dataset.id);
    if(anchor===null)anchor=id;else if(anchor===id)anchor=null;else {E.propose(state,selected,anchor,id);anchor=null;}
  }
  if(a==='cancel'){state.preview=null;anchor=null;}
  if(a==='heat'){if(state.training&&risk!==1){notice('Сначала проверим холодный шаг. Блок обучения подсказывает следующий опыт.');return;}E.heat(state);feedback='Поиск нагрет до T = 18. Теперь ухудшение может быть принято. Попытки не восстановились.';}
  if(a==='calculate'){
    if(state.training){
      const p=state.preview,expected=lesson===0?[1,0,2]:lesson===1?[1,1,2]:[0,1,2];
      if(!state.supplySent||!p||p.j!==expected[0]||![p.a,p.b].includes(expected[1])||![p.a,p.b].includes(expected[2])){notice('В учебном примере попробуй пару, указанную в блоке обучения. Другие варианты доступны в самостоятельной волне.');return;}
      if(lesson>=2&&risk===0){state.temperature=.1;state.step=0;}
      if(lesson>=2&&risk===1&&state.temperature<1){notice('Сначала нажми Нагреть поиск. Сравним тот же обмен при высокой температуре.');return;}
    }
    const r=E.calculate(state);if(!r)return;
    if(state.training){
      if(lesson===0&&state.routes[1].join()=== '0,2,1')lesson=1;
      if(lesson===1&&state.routes[1].join()=== '0,1,2')lesson=2;
      if(lesson===2&&r.delta>0&&r.temperature<1&&!r.accepted&&risk===0)risk=1;
      else if(lesson===2&&r.temperature>1&&risk===1)risk=2;
    }
    feedback=r.accepted?'Обмен применён. Посмотри, какие позиции теперь успевают.':'Шаг отклонён по правилу отжига. Текущий маршрут сохранён.';
  }
  if(a==='best'){if(state.training&&risk!==2&&risk!==3){notice('Сначала заверши пример с нагревом.');return;}E.restore(state);if(state.training&&risk===2)risk=3;feedback='Возвращён лучший найденный план. Перед запуском проверь сроки.';}
  if(a==='launch'){
    if(state.training&&risk<3){notice('Закончи короткий пример отжига или начни самостоятельную игру из меню.');return;}
    persist();if(!E.launch(state)){notice('Сначала убери предложение и обеспечь энергию на весь рейс.');return;}
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)state.paused=true;
    $('#field').scrollIntoView({block:'start'});
  }else persist();
  render();
  if(state.training&&['cell','supply-send','calculate','best','route','supply'].includes(a)&&matchMedia('(max-width:720px)').matches)document.querySelector('.guide')?.scrollIntoView({block:'start'});
  if((a==='stop'||a==='map-stop')&&state.preview)document.querySelector('.candidate-copy')?.scrollIntoView({block:'center'});
  if(['supply-send','calculate','best','route','supply','team'].includes(a)){if(state.training&&a!=='team')$('#panel').scrollTop=0;else if(a==='route'||a==='supply')$('#panel').scrollTop=0;}
});

document.addEventListener('input',event=>{if(event.target.id==='quantity'){quantity=event.target.value;persist();}});
document.addEventListener('keydown',event=>{
  if((event.key==='Enter'||event.code==='Space')&&event.target.matches('[data-action="map-stop"]')){event.preventDefault();event.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}
  if(event.key==='Enter'&&event.target.id==='quantity'){$('[data-action="supply-send"]')?.click();}
  if(event.code==='Space'&&!menu&&!$('#help').open&&state.phase==='battle'&&!['BUTTON','INPUT','SUMMARY'].includes(event.target.tagName)){event.preventDefault();state.paused=!state.paused;panel();board();}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.phase==='battle'){state.paused=true;panel();board();}});
function frame(now){
  const dt=Math.min(.1,(now-last)/1000||0);last=now;
  if(!menu&&state.phase==='battle'&&!state.paused){
    const n=state.resolved.length;E.tick(state,dt*state.speed);
    if(now-paint>60){board();paint=now;}
    if(state.resolved.length!==n){battleLog();$('#status strong').innerHTML=`${state.hp} <small>HP убежища</small>`;}
    if(state.phase!=='battle')finish();
  }
  requestAnimationFrame(frame);
}
mainMenu();requestAnimationFrame(frame);
