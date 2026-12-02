import { readFileSync, writeFileSync } from 'node:fs';
import { solveScene } from './src/solve.js';
import { exact } from './src/exact.js';
try {
  const [file, output, criterion='total'] = process.argv.slice(2);
  if (!file || !output) throw new Error('node app/solve.mjs input.json output.json [total|max]');
  const scene=JSON.parse(readFileSync(file,'utf8'));
  const result=solveScene(scene,{criterion});
  if (scene.depots.reduce((v,d)=>v+d.customers.length,0)<=6) result.control=exact(scene,{criterion});
  writeFileSync(output,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({output,cost:result.score[criterion],evaluations:result.search.evaluations,elapsedMs:result.elapsedMs}));
} catch(error) { console.error(error.message); process.exitCode=1; }

