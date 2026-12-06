import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../site/game/td/engine.js';
import {transport} from '../app/src/transport.js';

const sum=a=>a.reduce((x,y)=>x+y,0);
function balance(s){assert.deepEqual(s.x.map(sum),s.stock);assert.deepEqual(s.x[0].map((v,j)=>v+s.x[1][j]),s.towers.map(E.demand));assert.ok(s.x.flat().every(v=>v>=0&&Number.isInteger(v)));if(s.towers.length)assert.equal(s.basis.length,s.towers.length+1);for(let i=0;i<2;i++)assert.deepEqual([...s.routes[i]].sort((a,b)=>a-b),s.towers.filter((_,j)=>s.x[i][j]>0).map(t=>t.id).sort((a,b)=>a-b));}
function simplex(s){for(let k=0;k<100;k++){const moves=[0,1].flatMap(i=>s.towers.map((_,j)=>E.supplyInfo(s,i,j))).filter(p=>p?.delta<0).sort((a,b)=>a.enter-b.enter);if(!moves.length)return;const p=moves[0],before=E.supplyCost(s);assert.ok(E.pivot(s,p.i,p.j));assert.equal(E.supplyCost(s),before+p.change);balance(s);}assert.fail('simplex did not converge');}
function optimize(s){simplex(s);for(let k=0;k<24;k++){let i=k%2;if(s.routes[i].length<2)i=1-i;E.search(s,i);}E.restore(s);}
function setup(){const s=E.create();E.build(s,0,'gun');E.build(s,3,'mortar');E.build(s,1,'frost');return s;}
function play(s){assert.ok(E.launch(s));for(let n=0;n<2000&&s.phase==='battle';n++)E.tick(s,.25);assert.notEqual(s.phase,'battle');}

test('dynamic transportation basis matches independent solver across tower layouts and waves',()=>{
  for(let n=1;n<=12;n++)for(let wave=0;wave<6;wave++){const s=E.create();s.coins=10000;s.wave=wave;for(let p=0;p<n;p++)E.build(s,p,['gun','mortar','frost'][p%3]);balance(s);const optimal=transport(s.stock,s.towers.map(E.demand),s.cost).cost;simplex(s);assert.equal(E.supplyCost(s),optimal);balance(s);E.upgrade(s,s.towers[0].id);balance(s);E.sell(s,s.towers.at(-1).id);balance(s);}
});

test('construction and upgrades enforce economy and phase and change route demand',()=>{
  const s=E.create();assert.equal(E.launch(s),false);assert.equal(E.build(s,-1,'gun'),false);assert.ok(E.build(s,0,'gun'));const cash=s.coins;assert.equal(E.build(s,0,'gun'),false);assert.equal(s.coins,cash);const d=E.demand(s.towers[0]);assert.ok(E.upgrade(s,1));assert.equal(E.demand(s.towers[0]),d+1);assert.ok(E.upgrade(s,1));assert.equal(E.upgrade(s,1),false);E.launch(s);assert.equal(E.build(s,1,'gun'),false);assert.equal(E.sell(s,1),false);assert.equal(E.pivot(s,0,0),null);assert.equal(E.search(s),null);
});

test('supply changes physical loading, route membership and deliveries',()=>{
  const s=setup(),before=E.loadingTime(s),routes=E.clone(s.routes);simplex(s);assert.ok(E.loadingTime(s)<before);assert.notDeepEqual(s.routes,routes);for(let i=0;i<2;i++)for(const d of E.trip(s,i).deliveries)assert.equal(d.quantity,s.x[i][s.towers.findIndex(t=>t.id===d.id)]*2);balance(s);
});

test('annealing uses true acceptance, cooling, budget and separately retained best',()=>{
  const s=E.create();s.coins=10000;for(let p=0;p<10;p++)E.build(s,p,['gun','mortar','frost'][p%3]);simplex(s);const initial=E.routeValue(s);let worse=0;for(let k=0;k<24;k++){const r=E.search(s,k%2);assert.ok(r);assert.equal(r.accepted,r.delta<=0||r.u<Math.exp(-r.delta/r.T));assert.equal(s.temperature,Math.max(.1,r.T*.85));if(r.delta>0)worse++;}assert.ok(worse);assert.equal(s.search,0);assert.equal(E.search(s),null);E.setTemperature(s,35);assert.equal(s.search,0);E.restore(s);assert.equal(E.routeValue(s),s.best.value);assert.ok(s.best.value<=initial);
});

test('a real timed delivery route has a strict swap minimum that hot annealing escapes',()=>{
  const s=E.create();s.wave=2;s.coins=10000;for(let p=0;p<8;p++)E.build(s,p,['gun','mortar','frost'][p%3]);s.routes[1]=[2,4,1,3];const initial=E.routeValue(s);
  for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){const routes=E.clone(s.routes);[routes[1][a],routes[1][b]]=[routes[1][b],routes[1][a]];assert.ok(E.routeValue(s,routes)>initial);}
  const cold=E.clone(s);E.setTemperature(cold,.1);assert.equal(E.search(cold,1,[4,1]).accepted,false);assert.equal(E.routeValue(cold),initial);
  E.setTemperature(s,35);const worse=E.search(s,1,[4,1]);assert.ok(worse.delta>0);assert.ok(worse.accepted);assert.equal(s.best.value,initial);assert.ok(E.search(s,1,[4,3]).accepted);assert.ok(E.routeValue(s)<initial);E.restore(s);assert.deepEqual(s.routes[1],[2,1,3,4]);
});

test('combat uses finite ammo, automatic fire, actual enemy movement and pause',()=>{
  const s=setup();E.launch(s);s.trucks=[];E.tick(s,15);assert.ok(s.towers.some(t=>t.fired>0));assert.ok(s.towers.every(t=>t.fired<=3));assert.ok(s.enemies.some(e=>e.progress>0));const time=s.time;s.paused=true;E.tick(s,20);assert.equal(s.time,time);s.paused=false;E.tick(s,150);assert.ok(s.waveLeaks>0);assert.ok(s.hp<20);
});

test('good supply wins campaign while identical unoptimized build policy loses',()=>{
  const outcomes=[];for(const optimized of [false,true]){const s=setup();const waves=[];for(let w=0;w<6;w++){if(w){for(const [p,t] of [[5,'mortar'],[7,'frost'],[9,'mortar'],[2,'gun']])if(!s.towers.some(t=>t.pad===p))E.build(s,p,t);if(s.hp<=12)E.repair(s);for(const t of s.towers)E.upgrade(s,t.id);}if(optimized)optimize(s);play(s);waves.push({wave:w+1,hp:s.hp,kills:s.waveKills,leaks:s.waveLeaks});if(s.phase==='lost'||s.phase==='won')break;assert.ok(E.next(s));}outcomes.push({optimized,phase:s.phase,waves});}assert.equal(outcomes[0].phase,'lost');assert.equal(outcomes[1].phase,'won');
});

test('combat timestep, restart checkpoint and terminal states are stable',()=>{
  const s=setup();optimize(s);const checkpoint=E.clone(s),a=E.clone(s),b=E.clone(s),c=E.clone(s);E.launch(a);E.launch(b);E.launch(c);E.tick(a,200);while(b.phase==='battle')E.tick(b,.05);let f=0;while(c.phase==='battle')E.tick(c,[.016,.031,.009,.048][f++%4]);assert.equal(c.hp,a.hp);assert.equal(c.coins,a.coins);assert.equal(c.waveKills,a.waveKills);assert.equal(a.hp,b.hp);assert.equal(a.coins,b.coins);assert.equal(a.waveKills,b.waveKills);assert.deepEqual(s,checkpoint);const weak=E.create();E.build(weak,11,'frost');weak.wave=5;play(weak);assert.equal(weak.phase,'lost');assert.equal(weak.hp,0);assert.equal(E.next(weak),false);
});

test('neutral and worse transport pivots are legal and preserve physical balances',()=>{
  const s=setup();simplex(s);const p=[0,1].flatMap(i=>s.towers.map((_,j)=>E.supplyInfo(s,i,j))).find(p=>p?.change>0);assert.ok(p);const before=E.supplyCost(s);assert.ok(E.pivot(s,p.i,p.j));assert.ok(E.supplyCost(s)>before);balance(s);
  const neutral=setup();neutral.cost=neutral.cost.map(r=>r.map(()=>4));const zero=[0,1].flatMap(i=>neutral.towers.map((_,j)=>E.supplyInfo(neutral,i,j))).find(Boolean);assert.equal(zero.delta,0);assert.ok(E.pivot(neutral,zero.i,zero.j));balance(neutral);
  for(let k=0;k<200;k++){const moves=[0,1].flatMap(i=>s.towers.map((_,j)=>E.supplyInfo(s,i,j))).filter(Boolean),move=moves[k%moves.length];assert.ok(E.pivot(s,move.i,move.j));balance(s);}
  for(const [i,j] of [[-1,0],[2,0],[0,-1],[0,999],[0,1.5]])assert.equal(E.pivot(s,i,j),null);
});

test('player can apply unchanged and worse hand-built routes, but not incomplete or duplicate stops',()=>{
  const s=E.create();s.wave=2;s.coins=10000;for(let p=0;p<8;p++)E.build(s,p,['gun','mortar','frost'][p%3]);assert.ok(E.setRoute(s,1,[2,4,1,3]));const before=E.routeValue(s),budget=s.search;assert.ok(E.setRoute(s,1,[2,4,1,3]));assert.equal(E.routeValue(s),before);assert.ok(E.setRoute(s,1,[2,1,4,3]));assert.ok(E.routeValue(s)>before);assert.equal(s.search,budget);balance(s);
  const stable=E.clone(s);for(const route of [[2,1],[2,2,4,3],[2,1,4,999]]){assert.equal(E.setRoute(s,1,route),false);assert.deepEqual(s,stable);}E.restore(s);assert.equal(E.routeValue(s),before);E.launch(s);assert.equal(E.setRoute(s,1,[2,4,1,3]),false);
});
