import {readFileSync,writeFileSync} from 'node:fs';
const mixed=JSON.parse(readFileSync('app/data/fleet.json'));
mixed.name='Разные объёмы заказов';
[[4,3,2,1,1,1],[3,3,2,2,1,1]].forEach((q,j)=>q.forEach((v,i)=>mixed.depots[j].customers[i].q=v));
const risk=JSON.parse(readFileSync('app/data/small.json'));
risk.name='Ожидание и максимум выбирают разные пути';
risk.depots[0].customers[0].latest=24;
risk.depots[0].customers[1].latest=16;
for(const [name,value] of [['fleet-mixed',mixed],['small-risk',risk]])writeFileSync('app/data/'+name+'.json',JSON.stringify(value,null,2)+'\n');
