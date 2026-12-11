import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGraph, distance, search } from '../src/search.js';

const nodes = [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2]];
const graph = buildGraph({
  nodes,
  roads: [[0, 1, 0, 1, 2], [0, 0, 0, 3, 4, 2]],
});

test('A* y UCS encuentran el mismo costo respetando vías de un sentido', () => {
  const ucs = search(graph, 0, 2, false);
  const astar = search(graph, 0, 2, true);
  assert.deepEqual(ucs.route, [0, 1, 2]);
  assert.deepEqual(astar.route, ucs.route);
  assert.equal(astar.cost, ucs.cost);
  assert.ok(astar.expanded.length < ucs.expanded.length);
  assert.deepEqual(search(graph, 2, 0, false).route, [2, 4, 3, 0]);
});

test('respeta el sentido inverso y reporta una meta inalcanzable', () => {
  const reverse = buildGraph({ nodes, roads: [[0, -1, 0, 1, 2]] });
  assert.deepEqual(search(reverse, 2, 0, true).route, [2, 1, 0]);
  const result = search(reverse, 0, 2, false);
  assert.equal(result.cost, Infinity);
  assert.deepEqual(result.route, []);
  assert.deepEqual(result.expanded, [0]);
});

test('excluye la entrada anterior de un nodo cuando se encuentra un costo menor', () => {
  const edges = [
    [{ to: 1, length: 9 }, { to: 2, length: 2 }],
    [{ to: 3, length: 20 }],
    [{ to: 1, length: 2 }],
    [],
  ];
  const result = search({ nodes: nodes.slice(0, 4), edges }, 0, 3, false);
  assert.deepEqual(result.expanded, [0, 2, 1, 3]);
  assert.deepEqual(result.route, [0, 2, 1, 3]);
  assert.equal(result.cost, 24);
});

test('origen y meta iguales producen una ruta de costo cero', () => {
  assert.deepEqual(search(graph, 3, 3, true), { cost: 0, route: [3], expanded: [3] });
  assert.equal(distance(nodes[3], nodes[3]), 0);
});
