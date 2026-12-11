const EARTH_RADIUS = 6_371_008.8;
const RAD = Math.PI / 180;

export function distance([lat1, lon1], [lat2, lon2]) {
  const a = Math.sin((lat2 - lat1) * RAD / 2) ** 2
    + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin((lon2 - lon1) * RAD / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(Math.min(a, 1)));
}

function compare(a, b) {
  return a.priority - b.priority || a.cost - b.cost || a.node - b.node;
}

class MinHeap {
  items = [];

  push(item) {
    let index = this.items.length;
    this.items.push(item);
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (compare(this.items[parent], item) <= 0) break;
      this.items[index] = this.items[parent];
      index = parent;
    }
    this.items[index] = item;
  }

  pop() {
    const first = this.items[0];
    const last = this.items.pop();
    if (this.items.length === 0) return first;

    let index = 0;
    while (2 * index + 1 < this.items.length) {
      let child = 2 * index + 1;
      const right = child + 1;
      if (right < this.items.length && compare(this.items[right], this.items[child]) < 0) {
        child = right;
      }
      if (compare(last, this.items[child]) <= 0) break;
      this.items[index] = this.items[child];
      index = child;
    }
    this.items[index] = last;
    return first;
  }
}

export function buildGraph({ nodes, roads }) {
  const edges = nodes.map(() => []);
  for (const [, direction, ...line] of roads) {
    for (let i = 1; i < line.length; i++) {
      const from = line[i - 1];
      const to = line[i];
      if (from === to) continue;
      const length = distance(nodes[from], nodes[to]);

      if (direction !== -1) edges[from].push({ to, length });
      if (direction !== 1) edges[to].push({ to: from, length });
    }
  }
  return { nodes, edges };
}

export function search(graph, start, goal, useHeuristic) {
  const { nodes, edges } = graph;
  const best = new Float64Array(nodes.length).fill(Infinity);
  const parents = new Int32Array(nodes.length).fill(-1);
  const expanded = [];
  const queue = new MinHeap();
  const heuristic = useHeuristic ? (node) => distance(nodes[node], nodes[goal]) : () => 0;

  best[start] = 0;
  queue.push({ node: start, cost: 0, priority: heuristic(start) });

  while (queue.items.length > 0) {
    const { node, cost } = queue.pop();
    if (cost !== best[node]) continue;
    expanded.push(node);

    if (node === goal) {
      const route = [];
      for (let current = goal; current !== -1; current = parents[current]) route.push(current);
      route.reverse();
      return { cost, expanded, route };
    }

    for (const { to, length } of edges[node]) {
      const candidate = cost + length;
      if (candidate >= best[to]) continue;
      best[to] = candidate;
      parents[to] = node;
      queue.push({ node: to, cost: candidate, priority: candidate + heuristic(to) });
    }
  }

  return { cost: Infinity, expanded, route: [] };
}
