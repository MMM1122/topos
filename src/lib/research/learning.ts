import {
  agents,
  defaults,
  trial,
  type Agent,
  version,
  environmentVersion,
} from "../arena";
import { random, range } from "../graph";
import type { Stored } from "./storage";

export const trainingDefaults = {
  seed: 231,
  episodes: 240,
  evaluations: 60,
  exploration: 0.12,
  budget: 950,
  fee: 35,
  noise: 0.35,
  workPenalty: 0.35,
  family: "mixed",
};
export type Training = typeof trainingDefaults;
export const actions = [
  ...agents.map((agent) => ({ agent, width: 6, lambda: 1 })),
  { agent: "Attention", width: 2, lambda: 1 },
  { agent: "Attention", width: 16, lambda: 1 },
  ...[0.25, 1.75, 3].flatMap((lambda) =>
    [3, 12].map((width) => ({ agent: "Meta" as Agent, width, lambda })),
  ),
] as const;
export const policyName = (a: (typeof actions)[number]) =>
  a.agent +
  (a.agent === "Attention"
    ? " · k=" + a.width
    : a.agent === "Meta"
      ? " · k=" + a.width + " λ=" + a.lambda
      : "");
export const policies = ["Learned", "Fixed", "Attention", "Structural", "Meta"];
export type Score = {
  success: number;
  operations: number;
  quality: number | null;
  gap: number | null;
  reward: number;
  status: string;
};
export type Evaluation = {
  seed: number;
  state: string;
  action: number;
  scores: Score[];
};
export type Arm = { visits: number; value: number };
export type Model = Record<string, Arm[]>;
export type Epoch = {
  x: number;
  reward: number;
  success: number;
  work: number;
};
export type LearningRun = Stored & {
  config: Training;
  algorithm: string;
  environmentVersion: string;
  model: Model;
  curve: Epoch[];
  rows: Evaluation[];
  trainingWork: number;
  completed: boolean;
};
export const learnerVersion = "contextual-bandit-1.0 / " + version;
export function scenario(c: Training, i: number) {
  const seed = c.seed + i;
  const rng = random(seed ^ 0x792b1);
  const family =
    c.family === "mixed" ? (rng() < 0.5 ? "clusters" : "variants") : c.family;
  const large = rng() < 0.5;
  const size = large ? 90 : 42;
  const state = family + " / " + size;
  return {
    seed,
    state,
    config: {
      ...defaults,
      seed,
      size,
      family,
      noise: c.noise,
      cost: c.fee,
      budget: c.budget,
    },
  };
}
export function greedy(arms: Arm[]) {
  return arms.reduce(
    (best, a, i) =>
      a.visits > 0 && (!arms[best].visits || a.value > arms[best].value)
        ? i
        : best,
    0,
  );
}
function score(c: Training, i: number, action: number, learned: boolean) {
  const s = scenario(c, i),
    a = actions[action];
  // One observation and one score comparison per action for online policy selection.
  const overhead = learned ? actions.length + 1 : 0;
  const result = trial(
    {
      ...s.config,
      lambda: a.lambda,
      localWidth: a.width,
      budget: c.budget - overhead,
    },
    a.agent,
    s.seed,
    i >= c.episodes,
  );
  const { success, quality, gap } = result.metrics;
  const operations = result.computationalCost + overhead;
  const reward =
    success + 0.25 * (quality ?? 0) - (c.workPenalty * operations) / c.budget;
  return { success, quality, gap, operations, reward, status: result.status };
}
export function createLearner(config: Training) {
  const model: Model = {};
  const curve: Epoch[] = [];
  const rng = random(config.seed ^ 0x25d51);
  let reward = 0,
    success = 0,
    work = 0;
  const arms = (state: string) =>
    (model[state] ??= actions.map(() => ({ visits: 0, value: 0 })));
  function train(i: number) {
    const { state } = scenario(config, i);
    const choices = arms(state);
    const untried = choices.findIndex((a) => !a.visits);
    const action =
      untried >= 0
        ? untried
        : rng() < config.exploration
          ? Math.floor(rng() * choices.length)
          : greedy(choices);
    const result = score(config, i, action, true);
    const arm = choices[action];
    arm.visits++;
    arm.value += (result.reward - arm.value) / arm.visits;
    reward += result.reward;
    success += result.success;
    work += result.operations;
    if (
      (i + 1) % Math.ceil(config.episodes / 60) === 0 ||
      i + 1 === config.episodes
    ) {
      curve.push({
        x: i + 1,
        reward: reward / (i + 1),
        success: success / (i + 1),
        work,
      });
    }
    return { action, ...result };
  }
  return {
    model,
    curve,
    train,
    get work() {
      return work;
    },
  };
}
export function evaluate(
  config: Training,
  model: Model,
  i: number,
): Evaluation {
  const offset = i + config.episodes;
  const { state, seed } = scenario(config, offset);
  const action = model[state] ? greedy(model[state]) : 0;
  return {
    state,
    seed,
    action,
    scores: [
      score(config, offset, action, true),
      ...range(4).map((a) => score(config, offset, a, false)),
    ],
  };
}
export function summary(rows: Evaluation[]) {
  return policies.map((name, i) => {
    const scores = rows.map((r) => r.scores[i]);
    const sum = (k: "success" | "reward" | "operations") =>
      scores.reduce((s, r) => s + r[k], 0);
    return {
      name,
      success: sum("success"),
      failures: scores.length - sum("success"),
      operations: sum("operations") / scores.length,
      reward: sum("reward") / scores.length,
    };
  });
}
export function runCSV(run: LearningRun) {
  return [
    "seed,context,policy,action,status,success,operations,quality,gap,reward",
    ...run.rows.flatMap((r) =>
      r.scores.map((s, i) =>
        [
          r.seed,
          r.state,
          policies[i],
          policyName(actions[i ? i - 1 : r.action]),
          s.status,
          s.success,
          s.operations,
          s.quality,
          s.gap,
          s.reward,
        ].join(","),
      ),
    ),
  ].join("\r\n");
}
export function emptyRun(config: Training) {
  return {
    algorithm: learnerVersion,
    environmentVersion,
    config,
    model: {} as Model,
    curve: [] as Epoch[],
    rows: [] as Evaluation[],
    trainingWork: 0,
    completed: false,
  };
}

// Materialize the experiment-record schema on export, without storing the same
// training configuration five times per seed in IndexedDB.
export function recordsForSeed(run: LearningRun, row: Evaluation) {
  const { config: c } = run;
  const { config: task } = scenario(c, row.seed - c.seed);
  return row.scores.map(({ status, operations, ...scores }, i) => {
    const policy = policies[i];
    const action = actions[i === 0 ? row.action : i - 1];
    return {
      id: [run.id, row.seed, policy].join("/"),
      createdAt: run.createdAt,
      environmentVersion: run.environmentVersion,
      algorithmVersion: run.algorithm,
      seed: row.seed,
      configuration: {
        training: c,
        task: {
          family: task.family,
          size: task.size,
          clusters: task.clusters,
          complexity: task.complexity,
          search: task.search,
          artificial: task.artificial,
        },
        action,
        selectionCost: i === 0 ? actions.length + 1 : 0,
      },
      independentVariables: { policy, context: row.state, holdout: true },
      metrics: { ...scores, operations },
      computationalCost: operations,
      status,
    };
  });
}
export const benchmarkDesigns = [
  [231, 950],
  [5231, 950],
  [2231, 350],
  [7231, 350],
].map(([seed, budget]) => ({
  ...trainingDefaults,
  seed,
  budget,
  evaluations: 200,
}));
