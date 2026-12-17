export type Vertex = {
  id: number;
  x: number;
  y: number;
  label?: string;
  pinned?: boolean;
  activation?: number;
  group?: number;
};
export type Edge = { a: number; b: number; w: number; type?: string };
type Fold = {
  id: number;
  members: Vertex[];
  links: Edge[];
  cx: number;
  cy: number;
};
export type Graph = { nodes: Vertex[]; edges: Edge[]; folds?: Fold[] };
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export function random(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let v = Math.imul(s ^ (s >>> 15), 1 | s);
    v ^= v + Math.imul(v ^ (v >>> 7), 61 | v);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}
export const key = (a: number, b: number) =>
  Math.min(a, b) + "-" + Math.max(a, b);
export const edge = (a: number, b: number, w = 1, type?: string) => ({
  a,
  b,
  w,
  type,
});
export function ring(n: number): Vertex[] {
  return range(n).map((id) => ({
    id,
    x: 340 + 235 * Math.sin((id * 2 * Math.PI) / n),
    y: 205 - 157 * Math.cos((id * 2 * Math.PI) / n),
  }));
}
export function sample(): Graph {
  const nodes = [
    [78, 175],
    [170, 77],
    [184, 265],
    [296, 154],
    [374, 248],
    [478, 118],
    [593, 194],
    [523, 318],
    [268, 339],
  ].map(([x, y], id) => ({ x, y, id }));
  return {
    nodes,
    edges: [
      [0, 1],
      [1, 2],
      [0, 2],
      [1, 3],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [4, 7],
      [6, 7],
      [2, 8],
    ].map(([a, b], i) => edge(a, b, (((i * 7) % 11) + 1) / 11)),
  };
}
export class UnionFind {
  parent = new Map<number, number>();
  constructor(ids: number[]) {
    for (const i of ids) this.parent.set(i, i);
  }
  find(i: number): number {
    const p = this.parent.get(i)!;
    if (i === p) return i;
    const root = this.find(p);
    this.parent.set(i, root);
    return root;
  }
  join(a: number, b: number) {
    a = this.find(a);
    b = this.find(b);
    if (a === b) return null;
    this.parent.set(Math.max(a, b), Math.min(a, b));
    return Math.max(a, b);
  }
}
export function components(g: Graph) {
  const uf = new UnionFind(g.nodes.map((v) => v.id));
  for (const e of g.edges) uf.join(e.a, e.b);
  const colors = g.nodes.map((v) => uf.find(v.id)),
    counts = new Map<number, number>();
  for (const c of colors) counts.set(c, (counts.get(c) || 0) + 1);
  return {
    colors,
    count: counts.size,
    largest: Math.max(0, ...counts.values()),
    isolated: [...counts.values()].filter((n) => n === 1).length,
  };
}
export function barcode(g: Graph) {
  const uf = new UnionFind(g.nodes.map((v) => v.id)),
    deaths = new Map<number, number>();
  for (const { a, b, w } of [...g.edges].sort((a, b) => a.w - b.w)) {
    const gone = uf.join(a, b);
    if (gone !== null) deaths.set(gone, w);
  }
  return g.nodes.map((v) => deaths.get(v.id) ?? Infinity);
}
export function adjacent(g: Graph) {
  const map = new Map(g.nodes.map((v) => [v.id, new Map<number, number>()]));
  for (const { a, b, w } of g.edges) {
    map.get(a)!.set(b, w);
    map.get(b)!.set(a, w);
  }
  return map;
}
export function shortest(g: Graph, start: number, weighted = true) {
  const map = adjacent(g),
    distances = new Map([[start, 0]]),
    queue = new Set([start]);
  while (queue.size) {
    let a = queue.values().next().value!;
    if (weighted)
      for (const i of queue) if (distances.get(i)! < distances.get(a)!) a = i;
    queue.delete(a);
    for (const [b, w] of map.get(a)!) {
      const d = distances.get(a)! + (weighted ? w : 1);
      if (d < (distances.get(b) ?? Infinity)) {
        distances.set(b, d);
        queue.add(b);
      }
    }
  }
  return distances;
}
export function metrics(g: Graph) {
  const { count } = components(g),
    n = g.nodes.length,
    m = g.edges.length,
    adj = adjacent(g);
  let paths = 0,
    total = 0,
    cc = 0;
  const degrees: Record<number, number> = {};
  for (const v of g.nodes) {
    const ns = [...adj.get(v.id)!.keys()],
      d = ns.length;
    degrees[d] = (degrees[d] || 0) + 1;
    for (const i of ns)
      for (const j of ns) if (adj.get(i)!.has(j)) cc += 1 / (d * (d - 1) * n);
    for (const [i, dist] of shortest(g, v.id))
      if (i !== v.id) {
        total += dist;
        paths++;
      }
  }
  return {
    n,
    m,
    count,
    rank: m - n + count,
    density: n < 2 ? 0 : (2 * m) / (n * (n - 1)),
    length: paths ? total / paths : null,
    cc,
    degrees,
  };
}
export function compress(g: Graph, ids: number[]) {
  const group = g.nodes.filter((v) => ids.includes(v.id));
  if (group.length < 2) return g;
  const id = group[0].id,
    nodes = g.nodes.filter((v) => !ids.includes(v.id));
  nodes.push({
    id,
    x: group.reduce((s, v) => s + v.x, 0) / group.length,
    y: group.reduce((s, v) => s + v.y, 0) / group.length,
    label: "Σ" + group.length,
  });
  const edges = new Map<string, Edge>();
  for (const e of g.edges) {
    const a = ids.includes(e.a) ? id : e.a,
      b = ids.includes(e.b) ? id : e.b,
      k = key(a, b);
    if (a !== b && (!edges.has(k) || edges.get(k)!.w > e.w))
      edges.set(k, { ...e, a, b });
  }
  const center = nodes.at(-1)!;
  const links = g.edges.filter((e) => ids.includes(e.a) || ids.includes(e.b));
  return {
    nodes,
    edges: [...edges.values()],
    folds: [
      ...(g.folds ?? []),
      { id, members: group, links, cx: center.x, cy: center.y },
    ],
  };
}
export function isomorphic(a: Graph, b: Graph): boolean | null {
  if (a.edges.length !== b.edges.length || a.nodes.length !== b.nodes.length)
    return false;
  const x = adjacent(a),
    y = adjacent(b);
  const signature = (m: ReturnType<typeof adjacent>) =>
    [...m.values()]
      .map((z) => z.size)
      .sort()
      .join();
  if (
    signature(x) !== signature(y) ||
    components(a).count !== components(b).count
  )
    return false;
  if (x.size > 10) return null;
  const ids = [...x.keys()].sort((i, j) => x.get(j)!.size - x.get(i)!.size),
    mapping = new Map<number, number>();
  function check(k: number): boolean {
    if (k === ids.length) return true;
    const ns = x.get(ids[k])!;
    for (const [i, other] of y) {
      if (ns.size !== other.size || [...mapping.values()].includes(i)) continue;
      if ([...mapping].some(([u, v]) => ns.has(u) !== other.has(v))) continue;
      mapping.set(ids[k], i);
      if (check(k + 1)) return true;
      mapping.delete(ids[k]);
    }
    return false;
  }
  return check(0);
}
export function percolate(
  n: number,
  p: number,
  seed: number,
  lattice: boolean,
  noise = 0,
): Graph {
  const rng = random(seed),
    width = Math.ceil(Math.sqrt(n));
  const nodes = range(n).map((id) => ({
    id,
    x: 40 + 600 * (lattice ? (id % width) / (width - 1) : rng()),
    y:
      30 +
      350 *
        (lattice ? Math.floor(id / width) / (Math.ceil(n / width) - 1) : rng()),
  }));
  const edges: Edge[] = [];
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++) {
      if (lattice && b - a !== width && !(b === a + 1 && b % width)) continue;
      const u = rng(),
        replace = rng(),
        r = rng();
      if (replace < noise ? r < 0.5 : u < p) edges.push(edge(a, b));
    }
  return { nodes, edges };
}

// Expand in reverse contraction order. Preserve independent edits, propagate
// new weights across parallel edges and attach new links to the representative.
export function expand(g: Graph): Graph {
  const f = g.folds?.at(-1);
  if (!f) return g;
  const v = g.nodes.find((n) => n.id === f.id);
  if (!v || v.pinned) return g;
  const inside = new Set(f.members.map((n) => n.id));
  const members = f.members.map((n) => ({
    ...n,
    x: Math.max(24, Math.min(656, n.x + v.x - f.cx)),
    y: Math.max(24, Math.min(382, n.y + v.y - f.cy)),
    activation: v.activation ?? n.activation,
  }));
  const nodes = [...g.nodes.filter((n) => n !== v), ...members].sort(
    (a, b) => a.id - b.id,
  );
  const edges = f.links.filter((e) => inside.has(e.a) && inside.has(e.b));
  for (const e of g.edges) {
    if (e.a !== f.id && e.b !== f.id) {
      edges.push(e);
      continue;
    }
    const neighbor = e.a === f.id ? e.b : e.a;
    const originals = f.links.filter(
      (link) => link.a === neighbor || link.b === neighbor,
    );
    if (!originals.length) {
      edges.push(e);
      continue;
    }
    const same = Math.min(...originals.map((l) => l.w)) === e.w;
    edges.push(...originals.map((link) => (same ? link : { ...link, w: e.w })));
  }
  return { nodes, edges, folds: g.folds!.slice(0, -1) };
}
export function propagate(g: Graph): Graph {
  const adj = adjacent(g),
    activity = new Map(g.nodes.map((n) => [n.id, n.activation ?? 0]));
  const nodes = g.nodes.map((n) => {
    if (n.pinned) return n;
    let input = 0,
      total = 0;
    for (const [id, w] of adj.get(n.id)!) {
      input += w * activity.get(id)!;
      total += w;
    }
    return {
      ...n,
      activation:
        0.45 * activity.get(n.id)! + (0.55 * input) / Math.max(1, total),
    };
  });
  return { ...g, nodes };
}
export function lossReport(original: Graph, compressed: Graph) {
  const target = (id: number) =>
    compressed.folds?.reduce(
      (n, f) => (f.members.some((m) => m.id === n) ? f.id : n),
      id,
    ) ?? id;
  const winners = new Set<string>();
  const result = new Map<Edge, string>();
  for (const e of [...original.edges].sort((a, b) => a.w - b.w)) {
    const a = target(e.a),
      b = target(e.b),
      pair = key(a, b);
    const state =
      a === b ? "internal" : winners.has(pair) ? "parallel" : "retained";
    winners.add(pair);
    result.set(e, state);
  }
  return original.edges.map((e) => ({ ...e, state: result.get(e)! }));
}
