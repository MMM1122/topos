import { expect, it } from "vitest";
import {
  agents,
  defaults,
  comparisons,
  csv,
  plan,
  trial,
  validate,
  wilson,
  world,
} from "../lib/arena";
import {
  fieldDefaults,
  investigate,
  observe,
  stimulus,
} from "../lib/attention";
import { range, isomorphic, ring, edge } from "../lib/graph";
import { nineDots } from "../lib/puzzles";
import { connections } from "../lib/emergence";

it("pairs A/B on the same seeds and preserves incomplete outcomes", () => {
  const cfg = {
    ...defaults,
    variable: "budget",
    budget: 9000,
    contrast: 1,
    trials: 5,
  };
  const rows = range(plan(cfg, 0).total).map((i) => {
    const { settings, agent, seed, held, condition } = plan(cfg, i);
    return trial(settings, agent, seed, held, condition);
  });
  expect(rows.length).toBe(40);
  expect(rows.filter((r) => r.independentVariables.holdout)).toHaveLength(8);
  const stats = comparisons(rows, "success", cfg);
  expect(stats[4].paired).toMatchObject({ n: 5, mean: -1 });
  expect(stats[0].mean).toBe(1);
  expect(comparisons(rows, "gap", cfg)[4]).toMatchObject({
    n: 0,
    total: 5,
    fail: 5,
  });
  expect(csv(rows).split("\r\n")).toHaveLength(41);
  expect(wilson(0, 10)?.[1]).toBeCloseTo(0.2775, 4);
  expect(wilson(0, 0)).toBe(null);
});
it("fixed strategies agree on optimum and invalid shortcuts are rejected", () => {
  for (const search of ["A*", "Dijkstra", "BFS"]) {
    const cfg = { ...defaults, search, budget: 100000 };
    for (const seed of range(10))
      expect(trial(cfg, "Fixed", seed).metrics.gap).toBe(0);
  }
  const w = world({ ...defaults, complexity: 0 }, 42);
  expect(validate(w, [0, w.goal])).toBe(false);
  expect(validate(w, [])).toBe(false);
});
it("charges preprocessing to the shared work cap", () => {
  const cfg = { ...defaults, cost: 500, budget: 200 };
  expect(trial(cfg, "Structural", 10).metrics).toMatchObject({
    operations: 200,
    transform: 200,
    expanded: 0,
    success: 0,
  });
  for (const agent of agents)
    expect(trial(cfg, agent, 10).metrics.operations).toBeLessThanOrEqual(
      cfg.budget,
    );
});
it("increasing edge probability adds edges without moving vertices", () => {
  for (const family of ["clusters", "variants"]) {
    const a = world({ ...defaults, family }, 14),
      b = world({ ...defaults, family, complexity: 0.7 }, 14);
    expect(a.nodes).toEqual(b.nodes);
    expect(b.edges).toEqual(expect.arrayContaining(a.edges));
  }
});
it("attention caps observation and makes reproducible decisions", () => {
  const p = { ...fieldDefaults, coherence: 1, noise: 0, budget: 90 };
  const points = stimulus(p, "swarm", "mislead").sample(0);
  expect(observe(points, p, true).visible.length).toBeLessThanOrEqual(p.budget);
  expect(observe(points, p, false).visible.length).toBe(p.budget);
  expect(investigate(p, "swarm")).toEqual(investigate(p, "swarm"));
  expect(investigate(p, "swarm")).toMatchObject({ split: true, correct: true });
});
it("checks actual line coverage", () => {
  expect(nineDots([6, 9, 21, 6, 18])).toBe(true);
  expect(nineDots([6, 8, 18, 16, 6])).toBe(false);
  expect(nineDots([6, 6, 6, 6, 6])).toBe(false);
});
it("marks large graph signatures as inconclusive", () => {
  const g = { nodes: ring(12), edges: [edge(0, 1)] };
  expect(isomorphic(g, g)).toBeNull();
});
it("creates a new edge at the bottleneck phase", () => {
  expect(connections(17, 0)).toHaveLength(0);
  expect(connections(17, 5)).not.toContain(18);
  expect(connections(17, 6)).toContain(18);
});
