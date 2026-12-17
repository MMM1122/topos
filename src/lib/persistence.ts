import { type Graph, type Vertex, key, random, range, ring } from "./graph";

export const persistenceVersion = "1.0.0";
export const cellLimit = 8192;
export type Simplex = { vertices: number[]; at: number };
export type Source =
  | { kind: "explicit"; cells: Simplex[] }
  | { kind: "rips"; points: Vertex[] }
  | { kind: "flag" | "edges"; graph: Graph };
export type Interval = {
  dimension: number;
  birth: number;
  death: number | null;
  creator: number;
  killer: number | null;
  // Index sets in the ordered filtration. Addition is symmetric difference.
  cycle: number[];
};
export type Diagram = {
  cells: Simplex[];
  intervals: Interval[];
  levels: number[];
  dimension: number;
  vertices: Vertex[];
  additions: number;
  ephemeral: number;
};
const id = (xs: number[]) => xs.join(",");
const numberOrder = (a: number, b: number) => a - b;
const checkTime = (t: number) => {
  if (!Number.isFinite(t) || t < 0) throw Error("time");
};
function checkVertices(v: number[]) {
  if (
    !v.length ||
    v.some((i) => !Number.isSafeInteger(i) || i < 0) ||
    new Set(v).size !== v.length
  )
    throw Error("vertices");
}
export function faces(v: number[]) {
  return v.length < 2
    ? []
    : v.map((_, i) => [...v.slice(0, i), ...v.slice(i + 1)]);
}
function sortCells(cells: Simplex[]) {
  return cells.sort((a, b) => {
    const difference = a.at - b.at || a.vertices.length - b.vertices.length;
    if (difference) return difference;
    for (const [j, v] of a.vertices.entries())
      if (v !== b.vertices[j]) return v - b.vertices[j];
    return 0;
  });
}
// Rows are time followed by public, one-based vertex IDs. Missing faces enter
// at their earliest coface. Explicitly contradictory times are rejected.
export function parseCells(text: string): Simplex[] {
  if (text.length > 250000) throw Error("size");
  const rows = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!rows.length) throw Error("empty");
  return rows.map((row) => {
    const parts = row.split(/\s+/);
    const at = Number(parts[0]);
    checkTime(at);
    const vertices = parts.slice(1).map((x) => Number(x) - 1);
    checkVertices(vertices);
    return { at, vertices };
  });
}
export function serializeCells(cells: Simplex[]) {
  return cells
    .map((c) => [c.at, ...c.vertices.map((v) => v + 1)].join(" "))
    .join("\n");
}
export function explicitFiltration(cells: Simplex[]) {
  if (!cells.length) throw Error("empty");
  if (cells.length > cellLimit) throw Error("size");
  const known = new Map<string, number>();
  const ordered = sortCells(
    cells.map(({ vertices: v, at }) => {
      checkTime(at);
      checkVertices(v);
      if (v.length > 13) throw Error("size");
      const vertices = [...v].sort(numberOrder);
      if (known.has(id(vertices))) throw Error("duplicate");
      known.set(id(vertices), at);
      return { vertices, at };
    }),
  );
  const all = new Map<string, Simplex>();
  function visit(vertices: number[], at: number) {
    const k = id(vertices);
    if (all.has(k)) return;
    if ((known.get(k) ?? at) > at) throw Error("face");
    if (all.size >= cellLimit) throw Error("size");
    all.set(k, { vertices, at });
    for (const face of faces(vertices)) visit(face, at);
  }
  for (const cell of ordered) visit(cell.vertices, cell.at);
  return sortCells([...all.values()]);
}
// Include one dimension above the reported groups to see all boundaries.
// Each sorted clique is extended only by common upper neighbors.
function cliques(
  source: Exclude<Source, { kind: "explicit" }>,
  dimension: number,
) {
  const nodes = source.kind === "rips" ? source.points : source.graph.nodes;
  if (!nodes.length) throw Error("empty");
  if (nodes.length > 60) throw Error("points");
  checkVertices(nodes.map((v) => v.id));
  const times = new Map<string, number>();
  if (source.kind === "rips") {
    for (const [i, a] of nodes.entries())
      for (const b of nodes.slice(i + 1)) {
        const d = Math.hypot(a.x - b.x, a.y - b.y) / 340;
        checkTime(d);
        times.set(key(a.id, b.id), d);
      }
  } else {
    const ids = new Set(nodes.map((v) => v.id));
    for (const { a, b, w } of source.graph.edges) {
      checkTime(w);
      if (!ids.has(a) || !ids.has(b) || a === b || times.has(key(a, b)))
        throw Error("vertices");
      times.set(key(a, b), w);
    }
  }
  const max = source.kind === "edges" ? 2 : dimension + 2;
  const cells: Simplex[] = [];
  function extend(current: number[], available: number[], at: number) {
    for (const [index, v] of available.entries()) {
      if (cells.length >= cellLimit) throw Error("size");
      const vertices = [...current, v];
      const birth = Math.max(at, ...current.map((u) => times.get(key(u, v))!));
      cells.push({ vertices, at: birth });
      if (vertices.length < max)
        extend(
          vertices,
          available.slice(index + 1).filter((w) => times.has(key(v, w))),
          birth,
        );
    }
  }
  extend([], nodes.map((v) => v.id).sort(numberOrder), 0);
  return sortCells(cells);
}
export function cloud(count: number, seed: number, noise: number) {
  const rng = random(seed);
  return range(count).map((id) => {
    const t = (2 * Math.PI * id) / count;
    const r = 144 + noise * 80 * (rng() - 0.5);
    return {
      id,
      x: Math.round(340 + r * Math.cos(t)),
      y: Math.round(205 + r * Math.sin(t)),
    };
  });
}
// The boundary of an (n+1)-simplex is an n-sphere until its interior enters.
export function shell(n: number) {
  const vertices = range(n + 2);
  const cells: Simplex[] = vertices.map((v) => ({ vertices: [v], at: 0 }));
  for (const v of vertices)
    for (const u of vertices.slice(v + 1))
      cells.push({ vertices: [v, u], at: 0.2 });
  if (n >= 2)
    for (const face of faces(vertices))
      cells.push({ vertices: face, at: 0.45 });
  cells.push({ vertices, at: 0.9 });
  return cells;
}
function xor(a: number[], b: number[]) {
  const result: number[] = [];
  let i = 0,
    j = 0;
  while (i < a.length || j < b.length) {
    if (j >= b.length || a[i] < b[j]) result.push(a[i++]);
    else if (i >= a.length || b[j] < a[i]) result.push(b[j++]);
    else {
      i++;
      j++;
    }
  }
  return result;
}
export function computePersistence(source: Source, dimension: number): Diagram {
  if (!Number.isInteger(dimension) || dimension < 0 || dimension > 12)
    throw Error("dimension");
  const cells =
    source.kind === "explicit"
      ? explicitFiltration(source.cells)
      : cliques(source, dimension);
  const ids = cells
    .filter((s) => s.vertices.length === 1)
    .map((s) => s.vertices[0])
    .sort(numberOrder);
  if (ids.length > 60) throw Error("points");
  const vertices =
    source.kind === "explicit"
      ? ring(ids.length).map((v, j) => ({ ...v, id: ids[j] }))
      : source.kind === "rips"
        ? source.points
        : source.graph.nodes;
  const index = new Map(cells.map((cell, i) => [id(cell.vertices), i]));
  const pivots = new Map<
    number,
    { column: number[]; change: number[]; killer: number }
  >();
  const creators = new Map<number, number[]>();
  let additions = 0,
    work = 0;
  // Left-to-right reduction over F2. D * change = column. Store the basis
  // change for essential classes and the reduced boundary for finite ones.
  for (const [j, cell] of cells.entries()) {
    if (cell.vertices.length > dimension + 2) continue;
    let column = faces(cell.vertices)
      .map((f) => index.get(id(f))!)
      .sort(numberOrder);
    let change = [j];
    while (column.length) {
      const previous = pivots.get(column.at(-1)!);
      if (!previous) break;
      work +=
        column.length +
        previous.column.length +
        change.length +
        previous.change.length;
      if (work > 30000000) throw Error("work");
      column = xor(column, previous.column);
      change = xor(change, previous.change);
      additions++;
    }
    if (!column.length) creators.set(j, change);
    else pivots.set(column.at(-1)!, { column, change, killer: j });
  }
  const intervals: Interval[] = [];
  let ephemeral = 0;
  for (const [creator, chain] of creators) {
    const birth = cells[creator].at;
    const d = cells[creator].vertices.length - 1;
    if (d > dimension) continue;
    const pair = pivots.get(creator);
    const death = pair ? cells[pair.killer].at : null;
    if (death === birth) {
      ephemeral++;
      continue;
    }
    intervals.push({
      birth,
      death,
      dimension: d,
      creator,
      killer: pair?.killer ?? null,
      cycle: pair?.column ?? chain,
    });
  }
  intervals.sort(
    (a, b) =>
      b.dimension - a.dimension || a.birth - b.birth || a.creator - b.creator,
  );
  const levels = Array.from(new Set([0, ...cells.map((s) => s.at)]));
  return {
    cells,
    intervals,
    vertices,
    levels,
    dimension,
    additions,
    ephemeral,
  };
}
export function alive(bar: Interval, t: number) {
  return bar.birth <= t && (bar.death === null || t < bar.death);
}
export function betti(diagram: Diagram, t: number) {
  const values = range(diagram.dimension + 1).map(() => 0);
  for (const bar of diagram.intervals)
    if (alive(bar, t)) values[bar.dimension]++;
  return values;
}
export function intervalCSV(diagram: Diagram) {
  const simplex = (i: number) =>
    diagram.cells[i].vertices.map((v) => v + 1).join(" ");
  return [
    "dimension,birth,death,creator,killer,representative",
    ...diagram.intervals.map((b) =>
      [
        b.dimension,
        b.birth,
        b.death ?? "inf",
        simplex(b.creator),
        b.killer === null ? "" : simplex(b.killer),
        b.cycle.map(simplex).join(" | "),
      ].join(","),
    ),
  ].join("\r\n");
}
