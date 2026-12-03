import {evaluate,shipments,supplyRange,demands,rng,clone,validateScene,realizedScenario} from '../solver/model.js';
import {transport} from '../solver/transport.js';
import {neighbor,accept} from '../solver/anneal.js';
import {temperatureAt} from '../cooling.js';

export const LIMIT=24;
export const RULES={hp:60,rounds:5,minDecisions:3};
export function arena(round=1,seed=41){
 const random=rng(seed+round*731),n=round===1?2:3;
 const points=[[[70,210]],[[70,490]]];
 for(let j=0;j<2;j++)for(let i=0;i<n;i++)points[j].push([180+random()*260,90+j*280+i*55+random()*30]);
 const distances=p=>p.map(a=>p.map(b=>Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/15)/2));
 const scene={name:['Первый контакт','Смена тарифов','Поздний подвоз','Туман','Решающий ход'][(round-1)%5],supply:[n*3+2,n*3-2],capacity:n*3,cost:round%2?[[4,7],[6,3]]:[[7,4],[3,6]],haul:round===3?[[4,4],[4,25]]:[[5,12],[10,6]],prices:{km:2,minute:1,late:3},budget:900,seed:seed+round,weatherSeed:seed+round*17,scenarios:[{multiplier:1,probability:.5},{multiplier:1.5,probability:.3},{multiplier:2.5,probability:.2}],depots:points.map(p=>({vehicles:1,customers:p.slice(1).map((_,i)=>({q:i%2?4:2+(n===3&&i===2?1:0),earliest:0,latest:20+i*10,service:2})),distance:distances(p),time:distances(p).map(r=>r.map(v=>v*1.6))}))};
 for(const d of scene.depots){const total=d.customers.reduce((a,c)=>a+c.q,0);d.customers[0].q+=n*3-total;}
 validateScene(scene);
 const [lo,hi]=supplyRange(scene),z=round%2?lo:hi;
 const routes=scene.depots.map(d=>[d.customers.map((_,i)=>i+1).reverse()]);
 return {scene,points,x:shipments(scene,z),routes};
}
export function forecast(r,routes=r.routes){return evaluate(r.scene,r.x,routes);}
export function cycleInfo(r,cells){
 if(cells.length!==4||new Set(cells).size!==4||cells.some(c=>!Number.isInteger(c)||c<0||c>3))throw Error('Выбери четыре разные клетки цикла.');
 if(r.x[Math.floor(cells[0]/2)][cells[0]%2]!==0)throw Error('Начни со свободной поставки: в ней сейчас 0.');
 const edges=cells.map((a,i)=>{const b=cells[(i+1)%4];return Math.floor(a/2)===Math.floor(b/2)?'row':a%2===b%2?'col':'diagonal';});
 if(edges.includes('diagonal')||edges.some((v,i)=>v===edges[(i+1)%4]))throw Error('Цикл идёт по строке, затем по столбцу, без диагоналей.');
 const theta=Math.min(...cells.filter((_,i)=>i%2).map(c=>r.x[Math.floor(c/2)][c%2]));
 const delta=cells.reduce((a,c,i)=>a+(i%2?-1:1)*r.scene.cost[Math.floor(c/2)][c%2],0);
 return {theta,delta,cycle:cells.map((cell,i)=>({cell,sign:i%2?-1:1}))};
}
export function applyCycle(r,cells,q){
 if(r.phase!=='supply')throw Error('Поставки уже отправлены в доки.');
 const step=cycleInfo(r,cells);
 if(!Number.isInteger(q)||q!==step.theta)throw Error(q>step.theta?'Одна из поставок станет отрицательной. Уменьши перенос.':'Для опорного плана перенеси максимум: минимум объёмов в клетках с минусом.');
 if(step.delta>=0)throw Error('Этот цикл не уменьшает тарифы. Можно сохранить исходные поставки.');
 const before=forecast(r);for(const {cell,sign} of step.cycle)r.x[Math.floor(cell/2)][cell%2]+=sign*q;
 const after=forecast(r);r.history.push({method:'transport',...step,q,before:before.total,after:after.total,supplyBefore:before.supply,supplyAfter:after.supply});r.cargoChoice='cycle';return step;
}
export function resetSupply(r){if(r.phase!=='supply')return;r.x=clone(r.initial.x);r.cargoChoice='initial';r.history.push({method:'restore-supply'});}
export function startRoutes(r){if(r.phase!=='supply')return;r.phase='routes';r.best={routes:clone(r.routes),value:forecast(r).total};r.history.push({method:'commit-supply',x:clone(r.x),choice:r.cargoChoice});}
export function setSchedule(r,name){if(r.phase!=='routes'||r.decisions||r.pending)throw Error('Расписание выбирается до первой пробы.');if(!['smooth','fast','constant'].includes(name))throw Error('Неизвестное расписание');r.schedule=name;}
export function propose(r,j,a,b,reverse=false){
 if(r.phase!=='routes'||r.pending||r.decisions>=LIMIT)throw Error('Сначала заверши текущую пробу.');
 if(!Number.isInteger(j)||!r.routes[j])throw Error('Выбери район.');
 const route=r.routes[j][0],i=route.indexOf(a),k=route.indexOf(b);if(i<0||k<0||i===k)throw Error('Выбери два разных узла одного маршрута.');
 const routes=clone(r.routes);if(reverse){const l=Math.min(i,k),h=Math.max(i,k);routes[j][0].splice(l,h-l+1,...routes[j][0].slice(l,h+1).reverse());}else [routes[j][0][i],routes[j][0][k]]=[routes[j][0][k],routes[j][0][i]];
 const value=forecast(r,routes).total,delta=value-forecast(r).total,T=temperatureAt(r.schedule,r.decisions),u=r.random();
 r.pending={routes,value,delta,T,u,probability:delta<=0?1:Math.exp(-delta/T),move:reverse?'reverse':'swap'};return r.pending;
}
export function decide(r,choice){
 if(r.phase!=='routes'||!r.pending)throw Error('Сначала предложи перестановку.');
 const p=r.pending,expected=accept(p.delta,p.T,p.u),correct=choice===expected;
 if(correct&&expected)r.routes=clone(p.routes);
 r.decisions++;if(!correct)r.errors++;
 const value=forecast(r).total;if(value<r.best.value)r.best={routes:clone(r.routes),value};
 const event={method:'anneal',step:r.decisions,...p,choice,expected,correct,current:value,best:r.best.value};r.history.push(event);r.pending=null;return event;
}
export function botPlan(scene,initial,round){
 let x=clone(initial.x);const policy=round===1?'Разведчик':round===3?'Осторожный':'Расчётливый';
 if(round!==1&&round!==3)x=transport(scene.supply,demands(scene),scene.cost,x).x;
 let routes=clone(initial.routes),value=evaluate(scene,x,routes).total,best=clone(routes),bestValue=value;const random=rng(scene.seed*31),history=[];
 for(let i=0;i<LIMIT;i++){const candidate=neighbor(routes,random),v=evaluate(scene,x,candidate).total,delta=v-value,u=random(),T=temperatureAt(round>=4?'smooth':'fast',i),accepted=round>=4?accept(delta,T,u):delta<=0;
 if(accepted){routes=candidate;value=v;}if(value<bestValue){bestValue=value;best=clone(routes);}history.push({step:i+1,T,delta,u,accepted,value,best:bestValue});}
 return {name:policy,x,routes:best,score:evaluate(scene,x,best),history,budget:LIMIT};
}
export function createRound(round=1,seed=41){const a=arena(round,seed),initial=clone({x:a.x,routes:a.routes});return {...a,round,seed,initial,bot:botPlan(a.scene,initial,round),phase:'supply',cargoChoice:'initial',schedule:'smooth',decisions:0,errors:0,pending:null,best:null,history:[],random:rng(seed+round*53),deployBest:true};}
export function damageFor(a,b){if(Math.abs(a-b)<1e-7)return {winner:'draw',damage:0,gap:0};const gap=Math.abs(a-b)/Math.max(a,b);return {winner:a<b?'player':'bot',damage:Math.min(35,10+Math.ceil(80*gap)),gap};}
export function launch(r){if(r.phase!=='routes'||r.pending||r.decisions<RULES.minDecisions)throw Error('Заверши хотя бы три пробы маршрута и текущее решение.');
 const routes=clone(r.deployBest?r.best.routes:r.routes),score=forecast(r,routes);r.phase='battle';r.deployed=routes;r.result={score,botScore:r.bot.score,...damageFor(score.total,r.bot.score.total),weather:realizedScenario(r.scene),history:clone(r.history),routes,x:clone(r.x)};return r.result;}
export function createMatch(seed=41){return {seed,hp:RULES.hp,botHp:RULES.hp,round:1,status:'playing',rounds:[],current:createRound(1,seed)};}
export function finishRound(m){const r=m.current;if(r.phase!=='battle')return false;const result=r.result;if(result.winner==='player')m.botHp=Math.max(0,m.botHp-result.damage);if(result.winner==='bot')m.hp=Math.max(0,m.hp-result.damage);r.phase='result';m.rounds.push({round:m.round,...clone(result),bot:clone(r.bot),scene:clone(r.scene),schedule:r.schedule,errors:r.errors,decisions:r.decisions,hp:m.hp,botHp:m.botHp});if(!m.hp||!m.botHp||m.round===RULES.rounds)m.status=m.hp>m.botHp?'won':m.hp<m.botHp?'lost':'draw';return true;}
export function nextRound(m){if(m.status!=='playing'||m.current.phase!=='result')return false;m.round++;m.current=createRound(m.round,m.seed);return true;}
