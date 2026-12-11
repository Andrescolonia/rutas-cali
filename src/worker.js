import { buildGraph, search } from './search.js';

async function run() {
  const response = await fetch(new URL('../data/cali.json', import.meta.url));
  if (!response.ok) throw new Error(`OpenStreetMap extract: HTTP ${response.status}`);
  const data = await response.json();
  const graph = buildGraph(data);
  const algorithms = [
    { key: 'astar', guided: true },
    { key: 'ucs', guided: false },
  ];
  const results = {};
  for (const { key, guided } of algorithms) {
    results[key] = { ...search(graph, data.origin, data.destination, guided), times: [] };
  }

  for (let run = 0; run < 7; run++) {
    const order = run % 2 === 0 ? algorithms : [...algorithms].reverse();
    for (const { key, guided } of order) {
      const before = performance.now();
      search(graph, data.origin, data.destination, guided);
      results[key].times.push(performance.now() - before);
    }
  }

  for (const result of Object.values(results)) {
    result.medianMs = result.times.sort((a, b) => a - b)[3];
  }
  self.postMessage({ data, results });
}

run().catch((error) => {
  console.error(error);
  self.postMessage({ error: true });
});
