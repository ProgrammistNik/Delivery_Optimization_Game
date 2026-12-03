import {writeFileSync} from 'node:fs';
import {createMatch,forecast,cycleInfo,applyCycle,resetSupply,startRoutes,setSchedule,propose,decide,launch,finishRound,nextRound} from '../site/game/duel/engine.js';
import {accept} from '../site/game/solver/anneal.js';

const records=[];
for(let seed=1;seed<=30;seed++)for(const policy of ['plan','first-pair','mistakes']){
 const match=createMatch(seed);
 while(match.status==='playing'){
  const r=match.current;
  if(policy==='plan'){
   const before=forecast(r).total,c=r.x.flat().indexOf(0),cells=[c,c^1,c^3,c^2];
   applyCycle(r,cells,cycleInfo(r,cells).theta);
   if(forecast(r).total>before)resetSupply(r);
  }
  startRoutes(r);setSchedule(r,'fast');
  for(let i=0;i<(policy==='plan'?24:3);i++){
   let best={value:Infinity,j:0,a:1,b:2};
   if(policy==='plan')for(let j=0;j<2;j++){
    const route=r.routes[j][0];
    for(let a=0;a<route.length;a++)for(let b=a+1;b<route.length;b++){
     const routes=structuredClone(r.routes);
     [routes[j][0][a],routes[j][0][b]]=[routes[j][0][b],routes[j][0][a]];
     const value=forecast(r,routes).total;
     if(value<best.value)best={value,j,a:route[a],b:route[b]};
    }
   }
   const p=propose(r,best.j,best.a,best.b),expected=accept(p.delta,p.T,p.u);
   decide(r,policy==='mistakes'?!expected:expected);
  }
  launch(r);finishRound(match);if(match.status==='playing')nextRound(match);
 }
 records.push({seed,policy,status:match.status,hp:match.hp,botHp:match.botHp,rounds:match.rounds.map(r=>({round:r.round,player:r.score.total,bot:r.botScore.total,winner:r.winner,damage:r.damage}))});
}
const summary=Object.fromEntries(['plan','first-pair','mistakes'].map(policy=>{
 const rows=records.filter(r=>r.policy===policy);
 return [policy,{matches:rows.length,...Object.fromEntries(['won','lost','draw'].map(status=>[status,rows.filter(r=>r.status===status).length]))}];
}));
writeFileSync('docs/results/duel-balance.json',JSON.stringify({scope:'Deterministic software policies, not human playtests. Plan policy enumerates all single swaps to select proposals; this is a strong reference strategy, not an estimate of beginner success.',seeds:30,summary,records},null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
