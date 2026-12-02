import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {evaluate,shipments,demands,initialRoutes,routeErrors,validateScene} from './src/model.js';
import {transport} from './src/transport.js';
import {anneal} from './src/anneal.js';
import {exact} from './src/exact.js';
const load=name=>JSON.parse(readFileSync('app/data/'+name+'.json'));
const median=values=>{const v=[...values].sort((a,b)=>a-b);return (v[(v.length-1)>>1]+v[v.length>>1])/2;};
const small=load('small'),readiness=load('readiness'),fleet=load('fleet'),mixed=load('fleet-mixed'),risk=load('small-risk');
for(const s of [small,readiness,fleet,mixed,risk])validateScene(s);
const pivot=transport(small.supply,demands(small),small.cost,[[1,7],[6,0]]);
assert.deepEqual(pivot.log[1].x,[[7,1],[0,6]]);
const r=[[[1,2]],[[1,2]]];
const breakdown=[7,1].map(z=>({x:shipments(readiness,z),score:evaluate(readiness,shipments(readiness,z),r)}));
const comparisons={};
for(const [name,scene] of [['fleet',fleet],['fleet-mixed',mixed]]){
 const x=transport(scene.supply,demands(scene),scene.cost).x,runs=[];
 for(let seed=0;seed<30;seed++)for(const greedy of [true,false]){
  const a=anneal(scene,x,{seed,greedy});
  const invalid=a.history.filter(e=>e.feasible===false).length;
  const acceptanceRejected=a.history.filter(e=>e.feasible===true&&!e.accepted).length;
  assert.equal(invalid,a.rejected);
  assert.deepEqual(routeErrors(scene,a.routes),[]);
  runs.push({seed,method:greedy?'greedy':'anneal',value:a.value,infeasibleRejected:invalid,acceptanceRejected,acceptedWorse:a.history.filter(e=>e.accepted&&e.delta>0).length,routes:a.routes});
 }
 comparisons[name]={runs,equalInvalidSeeds:Array.from({length:30},(_,i)=>runs[i*2].infeasibleRejected===runs[i*2+1].infeasibleRejected).filter(Boolean).length,medianGreedy:median(runs.filter(r=>r.method==='greedy').map(r=>r.value)),medianAnneal:median(runs.filter(r=>r.method==='anneal').map(r=>r.value))};
}
const valid=[[[1,3],[2,4,5,6]],[[1,2],[3,4,5,6]]];
const invalid=[[[1,2],[3,4,5,6]],[[1,2],[3,4,5,6]]];
assert.deepEqual(routeErrors(mixed,valid),[]);assert.ok(routeErrors(mixed,invalid).length);
const x=transport(risk.supply,demands(risk),risk.cost).x;
const mean=exact(risk,{x,criterion:'total'}),max=exact(risk,{x,criterion:'max'});
assert.notDeepEqual(mean.routes,max.routes);
assert.ok(Math.abs(mean.score.total-172.7)<1e-8);assert.equal(max.score.max,218);
const data={pivot:pivot.log[1],readiness:breakdown,comparisons,mixedWitness:{valid,invalid,invalidErrors:routeErrors(mixed,invalid)},criteria:{x,mean,max},acceptance:[2,20,100].map(T=>({T,delta:8,probability:Math.exp(-8/T)}))};
writeFileSync('docs/results/review.json',JSON.stringify(data,null,2)+'\n');
console.log(JSON.stringify({pivot:data.pivot,readiness:breakdown.map(v=>({x:v.x,supply:v.score.supply,travel:v.score.travel,time:v.score.time,late:v.score.late,total:v.score.total})),fleet:Object.fromEntries(Object.entries(comparisons).map(([name,v])=>[name,{equalInvalidSeeds:v.equalInvalidSeeds,greedy:v.medianGreedy,anneal:v.medianAnneal,seed0:v.runs.slice(0,2)}])),criteria:{mean:mean.score.total,max:mean.score.max,meanRoutes:mean.routes,robustMean:max.score.total,robustMax:max.score.max,robustRoutes:max.routes},acceptance:data.acceptance},null,2));
