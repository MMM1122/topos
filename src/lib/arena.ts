import {
  type Graph,
  type Vertex,
  edge,
  range,
  random,
  adjacent,
  shortest,
} from "./graph";
export const agents = ["Fixed", "Attention", "Structural", "Meta"] as const;
export type Agent = (typeof agents)[number];
export const defaults = {
  family: "clusters",
  size: 60,
  clusters: 5,
  complexity: 0.16,
  noise: 0.2,
  cost: 20,
  budget: 1800,
  seed: 42,
  trials: 8,
  agents: [...agents] as Agent[],
  search: "BFS",
  question: "",
  hypothesisId: "",
  variable: "agent",
  contrast: 0.4,
  metric: "operations",
};
export type Config = typeof defaults;
export const version = "1.1.0";
export type World = Graph & {
  goal: number;
  groups: number[];
  cue: number[];
  copies: number;
};
// Each site in the distractor family has three cosmetic variants. Every edge
// between sites includes a bijection of variants, so every site path can be lifted.
export function world(c: Config, seed: number): World {
  const r = random(seed),
    links = random(seed ^ 0x773322),
    copies = c.family === "clusters" ? 1 : 3,
    n = Math.floor(c.size / copies),
    k = Math.min(c.clusters, Math.floor(n / 2));
  const nodes: Vertex[] = [],
    groups: number[] = [],
    cue: number[] = [],
    edges: Graph["edges"] = [];
  for (let i = 0; i < n; i++) {
    const g = Math.floor((i * k) / n),
      angle = (2 * Math.PI * g) / k - 1.2,
      t = r() * Math.PI * 2,
      radius = 12 + r() * Math.min(66, 260 / k);
    for (let j = 0; j < copies; j++) {
      const id = nodes.length;
      nodes.push({
        id,
        x: 340 + 232 * Math.cos(angle) + radius * Math.sin(t) + j * 6,
        y: 200 + 111 * Math.sin(angle) + radius * Math.cos(t) + j * 7,
        group: g,
      });
      groups.push(copies === 1 ? g : i);
      const threshold = r(),
        distractor = r();
      cue.push(
        copies === 1
          ? threshold < c.noise
            ? distractor
            : 1 - g / (k - 1)
          : (j === 0 ? 0 : 0.75) + c.noise * distractor,
      );
    }
  }
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++) {
      const same = Math.floor((a * k) / n) === Math.floor((b * k) / n);
      const include = links(),
        shift = Math.floor(links() * copies),
        extras = range(copies).map(() => links());
      if (b !== a + 1 && include >= c.complexity * (same ? 1 : c.noise / k))
        continue;
      for (let j = 0; j < copies; j++) {
        edges.push(edge(a * copies + j, b * copies + ((j + shift) % copies)));
        if (copies > 1 && extras[j] < c.noise)
          edges.push(
            edge(a * copies + j, b * copies + ((j + shift + 1) % copies)),
          );
      }
    }
  return { nodes, edges, groups, cue, goal: (n - 1) * copies, copies };
}
export function validate(w: World, path: number[]) {
  const adj = adjacent(w);
  return (
    path[0] === 0 &&
    path.at(-1)! >= w.goal &&
    path.at(-1)! < w.nodes.length &&
    path.slice(1).every((v, i) => adj.get(path[i])?.has(v))
  );
}
function route(parent: Map<number, number>, i: number) {
  const path = [i];
  while (parent.has(i)) {
    i = parent.get(i)!;
    path.push(i);
  }
  return path.reverse();
}
export const variables = [
  "agent",
  "noise",
  "complexity",
  "budget",
  "cost",
] as const;
export type Variable = (typeof variables)[number];
export function plan(config: Config, index: number) {
  const size = config.agents.length,
    levels = config.variable === "agent" ? 1 : 2;
  const i = Math.floor(index / (size * levels)),
    condition = Math.floor(index / size) % levels;
  const settings = condition
    ? { ...config, [config.variable]: config.contrast }
    : config;
  const held = config.trials >= 5 && i >= Math.floor(config.trials * 0.8);
  return {
    settings,
    condition,
    held,
    seed: config.seed + i,
    agent: config.agents[index % size],
    total: config.trials * size * levels,
  };
}
export function trial(
  c: Config,
  agent: Agent,
  seed: number,
  holdout = false,
  condition = 0,
) {
  const w = world(c, seed),
    adj = adjacent(w),
    d = shortest(w, 0, false),
    opt = Math.min(...range(w.copies).map((i) => d.get(w.goal + i)!));
  const start = performance.now();
  let operations = 0,
    expanded = 0,
    switches = 0,
    restructures = 0,
    transform = 0,
    stale = 0,
    repeats = 0;
  let path: number[] = [],
    status: "completed" | "failed" | "budget_exceeded" = "failed";
  const visited: number[] = [],
    decisions: { at: number; voc: number }[] = [];
  const stop = new Error("budget");
  function charge(cost = 1, pre = false) {
    const spent = Math.min(cost, c.budget - operations);
    operations += spent;
    if (pre) transform += spent;
    if (cost > spent) throw stop;
  }
  function hierarchy() {
    charge(c.cost, true);
    restructures++;
    const compressed = new Map<number, Set<number>>();
    for (const e of w.edges) {
      charge(1, true);
      const a = w.groups[e.a],
        b = w.groups[e.b];
      if (a === b) continue;
      if (!compressed.has(a)) compressed.set(a, new Set());
      if (!compressed.has(b)) compressed.set(b, new Set());
      compressed.get(a)!.add(b);
      compressed.get(b)!.add(a);
    }
    const target = w.groups[w.goal],
      dist = new Map([[target, 0]]),
      q = [target];
    for (const a of q) {
      charge(1, true);
      for (const b of compressed.get(a) ?? []) {
        charge(1, true);
        if (!dist.has(b)) {
          dist.set(b, dist.get(a)! + 1);
          q.push(b);
        }
      }
    }
    return dist;
  }
  try {
    let layers = agent === "Structural" ? hierarchy() : null,
      global = false,
      best = Infinity,
      lastChange = -10;
    const parent = new Map<number, number>(),
      g = new Map([[0, 0]]),
      closed = new Set<number>(),
      open = new Set([0]);
    charge();
    // Unit weights permit FIFO BFS or Dijkstra. For A*, a non-goal needs at least one more edge.
    while (open.size) {
      if (agent === "Meta" && !layers && expanded >= 3 && expanded % 3 === 0) {
        charge(1);
        const uncertainty = Math.min(1, repeats / (expanded + 1));
        const estimate =
          ((open.size + stale * 2) * (1 + uncertainty) * w.edges.length * 2) /
          w.nodes.length;
        const voc =
          estimate -
          (c.cost +
            w.edges.length +
            3 * (w.copies === 1 ? c.clusters : w.nodes.length / w.copies));
        decisions.push({ at: expanded, voc });
        if (voc > 0) layers = hierarchy();
      }
      if (
        (agent === "Attention" || agent === "Meta") &&
        !layers &&
        expanded - lastChange >= 4 &&
        (stale >= 3 || global)
      ) {
        global = !global;
        lastChange = expanded;
        switches++;
        charge();
      }
      const priority = (i: number) => {
        if (layers)
          return layers.get(w.groups[i])! * (w.nodes.length + 1) + g.get(i)!;
        if (agent === "Fixed" || global)
          return (
            g.get(i)! +
            Number(agent === "Fixed" && c.search === "A*" && i < w.goal)
          );
        return i >= w.goal ? -1 : w.cue[i] + g.get(i)! / w.nodes.length;
      };
      let a = open.values().next().value!;
      if (!(agent === "Fixed" && c.search === "BFS"))
        for (const i of open) {
          charge();
          if (priority(i) < priority(a)) a = i;
        }
      charge();
      open.delete(a);
      closed.add(a);
      expanded++;
      visited.push(a);
      if (a >= w.goal) {
        path = route(parent, a);
        break;
      }
      if (w.cue[a] < best) {
        best = w.cue[a];
        stale = 0;
      } else stale++;
      for (const b of adj.get(a)!.keys()) {
        charge();
        if (closed.has(b) || (g.get(b) ?? Infinity) <= g.get(a)! + 1) {
          repeats++;
          continue;
        }
        charge();
        g.set(b, g.get(a)! + 1);
        parent.set(b, a);
        open.add(b);
      }
    }
  } catch (err) {
    if (err !== stop) throw err;
    status = "budget_exceeded";
  }
  const runtime = performance.now() - start;
  if (validate(w, path)) status = "completed";
  const cost = status === "completed" ? path.length - 1 : null;
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    hypothesisId: c.hypothesisId || undefined,
    environmentVersion: version,
    algorithmVersion: version,
    seed,
    configuration: c,
    independentVariables: { agent, family: c.family, holdout, condition },
    metrics: {
      success: Number(status === "completed"),
      operations,
      expanded,
      runtime,
      transform,
      restructures,
      switches,
      cost,
      gap: cost === null ? null : cost - opt,
      optimal: opt,
      quality: cost === null ? null : opt / cost,
    },
    computationalCost: operations,
    status,
    path,
    visited,
    decisions,
  };
}
export type Result = ReturnType<typeof trial>;
export type Metric = keyof Result["metrics"];
export function stats(vals: (number | null)[]) {
  const x = vals.filter((v): v is number => v !== null).sort((a, b) => a - b),
    n = x.length;
  if (!n) return { n, mean: null, median: null, sd: null };
  const mean = x.reduce((s, v) => s + v, 0) / n;
  return {
    n,
    mean,
    median: (x[Math.floor(n / 2)] + x[Math.floor((n - 1) / 2)]) / 2,
    sd:
      n > 1
        ? Math.sqrt(x.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1))
        : null,
  };
}
export function wilson(successes: number, n: number) {
  if (n <= 0) return null;
  const z = 1.95996398454,
    p = successes / n,
    q = (z * z) / n;
  const center = (p + q / 2) / (1 + q);
  const half = (z * Math.sqrt((p * (1 - p) + q / 4) / n)) / (1 + q);
  return [Math.max(0, center - half), Math.min(1, center + half)];
}
export function comparisons(rows: Result[], m: Metric, config: Config) {
  const levels = config.variable === "agent" ? [0] : [0, 1];
  const groups = new Map(
    rows.map((r) => [
      [
        r.independentVariables.agent,
        r.seed,
        r.independentVariables.condition,
      ].join(":"),
      r,
    ]),
  );
  return levels.flatMap((condition) =>
    config.agents.map((agent) => {
      const data = rows.filter(
        (r) =>
          r.independentVariables.agent === agent &&
          r.independentVariables.condition === condition,
      );
      const pairs = data.flatMap((r) => {
        const other = condition ? agent : config.agents[0];
        const a = groups.get([other, r.seed, 0].join(":"))?.metrics[m],
          b = r.metrics[m];
        return a != null && b != null ? [b - a] : [];
      });
      const success = data.filter((r) => r.metrics.success === 1).length;
      return {
        agent,
        condition,
        total: data.length,
        fail: data.length - success,
        interval: wilson(success, data.length),
        ...stats(data.map((r) => r.metrics[m])),
        paired: stats(pairs),
      };
    }),
  );
}
export function csv(rows: Result[]) {
  if (!rows.length) return "";
  const flat = rows.map(({ metrics, independentVariables, ...r }) => ({
    ...r,
    ...independentVariables,
    ...metrics,
  }));
  const field = (v: unknown) =>
    '"' +
    String(
      typeof v === "object" && v !== null ? JSON.stringify(v) : (v ?? ""),
    ).replaceAll('"', '""') +
    '"';
  return [
    Object.keys(flat[0]).join(","),
    ...flat.map((r) => Object.values(r).map(field).join(",")),
  ].join("\r\n");
}
