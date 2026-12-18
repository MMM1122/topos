import { random, range } from "../graph";
import { stats, type Metric } from "../arena";
import { policies, type LearningRun, type Score } from "./learning";
import type { Batch } from "../../stores/useLab";
import { conditionMeans, type Protocol, type Session } from "./study";

export type Value = number | null;
export type Dataset = {
  name: string;
  origin: "study" | "arena" | "learning" | "file";
  unit: string;
  metric: string;
  labels: string[];
  values: Value[][];
  design: string;
  prediction?: string;
  counter?: string;
  provenance: string;
  target?: number;
  failures?: number;
  seedRange?: [number, number];
};
export const analysisVersion = "paired-1.0";
export const measures = [
  "success",
  "operations",
  "gap",
  "quality",
  "reward",
] as const;
export function learnedData(
  run: LearningRun,
  metric: keyof Omit<Score, "status">,
): Dataset {
  const c = run.config;
  return {
    name: "Policy evaluation · " + c.seed,
    seedRange: [c.seed, c.seed + c.episodes + c.evaluations - 1],
    origin: "learning",
    unit: "seed",
    metric,
    labels: ["Fixed", "Learned", ...policies.slice(2)],
    values: run.rows.map((r) =>
      [1, 0, 2, 3, 4].map((i) => r.scores[i][metric]),
    ),
    design:
      "Frozen policy. Training " +
      c.episodes +
      " episodes. Evaluation starts at seed " +
      (c.seed + c.episodes) +
      ". " +
      (run.completed ? "Complete." : "Partial run.") +
      " " +
      JSON.stringify(c),
    provenance:
      run.algorithm +
      " / environment " +
      run.environmentVersion +
      " / " +
      run.id,
    failures: run.rows.reduce(
      (n, r) => n + r.scores.filter((s) => !s.success).length,
      0,
    ),
  };
}
export function arenaData(
  batch: Batch,
  metric: Metric,
  subset: "held" | "all",
): Dataset {
  const c = batch.config;
  const outcomes = batch.rows.filter(
    (r) => subset === "all" || r.independentVariables.holdout,
  );
  const groups = c.variable === "agent" ? [0] : [0, 1];
  const labels = groups.flatMap((g) =>
    c.agents.map((a) => (g ? "B " : "A ") + a),
  );
  const bySeed = new Map<number, Value[]>();
  for (const r of outcomes) {
    const row = bySeed.get(r.seed) ?? labels.map(() => null);
    const i =
      c.agents.indexOf(r.independentVariables.agent) +
      c.agents.length * r.independentVariables.condition;
    row[i] = r.metrics[metric] ?? null;
    bySeed.set(r.seed, row);
  }
  return {
    name: c.question || "Arena · " + c.seed,
    seedRange: [c.seed, c.seed + c.trials - 1],
    origin: "arena",
    metric,
    unit: "seed",
    labels,
    values: [...bySeed.values()],
    design: "Paired seed comparison. " + subset + " · " + JSON.stringify(c),
    provenance:
      (outcomes[0]?.algorithmVersion ?? "—") +
      " / environment " +
      (outcomes[0]?.environmentVersion ?? "—") +
      " / " +
      batch.id,
    failures: outcomes.filter((r) => !r.metrics.success).length,
  };
}
export function sessionData(p: Protocol, sessions: Session[]): Dataset {
  const data = sessions
    .filter((s) => s.protocol === p.digest)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return {
    name: p.title,
    origin: "study",
    metric: p.metric,
    unit: "session",
    labels: ["Congruent", "Incongruent"],
    values: data.map((s) => conditionMeans(s, p.metric)),
    target: p.target,
    design:
      "Paired hierarchical letters. " +
      p.blocks +
      " randomized balanced blocks of 8. Response limit " +
      p.exposure +
      " ms. One practice item excluded. Accuracy includes misses. Latency includes correct responses only. Target " +
      p.target +
      " sessions. Primary outcome fixed in local protocol. Hypothesis " +
      p.hypothesis +
      ".",
    prediction: p.prediction,
    counter: p.counter,
    provenance: p.version + " / protocol SHA-256 " + p.digest,
    failures: data.reduce(
      (n, s) => n + s.rows.filter((r) => r.answer === null).length,
      0,
    ),
  };
}
export function parsePairs(raw: string): Dataset {
  const lines = raw.trim().split(/\r?\n/);
  if (
    lines.shift()?.trim() !== "unit,reference,candidate" ||
    !lines.length ||
    lines.length > 10000
  )
    throw Error("format");
  const seen = new Set<string>();
  const values = lines.map((row) => {
    const parts = row.split(",").map((x) => x.trim());
    const id = parts[0];
    if (parts.length !== 3 || !id || seen.has(id)) throw Error("unit");
    seen.add(id);
    return parts.slice(1).map((v) => {
      if (!v || v === "NA") return null;
      if (
        !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v) ||
        !(Math.abs(+v) <= 1e12)
      )
        throw Error("number");
      return +v;
    });
  });
  return {
    name: "Local paired data",
    origin: "file",
    unit: "row",
    metric: "value",
    labels: ["Reference", "Candidate"],
    values,
    design:
      "Local import. One independent pair per row, joined by unique code. Empty values are missing.",
    provenance: "CSV import · identifiers discarded",
  };
}
function quantile(sorted: number[], p: number) {
  const r = (sorted.length - 1) * p,
    low = Math.floor(r);
  return sorted[low] + (r - low) * (sorted[Math.ceil(r)] - sorted[low]);
}
export function signFlip(diff: number[], seed: number, draws: number) {
  const n = diff.length;
  if (n < 2) return null;
  const exact = n <= 15;
  const total = exact ? 2 ** n : draws;
  const rng = random(seed);
  const observed = Math.abs(diff.reduce((s, d) => s + d, 0));
  const tolerance =
    Number.EPSILON *
    Math.max(1, n) *
    diff.reduce((s, d) => s + Math.abs(d), 0) *
    2;
  let extreme = 0;
  for (let i = 0; i < total; i++) {
    let sum = 0;
    for (let j = 0; j < n; j++)
      sum += (exact ? (i >> j) & 1 : rng() < 0.5) ? diff[j] : -diff[j];
    if (Math.abs(sum) + tolerance >= observed) extreme++;
  }
  return {
    p: exact ? extreme / total : (1 + extreme) / (total + 1),
    exact,
    total,
  };
}
export function holm(ps: Value[]) {
  const result = ps.map(() => null as Value);
  const order = ps.map((p, i) => ({ i, p: p ?? 1 })).sort((a, b) => a.p - b.p);
  let last = 0;
  for (const [index, { p, i }] of order.entries()) {
    last = Math.max(last, Math.min(1, (order.length - index) * p));
    if (ps[i] !== null) result[i] = last;
  }
  return result;
}
export type Settings = { ref: number; draws: number; seed: number };
function compare(
  rows: Value[][],
  label: string,
  j: number,
  settings: Settings,
) {
  const { ref, draws, seed } = settings;
  const pairs = rows.flatMap((r) =>
    r[j] != null && r[ref] != null ? [[r[ref]!, r[j]!]] : [],
  );
  const diff = pairs.map(([a, b]) => b - a),
    { n, mean, median, sd } = stats(diff);
  const rng = random(seed ^ 0xc681);
  const bootstrap =
    n < 2
      ? []
      : range(draws)
          .map(() => {
            let total = 0;
            for (let i = 0; i < n; i++) total += diff[Math.floor(rng() * n)];
            return total / n;
          })
          .sort((a, b) => a - b);
  const test = signFlip(diff, seed, draws);
  return {
    label,
    n,
    missing: rows.length - n,
    mean,
    median,
    sd,
    referenceMean: stats(pairs.map((p) => p[0])).mean,
    candidateMean: stats(pairs.map((p) => p[1])).mean,
    lo: n < 2 ? null : quantile(bootstrap, 0.025),
    hi: n < 2 ? null : quantile(bootstrap, 0.975),
    dz: sd && mean !== null ? mean / sd : null,
    p: test?.p ?? null,
    method: !test ? "—" : test.exact ? "exact" : "Monte Carlo",
    permutations: test?.total ?? 0,
  };
}
export function analyze(dataset: Dataset, settings: Settings) {
  const { labels, values } = dataset;
  if (
    !labels[settings.ref] ||
    labels.length < 2 ||
    !values.length ||
    !Number.isInteger(settings.draws) ||
    !Number.isInteger(settings.seed) ||
    settings.draws < 100 ||
    settings.draws > 10000
  )
    throw Error("input");
  const results = labels.flatMap((label, i) =>
    settings.ref === i ? [] : [compare(values, label, i, settings)],
  );
  const adjusted = holm(results.map((c) => c.p));
  return results.map((r, i) => ({ ...r, adjusted: adjusted[i] }));
}
export type Comparison = ReturnType<typeof analyze>[number];
export type Findings = {
  full: Comparison[];
  first: Comparison[];
  replication: Comparison[];
  cut: number;
};
export function validateSplit(dataset: Dataset, s: Settings): Findings {
  const cut = Math.floor((dataset.target ?? dataset.values.length) / 2);
  const full = analyze(dataset, s);
  // The second block is never selected on the basis of the observed differences.
  if (cut < 2 || dataset.values.length - cut < 2)
    return { full, first: [], replication: [], cut };
  return {
    full,
    first: analyze({ ...dataset, values: dataset.values.slice(0, cut) }, s),
    replication: analyze({ ...dataset, values: dataset.values.slice(cut) }, s),
    cut,
  };
}
