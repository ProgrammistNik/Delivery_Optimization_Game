import {validateScene,demands,shipments,supplyRange,evaluate,initialRoutes,realizedScenario,clone} from './solver/model.js';
import {transport} from './solver/transport.js';
import {accept} from './solver/anneal.js';
import {solveScene} from './solver/solve.js';
const $=s=>document.querySelector(s), money=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:1});
const content=$('#content');
let scenes,tab='supply',supplyRound=0,supplyDone=false,question=0,answered=false,errors=0,mission='shift',routes,z,result=null;
let progress={supply:false,anneal:false};
try {const saved=JSON.parse(localStorage.getItem('delivery-v02'));if(saved&&typeof saved.supply==='boolean'&&typeof saved.anneal==='boolean')progress=saved;}catch{}
function save(){try{localStorage.setItem('delivery-v02',JSON.stringify(progress));}catch{}}
function feedback(text,good=false){const el=$('#feedback');el.textContent=text;el.className='feedback'+(good?' good':'');}
function metrics(entries){return '<div class="metricrow">'+entries.map(([name,value])=>'<div class="metric"><strong>'+money(value)+'</strong><span>'+name+'</span></div>').join('')+'</div>';}
function supplyTable(s,x,cycle=false){return '<div class="tablewrap"><table><thead><tr><th>Склад</th><th>Депо 1</th><th>Депо 2</th><th>Запас</th></tr></thead><tbody>'+x.map((r,i)=>'<tr><th>Склад '+(i+1)+'</th>'+r.map((v,j)=>'<td><strong>'+v+'</strong><small>'+s.cost[i][j]+' у. е. / ед.</small>'+(cycle?'<span class="cycle">'+(i===j?'+ θ':'− θ')+'</span>':'')+'</td>').join('')+'<td>'+s.supply[i]+'</td></tr>').join('')+'<tr><th>Спрос</th>'+demands(s).map(v=>'<td>'+v+'</td>').join('')+'<td></td></tr></tbody></table></div>';}
function setTab(next){tab=next;$('#notice').textContent='';document.querySelectorAll('[data-tab]').forEach(b=>{if(b.dataset.tab===tab)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});render();}
function render(){document.querySelectorAll('[data-tab]').forEach(b=>{const name=b.dataset.tab;b.textContent=({supply:'01 Поставки',anneal:'02 Отжиг',shift:'03 Твоя смена'})[name]+(progress[name]?' ✓':'');});if(tab==='supply')renderSupply();else if(tab==='anneal')renderAnneal();else renderShift();}
function renderSupply(){
 const s=clone(scenes.small);if(supplyRound)s.supply=[10,4];
 const start=shipments(s,supplyRange(s)[0]),opt=transport(s.supply,demands(s),s.cost,start),cost=opt.log[0].cost;
 const theta=opt.log[1].theta,delta=opt.log[1].delta;
 content.innerHTML='<div class="layout"><section class="panel"><p class="eyebrow">01 · Транспортный симплекс-метод</p><h2>'+(supplyRound?'Теперь без подсказки':'Тот же товар. Меньше затрат.')+'</h2><p>В каждый район нужно доставить 7 единиц. Переносим товар по циклу: прибавляем в диагональных клетках, вычитаем в остальных. Запасы и спрос сохраняются.</p>'+supplyTable(s,start,true)+metrics([['Стоимость поставок',cost],['Изменение за единицу',delta]])+'<label for="theta">Максимальный допустимый перенос θ</label><input id="theta" type="number" min="0" step="1" inputmode="numeric" placeholder="Объём товара"><label for="estimate">Стоимость поставок после переноса</label><input id="estimate" type="number" min="0" step="1" inputmode="numeric" placeholder="У. е."><div class="actions"><button class="primary" id="checkSupply">Проверить перенос</button></div><div id="feedback" class="feedback" role="status"></div><div id="nextSupply" class="actions"></div></section><aside class="panel dark"><p class="eyebrow">Задача диспетчера</p><h2>Ни одного лишнего рейса со склада</h2><p>В этой части считаем только цену товара с подвозом. Готовность депо и расходы районных машин появятся в общей смене.</p><p class="formula">Δ = 4 − 7 + 3 − 6 = −6</p><p>Каждая единица переноса экономит 6 у. е. Перенос останавливается, когда в одной из клеток со знаком минус не остаётся товара.</p>'+(supplyRound?'<p>Запас складов изменился. Самостоятельно найди ограничение и новую стоимость.</p>':'<p>Подсказка: из 7 и 6 единиц нельзя вычесть больше меньшего значения. Стоимость уменьшится на 6 × θ.</p>')+'<p>Для полной транспортной таблицы алгоритм ищет отрицательные оценки клеток. Здесь один независимый цикл, поэтому его можно разобрать вручную.</p></aside></div>';
 $('#checkSupply').onclick=()=>{
 const a=Number($('#theta').value),b=Number($('#estimate').value);
 if(!$('#theta').value||!$('#estimate').value||!Number.isInteger(a)){feedback('Введи целый объём переноса и стоимость.');return;}
 if(a!==theta){feedback(a>theta?'Такой перенос сделает одну из поставок отрицательной. Проверь клетки со знаком минус.':'Баланс сохранится, но перенос ещё можно увеличить и сэкономить больше.');return;}
 if(b!==opt.cost){feedback('Объём выбран верно. Новая стоимость равна исходной стоимости плюс Δ × θ.');return;}
 supplyDone=true;feedback('Верно. Поставки '+JSON.stringify(opt.x)+', стоимость '+opt.cost+' у. е. Балансы сохранены. Все оставшиеся оценки неотрицательны.',true);
 $('#checkSupply').disabled=true;
 if(supplyRound){progress.supply=true;save();}
 $('#nextSupply').innerHTML='<button class="primary" id="continueSupply">'+(supplyRound?'Перейти к отжигу':'Новый пример без подсказки')+'</button>';
 $('#continueSupply').onclick=()=>{if(supplyRound)setTab('anneal');else{supplyRound=1;supplyDone=false;renderSupply();}};
 };
}
function annealQuestions(){
 const s=scenes.small,x=shipments(s,7),a=evaluate(s,x,[[[1,2]],[[1,2]]]).total,b=evaluate(s,x,[[[2,1]],[[1,2]]]).total;
 return [{a,b,T:20,u:0.4},{a,b,T:2,u:0.4},{a:b,b:a,T:0.2,u:0.9},{a,b,T:5,u:0.75}];
}
function renderAnneal(){
 const q=annealQuestions()[question],delta=q.b-q.a;answered=false;
 content.innerHTML='<div class="layout"><section class="panel"><p class="eyebrow">02 · Имитация отжига · '+(question+1)+' / 4</p><h2>Иногда стоит рискнуть</h2><p>Меняем порядок двух адресов первого района. Поставки и дороги те же. Стоимость обоих маршрутов рассчитана по всем трём сценариям.</p>'+metrics([['Текущий маршрут',q.a],['Новый маршрут',q.b],['Изменение Δ',delta]])+'<p>Температура <b>'+q.T+'</b>. Случайное число <b>'+q.u+'</b>.</p><p class="question">Примет ли отжиг этот переход?</p><div class="actions"><button class="primary" id="accept">Принять</button><button id="reject">Отклонить</button></div><div id="feedback" class="feedback" role="status"></div><div id="nextAnneal" class="actions"></div></section><aside class="panel dark"><p class="eyebrow">Правило поиска</p><h2>Текущий и лучший</h2><p>Улучшение принимается всегда. Ухудшение допускается, если случайное число u меньше вероятности p.</p><p class="formula">p = exp(−Δ / T)</p><p>Высокая температура позволяет чаще выходить из неудачного участка поиска. По мере охлаждения ухудшения принимаются реже.</p><p>Лучший найденный план хранится отдельно. Даже после принятого ухудшения он не теряется.</p><p>Первый порядок: депо → 1 → 2 → депо.<br>Второй: депо → 2 → 1 → депо.</p><label for="calculator">Проверить вероятность при другой температуре</label><input id="calculator" type="number" min="0.1" step="0.1" value="'+q.T+'"><p id="probability"></p></aside></div>';
 const calc=()=>{const t=Number($('#calculator').value);$('#probability').textContent=t>0?'Вероятность для Δ = '+money(delta)+': '+money((delta<=0?1:Math.exp(-delta/t))*100)+' %':'Температура должна быть положительной.';};
 $('#calculator').oninput=calc;
 const answer=yes=>{
 if(answered)return;
 const correct=accept(delta,q.T,q.u);
 if(yes!==correct){errors++;feedback('Пока неверно. '+(delta<=0?'Улучшение принимается при любой положительной температуре.':'Здесь p = '+Math.exp(-delta/q.T).toFixed(3)+'. Сравни u = '+q.u+' с p.'));return;}
 answered=true;feedback('Верно. '+(delta<=0?'Это улучшение.':'p = '+Math.exp(-delta/q.T).toFixed(3)+', поэтому переход '+(correct?'принимается.':'отклоняется.'))+' Лучший результат сохраняется отдельно.',true);
 $('#accept').disabled=true;$('#reject').disabled=true;
 $('#nextAnneal').innerHTML='<button class="primary" id="continueAnneal">'+(question<3?'Следующая ситуация':'Перейти к своей смене')+'</button>';
 $('#continueAnneal').onclick=()=>{if(question<3){question++;renderAnneal();}else{progress.anneal=true;save();setTab('shift');}};
 };
 $('#accept').onclick=()=>answer(true);$('#reject').onclick=()=>answer(false);
}
function resetMission(){const s=scenes[mission];z=supplyRange(s)[mission==='readiness'?1:0];routes=s.depots.map(d=>[d.customers.map((_,i)=>i+1).reverse()]);result=null;}
function map(s,rs){
 const colors=['#8ce3d9','#ffb45f'];
 let svg='<svg class="map" viewBox="0 0 640 320" role="img" aria-label="Маршруты двух районов. Порядок адресов также указан ниже в списках."><rect width="640" height="320" fill="#102833"/><path d="M320 0 V320" stroke="#33515f" stroke-dasharray="5 7"/>';
 for(let j=0;j<2;j++){
 const points=s.depots[j].customers.length===3?[[50+j*320,236],[125+j*320,176],[255+j*320,106],[100+j*320,65]]:[[50+j*320,236],[140+j*320,150],[250+j*320,80]];
 svg+='<text x="'+(24+j*320)+'" y="30" fill="#c6d6dd" font-size="12">РАЙОН '+(j+1)+'</text>';
 svg+='<path d="M'+(15+j*320)+' 110 H'+(305+j*320)+' M'+(15+j*320)+' 220 H'+(305+j*320)+' M'+(100+j*320)+' 50 V285 M'+(230+j*320)+' 50 V285" stroke="#28434f" stroke-width="12"/>';
 rs[j].forEach(route=>{svg+='<polyline points="'+[0,...route,0].map(v=>points[v].join(',')).join(' ')+'" fill="none" stroke="'+colors[j]+'" stroke-width="3" stroke-linejoin="round"/>';});
 points.forEach(([x,y],i)=>{svg+=(i?'<circle cx="'+x+'" cy="'+y+'" r="16" fill="'+colors[j]+'"/>':'<rect x="'+(x-18)+'" y="'+(y-18)+'" width="36" height="36" rx="5" fill="'+colors[j]+'"/>')+'<text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" font-size="14" font-weight="600" fill="#102833">'+(i||'Д')+'</text>';});
 }
 return svg+'<text x="24" y="307" fill="#c6d6dd" font-size="11">Схема маршрутов. Точные расстояния находятся в данных смены.</text></svg>';
}
function routeLists(s){return '<div class="routes">'+s.depots.map((d,j)=>'<section><h3>Район '+(j+1)+' · '+demands(s)[j]+' / '+s.capacity+' ед.</h3><small>Старт и возврат в своё депо</small><ol class="route">'+routes[j][0].map((v,i)=>'<li><span class="order">'+(i+1)+'</span><span class="customer">Адрес '+v+'<small>'+d.customers[v-1].q+' ед. · до '+d.customers[v-1].latest+' мин</small></span><button data-move="'+j+','+i+',-1" aria-label="Район '+(j+1)+', адрес '+v+': раньше" '+(i===0?'disabled':'')+'>↑</button><button data-move="'+j+','+i+',1" aria-label="Район '+(j+1)+', адрес '+v+': позже" '+(i===routes[j][0].length-1?'disabled':'')+'>↓</button></li>').join('')+'</ol></section>').join('')+'</div>';}
function renderShift(){
 const s=scenes[mission];if(!routes)resetMission();const x=shipments(s,z),v=evaluate(s,x,routes),range=supplyRange(s);
 content.innerHTML='<section class="panel"><div class="missionline"><div><p class="eyebrow">03 · Самостоятельная смена</p><h2>'+s.name+'</h2><p>Меняй поставки и порядок адресов. Все заказы должны быть доставлены. Чем меньше ожидаемые расходы, тем лучше.</p></div><div><small>Бюджет смены</small><div class="budget">'+s.budget+' у. е.</div></div></div><label for="mission">Выбрать задание</label><select id="mission"><option value="shift" '+(mission==='shift'?'selected':'')+'>Шесть адресов</option><option value="readiness" '+(mission==='readiness'?'selected':'')+'>Цена ожидания</option></select><p class="hint">'+(mission==='readiness'?'Подсказка: дешёвый подвоз может задержать депо. Посмотри время готовности при разных поставках.':'Второй адрес первого района закрывается раньше остальных. Ближайший адрес не всегда нужно посещать первым.')+'</p></section><div class="layout wide"><section class="panel dark"><p class="eyebrow">План рейсов</p><div id="map">'+map(s,routes)+'</div>'+metrics([['Готовность депо 1, мин',v.ready[0]],['Готовность депо 2, мин',v.ready[1]]])+'<p>Дорожные сценарии: обычный ход 50 %, медленнее в 1,5 раза 30 %, медленнее в 2,5 раза 20 %.</p></section><section class="panel"><h3>Поставки между складами и депо</h3><label for="supply">Склад 1 → Депо 1: <span id="supplyValue">'+z+'</span> ед.</label><input id="supply" type="range" min="'+range[0]+'" max="'+range[1]+'" step="1" value="'+z+'"><div id="supplyTable">'+supplyTable(s,x)+'</div><p class="hint">Остальные поставки меняются вместе с этой, чтобы сохранить баланс. Цена подвоза указана под каждым объёмом.</p></section></div><section class="panel wide"><h3>В каком порядке поедем</h3>'+routeLists(s)+'<div id="score">'+scoreMarkup(v,s)+'</div><div class="actions"><button class="primary" id="dispatch">Отправить машины</button><button id="resetMission">Начать смену заново</button></div><p class="hint">Проверка бюджета идёт по математическому ожиданию. Фактический дорожный сценарий показывается после отправки и не меняет оценку плана.</p></section><div id="result" aria-live="polite"></div><details class="panel wide"><summary>Правила расчёта и исходные данные</summary><p>Оплачиваем ожидание в депо, поездку, обслуживание и возврат. Штраф начисляется за начало обслуживания позже срока. Вместимость каждой машины '+s.capacity+' ед. Цена километра '+s.prices.km+', минуты '+s.prices.minute+', минуты опоздания '+s.prices.late+' у. е.</p><p>Время подвоза: склад 1 → депо 1: '+s.haul[0][0]+', склад 1 → депо 2: '+s.haul[0][1]+', склад 2 → депо 1: '+s.haul[1][0]+', склад 2 → депо 2: '+s.haul[1][1]+' мин.</p><a href="data/'+mission+'.json" target="_blank" rel="noopener">Все числа смены в JSON</a></details>';
 $('#mission').onchange=e=>{mission=e.target.value;resetMission();renderShift();};
 $('#supply').oninput=e=>{z=Number(e.target.value);result=null;const v=evaluate(s,shipments(s,z),routes);$('#supplyValue').textContent=z;$('#supplyTable').innerHTML=supplyTable(s,shipments(s,z));$('#score').innerHTML=scoreMarkup(v,s);$('#result').innerHTML='';const values=document.querySelectorAll('.dark .metric strong');values[0].textContent=money(v.ready[0]);values[1].textContent=money(v.ready[1]);};
 document.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{const[j,i,dir]=b.dataset.move.split(',').map(Number);[routes[j][0][i],routes[j][0][i+dir]]=[routes[j][0][i+dir],routes[j][0][i]];result=null;const scroll=window.scrollY;renderShift();window.scrollTo(0,scroll);});
 $('#dispatch').onclick=()=>{result={scene:clone(s),x:shipments(s,z),routes:clone(routes),score:evaluate(s,shipments(s,z),routes),learning:{...progress,annealErrors:errors}};showResult();$('#result').scrollIntoView({block:'start',behavior:'auto'});};
 $('#resetMission').onclick=()=>{resetMission();renderShift();};
 if(result)showResult();
}
function scoreMarkup(v,s){return '<div class="metricrow"><div class="metric"><strong class="'+(v.total<=s.budget?'ok':'late')+'">'+money(v.total)+'</strong><span>Ожидаемая стоимость, у. е.</span></div><div class="metric"><strong>'+money(v.max)+'</strong><span>Самый дорогой сценарий</span></div><div class="metric"><strong>'+money(s.budget-v.total)+'</strong><span>Запас бюджета</span></div></div><div class="costs">'+[['Поставки',v.supply],['Пробег',v.travel],['Время машин',v.time],['Опоздания',v.late]].map(([n,v])=>'<div><b>'+money(v)+'</b><span>'+n+'</span></div>').join('')+'</div>';}
function showResult(){
 const r=result,s=r.scene,passed=r.score.total<=s.budget+1e-9,actual=r.score.scenarios[realizedScenario(s)];
 $('#result').innerHTML='<section class="panel result"><span class="tag">'+(passed?'Смена выполнена':'Бюджет превышен')+'</span><h2>'+(passed?'Заказы доставлены. План уложился в бюджет.':'Заказы доставлены, но план нужно улучшить.')+'</h2><p>Ожидаемые расходы '+money(r.score.total)+' у. е. В выпавшем сценарии время в пути умножилось на '+actual.multiplier+', фактические расходы '+money(actual.total)+' у. е.</p><div class="tablewrap"><table><thead><tr><th>Район</th><th>Порядок</th><th>Возврат, мин</th><th>Опоздание, мин</th></tr></thead><tbody>'+actual.details.map(d=>'<tr><td>'+(d.district+1)+'</td><td>'+r.routes[d.district][d.vehicle].join(' → ')+'</td><td>'+money(d.finish)+'</td><td>'+money(d.visits.reduce((v,a)=>v+a.late,0))+'</td></tr>').join('')+'</tbody></table></div><div class="actions"><button id="compare">Сравнить с алгоритмом</button><button id="download">Скачать результат</button></div><div id="comparison"></div></section>';
 $('#download').onclick=()=>{const blob=new Blob([JSON.stringify(result,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='delivery-result.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 $('#compare').onclick=()=>{
 const {supply,search,score,checks,elapsedMs}=solveScene(s);
 result.algorithm={x:supply.x,routes:search.routes,score,checks,options:search.options,evaluations:search.evaluations,elapsedMs};
 $('#comparison').innerHTML='<div class="feedback good"><p>Последовательный алгоритм: <b>'+money(score.total)+' у. е.</b> Твой план: <b>'+money(r.score.total)+' у. е.</b></p><p>Поставки: '+JSON.stringify(supply.x)+'. Маршруты: '+search.routes.map((d,j)=>'район '+(j+1)+' '+d[0].join(' → ')).join('; ')+'.</p><p>Сначала симплекс-метод минимизировал тарифы, затем отжиг проверил 3000 предложений маршрута. Seed: '+s.seed+'. Это лучший найденный план данной схемы, не гарантия общего оптимума.</p><p>'+(r.score.total<score.total?'Ты улучшил результат последовательной схемы. Поставки влияют на готовность депо, поэтому минимум тарифов не всегда даёт минимум всех затрат.':r.score.total>score.total?'Сравни порядок адресов и стоимость поставок. Вернись к плану и попробуй сократить разницу.':'Результаты совпали. Попробуй задание Цена ожидания, где связь поставок и маршрутов заметнее.')+'</p></div>';
 };
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
$('#reset').onclick=()=>{progress={supply:false,anneal:false};save();question=0;errors=0;supplyRound=0;supplyDone=false;resetMission();setTab('supply');$('#notice').textContent='Учебный прогресс сброшен.';};
try{
 const names=['small','shift','readiness'],data=await Promise.all(names.map(async n=>{const r=await fetch('data/'+n+'.json');if(!r.ok)throw new Error('Не удалось загрузить данные');return r.json();}));
 scenes=Object.fromEntries(names.map((n,i)=>[n,data[i]]));Object.values(scenes).forEach(validateScene);resetMission();render();
}catch(error){content.innerHTML='<section class="panel"><h2>Не удалось открыть задания</h2><p id="loadError"></p><button onclick="location.reload()">Повторить</button></section>';$('#loadError').textContent=error.message;}

