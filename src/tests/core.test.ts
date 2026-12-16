import { describe, expect, it } from "vitest";
import {
  sample,
  metrics,
  barcode,
  components,
  compress,
  percolate,
  shortest,
  isomorphic,
  edge,
  ring,
} from "../lib/graph";
import { defaults, trial, agents, validate, world, stats } from "../lib/arena";
import { activate, params, classify } from "../lib/models";
describe("undirected graphs", () => {
  it("distinguishes edge counts and distances", () => {
    const g = {
      nodes: ring(4),
      edges: [edge(0, 1, 3), edge(1, 2), edge(0, 2)],
    };
    expect(shortest(g, 0).get(1)).toBe(2);
    expect(shortest(g, 0, false).get(1)).toBe(1);
    expect(metrics(g)).toMatchObject({
      rank: 1,
      count: 2,
      density: 0.5,
      cc: 0.75,
    });
    expect(isomorphic(g, { ...g, nodes: ring(4).reverse() })).toBe(true);
    expect(
      isomorphic(g, { ...g, edges: [edge(0, 1), edge(1, 2), edge(2, 3)] }),
    ).toBe(false);
  });
  it("tracks components at every filtration threshold", () => {
    const g = sample();
    for (const { w } of g.edges)
      expect(barcode(g).filter((x) => x > w).length).toBe(
        components({ ...g, edges: g.edges.filter((e) => e.w <= w) }).count,
      );
    expect(compress(g, [0, 1, 2]).nodes).toHaveLength(7);
    expect(g.nodes).toHaveLength(9);
  });
  it("matches seeded graphs", () => {
    expect(percolate(25, 0.2, 21, true)).toEqual(percolate(25, 0.2, 21, true));
  });
});
describe("search", () => {
  for (const family of ["clusters", "variants"])
    for (const agent of agents)
      it(family + " " + agent, () => {
        const c = { ...defaults, family, budget: 50000 };
        for (let seed = 0; seed < 20; seed++) {
          const r = trial(c, agent, seed);
          expect(validate(world(c, seed), r.path)).toBe(true);
          expect(r.metrics.gap).toBeGreaterThanOrEqual(0);
          if (agent === "Fixed") expect(r.metrics.gap).toBe(0);
          expect(trial(c, agent, seed).visited).toEqual(r.visited);
          expect(trial({ ...c, budget: 3 }, agent, seed)).toMatchObject({
            status: "budget_exceeded",
            computationalCost: 3,
            metrics: { cost: null, success: 0 },
          });
        }
      });
  it("retains failures and zeroes", () => {
    expect(stats([null, 0, 1])).toEqual({
      n: 2,
      mean: 0.5,
      median: 0.5,
      sd: Math.SQRT1_2,
    });
  });
});
it("uses held out data and bounded activations", () => {
  expect(classify(4, 0, [0, 1]).test).toBeGreaterThan(0.75);
  expect(
    activate(sample(), Array(9).fill(0.8), params, 0, true).every(
      (v) => v > 0 && v < 1,
    ),
  ).toBe(true);
});
