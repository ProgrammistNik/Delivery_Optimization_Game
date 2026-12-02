import { writeFileSync } from 'node:fs';
const matrix = [[0,2,3],[2,0,1],[3,1,0]];
const small = {
  name: 'Малый пример', supply:[8,6], capacity:7, cost:[[4,7],[6,3]], haul:[[10,30],[25,12]],
  prices:{km:2,minute:1,late:3}, budget:170, seed:42, weatherSeed:19,
  scenarios:[{multiplier:1,probability:0.5},{multiplier:1.5,probability:0.3},{multiplier:2.5,probability:0.2}],
  depots:[[4,3],[5,2]].map((q,j)=>({vehicles:1, customers:q.map((q,i)=>({q,earliest:0,latest:(j?45:20)+i*5,service:2})),distance:matrix,time:matrix.map(r=>r.map(v=>2*v))}))
};
const counter = structuredClone(small);
counter.name='Цена ожидания'; counter.haul=[[5,5],[5,40]]; counter.budget=170;
function scene(n, vehicles, capacity, name) {
  const coords=[[0,0],[2,1],[5,1],[1,4],[5,5],[3,7],[7,3]].slice(0,n+1);
  const distance=coords.map(a=>coords.map(b=>Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])*10)/10));
  const s=structuredClone(small);
  s.name=name; s.capacity=capacity; s.supply=[n*2+2,n*2-2]; s.budget=n===3?310:620;
  s.depots=[0,1].map(j=>({vehicles,customers:Array.from({length:n},(_,i)=>({q:2,earliest:0,latest:([35,20,55,45,70,40][i])+j*20,service:2})),distance,time:distance.map(row=>row.map(v=>2*v)),coords}));
  return s;
}
const sets={'small':small,'readiness':counter,'shift':scene(3,1,6,'Шесть адресов'),'fleet':scene(6,2,6,'Две машины на район')};
for (const [name,data] of Object.entries(sets)) writeFileSync(new URL('../app/data/'+name+'.json',import.meta.url),JSON.stringify(data,null,2)+'\n');

