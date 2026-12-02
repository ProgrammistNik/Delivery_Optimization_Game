import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateScene,demands,shipments,evaluate,initialRoutes,rng,routeErrors} from '../src/model.js';
import {transport} from '../src/transport.js';
import {anneal,accept} from '../src/anneal.js';
import {exact} from '../src/exact.js';
const load=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
test('accepted numerical example and 28 combinations',()=>{
 const s=load('small'); validateScene(s);
 const x=transport(s.supply,demands(s),s.cost).x;
 assert.deepEqual(x,[[7,1],[0,6]]);
 const v=evaluate(s,x,[[[1,2]],[[1,2]]]);
 assert.deepEqual(v.scenarios.map(w=>w.total),[149,161,191]); assert.equal(v.total,161);
 const control=exact(s); assert.equal(control.count,28); assert.equal(control.score.total,161);
});
test('transport simplex matches independent enumeration on 200 balanced cases',()=>{
 const random=rng(123);
 for(let k=0;k<200;k++){
 const a=[1+Math.floor(random()*9),1+Math.floor(random()*9)],b0=1+Math.floor(random()*(a[0]+a[1]-1)),b=[b0,a[0]+a[1]-b0];
 const c=Array.from({length:2},()=>Array.from({length:2},()=>Math.floor(random()*15)));
 const r=transport(a,b,c); let expected=Infinity;
 for(let z=Math.max(0,b0-a[1]);z<=Math.min(a[0],b0);z++)expected=Math.min(expected,z*c[0][0]+(a[0]-z)*c[0][1]+(b0-z)*c[1][0]+(a[1]-b0+z)*c[1][1]);
 assert.equal(r.cost,expected); assert.equal(r.basis.length,3);
 }
});
test('degenerate three by three transportation problem',()=>{
 const r=transport([1,1,1],[1,1,1],[[9,1,8],[8,9,1],[1,8,9]]);
 assert.equal(r.cost,3); assert.equal(r.basis.length,5); assert.deepEqual(r.x,[[0,1,0],[0,0,1],[1,0,0]]);
});
test('teaching pivot preserves balances and lowers shipment cost by 36',()=>{
 const s=load('small'),r=transport(s.supply,demands(s),s.cost,shipments(s,1));
 assert.equal(r.log[0].cost,89); assert.equal(r.cost,53); assert.equal(r.log[1].theta,6);
});
test('late depot makes cheapest shipments worse for whole system',()=>{
 const s=load('readiness'),x=transport(s.supply,demands(s),s.cost).x;
 assert.ok(exact(s).score.total<exact(s,{x}).score.total);
});
test('seeded search reproducible and best never deteriorates',()=>{
 const s=load('fleet');validateScene(s);const x=shipments(s,6);
 const a=anneal(s,x,{steps:200}),b=anneal(s,x,{steps:200});
 assert.deepEqual(a,b); assert.deepEqual(routeErrors(s,a.routes),[]);
 assert.ok(a.evaluations<=201);
 assert.ok(a.history.every((v,i)=>i===0||v.best<=a.history[i-1].best));
 assert.ok(a.value<=evaluate(s,x,initialRoutes(s)).total);
});
test('temperature governs acceptance, improvements always accepted',()=>{
 assert.equal(accept(-10,0.1,0.99),true);
 assert.equal(accept(10,20,0.5),true); assert.equal(accept(10,1,0.5),false);
});
test('invalid inputs and infeasible indivisible orders rejected',()=>{
 const s=load('small');s.scenarios[0].probability=0.9;assert.throws(()=>validateScene(s));
 const t=load('small');t.depots[0].vehicles=2;t.capacity=4;t.depots[0].customers=[{q:3,earliest:0,latest:30,service:0},{q:3,earliest:0,latest:30,service:0},{q:2,earliest:0,latest:30,service:0}];
 t.supply=[6,6];t.depots[0].distance=Array.from({length:4},(_,i)=>Array.from({length:4},(_,j)=>i===j?0:1));t.depots[0].time=t.depots[0].distance;
 t.depots[1].customers.forEach(c=>c.q=2);
 assert.throws(()=>validateScene(t),/Заказы не помещаются/);
 assert.throws(()=>evaluate(load('small'),[[7,1],[0,6]],[[[1,1]],[[1,2]]]));
});
test('empty vehicle costs zero and early arrival waits',()=>{
 const s=load('small');s.depots[0].vehicles=2;s.depots[0].customers[0].earliest=18;
 const r=evaluate(s,shipments(s,7),[[[1,2],[]],[[1,2]]]);
 assert.equal(r.scenarios[0].details.length,2);
 assert.equal(r.scenarios[0].details[0].visits[0].start,18);
 assert.equal(r.scenarios[0].details[0].finish,30);
});
test('max criterion and file fixtures are supported',()=>{
 for(const name of ['small','readiness','shift','fleet'])validateScene(load(name));
 const s=load('small'),x=shipments(s,7),a=anneal(s,x,{steps:30,criterion:'max'});
 assert.equal(a.value,evaluate(s,x,a.routes).max);
});

