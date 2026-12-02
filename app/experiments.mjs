import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {validateScene,demands,evaluate,initialRoutes,rng,clone} from './src/model.js';
import {transport} from './src/transport.js';
import {anneal} from './src/anneal.js';
import {exact} from './src/exact.js';
const load=n=>JSON.parse(readFileSync('app/data/'+n+'.json'));
const results={date:new Date().toISOString(),node:process.version,platform:process.platform,architecture:process.arch,cases:{},runs:[],sensitivity:[],criteria:[],parameters:[]};
for(const name of ['small','readiness','shift','fleet']){
 const s=load(name);validateScene(s);const supply=transport(s.supply,demands(s),s.cost);
 const baseline=initialRoutes(s),small=s.depots.reduce((a,d)=>a+d.customers.length,0)<=6;
 results.cases[name]={input:s,supply:supply.x,nearest:evaluate(s,supply.x,baseline),...(small?{global:exact(s),conditional:exact(s,{x:supply.x})}:{})};
 for(let seed=0;seed<30;seed++){
  const random=rng(seed),randomRoutes=clone(baseline);
  for(const district of randomRoutes)for(const route of district)for(let i=route.length-1;i>0;i--){const k=Math.floor(random()*(i+1));[route[k],route[i]]=[route[i],route[k]];}
  for(const method of ['nearest','random','greedy','anneal']){
   const start=performance.now();
   const search=['greedy','anneal'].includes(method)?anneal(s,supply.x,{seed,steps:3000,greedy:method==='greedy'}):null;
   const score=evaluate(s,supply.x,search?.routes??(method==='random'?randomRoutes:baseline));
   results.runs.push({case:name,seed,method,value:score.total,evaluations:search?.evaluations??1,rejected:search?.rejected??0,ms:performance.now()-start});
   if(name==='fleet'&&seed===0&&method==='anneal')results.trace=search.history.filter((_,i)=>i%25===0);
  }
 }
 for(const criterion of ['total','max']){
  const search=anneal(s,supply.x,{criterion});
  results.criteria.push({case:name,criterion,routes:search.routes,score:evaluate(s,supply.x,search.routes),...(small?{control:exact(s,{x:supply.x,criterion}).score}:{})});
 }
}
for(const price of [1,3,9]){
 const s=load('shift');s.prices.late=price;const t=transport(s.supply,demands(s),s.cost),v=exact(s,{x:t.x});
 results.sensitivity.push({parameter:'late',value:price,routes:v.routes,score:v.score});
}
for(const haul of [5,20,40]){
 const s=load('readiness');s.haul[1][1]=haul;const t=transport(s.supply,demands(s),s.cost);
 results.sensitivity.push({parameter:'haul22',value:haul,sequential:exact(s,{x:t.x}),global:exact(s)});
}
const s=load('fleet'),x=transport(s.supply,demands(s),s.cost).x;
for(const steps of [100,1000,3000])for(const temperature of [2,20,100])for(let seed=0;seed<30;seed++){
 const a=anneal(s,x,{steps,temperature,seed});
 results.parameters.push({steps,temperature,seed,value:a.value,evaluations:a.evaluations,rejected:a.rejected});
}
mkdirSync('docs/results',{recursive:true});
writeFileSync('docs/results/experiments.json',JSON.stringify(results,null,2)+'\n');
const keys=Object.keys(results.runs[0]);
writeFileSync('docs/results/runs.csv',keys.join(',')+'\n'+results.runs.map(r=>keys.map(k=>r[k]).join(',')).join('\n')+'\n');
console.log(JSON.stringify({runs:results.runs.length,parameterRuns:results.parameters.length,cases:Object.fromEntries(Object.entries(results.cases).map(([n,v])=>[n,{nearest:v.nearest.total,global:v.global?.score.total,conditional:v.conditional?.score.total}]))}));

