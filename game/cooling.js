import {evaluate, rng, routeErrors} from './solver/model.js';
import {neighbor, accept} from './solver/anneal.js';

export const schedules = {
  smooth:{name:'Плавно',description:'От 20 до 0,1 за 24 пробы'},
  fast:{name:'Быстро',description:'От 20 до 0,1 за 8 проб, затем 0,1'},
  constant:{name:'Без охлаждения',description:'Температура 20 во всех 24 пробах'}
};
export function temperatureAt(profile, step) {
  if (!schedules[profile] || !Number.isInteger(step) || step<0 || step>23) throw new Error('Некорректное расписание');
  return profile==='constant'?20:20*(.1/20)**(Math.min(step,profile==='fast'?7:23)/(profile==='fast'?7:23));
}
export function createCooling(scene, x, routes, profile, seed=42) {
  const value=evaluate(scene,x,routes).total;
  const c={scene,x:structuredClone(x),profile,seed,random:rng(seed),current:structuredClone(routes),best:structuredClone(routes),value,bestValue:value,initial:value,history:[],pending:null};
  prepare(c);return c;
}
function prepare(c) {
  if(c.history.length===24){c.pending=null;return;}
  const temperature=temperatureAt(c.profile,c.history.length),routes=neighbor(c.current,c.random);
  const feasible=routeErrors(c.scene,routes).length===0;
  const value=feasible?evaluate(c.scene,c.x,routes).total:null;
  const delta=feasible?value-c.value:null,u=feasible?c.random():null;
  c.pending={routes,temperature,feasible,value,delta,u,probability:feasible?(delta<=0?1:Math.exp(-delta/temperature)):0};
}
export function advanceCooling(c) {
  if(!c.pending)return false;
  const p=c.pending,accepted=p.feasible&&accept(p.delta,p.temperature,p.u);
  if(accepted){c.current=structuredClone(p.routes);c.value=p.value;}
  if(c.value<c.bestValue){c.bestValue=c.value;c.best=structuredClone(c.current);}
  const event={step:c.history.length+1,temperature:p.temperature,delta:p.delta,u:p.u,probability:p.probability,feasible:p.feasible,accepted,current:c.value,best:c.bestValue};
  c.history.push(event);prepare(c);return event;
}
export function coolingSummary(c) {
  return {profile:c.profile,name:schedules[c.profile].name,seed:c.seed,initial:c.initial,steps:c.history.length,best:c.bestValue,current:c.value,earlyWorse:c.history.slice(0,8).filter(e=>e.accepted&&e.delta>0).length,lateWorse:c.history.slice(16).filter(e=>e.accepted&&e.delta>0).length,history:structuredClone(c.history)};
}
export function routeRows(scene,routes) {
  return routes.flatMap((district,j)=>district.map((stops,k)=>({district:j,vehicle:k,stops:[...stops],load:stops.reduce((n,id)=>n+scene.depots[j].customers[id-1].q,0),capacity:scene.capacity})));
}
