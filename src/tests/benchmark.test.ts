import { expect, it } from "vitest";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { range } from "../lib/graph";
import {
  trainingDefaults,
  benchmarkDesigns,
  createLearner,
  evaluate,
  emptyRun,
  runCSV,
  summary,
  actions,
  greedy,
  policyName,
  learnerVersion,
} from "../lib/research/learning";
import { analyze, learnedData } from "../lib/research/analysis";

async function verify(name: string, content: string) {
  const path = "validation/" + name;
  if (process.env.TOPOS_WRITE_BENCHMARK === "1") {
    await mkdir("validation", { recursive: true });
    await writeFile(path, content);
  }
  const stored = await readFile(path, "utf8");
  expect(stored.replaceAll("\r\n", "\n")).toBe(content);
}

it(
  "reproduces the published benchmark on four disjoint ranges, including all failures",
  { timeout: 45000 },
  async () => {
    const description = [
      "# Can a learned policy improve on fixed search?",
      "",
      "This computational benchmark compares five agents on the same generated tasks. It tests the algorithms and supplies no evidence about human cognition. Each budget has two runs with disjoint training and evaluation seeds. After observing ceiling effects at the default budget, we added a sensitivity check at 350 operations using new seeds.",
      "",
      "Run `npm test -- src/tests/benchmark.test.ts` to recompute the tables and verify every held-out row against [the outcome file](outcomes.csv). The browser can reproduce each run in [Policy learning](https://topos-orpin.vercel.app/research/learning). Set the work budget, starting seed and held-out count as shown below. The other controls use their defaults.",
      "",
      "## Method",
      "",
      "The learner tries 12 policies, then uses ε-greedy exploration by task family and graph size. It receives the reward for one selected policy per training episode. Evaluation freezes the model and charges 13 extra operations per learned choice within the shared cap. Reward equals success plus 0.25 times path quality minus the work penalty times the spent budget fraction. Failure contributes zero quality. Mean work covers all evaluation outcomes. Training work is reported separately.",
      "",
      "The primary comparison is learned minus fixed success on the same 200 seeds in each run. A 95% percentile interval resamples matched seeds 2,000 times with seed 421. Intervals describe variation over new test environments conditional on each fitted model. Two training runs per budget cannot establish stability over training seeds. A zero-width interval arises when every observed difference is identical. It gives no guarantee of equivalence on future tasks. The other policy summaries are descriptive.",
      "",
      "Algorithm " +
        learnerVersion +
        " · environment " +
        emptyRun(trainingDefaults).environmentVersion,
    ];
    const csv: string[] = [];
    for (const config of benchmarkDesigns) {
      const { seed, budget } = config;
      const learner = createLearner(config);
      range(config.episodes).forEach(learner.train);
      const frozen = JSON.stringify(learner.model);
      const rows = range(config.evaluations).map((i) =>
        evaluate(config, learner.model, i),
      );
      expect(JSON.stringify(learner.model)).toBe(frozen);
      expect(
        rows.every(
          (row, i) =>
            row.seed === seed + config.episodes + i &&
            row.scores.length === 5 &&
            row.scores.every((s) => s.operations <= config.budget),
        ),
      ).toBe(true);
      const run = {
        ...emptyRun(config),
        id: "benchmark-" + seed,
        createdAt: "",
        rows,
        model: learner.model,
        curve: learner.curve,
        trainingWork: learner.work,
        completed: true,
      };
      const lines = runCSV(run).split("\r\n");
      if (!csv.length) csv.push("training_seed,budget," + lines[0]);
      csv.push(...lines.slice(1).map((x) => [seed, budget, x].join(",")));
      const stats = summary(rows);
      const paired = analyze(learnedData(run, "success"), {
        ref: 0,
        draws: 2000,
        seed: 421,
      })[0];
      expect(paired.n).toBe(config.evaluations);
      expect(paired.mean).toBeCloseTo(
        (stats[0].success - stats[1].success) / config.evaluations,
        12,
      );
      const pct = (x: number | null) =>
        x === null ? "—" : (x * 100).toFixed(2);
      description.push(
        "",
        "## Budget " + budget + " · Starting seed " + seed,
        "",
        "Training used " +
          learner.work.toLocaleString("en-US") +
          " operations across " +
          config.episodes +
          " episodes. Evaluation uses " +
          rows.length +
          " held-out seeds from " +
          rows[0].seed +
          " through " +
          rows.at(-1)!.seed +
          ".",
        "",
        "| Policy | Successes | Failures | Mean work | Mean reward |",
        "| --- | ---: | ---: | ---: | ---: |",
        ...stats.map(
          (p) =>
            "| " +
            [
              p.name,
              p.success,
              p.failures,
              p.operations.toFixed(2),
              p.reward.toFixed(4),
            ].join(" | ") +
            " |",
        ),
        "",
        "Paired success difference in percentage points **" +
          pct(paired.mean) +
          "** (95% interval " +
          pct(paired.lo) +
          " to " +
          pct(paired.hi) +
          ").",
        "",
        "| Context | Frozen choice |",
        "| --- | --- |",
        ...Object.entries(learner.model)
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(
            ([key, arms]) =>
              "| " + key + " | " + policyName(actions[greedy(arms)]) + " |",
          ),
        "",
        "Settings recorded as `" + JSON.stringify(config) + "`.",
      );
    }
    expect(csv).toHaveLength(4001);
    await verify("outcomes.csv", csv.join("\n") + "\n");
    await verify("README.md", description.join("\n") + "\n");
  },
);
