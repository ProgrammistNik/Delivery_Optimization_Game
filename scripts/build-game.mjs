import {cpSync,mkdirSync} from 'node:fs';
mkdirSync('site/game/solver',{recursive:true});mkdirSync('site/game/data',{recursive:true});
for(const name of ['model','transport','anneal','exact','solve'])cpSync('app/src/'+name+'.js','site/game/solver/'+name+'.js');
for(const name of ['small','readiness','shift','fleet-mixed'])cpSync('app/data/'+name+'.json','site/game/data/'+name+'.json');
console.log('Game solver and fixtures copied');

