import { evaluate, shipments, supplyRange, clone, sum } from './model.js';

export function permutations(values) {
  if (values.length === 0) return [[]];
  return values.flatMap((v, i) => permutations(values.filter((_, j) => j !== i)).map(rest => [v, ...rest]));
}

export function exact(s, options = {}) {
  const { x = null, criterion = 'total' } = options;
  if (sum(s.depots.map(d => d.customers.length)) > 6) throw new Error('Точный контроль ограничен шестью адресами');
  if (!['total', 'max'].includes(criterion)) throw new Error('Неизвестный критерий');
  const choices = s.depots.map(d => permutations(d.customers.map((_, i) => i + 1)).flatMap(order => {
    const cuts = d.vehicles === 1 ? [[order]] : Array.from({ length: order.length + 1 }, (_, k) => [order.slice(0, k), order.slice(k)]);
    return cuts.filter(routes => routes.every(route => sum(route.map(v => d.customers[v - 1].q)) <= s.capacity));
  }));
  const [low, high] = supplyRange(s);
  if ((x ? 1 : high - low + 1) * choices[0].length * choices[1].length > 200000) throw new Error('Too many combinations for exact verification');
  let best = null, count = 0;
  for (let z = x ? x[0][0] : low; z <= (x ? x[0][0] : high); z++) {
    const supply = x ?? shipments(s, z);
    for (const a of choices[0]) for (const b of choices[1]) {
      const routes = [a, b], score = evaluate(s, supply, routes);
      count++;
      if (!best || score[criterion] < best.score[criterion]) best = { x: clone(supply), routes: clone(routes), score };
    }
  }
  return { ...best, count, criterion };
}
