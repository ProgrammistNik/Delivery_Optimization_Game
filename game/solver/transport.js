import { EPS, sum, clone } from './model.js';

export function transport(supply, demand, cost, initial = null) {
  const m = supply.length, n = demand.length;
  if (!m || !n || m > 20 || n > 20 || [...supply, ...demand].some(v => !Number.isInteger(v) || v <= 0) || sum(supply) !== sum(demand)) throw new Error('Некорректные балансы транспортной задачи');
  if (cost.length !== m || cost.some(row => row.length !== n || row.some(v => !Number.isFinite(v) || v < 0))) throw new Error('Некорректные тарифы');
  const x = initial ? clone(initial) : Array.from({ length: m }, () => Array(n).fill(0));
  if (!initial) {
    const a = [...supply], b = [...demand];
    let i = 0, j = 0;
    while (i < m && j < n) {
      const q = Math.min(a[i], b[j]);
      x[i][j] = q;
      a[i] -= q;
      b[j] -= q;
      if (!a[i]) i++;
      if (!b[j]) j++;
    }
  }
  if (x.length !== m || x.some(row => row.length !== n || row.some(v => !Number.isInteger(v) || v < 0)) || x.some((row, i) => sum(row) !== supply[i]) || demand.some((b, j) => sum(x.map(row => row[j])) !== b)) throw new Error('Начальный план нарушает балансы');
  const parent = Array.from({ length: m + n }, (_, i) => i);
  function root(i) { while (parent[i] !== i) i = parent[i]; return i; }
  const basis = new Set();
  function add(i, j, required) {
    const a = root(i), b = root(m + j);
    if (a === b) {
      if (required) throw new Error('Начальный план должен быть опорным');
      return;
    }
    parent[a] = b;
    basis.add(i * n + j);
  }
  x.forEach((row, i) => row.forEach((v, j) => { if (v > 0) add(i, j, true); }));
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) if (!basis.has(i * n + j)) add(i, j, false);
  const value = () => sum(x.flatMap((row, i) => row.map((v, j) => v * cost[i][j])));
  const log = [{ iteration: 0, cost: value(), x: clone(x) }];
  for (let iteration = 1; iteration <= 10000; iteration++) {
    const adj = Array.from({ length: m + n }, () => []);
    for (const e of basis) {
      const i = Math.floor(e / n), j = e % n;
      adj[i].push([m + j, e]); adj[m + j].push([i, e]);
    }
    const potential = Array(m + n).fill(null);
    potential[0] = 0;
    const queue = [0];
    for (let q = 0; q < queue.length; q++) for (const [v, e] of adj[queue[q]]) if (potential[v] === null) {
      potential[v] = cost[Math.floor(e / n)][e % n] - potential[queue[q]];
      queue.push(v);
    }
    const reduced = cost.map((row, i) => row.map((v, j) => v - potential[i] - potential[m + j]));
    let enter = -1;
    for (let e = 0; e < m * n; e++) if (!basis.has(e) && reduced[Math.floor(e / n)][e % n] < -EPS) { enter = e; break; }
    if (enter < 0) return { x, cost: value(), basis: [...basis].sort((a, b) => a - b), reduced, log };
    const start = Math.floor(enter / n), target = m + enter % n;
    const visited = new Set([start]), prev = new Map(), search = [start];
    for (let q = 0; q < search.length; q++) for (const [v, e] of adj[search[q]]) if (!visited.has(v)) {
      visited.add(v); prev.set(v, [search[q], e]); search.push(v);
    }
    const path = [];
    for (let v = target; v !== start;) { const [u, e] = prev.get(v); path.push(e); v = u; }
    path.reverse();
    const minus = path.filter((e, k) => k % 2 === 0);
    const theta = Math.min(...minus.map(e => x[Math.floor(e / n)][e % n]));
    const leave = Math.min(...minus.filter(e => x[Math.floor(e / n)][e % n] === theta));
    const cycle = [{ cell: enter, sign: 1 }, ...path.map((e, k) => ({ cell: e, sign: k % 2 === 0 ? -1 : 1 }))];
    cycle.forEach(({ cell, sign }) => { x[Math.floor(cell / n)][cell % n] += sign * theta; });
    basis.delete(leave); basis.add(enter);
    log.push({ iteration, enter, leave, theta, delta: reduced[Math.floor(enter / n)][enter % n], cycle, cost: value(), x: clone(x) });
  }
  throw new Error('Превышен предел итераций транспортного метода');
}
