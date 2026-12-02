export const EPS = 1e-9;
export const clone = value => structuredClone(value);
export const sum = values => values.reduce((a, b) => a + b, 0);

function number(value, name, min = 0, integer = false) {
  if (!Number.isFinite(value) || value < min || value > 1e6 || (integer && !Number.isInteger(value))) throw new Error('Некорректное поле: ' + name);
}

export function packing(depot, capacity) {
  const orders = depot.customers.map((c, i) => ({ id: i + 1, q: c.q })).sort((a, b) => b.q - a.q || a.id - b.id);
  const routes = Array.from({ length: depot.vehicles }, () => []);
  const loads = routes.map(() => 0);
  function place(i) {
    if (i === orders.length) return true;
    for (let k = 0; k < routes.length; k++) {
      if (loads[k] + orders[i].q > capacity) continue;
      routes[k].push(orders[i].id);
      loads[k] += orders[i].q;
      if (place(i + 1)) return true;
      routes[k].pop();
      loads[k] -= orders[i].q;
      if (loads[k] === 0) break;
    }
    return false;
  }
  return place(0) ? routes : null;
}

export function validateScene(s) {
  if (!s || !Array.isArray(s.supply) || s.supply.length !== 2 || !Array.isArray(s.depots) || s.depots.length !== 2) throw new Error('Нужны два склада и два депо');
  s.supply.forEach(v => number(v, 'запас', 1, true));
  number(s.capacity, 'вместимость', 1, true);
  for (const key of ['cost', 'haul']) {
    if (!Array.isArray(s[key]) || s[key].length !== 2 || s[key].some(row => !Array.isArray(row) || row.length !== 2)) throw new Error('Матрица ' + key + ' должна быть 2 × 2');
    s[key].flat().forEach(v => number(v, key));
  }
  let count = 0;
  for (const d of s.depots) {
    if (![1, 2].includes(d.vehicles) || !Array.isArray(d.customers) || !d.customers.length || d.customers.length > 12) throw new Error('Некорректное число машин или заказов');
    count += d.customers.length;
    for (const c of d.customers) {
      number(c.q, 'заказ', 1, true);
      for (const key of ['earliest', 'latest', 'service']) number(c[key], key);
      if (c.earliest > c.latest || c.q > s.capacity) throw new Error('Проверьте окно доставки и размер заказа');
    }
    const n = d.customers.length + 1;
    for (const key of ['distance', 'time']) {
      if (!Array.isArray(d[key]) || d[key].length !== n || d[key].some(row => !Array.isArray(row) || row.length !== n)) throw new Error('Размер матрицы дорог не совпадает с адресами');
      d[key].forEach((row, i) => row.forEach((v, j) => {
        number(v, key);
        if (i === j && v !== 0) throw new Error('Диагональ матрицы должна быть нулевой');
      }));
    }
    if (!packing(d, s.capacity)) throw new Error('Заказы не помещаются в доступные машины');
  }
  if (count > 12) throw new Error('В этой версии не больше 12 адресов');
  if (sum(s.supply) !== sum(demands(s))) throw new Error('Запас и спрос должны совпадать');
  if (!s.prices) throw new Error('Не заданы цены');
  for (const key of ['km', 'minute', 'late']) number(s.prices[key], key, 0.001);
  number(s.budget, 'бюджет', 0.001);
  if (!Array.isArray(s.scenarios) || !s.scenarios.length || s.scenarios.length > 30) throw new Error('Нужно от 1 до 30 сценариев');
  for (const w of s.scenarios) {
    number(w.multiplier, 'множитель времени', 0.001);
    number(w.probability, 'вероятность', 0.001);
  }
  if (Math.abs(sum(s.scenarios.map(w => w.probability)) - 1) > EPS) throw new Error('Сумма вероятностей должна быть 1');
  for (const key of ['seed', 'weatherSeed']) number(s[key], key, 0, true);
  return true;
}

export function demands(s) {
  return s.depots.map(d => sum(d.customers.map(c => c.q)));
}

export function supplyRange(s) {
  const [b] = demands(s);
  return [Math.max(0, b - s.supply[1]), Math.min(s.supply[0], b)];
}

export function shipments(s, z) {
  const [low, high] = supplyRange(s);
  if (!Number.isInteger(z) || z < low || z > high) throw new Error('Поставка выходит за допустимые границы');
  const b = demands(s)[0];
  return [[z, s.supply[0] - z], [b - z, s.supply[1] - b + z]];
}

export function supplyErrors(s, x) {
  if (!Array.isArray(x) || x.length !== 2 || x.some(row => !Array.isArray(row) || row.length !== 2)) return ['Нужна матрица поставок 2 × 2'];
  if (x.flat().some(v => !Number.isInteger(v) || v < 0)) return ['Объёмы поставок должны быть целыми и неотрицательными'];
  const b = demands(s);
  if (x.some((row, i) => sum(row) !== s.supply[i]) || b.some((v, j) => x[0][j] + x[1][j] !== v)) return ['Не соблюдён баланс поставок'];
  return [];
}

export function routeErrors(s, routes) {
  if (!Array.isArray(routes) || routes.length !== 2) return ['Нужны рейсы обоих районов'];
  const errors = [];
  for (let j = 0; j < 2; j++) {
    const d = s.depots[j];
    if (!Array.isArray(routes[j]) || routes[j].length !== d.vehicles || routes[j].some(r => !Array.isArray(r))) return ['Число рейсов не совпадает с числом машин'];
    const flat = routes[j].flat();
    if (flat.some(v => !Number.isInteger(v) || v < 1 || v > d.customers.length)) return ['В рейсе неизвестный адрес'];
    if (flat.length !== d.customers.length || new Set(flat).size !== d.customers.length) errors.push('Каждый адрес района ' + (j + 1) + ' должен встречаться один раз');
    routes[j].forEach((r, k) => {
      if (sum(r.map(v => d.customers[v - 1].q)) > s.capacity) errors.push('Перегружена машина ' + (k + 1) + ' района ' + (j + 1));
    });
  }
  return errors;
}

export function evaluate(s, x, routes) {
  const errors = [...supplyErrors(s, x), ...routeErrors(s, routes)];
  if (errors.length) throw new Error(errors.join('. '));
  const supply = sum(x.flatMap((row, i) => row.map((v, j) => v * s.cost[i][j])));
  const ready = s.depots.map((d, j) => Math.max(...s.supply.map((v, i) => x[i][j] > 0 ? s.haul[i][j] : 0)));
  const scenarios = s.scenarios.map(w => {
    let km = 0, minutes = 0, lateMinutes = 0;
    const details = [];
    routes.forEach((district, j) => district.forEach((route, k) => {
      if (!route.length) return;
      const d = s.depots[j];
      let t = ready[j], prev = 0, distance = 0;
      const visits = [];
      for (const v of route) {
        distance += d.distance[prev][v];
        t += d.time[prev][v] * w.multiplier;
        const c = d.customers[v - 1];
        const arrival = t;
        t = Math.max(t, c.earliest);
        const late = Math.max(0, t - c.latest);
        lateMinutes += late;
        visits.push({ id: v, arrival, start: t, late });
        t += c.service;
        prev = v;
      }
      distance += d.distance[prev][0];
      t += d.time[prev][0] * w.multiplier;
      km += distance;
      minutes += t;
      details.push({ district: j, vehicle: k, load: sum(route.map(v => d.customers[v - 1].q)), ready: ready[j], finish: t, distance, visits });
    }));
    const travel = km * s.prices.km, time = minutes * s.prices.minute, late = lateMinutes * s.prices.late;
    return { ...w, supply, travel, time, late, total: supply + travel + time + late, details };
  });
  const mean = key => sum(scenarios.map(w => w[key] * w.probability));
  return { supply, ready, travel: mean('travel'), time: mean('time'), late: mean('late'), total: mean('total'), max: Math.max(...scenarios.map(w => w.total)), scenarios };
}

export function initialRoutes(s) {
  return s.depots.map(d => packing(d, s.capacity).map(route => {
    let prev = 0;
    const left = [...route], sorted = [];
    while (left.length) {
      left.sort((a, b) => d.distance[prev][a] - d.distance[prev][b] || a - b);
      prev = left.shift();
      sorted.push(prev);
    }
    return sorted;
  }));
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function realizedScenario(s) {
  const u = rng(s.weatherSeed)();
  let c = 0;
  return s.scenarios.findIndex((w, i) => { c += w.probability; return u < c || i === s.scenarios.length - 1; });
}
