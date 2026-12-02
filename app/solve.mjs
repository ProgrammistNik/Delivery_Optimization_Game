import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { validateScene, demands, evaluate } from './src/model.js';
import { transport } from './src/transport.js';
import { anneal } from './src/anneal.js';
import { exact } from './src/exact.js';
try {
  const [file, output, criterion='total'] = process.argv.slice(2);
  if (!file || !output) throw new Error('node app/solve.mjs input.json output.json [total|max]');
  const scene=JSON.parse(readFileSync(file,'utf8'));
  validateScene(scene);
  const start=performance.now();
  const supply=transport(scene.supply,demands(scene),scene.cost);
  const search=anneal(scene,supply.x,{criterion});
  const result={scene,supply,search,score:evaluate(scene,supply.x,search.routes),elapsedMs:performance.now()-start};
  if (scene.depots.reduce((v,d)=>v+d.customers.length,0)<=6) result.control=exact(scene,{criterion});
  writeFileSync(output,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({output,cost:result.score[criterion],evaluations:search.evaluations,elapsedMs:result.elapsedMs}));
} catch(error) { console.error(error.message); process.exitCode=1; }

