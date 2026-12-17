import { it, expect, describe } from "vitest";
import { world, defaults, trial, validate, plan } from "../lib/arena";
import {
  sample,
  compress,
  expand,
  key,
  propagate,
  metrics,
  range,
  lossReport,
} from "../lib/graph";
import { classifyWindow } from "../lib/models";
import {
  mounting,
  digits,
  matchValid,
  faces,
  rule,
  diameter,
  initialBoard,
  transferTruth,
  solved,
} from "../lib/puzzles";
import {
  stimulus,
  fieldDefaults,
  fieldScore,
  fieldTruth,
  observe,
  scopePolicy,
  investigate,
} from "../lib/attention";
import {
  falseClaims,
  directTruth,
  evaluateClaims,
  correspondence,
  sweep,
} from "../lib/concepts";
import { topics, memberships, chinese, sources } from "../data/library";
import { registry } from "../data/hypotheses";

describe("representation changes", () => {
  it("expands nested chunks and preserves nonincident reweights", () => {
    const g = sample(),
      first = compress(g, [0, 1, 2]),
      second = compress(first, [0, 3]);
    const updated = {
      ...second,
      edges: second.edges.map((e) =>
        e.a === 5 && e.b === 6 ? { ...e, w: 9 } : e,
      ),
    };
    const back = expand(expand(updated));
    expect(back.nodes.map((n) => n.id)).toEqual(g.nodes.map((n) => n.id));
    expect(metrics(back).rank).toEqual(metrics(g).rank);
    expect(back.edges.find((e) => e.a === 5 && e.b === 6)?.w).toBe(9);
    expect(
      lossReport(g, first).filter((e) => e.state === "retained"),
    ).toHaveLength(first.edges.length);
  });
  it("preserves deletion and reweight across contracted endpoints", () => {
    const g = compress(sample(), [0, 1, 2]);
    const changed = {
      ...g,
      edges: g.edges
        .filter((e) => key(e.a, e.b) !== "0-8")
        .map((e) => (e.a === 0 ? { ...e, w: 0.7 } : e)),
    };
    const restored = expand(changed);
    expect(restored.edges.some((e) => e.b === 8)).toBe(false);
    expect(restored.edges.filter((e) => e.b === 3 && e.w === 0.7)).toHaveLength(
      2,
    );
  });
  it("keeps pins stable and propagates through weighted links", () => {
    const g = sample();
    g.nodes[0].activation = 1;
    g.nodes[0].pinned = true;
    expect(propagate(g).nodes[0].activation).toBe(1);
    expect(propagate(g).nodes[1].activation).toBeGreaterThan(0);
    expect(propagate(g).nodes[6].activation).toBe(0);
  });
  it("recognizes stable and oscillating windows only after sufficient observations", () => {
    expect(classifyWindow([[0], [0]])).toBe(0);
    expect(classifyWindow(range(14).map(() => [0.4]))).toBe(1);
    expect(classifyWindow(range(14).map((i) => [i % 2]))).toBe(2);
    expect(classifyWindow(range(14).map((i) => [i / 20]))).toBe(-1);
  });
});
describe("refinement and metacontrol", () => {
  for (const family of ["clusters", "variants"])
    it("refines " + family + " paths into original edges", () => {
      for (const seed of range(24)) {
        const c = { ...defaults, family, budget: 50000 };
        const w = world(c, seed),
          out = trial(c, "Structural", seed);
        expect(validate(w, out.path)).toBe(true);
        expect(
          out.path.map((i) => w.groups[i]).filter((v, i, a) => v !== a[i - 1]),
        ).toEqual(out.macro);
        expect(out.changes.map((e) => e.operation)).toContain("refine");
        expect(out.metrics.transform).toBeGreaterThan(c.cost + w.edges.length);
        expect(out.metrics.transform).toBeLessThanOrEqual(
          out.computationalCost,
        );
      }
    });
  it("relaxes an artificial constraint only on observed counterexamples", () => {
    const c = { ...defaults, artificial: true, complexity: 0, budget: 50000 };
    expect(
      trial(c, "Structural", 5).changes.some((x) => x.operation === "relax"),
    ).toBe(false);
    expect(
      trial({ ...c, complexity: 0.7, noise: 1 }, "Structural", 5).changes.some(
        (x) => x.operation === "relax",
      ),
    ).toBe(true);
  });
  it("charges for work before switching and can also decline a switch", () => {
    const c = { ...defaults, budget: 50000, complexity: 0 };
    const cheap = trial({ ...c, lambda: 0 }, "Meta", 15),
      expensive = trial({ ...c, lambda: 4, cost: 500 }, "Meta", 15);
    expect(cheap.metrics.restructures).toBeGreaterThan(0);
    expect(cheap.changes[0].at).toBeGreaterThan(0);
    expect(expensive.metrics.restructures).toBe(0);
    expect(
      expensive.decisions.every((d) => d.voc === d.estimate - d.price),
    ).toBe(true);
  });
});
describe("answers and observations", () => {
  it("validates match arithmetic, action ordering, distance, truth tables and spatial faces", () => {
    expect(digits([6, 1])).toEqual([0, 4, 4]);
    expect(matchValid([6, 1])).toBe(true);
    expect(matchValid([6, 5])).toBe(false);
    expect(mounting([0, 1, 2])).toBe(true);
    expect(mounting([0, 2, 1])).toBe(false);
    expect(diameter(5, [0, 4])).toBe(2);
    expect(diameter(5, [0, 2])).toBe(3);
    expect(rule([1, 3, 8])).toBe(true);
    expect(solved(4, { ...initialBoard(), guess: 1 })).toBe(false);
    expect(faces(range(6), 100)).toBe(4);
    expect(faces(range(6), 0)).toBe(1);
    for (const i of range(6)) expect(solved(i, initialBoard())).toBe(false);
  });
  it("separates truth from edge density and checks typed correspondence", () => {
    const dense = evaluateClaims([...directTruth, ...falseClaims]),
      clean = evaluateClaims(directTruth);
    expect(dense.retrieval).toBeLessThan(clean.retrieval);
    expect(dense.transfer).toBeLessThan(clean.transfer);
    expect(correspondence(["0", "1", "2"], ["0", "1"])).toBe("structural");
    expect(correspondence(["0", "1", "2"], ["1", "0"])).toBe("invalid");
    expect(correspondence(["1", "2", "0"], ["1", "0"])).toBe("partial");
  });
  it("averages the same six seeds shown in the sweep", () => {
    const row = sweep(30, 4, true, 0)[12] as Record<string, number>;
    expect(row.S).toBe(row["4"]);
    expect(row.μ).toBeCloseTo(
      range(6).reduce((s, i) => s + row[String(4 + i)], 0) / 6,
    );
  });
  it("computes hierarchical letter answers and error types", () => {
    const f = stimulus(fieldDefaults, "letter", "glyph");
    expect(["HH", "HE", "EH", "EE"][fieldTruth(f, "glyph")]).toBe(
      f.large + f.small,
    );
    expect(fieldScore("change", 0, 1).falsePositive).toBe(true);
    expect(fieldScore("change", 1, 0).miss).toBe(true);
    const p = { ...fieldDefaults, x: 0.15, scope: 0.2, coherence: 1 };
    expect(
      scopePolicy(
        "mislead",
        true,
        observe(stimulus(p, "swarm", "mislead").sample(0), p, true),
      ),
    ).toBe(false);
    expect(investigate({ ...p, x: 0.8 }, "swarm").expand).toBe(true);
    expect(
      investigate({ ...p, x: 0.75, scope: 0.4, budget: 10 }, "swarm").expand,
    ).toBe(false);
  });
  it("covers all research topics and gives every proposal a test", () => {
    expect(new Set(memberships.flat()).size).toBe(13);
    expect(topics.length).toBe(13);
    expect(chinese.length).toBe(sources.length);
    expect(memberships.length).toBe(sources.length);
    for (const zh of [true, false])
      for (const h of registry([], zh)) {
        expect(h.question).toBeTruthy();
        expect(h.falsify).toBeTruthy();
        expect(h.extra?.["Operational definitions"]).toBeTruthy();
        expect(h.status).toBe("Proposed");
      }
  });
});

it("checks both matchstick boards and both object-use models independently", () => {
  const attempt = (i: number, values: number[]) =>
    solved(i, { ...initialBoard(), values });
  expect(attempt(6, [0, 18])).toBe(true);
  expect(attempt(1, [0, 18])).toBe(false);
  expect(attempt(6, [6, 1])).toBe(false);
  expect(attempt(7, [0, 1, 2, 3])).toBe(true);
  expect(attempt(7, [1, 0, 2, 3])).toBe(false);
  expect(attempt(8, [0, 5])).toBe(true);
  expect(attempt(8, [0, 2])).toBe(false);
  expect(rule([10, 6, 2], true)).toBe(true);
  expect(rule([10, 6, 2])).toBe(false);
  expect([6, 7, 8, 9].map(transferTruth)).toEqual([true, false, true, true]);
});
it("records the chosen factor and level, with locked controls matched across settings", () => {
  const c = {
    ...defaults,
    variable: "lambda",
    contrast: 0,
    lockedControls: ["noise"],
  };
  for (const j of [0, 4]) {
    const p = plan(c, j),
      r = trial(p.settings, p.agent, p.seed, p.held, p.condition);
    expect(r.configuration.lockedControls).toEqual(["noise"]);
    expect(r.configuration.noise).toBe(c.noise);
    expect(r.independentVariables.factor).toBe("lambda");
    expect(r.independentVariables.level).toBe(j === 0 ? 1 : 0);
  }
});
