import {writeFileSync} from 'node:fs';
import {create,applySupply,previewSwap,commitSwap,restore,forecast,resume,tick,copy} from '../site/game/tactics/engine.js';
const finish=s=>{resume(s);for(let n=0;n<2000&&s.phase==='playing';n++)tick(s);return s.phase==='won';};
let seed=1234567;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const pairs=[[0,1],[0,2],[1,2]];
const results=[];
for(let m=0;m<3;m++){
 let wins=0;for(let run=0;run<1000;run++){const s=create(m);applySupply(s);s.heat=18;for(let k=0;k<8;k++){const j=Math.floor(random()*2),[a,b]=pairs[Math.floor(random()*3)];previewSwap(s,j,a,b);commitSwap(s);}restore(s);if(finish(s))wins++;}
 const greedy=create(m);applySupply(greedy);greedy.heat=.01;let steps=0;for(let k=0;k<8;k++){let best=null;for(let j=0;j<2;j++)for(const [a,b] of pairs){const p=previewSwap(greedy,j,a,b);if(p.delta<0&&(!best||p.delta<best.delta))best={j,a,b,delta:p.delta};}if(!best)break;previewSwap(greedy,best.j,best.a,best.b);commitSwap(greedy);steps++;}const expected=forecast(greedy).energy,available=greedy.energy;const greedyWin=finish(greedy);
 results.push({mission:m+1,randomWins:wins,randomRuns:1000,greedyWin,greedySteps:steps,expected,available});
}

const report={seed:1234567,randomPolicy:'Correct supply, 8 random same-unit swaps, temperature 18 with cooling, restore best, no midflight changes',greedyPolicy:'Correct supply, choose the best strictly improving swap with exact evaluations, stop at local minimum, no midflight changes',results};
writeFileSync(new URL('../docs/results/tactics-balance.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
