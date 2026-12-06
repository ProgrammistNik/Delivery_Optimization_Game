import test from 'node:test';
import assert from 'node:assert/strict';
import {create,applySupply,pause,resume,previewSwap,commitSwap,restore,tick,forecast,routeValue,shipmentCost,copy,matrix} from '../site/game/tactics/engine.js';
const perms=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
const finish=s=>{resume(s);for(let n=0;n<2000&&s.phase==='playing';n++)tick(s);return s;};
const swap=(s,j,a,b)=>{previewSwap(s,j,a,b);return commitSwap(s);};
test('all cycle positions preserve stock and demand, and full pivot gives the original optimum',()=>{
 for(let level=1;level<=7;level++){const x=matrix(level);assert.deepEqual(x.map(r=>r.reduce((a,b)=>a+b)),[8,6]);assert.deepEqual([x[0][0]+x[1][0],x[0][1]+x[1][1]],[7,7]);assert.ok(x.flat().every(v=>v>=0));}
 const s=create();assert.equal(shipmentCost(s.x),89);applySupply(s,7);assert.equal(shipmentCost(s.x),53);assert.deepEqual(s.units.map(u=>u.ready),[1,11]);assert.equal(s.history[0].delta,6);
 const original=copy(s);assert.equal(applySupply(s,8),false);assert.deepEqual(s,original);resume(s);tick(s);assert.equal(applySupply(s,1),false);
});
test('preview never changes orders, attempts use the stated probability and retain all targets',()=>{
 const s=create();const before=[...s.units[0].route];const p=previewSwap(s,0,0,2);assert.deepEqual(s.units[0].route,before);assert.ok(p.delta<0);const r=commitSwap(s);assert.ok(r.accepted);assert.equal(s.preview,null);assert.deepEqual([...s.units[0].route].sort(),[0,1,2]);assert.equal(previewSwap(s,0,0,9),null);assert.equal(previewSwap(s,3,0,1),null);
 const worse=swap(s,0,0,2);assert.equal(worse.accepted,worse.delta<=0||worse.random<Math.exp(-worse.delta/worse.temperature));assert.ok(worse.temperature<r.temperature);
});
test('live replanning freezes the world and forbids revisiting picked groups',()=>{
 const s=create();swap(s,0,0,2);resume(s);for(let n=0;n<260;n++)tick(s);assert.ok(s.units[0].visited.includes(0));assert.equal(previewSwap(s,0,0,2),null);previewSwap(s,1,0,1);const before=copy(s);tick(s);assert.deepEqual(s,before);assert.ok(s.paused);
});
test('energy forecast agrees with the actual flight for every pair of routes',()=>{
 for(const a of perms)for(const b of perms){const s=create();s.config.budget=1000;s.energy=1000;applySupply(s,7);s.units[0].route=[...a];s.units[1].route=[...b];const expected=s.energy-forecast(s).energy;finish(s);assert.equal(s.phase,'won');assert.ok(Math.abs(s.energy-expected)<1e-8,`${a}/${b}: ${s.energy} vs ${expected}`);}
});
test('best routes are scoped to frozen time and supply; reject does not silently change a plan',()=>{
 const s=create(1);applySupply(s,7);pause(s);const saved=copy(s.best),routes=s.units.map(u=>[...u.route]);const r=swap(s,1,2,1);assert.equal(r.accepted,false);assert.deepEqual(s.units.map(u=>u.route),routes);assert.equal(s.best.value,saved.value);
 s.heat=18;swap(s,1,2,1);restore(s);assert.deepEqual(s.units.map(u=>u.route),saved.routes);assert.equal(applySupply(s,6),false);const fresh=create();pause(fresh);applySupply(fresh,7);assert.equal(fresh.best,null);pause(s);resume(s);tick(s);assert.equal(s.best,null);
});
test('scarcity mission cannot be solved by any unchanged-supply complete route',()=>{
 for(const a of perms)for(const b of perms){const s=create(1);s.units[0].route=[...a];s.units[1].route=[...b];assert.equal(finish(s).phase,'lost');}
});
test('scarcity starts in a strict swap local minimum; annealing escapes it and wins',()=>{
 const s=create(1);applySupply(s,7);const initial=forecast(s).energy;assert.ok(initial>s.energy);
 for(let j=0;j<2;j++)for(const [a,b] of [[0,1],[0,2],[1,2]]){assert.ok(previewSwap(s,j,a,b).delta>0);}
 assert.equal(finish(copy(s)).phase,'lost');s.heat=18;
 const up=swap(s,1,2,1);assert.ok(up.accepted&&up.delta>0);const down=swap(s,1,0,2);assert.ok(down.accepted&&down.delta<0);assert.ok(forecast(s).energy<initial);finish(s);assert.equal(s.phase,'won');assert.equal(s.saved,6);assert.ok(s.energy>0);
});
test('changed conditions reverse the supply choice and defeat the memorized route',()=>{
 const s=create(2);applySupply(s,1);assert.equal(shipmentCost(s.x,s.config.cost),27);s.units[0].route=[0,1,2];s.units[1].route=[2,1,0];assert.equal(finish(copy(s)).phase,'lost');s.units[0].route=[2,1,0];s.units[1].route=[0,1,2];finish(s);assert.equal(s.phase,'won');assert.equal(s.saved,6);
});
test('a beginner can win with two visible improving swaps; completion stays terminal',()=>{
 const s=create();swap(s,0,2,0);swap(s,1,2,0);finish(s);assert.equal(s.phase,'won');assert.equal(s.saved,6);const done=copy(s);for(let i=0;i<100;i++)tick(s);assert.deepEqual(s,done);assert.equal(previewSwap(s,0,0,1),null);
});

test('search budget survives reheating and pausing; delivered supply cannot be undone',()=>{
 const s=create();for(let n=0;n<8;n++){pause(s);s.heat=18;const [a,b]=s.units[0].route;previewSwap(s,0,a,b);assert.ok(commitSwap(s));}assert.equal(s.scans,0);previewSwap(s,0,s.units[0].route[0],s.units[0].route[1]);const before=copy(s);assert.equal(commitSwap(s),null);assert.deepEqual(s,before);applySupply(s,7);assert.equal(applySupply(s,1),false);assert.equal(s.scans,0);
});

test('taking the cheapest transport cell first consumes capacity needed by the other squad',()=>{
 const s=create(2),supply=[...s.config.supply],demand=[...s.config.demand],x=[[0,0],[0,0]];
 const cells=s.config.cost.flatMap((r,i)=>r.map((cost,j)=>({i,j,cost}))).sort((a,b)=>a.cost-b.cost);
 for(const {i,j} of cells){const q=Math.min(supply[i],demand[j]);x[i][j]=q;supply[i]-=q;demand[j]-=q;}
 assert.deepEqual(x,[[6,3],[0,5]]);assert.equal(shipmentCost(x,s.config.cost),52);
 applySupply(s,1);assert.deepEqual(s.x,[[1,8],[5,0]]);assert.equal(shipmentCost(s.x,s.config.cost),27);
 assert.equal(finish(create(2)).phase,'lost');
});

test('final mission also requires escaping a local minimum after the obvious beta improvement',()=>{
 const s=create(2);applySupply(s,1);swap(s,1,1,0);assert.ok(forecast(s).energy>s.energy);
 for(let j=0;j<2;j++)for(const [a,b] of [[0,1],[0,2],[1,2]])assert.ok(previewSwap(s,j,a,b).delta>=-1e-8);
 s.heat=18;s.step=0;assert.ok(swap(s,0,1,2).accepted);assert.ok(swap(s,0,0,2).accepted);assert.equal(finish(s).phase,'won');
});

import {commitSupply} from '../site/game/tactics/engine.js';
import {inspectCycle,pivot} from '../site/game/tactics/supply.js';
test('manual cycles work in both directions and preserve all stock and demand',()=>{
 for(const ids of [[3,2,0,1],[3,1,0,2]]){
  const s=create();for(let n=1;n<4;n++)assert.deepEqual(inspectCycle(s.x,ids.slice(0,n)),{ok:true,complete:false});
  const move=commitSupply(s,ids,6);assert.ok(move.ok);assert.deepEqual(s.x,[[7,1],[0,6]]);assert.equal(move.change,-36);assert.equal(move.unitDelta,-6);
  assert.deepEqual(move.beforePotentials,{u:[0,2],v:[4,7],reduced:[[0,0],[0,-6]]});assert.ok(move.afterPotentials.reduced.flat().every(v=>v>=0));
  assert.deepEqual(s.x.map(r=>r.reduce((a,b)=>a+b)),s.config.supply);assert.deepEqual([s.x[0][0]+s.x[1][0],s.x[0][1]+s.x[1][1]],s.config.demand);
  const saved=copy(s);assert.equal(commitSupply(s,[2,3,1,0],6).ok,false);assert.deepEqual(s,saved);
 }
});
test('invalid and incomplete supply moves preserve the entire game state',()=>{
 for(const [ids,q] of [[[0],6],[[3,0],6],[[3,2,3],6],[[3,2],6],[[3,2,0,1],0],[[3,2,0,1],2.5],[[3,2,0,1],5],[[3,2,0,1],7]]){
  const s=create(),before=copy(s);assert.equal(commitSupply(s,ids,q).ok,false);assert.deepEqual(s,before);
 }
 const s=create();resume(s);tick(s);const before=copy(s);assert.equal(commitSupply(s,[3,2,0,1],6).ok,false);assert.deepEqual(s,before);
});
test('changed stock requires a new theta, not the memorized tutorial answer',()=>{
 for(const ids of [[2,3,1,0],[2,0,1,3]]){
  const s=create(2),before=copy(s);assert.equal(commitSupply(s,ids,6).ok,false);assert.deepEqual(s,before);
  const move=commitSupply(s,ids,5);assert.ok(move.ok);assert.equal(move.change,-25);assert.deepEqual(s.x,[[1,8],[5,0]]);assert.deepEqual(s.units.map(u=>u.ready),[8,2]);
  s.units[0].route=[2,1,0];s.units[1].route=[0,1,2];assert.equal(finish(s).phase,'won');
 }
});
test('manual pivot optimum agrees with exhaustive feasible integer supply plans',()=>{
 for(let mission=0;mission<3;mission++){
  const s=create(mission),ids=mission===2?[2,3,1,0]:[3,2,0,1],move=pivot(s.x,s.config.cost,ids,mission===2?5:6),costs=[];
  for(let q=0;q<=s.config.supply[0];q++){const x=matrix(q,s.config.supply,s.config.demand);if(x.flat().every(n=>n>=0))costs.push(shipmentCost(x,s.config.cost));}
  assert.equal(shipmentCost(move.x,s.config.cost),Math.min(...costs));
 }
});
