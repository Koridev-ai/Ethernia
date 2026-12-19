const DIRS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]
];

const cache = { size: 0, g: null, parent: null, open: null, closed: null, id: 0 };
const heapNode = [];
const heapCost = [];

function ensure(size) {
  if (cache.size === size) return;
  const total = size * size;
  cache.size = size;
  cache.g = new Float32Array(total);
  cache.parent = new Int32Array(total);
  cache.open = new Uint32Array(total);
  cache.closed = new Uint32Array(total);
  cache.id = 0;
}

function push(node, cost) {
  let i = heapNode.length;
  heapNode.push(node);
  heapCost.push(cost);
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heapCost[p] <= cost) break;
    heapNode[i] = heapNode[p];
    heapCost[i] = heapCost[p];
    i = p;
  }
  heapNode[i] = node;
  heapCost[i] = cost;
}

function pop() {
  const top = heapNode[0];
  const lastNode = heapNode.pop();
  const lastCost = heapCost.pop();
  const n = heapNode.length;
  if (n > 0) {
    let i = 0;
    for (;;) {
      let c = i * 2 + 1;
      if (c >= n) break;
      if (c + 1 < n && heapCost[c + 1] < heapCost[c]) c++;
      if (heapCost[c] >= lastCost) break;
      heapNode[i] = heapNode[c];
      heapCost[i] = heapCost[c];
      i = c;
    }
    heapNode[i] = lastNode;
    heapCost[i] = lastCost;
  }
  return top;
}

export function lineClear(world, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  const steps = Math.ceil(dist / 0.4);
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    if (!world.isWalkable(Math.floor(x0 + dx * t), Math.floor(y0 + dy * t))) return false;
  }
  return true;
}

function smooth(world, path, startX, startY) {
  if (path.length < 3) return path;
  const size = world.size;
  const out = [];
  let ax = startX;
  let ay = startY;
  let i = 0;
  while (i < path.length) {
    let j = Math.min(path.length - 1, i + 25);
    while (j > i) {
      const n = path[j];
      if (lineClear(world, ax, ay, (n % size) + 0.5, Math.floor(n / size) + 0.5)) break;
      j--;
    }
    const n = path[j];
    out.push(n);
    ax = (n % size) + 0.5;
    ay = Math.floor(n / size) + 0.5;
    i = j + 1;
  }
  return out;
}

export function findPath(world, sx, sy, gx, gy, maxNodes = 3500) {
  if (!world.isWalkable(gx, gy) || !world.inBounds(sx, sy)) return null;
  const size = world.size;
  ensure(size);
  const { g, parent, open, closed } = cache;
  const start = sy * size + sx;
  const goal = gy * size + gx;
  if (start === goal) return [];

  const id = ++cache.id;
  const heuristic = (x, y) => {
    const dx = Math.abs(x - gx);
    const dy = Math.abs(y - gy);
    return (dx + dy + (1.4142 - 2) * Math.min(dx, dy)) * 1.15;
  };

  heapNode.length = 0;
  heapCost.length = 0;
  g[start] = 0;
  parent[start] = -1;
  open[start] = id;
  push(start, heuristic(sx, sy));

  let best = start;
  let bestH = heuristic(sx, sy);
  let expanded = 0;

  while (heapNode.length > 0) {
    const cur = pop();
    if (closed[cur] === id) continue;
    closed[cur] = id;
    const cx = cur % size;
    const cy = (cur / size) | 0;

    if (cur === goal) {
      best = goal;
      break;
    }

    const h = heuristic(cx, cy);
    if (h < bestH) {
      bestH = h;
      best = cur;
    }
    if (++expanded > maxNodes) break;

    for (let d = 0; d < 8; d++) {
      const dir = DIRS[d];
      const nx = cx + dir[0];
      const ny = cy + dir[1];
      if (!world.isWalkable(nx, ny)) continue;
      if (d >= 4 && (!world.isWalkable(cx + dir[0], cy) || !world.isWalkable(cx, cy + dir[1]))) continue;
      const ni = ny * size + nx;
      if (closed[ni] === id) continue;
      const ng = g[cur] + dir[2];
      if (open[ni] !== id || ng < g[ni]) {
        open[ni] = id;
        g[ni] = ng;
        parent[ni] = cur;
        push(ni, ng + heuristic(nx, ny));
      }
    }
  }

  const path = [];
  let n = best;
  while (n !== start && n !== -1) {
    path.push(n);
    n = parent[n];
  }
  path.reverse();
  return smooth(world, path, sx + 0.5, sy + 0.5);
}
