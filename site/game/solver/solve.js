import {validateScene,demands,evaluate,supplyErrors,routeErrors} from './model.js';
import {transport} from './transport.js';
import {anneal} from './anneal.js';

export function solveScene(scene, options = {}) {
  validateScene(scene);
  const start=performance.now();
  const supply=transport(scene.supply,demands(scene),scene.cost);
  const search=anneal(scene,supply.x,options);
  const score=evaluate(scene,supply.x,search.routes);
  const checks={supply:supplyErrors(scene,supply.x),routes:routeErrors(scene,search.routes)};
  return {scene,supply,search,score,checks,elapsedMs:performance.now()-start};
}

