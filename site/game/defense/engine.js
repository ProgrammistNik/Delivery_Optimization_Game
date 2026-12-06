import {pivot, inspectCycle} from '../tactics/supply.js';
import {accept} from '../solver/anneal.js';
import {rng} from '../solver/model.js';

export {inspectCycle};
export const clone = value => structuredClone(value);
export const HOME = [[95, 195], [95, 465]];
export const POINTS = [
  [[300, 140], [540, 95], [785, 190], [635, 295], [350, 275]],
  [[300, 480], [530, 565], [795, 465], [640, 365], [350, 385]]
];
export const NAMES = [['Ворота', 'Радар', 'Мост', 'Маяк', 'Архив'], ['Порт', 'Сад', 'Завод', 'Узел', 'Купол']];
export const WAVES = [
  {name:'Разведка боем', count:3, supply:[8,6], demand:[7,7], cost:[[4,7],[6,3]], x:[[1,7],[6,0]], budget:100, deadlines:[[16,24,17],[24,28,30]], damage:[[16,12,24],[14,12,22]], routes:[[0,2,1],[2,0,1]], offset:0},
  {name:'Удар по порту', count:4, supply:[9,5], demand:[6,8], cost:[[1,2],[2,8]], x:[[6,3],[0,5]], budget:78, deadlines:[[35,16.5,26,34],[9,27,24,30]], damage:[[14,16,24,12],[30,12,22,18]], routes:[[2,1,3,0],[3,2,1,0]], offset:4},
  {name:'Последний рубеж', count:5, supply:[8,6], demand:[7,7], cost:[[5,2],[2,6]], x:[[7,1],[0,6]], budget:82, deadlines:[[18,25,23,29,34],[12,24,26,29,34]], damage:[[14,14,24,16,12],[20,12,24,18,14]], routes:[[0,2,3,1,4],[4,2,0,3,1]], offset:7}
];
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
export const shipmentCost = (x,cost) => x.reduce((n,row,i)=>n+row.reduce((v,q,j)=>v+q*cost[i][j],0),0);
export const readiness = x => [Math.max(x[0][0]>0?1:0,x[1][0]>0?8:0),Math.max(x[0][1]>0?2:0,x[1][1]>0?11:0)];
export const charges = (s,j,id) => Math.floor(s.config.demand[j]/s.config.count)+(id<s.config.demand[j]%s.config.count?1:0);

export function create(wave=0,hp=100,training=false) {
  const config=clone(WAVES[wave]);
  if(!config)throw new Error('Неизвестная волна');
  return {wave,hp,initialHp:hp,training,config,x:clone(config.x),routes:clone(config.routes),phase:'plan',time:0,speed:1,paused:false,scans:12,temperature:.1,step:0,attempts:0,preview:null,best:null,last:null,history:[],events:[],resolved:[],charged:[],supplySent:false};
}

export function journey(s,j,route=s.routes[j]) {
  if(route.length!==s.config.count||new Set(route).size!==route.length||route.some(id=>!Number.isInteger(id)||id<0||id>=s.config.count))throw new Error('Маршрут должен посетить каждую позицию один раз');
  let time=readiness(s.x)[j],from=HOME[j],fuel=0;
  const arrivals=[],legs=[];
  for(const id of [...route,-1]){
    const to=id<0?HOME[j]:POINTS[j][id],duration=distance(from,to)/55;
    const middle=[(from[0]+to[0])/2,(from[1]+to[1])/2];
    const jam=middle[0]>420&&Math.sin((time+s.config.offset)*.65)>0?1.8:1;
    const cost=duration*.62*jam;
    legs.push({from:[...from],to:[...to],start:time,end:time+duration,cost,id,jam});
    time+=duration;fuel+=cost;
    if(id>=0){arrivals.push({j,id,time});time+=.6;}
    from=to;
  }
  const late=arrivals.reduce((n,a)=>{const delay=a.time-s.config.deadlines[j][a.id];return n+(delay>1e-8?s.config.damage[j][a.id]*(1+delay*.12):0);},0);
  return {arrivals,legs,fuel,time,value:fuel+late};
}

export function evaluate(s,routes=s.routes) {
  const journeys=routes.map((r,j)=>journey(s,j,r));
  const fuel=journeys.reduce((n,r)=>n+r.fuel,0);
  return {journeys,fuel,value:journeys.reduce((n,r)=>n+r.value,0),remaining:s.config.budget-shipmentCost(s.x,s.config.cost)-fuel};
}

export function sendSupply(s,cells,quantity) {
  if(s.phase!=='plan'||s.supplySent)return {ok:false,error:'Подвоз этой волны уже подтверждён.'};
  const move=pivot(s.x,s.config.cost,cells,quantity);
  if(!move.ok)return move;
  if(move.unitDelta>=0)return {ok:false,error:'Этот цикл не уменьшает стоимость подвоза. Сохрани текущий план.'};
  const before=shipmentCost(s.x,s.config.cost),readyBefore=readiness(s.x);
  s.x=move.x;s.supplySent=true;s.best=null;s.preview=null;
  s.history.push({method:'transport',before,after:shipmentCost(s.x,s.config.cost),readyBefore,readyAfter:readiness(s.x),...move});
  return move;
}

export function propose(s,j,a,b) {
  if(s.phase!=='plan'||![0,1].includes(j)||a===b||!s.routes[j].includes(a)||!s.routes[j].includes(b)||s.scans<=0)return null;
  const routes=clone(s.routes),ia=routes[j].indexOf(a),ib=routes[j].indexOf(b);
  [routes[j][ia],routes[j][ib]]=[routes[j][ib],routes[j][ia]];
  s.preview={j,a,b,routes};
  return s.preview;
}

export function calculate(s) {
  if(s.phase!=='plan'||!s.preview||s.scans<=0)return null;
  const before=evaluate(s),after=evaluate(s,s.preview.routes),delta=after.value-before.value;
  if(!s.best)s.best={routes:clone(s.routes),value:before.value};
  const temperature=Math.max(.1,s.temperature*.78**s.step),u=rng(613+s.wave*917+s.attempts*71)();
  const accepted=accept(delta,temperature,u);
  const result={method:'anneal',...clone(s.preview),before:before.value,after:after.value,delta,temperature,u,probability:delta<=0?1:Math.exp(-delta/temperature),accepted};
  if(accepted)s.routes=clone(s.preview.routes);
  if(accepted&&after.value<s.best.value)s.best={routes:clone(s.routes),value:after.value};
  s.scans--;s.step++;s.attempts++;s.last=result;s.preview=null;s.history.push(result);
  return result;
}

export function heat(s) {
  if(s.phase!=='plan')return;
  s.temperature=18;s.step=0;
}

export function restore(s) {
  if(s.phase!=='plan'||!s.best)return;
  s.routes=clone(s.best.routes);s.preview=null;
}

export function launch(s) {
  if(s.phase!=='plan'||s.preview)return false;
  const plan=evaluate(s);
  if(plan.remaining<-.001)return false;
  s.plan=plan;s.phase='battle';s.paused=false;s.time=0;
  s.events=plan.journeys.flatMap(r=>r.arrivals.map(a=>({...a,type:'delivery',charges:charges(s,a.j,a.id)})));
  s.config.deadlines.forEach((row,j)=>row.forEach((time,id)=>s.events.push({j,id,time,type:'attack',damage:s.config.damage[j][id]})));
  s.events.sort((a,b)=>a.time-b.time||(a.type==='delivery'?-1:1));
  s.endTime=Math.max(...plan.journeys.map(r=>r.time),...s.events.map(e=>e.time))+1;
  return true;
}

export function tick(s,dt) {
  if(s.phase!=='battle'||s.paused||!Number.isFinite(dt)||dt<=0)return;
  s.time=Math.min(s.endTime,s.time+dt);
  while(s.events.length&&s.events[0].time<=s.time){
    const event=s.events.shift(),key=`${event.j}:${event.id}`;
    if(event.type==='delivery')s.charged.push(key);
    else {event.blocked=s.charged.includes(key);if(!event.blocked)s.hp=Math.max(0,s.hp-event.damage);}
    s.resolved.push(event);
    if(s.hp<=0){s.phase='lost';s.time=event.time;return;}
  }
  if(s.time>=s.endTime)s.phase=s.wave===WAVES.length-1?'won':'result';
}

export function next(s) {
  if(s.phase!=='result')return null;
  return create(s.wave+1,s.hp,false);
}

export function position(s,j) {
  const route=s.plan?.journeys[j]??journey(s,j),time=s.time;
  let p=HOME[j];
  for(const leg of route.legs){
    if(time<leg.start)return p;
    if(time<=leg.end){const f=(time-leg.start)/(leg.end-leg.start);return leg.from.map((v,k)=>v+(leg.to[k]-v)*f);}
    p=leg.to;
  }
  return p;
}
