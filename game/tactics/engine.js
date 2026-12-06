import {pivot} from './supply.js?v=0.13.0';
import {accept} from '../solver/anneal.js';
import {rng} from '../solver/model.js';
export const copy=v=>structuredClone(v);
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const HOME=[[95,215],[95,425]];
export const TARGETS=[[[355,155],[640,135],[810,265]],[[330,440],[610,490],[840,420]]];
export const NAMES=[['Приют','Обсерватория','Мост'],['Док','Сад','Мастерская']];
export const ZONES=[{p:[420,240],r:105,period:10,offset:2},{p:[720,350],r:115,period:12,offset:0},{p:[450,460],r:90,period:11,offset:5}];
export const COST=[[4,7],[6,3]];
export const MISSIONS=[
 {name:'Первый вылет',subtitle:'Вывези шесть групп. Начни с одного обмена остановок.',budget:140,offset:0,cost:COST,supply:[8,6],demand:[7,7],level:1,routes:[[2,0,1],[2,0,1]],hint:true},
 {name:'Последний аккумулятор',subtitle:'Энергии мало. Сэкономь на подвозе и проложи путь вне импульсов.',budget:95.4,offset:0,cost:COST,supply:[8,6],demand:[7,7],level:1,routes:[[0,1,2],[0,2,1]],hint:false},
 {name:'Смена ветра',subtitle:'Тарифы и время импульсов изменились. Старый план больше не подходит.',budget:61.4,offset:4,cost:[[1,2],[2,8]],supply:[9,5],demand:[6,8],level:6,routes:[[0,2,1],[1,0,2]],hint:false}
];
export function zoneAt(zone,time){return {...zone,p:[zone.p[0]+Math.sin(time*.23)*45,zone.p[1]+Math.sin(time*.19)*25],phase:(time+zone.offset)%zone.period};}
export function dangerAt(p,time){return ZONES.reduce((v,z)=>{const a=zoneAt(z,time);return v+(dist(a.p,p)<a.r&&a.phase<3?1:0);},0);}
export function readiness(x){return [Math.max(x[0][0]?1:0,x[1][0]?8:0),Math.max(x[0][1]?2:0,x[1][1]?11:0)];}
export function matrix(level,supply=[8,6],demand=[7,7]){return [[level,supply[0]-level],[demand[0]-level,supply[1]-demand[0]+level]];}
export function shipmentCost(x,cost=COST){return x.flatMap((r,i)=>r.map((q,j)=>q*cost[i][j])).reduce((a,b)=>a+b,0);}
export function create(mission=0){
 const config=copy(MISSIONS[mission]??MISSIONS[0]),x=matrix(config.level,config.supply,config.demand);
 return {mission,config,time:0,scans:8,supplyLocked:false,phase:'playing',paused:true,x,energy:config.budget-shipmentCost(x,config.cost),shield:Math.max(0,100-shipmentCost(x,config.cost)),selected:0,heat:mission===0?18:.01,step:0,best:null,last:null,preview:null,history:[],effects:[],shots:[],saved:0,
 units:HOME.map((p,j)=>({j,p:[...p],hp:50,route:[...config.routes[j]],visited:[],wait:0,ready:readiness(x)[j],returned:false,fire:0,carry:0})),
 enemies:[{p:[550,240],hp:28,fire:0},{p:[780,440],hp:32,fire:0}],pulseIds:[-1,-1,-1],loss:''};
}
export function commitSupply(s,cells,quantity){
 if(s.time>0||s.phase!=='playing'||s.supplyLocked)return {ok:false,error:'Подвоз уже отправлен. Его нельзя изменить в этой попытке.'};
 const move=pivot(s.x,s.config.cost,cells,quantity);if(!move.ok)return move;
 const before=copy(s.x),beforeCost=shipmentCost(before,s.config.cost),beforeReady=s.units.map(u=>u.ready);
 s.x=move.x;s.energy=s.config.budget-shipmentCost(s.x,s.config.cost);s.shield=Math.max(0,100-shipmentCost(s.x,s.config.cost));s.units.forEach((u,j)=>u.ready=readiness(s.x)[j]);s.best=null;s.preview=null;s.supplyLocked=true;
 s.history.push({method:'transport',before,x:copy(s.x),delta:s.x[0][0]-before[0][0],cost:shipmentCost(s.x,s.config.cost),beforeCost,beforeReady,ready:s.units.map(u=>u.ready),pivot:move,time:s.time});
 return move;
}
export function applySupply(s,level){
 const enter=s.x.flat().indexOf(0);if(enter<0)return false;
 const cells=[enter,enter^1,enter^3,enter^2],quantity=Math.min(s.x.flat()[cells[1]],s.x.flat()[cells[3]]),target=s.x[0][0]+(cells.indexOf(0)%2?-quantity:quantity);
 if(level!==undefined&&level!==target)return false;
 return commitSupply(s,cells,quantity).ok;
}
function flightRate(s,p,time){return .55+dangerAt(p,time+s.config.offset)*4+s.enemies.reduce((v,e)=>v+(dist(e.p,p)<130?.3:0),0);}
function advance(u,time,dt){
 if(u.returned||time<u.ready)return false;
 if(u.wait>0){u.wait=Math.max(0,u.wait-dt);return false;}
 const id=u.route[0],end=id===undefined?HOME[u.j]:TARGETS[u.j][id],length=dist(u.p,end),step=66*dt;
 if(length<=step){u.p=[...end];if(id===undefined)u.returned=true;else{u.route.shift();u.visited.push(id);u.carry++;u.wait=.8;}}
 else u.p=u.p.map((v,k)=>v+(end[k]-v)*step/length);
 return true;
}
export function estimate(s,j,route=s.units[j].route){
 const u=copy(s.units[j]);u.route=[...route];let time=s.time,energy=0;
 while(!u.returned&&time<s.time+120){time+=.05;const rate=flightRate(s,u.p,time);if(advance(u,time,.05))energy+=rate*.05;}
 return {energy,time};
}
export function routeValue(s,j,route){return estimate(s,j,route).energy;}
export function forecast(s){const values=s.units.map(u=>estimate(s,u.j));return {energy:values.reduce((v,a)=>v+a.energy,0),time:Math.max(...values.map(a=>a.time))};}
export function pause(s){if(s.phase!=='playing')return;s.paused=true;s.step=0;s.preview=null;s.best={routes:s.units.map(u=>[...u.route]),value:forecast(s).energy};}
export function resume(s){if(s.phase!=='playing')return;s.paused=false;s.preview=null;s.best=null;}
export function previewSwap(s,j,a,b){
 if(s.phase!=='playing'||![0,1].includes(j))return null;
 const u=s.units[j],ia=u.route.indexOf(a),ib=u.route.indexOf(b);if(ia<0||ib<0||ia===ib||u.returned)return null;
 if(!s.paused||!s.best)pause(s);s.selected=j;
 const route=[...u.route];[route[ia],route[ib]]=[route[ib],route[ia]];
 const before=routeValue(s,j,u.route),after=routeValue(s,j,route),delta=after-before,temperature=Math.max(.01,s.heat*Math.pow(.8,s.step));
 s.preview={method:'anneal',j,a,b,route,before,after,delta,temperature,probability:delta<=0?1:Math.exp(-delta/temperature),time:s.time};return s.preview;
}
export function commitSwap(s){
 if(!s.preview||!s.paused||s.phase!=='playing'||s.scans<=0)return null;
 const p=copy(s.preview),random=rng(731+s.mission*103+Math.floor(s.time*10)*11+s.step*43+p.j*7)(),accepted=accept(p.delta,p.temperature,random);
 if(accepted)s.units[p.j].route=[...p.route];s.scans--;s.step++;s.preview=null;s.last={...p,random,accepted};
 const value=forecast(s).energy;if(!s.best||value<s.best.value)s.best={routes:s.units.map(u=>[...u.route]),value};s.history.push(copy(s.last));return s.last;
}
export function order(s,j,id){const u=s.units[j];if(!u)return null;if(u.route[0]===id)return {same:true};return previewSwap(s,j,u.route[0],id)?commitSwap(s):null;}
export function restore(s){if(s.paused&&s.best){s.units.forEach((u,j)=>u.route=[...s.best.routes[j]]);s.preview=null;}}
function damage(s,u,amount){const absorb=Math.min(amount,s.shield);s.shield-=absorb;u.hp=Math.max(0,u.hp-amount+absorb);s.effects.push({p:[...u.p],time:s.time,type:'hit'});}
export function tick(s,dt=.05){
 if(s.paused||s.phase!=='playing')return;
 s.time+=dt;s.effects=s.effects.filter(e=>s.time-e.time<.8);s.shots=s.shots.filter(e=>s.time-e.time<.15);
 for(const u of s.units){
  if(u.returned||u.hp<=0)continue;
  const wasReturned=u.returned,carry=u.carry,rate=flightRate(s,u.p,s.time);if(advance(u,s.time,dt))s.energy-=rate*dt;
  if(u.carry!==carry)s.effects.push({p:[...u.p],time:s.time,type:'pickup'});
  if(!wasReturned&&u.returned){s.saved+=u.carry;s.effects.push({p:[...u.p],time:s.time,type:'save'});}
  if(s.time<u.ready)continue;u.fire-=dt;
  const foe=s.enemies.find(e=>e.hp>0&&dist(e.p,u.p)<150);
  if(foe&&u.fire<=0){foe.hp=Math.max(0,foe.hp-4);u.fire=.65;s.shots.push({a:[...u.p],b:foe.p,time:s.time,side:u.j});}
 }
 for(const e of s.enemies){
  if(e.hp<=0)continue;e.fire-=dt;
  const u=s.units.find(u=>!u.returned&&u.hp>0&&s.time>=u.ready&&dist(e.p,u.p)<130);
  if(u&&e.fire<=0){damage(s,u,3);e.fire=1.5;s.shots.push({a:e.p,b:[...u.p],time:s.time,side:2});}
 }
 ZONES.forEach((z,i)=>{
  const a=zoneAt(z,s.time+s.config.offset),pulse=Math.floor((s.time+s.config.offset+z.offset)/z.period);
  if(a.phase>=2&&a.phase<2.8&&s.pulseIds[i]!==pulse){s.pulseIds[i]=pulse;s.effects.push({p:a.p,time:s.time,type:'artillery',r:a.r});for(const u of s.units)if(!u.returned&&s.time>=u.ready&&dist(u.p,a.p)<a.r)damage(s,u,12);}
 });
 if(s.energy<-.001){s.energy=0;s.phase='lost';s.loss='Энергия закончилась в пути. Сэкономь на подвозе или обмени остановки, чтобы обойти импульсы.';}
 else if(s.units.some(u=>u.hp<=0)){s.phase='lost';s.loss='Отряд попал под повторный обстрел. Попробуй другую последовательность остановок.';}
 else if(s.units.every(u=>u.returned))s.phase='won';
 else if(s.time>=90){s.phase='lost';s.loss='Окно эвакуации закрылось. Сократи путь и задержки.';}
}
