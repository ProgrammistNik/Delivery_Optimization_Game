import {evaluate, shipments, supplyRange, rng, realizedScenario} from './solver/model.js';
import {accept} from './solver/anneal.js';

export const contracts = [
  {id:'small', name:'Утренний рейс', subtitle:'Четыре заказа. Две машины. Первый рабочий день.', brief:'Кафе ждут продукты к открытию. Сначала собери поставки, затем соедини адреса на карте.', tip:'Начни с более дешёвого подвоза. В каждом районе выбирай адреса по очереди.'},
  {id:'shift', name:'Час пик', subtitle:'Шесть заказов. Срочные доставки. Меньше запаса.', brief:'Заказов стало больше. Короткий путь не всегда спасает от опозданий. Попробуй перестановки и поиск с температурой.', tip:'Следи за сроками и полной стоимостью. После перестановки сравни линии на карте.'},
  {id:'readiness', name:'Депо задерживается', subtitle:'Дешёвый подвоз может стоить целой смены.', brief:'Один поставщик разгружается 40 минут. Машина будет ждать весь груз. Иногда стоит заплатить за быстрый подвоз.', tip:'Посмотри на время выезда машин. Более дорогие поставки могут уменьшить общие расходы.'}
];

export function createSession(scene, index=0) {
  const [low, high]=supplyRange(scene);
  return {scene,index,z:index===2?high:low,routes:scene.depots.map(()=>[[]]),phase:'supply',temperature:40,random:rng(scene.seed),steps:0,best:null,candidate:null,history:[],clock:0,paused:false};
}

export function complete(s) {
  return s.routes.every((r,j)=>r[0].length===s.scene.depots[j].customers.length);
}

export function score(s, routes=s.routes) {
  return evaluate(s.scene,shipments(s.scene,s.z),routes);
}

export function supplyInfo(s) {
  const x=shipments(s.scene,s.z);
  return {x,cost:x.flatMap((r,i)=>r.map((v,j)=>v*s.scene.cost[i][j])).reduce((a,b)=>a+b,0),ready:[0,1].map(j=>Math.max(...x.map((r,i)=>r[j]>0?s.scene.haul[i][j]:0)))};
}

export function cycle(s, direction) {
  if (![1,-1].includes(direction)) throw new Error('Неизвестное направление');
  const [low,high]=supplyRange(s.scene);
  const amount=direction===1?high-s.z:s.z-low;
  const unit=direction*(s.scene.cost[0][0]-s.scene.cost[0][1]-s.scene.cost[1][0]+s.scene.cost[1][1]);
  return {amount,unit,change:unit*amount,z:s.z+direction*amount};
}

export function rememberBest(s) {
  if (!complete(s)) return;
  const value=score(s).total;
  if (!s.best || value<s.best.value-1e-8) s.best={value,routes:structuredClone(s.routes)};
}

export function moveCargo(s, direction) {
  if (s.phase!=='supply') return false;
  const move=cycle(s,direction);
  if (!move.amount) return false;
  s.z=move.z;s.best=null;s.candidate=null;s.history=[];s.steps=0;
  rememberBest(s);
  return move;
}

export function addStop(s,j,id) {
  if (s.phase!=='route' || !s.scene.depots[j]?.customers[id-1] || s.routes[j][0].includes(id)) return false;
  s.routes[j][0].push(id);s.candidate=null;rememberBest(s);return true;
}

export function proposeSwap(s,j,a,b) {
  if (!complete(s) || a===b || !s.routes[j]?.[0].includes(a) || !s.routes[j][0].includes(b)) return false;
  const routes=structuredClone(s.routes), r=routes[j][0];
  const ia=r.indexOf(a),ib=r.indexOf(b);[r[ia],r[ib]]=[r[ib],r[ia]];
  s.candidate={routes,delta:score(s,routes).total-score(s).total};
  return s.candidate;
}

export function tryCandidate(s) {
  if (s.phase!=='route' || !s.candidate) return false;
  const {delta,routes}=s.candidate,temperature=s.temperature,u=s.random();
  const probability=delta<=0?1:Math.exp(-delta/temperature);
  const accepted=accept(delta,temperature,u);
  if (accepted) s.routes=routes;
  s.steps++;rememberBest(s);
  const event={delta,temperature,u,probability,accepted,value:score(s).total,best:s.best.value};
  s.history.push(event);s.candidate=null;s.temperature=Math.max(.2,temperature*.8);
  return event;
}

export function dispatch(s) {
  if (s.phase!=='route' || !complete(s)) return false;
  s.result=score(s);s.weather=realizedScenario(s.scene);s.trip=s.result.scenarios[s.weather];
  s.duration=Math.max(...s.trip.details.map(d=>d.finish));s.clock=0;s.paused=false;s.phase='run';s.candidate=null;
  return true;
}

export function frame(s,j,time) {
  const detail=s.trip.details.find(d=>d.district===j);
  let previous=0,depart=detail.ready;
  const delivered=detail.visits.filter(v=>time>=v.start+s.scene.depots[j].customers[v.id-1].service).map(v=>v.id);
  if (time<depart) return {from:0,to:0,progress:0,status:'Ждёт груз',delivered};
  for (const v of detail.visits) {
    if (time<v.arrival) return {from:previous,to:v.id,progress:(time-depart)/(v.arrival-depart),status:'В пути',delivered};
    const end=v.start+s.scene.depots[j].customers[v.id-1].service;
    if (time<end) return {from:v.id,to:v.id,progress:0,status:time<v.start?'Ждёт открытия':'Разгружает',delivered};
    depart=end;previous=v.id;
  }
  if (time<detail.finish) return {from:previous,to:0,progress:(time-depart)/(detail.finish-depart),status:'Возвращается',delivered};
  return {from:0,to:0,progress:0,status:'В депо',delivered};
}
