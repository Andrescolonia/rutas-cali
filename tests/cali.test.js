import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildGraph, distance, search } from '../src/search.js';

const data = JSON.parse(readFileSync(new URL('../data/cali.json', import.meta.url), 'utf8'));
const graph = buildGraph(data);

test('Terminal y Univalle están conectadas por la misma ruta en ambos algoritmos', () => {
  const { origin, destination } = data;
  assert.ok(distance(data.nodes[origin], [3.4651034, -76.5216064]) < 100);
  assert.ok(distance(data.nodes[destination], [3.374044, -76.5332801]) < 100);

  const ucs = search(graph, origin, destination, false);
  const astar = search(graph, origin, destination, true);
  assert.ok(ucs.cost > 10_000 && ucs.cost < 16_000);
  assert.ok(Math.abs(astar.cost - ucs.cost) < 0.01);
  assert.deepEqual(astar.route, ucs.route);
  assert.ok(astar.expanded.length < ucs.expanded.length);

  for (const result of [ucs, astar]) {
    assert.equal(result.route[0], origin);
    assert.equal(result.route.at(-1), destination);
    assert.equal(result.expanded.at(-1), destination);
    assert.equal(new Set(result.expanded).size, result.expanded.length);
    let pathCost = 0;
    for (let i = 1; i < result.route.length; i++) {
      const edge = graph.edges[result.route[i - 1]].find(({ to }) => to === result.route[i]);
      assert.ok(edge, 'El recorrido debe respetar el sentido de cada tramo.');
      pathCost += edge.length;
    }
    assert.ok(Math.abs(result.cost - pathCost) < 0.01);
  }
});
