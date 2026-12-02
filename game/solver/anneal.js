import { rng, clone, routeErrors, evaluate, initialRoutes } from './model.js';

export function accept(delta, temperature, u) {
  if (!Number.isFinite(delta) || !Number.isFinite(temperature) || temperature <= 0 || !Number.isFinite(u) || u < 0 || u >= 1) throw new Error('Некорректные параметры принятия хода');
  return delta <= 0 || u < Math.exp(-delta / temperature);
}

export function neighbor(routes, random) {
  const result = clone(routes);
  const j = Math.floor(random() * result.length);
  const flat = result[j].flatMap((route, k) => k ? [0, ...route] : route);
  if (flat.length < 2) return result;
  let a = Math.floor(random() * flat.length), b = Math.floor(random() * (flat.length - 1));
  if (b >= a) b++;
  if (a > b) [a, b] = [b, a];
  if (random() < 0.5) [flat[a], flat[b]] = [flat[b], flat[a]];
  else flat.splice(a, b - a + 1, ...flat.slice(a, b + 1).reverse());
  const split = [[]];
  for (const v of flat) if (v === 0) split.push([]); else split.at(-1).push(v);
  result[j] = split;
  return result;
}

export function anneal(s, x, options = {}) {
  const { steps = 3000, temperature = 20, minimum = 0.1, seed = s.seed, criterion = 'total', greedy = false } = options;
  if (!Number.isInteger(steps) || steps < 2 || steps > 100000 || !Number.isFinite(temperature) || !Number.isFinite(minimum) || minimum <= 0 || temperature < minimum || !Number.isInteger(seed) || !['total', 'max'].includes(criterion)) throw new Error('Некорректные параметры поиска');
  const random = rng(seed);
  let current = clone(options.routes ?? initialRoutes(s));
  let currentValue = evaluate(s, x, current)[criterion];
  let best = clone(current), bestValue = currentValue, evaluations = 1, rejected = 0;
  const history = [{ step: 0, current: currentValue, best: bestValue }];
  for (let t = 0; t < steps; t++) {
    const T = temperature * (minimum / temperature) ** (t / (steps - 1));
    const candidate = neighbor(current, random);
    if (routeErrors(s, candidate).length) {
      rejected++;
      history.push({ step: t + 1, temperature: T, feasible: false, accepted: false, current: currentValue, best: bestValue });
      continue;
    }
    const value = evaluate(s, x, candidate)[criterion], delta = value - currentValue, u = random();
    evaluations++;
    const accepted = greedy ? delta <= 0 : accept(delta, T, u);
    if (accepted) { current = candidate; currentValue = value; }
    if (currentValue < bestValue) { bestValue = currentValue; best = clone(current); }
    history.push({ step: t + 1, temperature: T, feasible: true, candidate: value, delta, u, accepted, current: currentValue, best: bestValue });
  }
  return { routes: best, value: bestValue, evaluations, rejected, history, options: { steps, temperature, minimum, seed, criterion, greedy } };
}
