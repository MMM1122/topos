import { it, expect } from "vitest";
import {
  range,
  edge,
  ring,
  sample,
  percolate,
  barcode,
  components,
} from "../lib/graph";
import {
  computePersistence as ph,
  betti,
  explicitFiltration,
  alive,
  parseCells,
  serializeCells,
  faces,
  shell,
  intervalCSV,
  cloud,
} from "../lib/persistence";

it("separates graph cycles from triangles filled by a flag filtration", () => {
  const graph = {
    nodes: ring(3),
    edges: [edge(0, 1, 0.1), edge(1, 2, 0.2), edge(0, 2, 0.3)],
  };
  const skeleton = ph({ kind: "edges", graph }, 2),
    flag = ph({ kind: "flag", graph }, 2);
  expect(betti(skeleton, 0.3)).toEqual([1, 1, 0]);
  expect(betti(flag, 0.3)).toEqual([1, 0, 0]);
  expect(flag.ephemeral).toBe(1);
  expect(flag.intervals.every((b) => b.dimension === 0)).toBe(true);
});
it("pairs a Euclidean square loop with a diagonal at sqrt(2)", () => {
  const points = [
    [0, 0],
    [340, 0],
    [340, 340],
    [0, 340],
  ].map(([x, y], id) => ({ x, y, id }));
  const data = ph({ kind: "rips", points }, 2);
  const [loop] = data.intervals;
  expect(loop.birth).toEqual(1);
  expect(loop.death).toBeCloseTo(Math.SQRT2);
  expect(loop.cycle.length).toBe(4);
  expect(alive(loop, 1)).toBe(true);
  expect(alive(loop, loop.death!)).toBe(false);
  expect(betti(data, Math.SQRT2)).toEqual([1, 0, 0]);
});
it("detects an octahedral 2-cycle and kills it with tetrahedra", () => {
  const nodes = ring(6);
  const edges = nodes.flatMap(({ id: a }) =>
    nodes.slice(a + 1).map(({ id: b }) => edge(a, b, (a ^ 1) === b ? 2 : 1)),
  );
  const data = ph({ kind: "flag", graph: { nodes, edges } }, 2);
  expect(betti(data, 1)).toEqual([1, 0, 1]);
  expect(betti(data, 2)).toEqual([1, 0, 0]);
  expect(data.intervals[0].cycle).toHaveLength(8);
  expect(data.cells[data.intervals[0].killer!].vertices).toHaveLength(4);
});
for (const n of [1, 2, 3, 4, 5])
  it("computes the boundary and interior of a " + (n + 1) + "-simplex", () => {
    const cells = shell(n);
    const data = ph({ kind: "explicit", cells }, n);
    expect(data.cells.length).toBe(2 ** (n + 2) - 1);
    expect(betti(data, 0.5)).toEqual([1, ...Array(n - 1).fill(0), 1]);
    expect(betti(data, 0.9)).toEqual([1, ...Array(n).fill(0)]);
    expect(data.intervals[0].cycle).toHaveLength(n + 2);
    const open = ph({ kind: "explicit", cells: cells.slice(0, -1) }, n);
    expect(open.intervals[0].death).toBeNull();
  });
it("handles delayed births, nonconsecutive IDs, closure, ordering and raw input", () => {
  const cells = parseCells("0 4\n1 8\n2 4 8\n3 8 9 4");
  const d = ph({ kind: "explicit", cells }, 2);
  expect(betti(d, 0)).toEqual([1, 0, 0]);
  expect(betti(d, 1)).toEqual([2, 0, 0]);
  expect(betti(d, 2)).toEqual([1, 0, 0]);
  expect(d).toEqual(
    ph(
      {
        kind: "explicit",
        cells: cells
          .toReversed()
          .map((c) => ({ ...c, vertices: c.vertices.toReversed() })),
      },
      2,
    ),
  );
  expect(
    ph({ kind: "explicit", cells: parseCells(serializeCells(d.cells)) }, 2),
  ).toEqual(d);
  expect(intervalCSV(d)).toContain("0,0,inf,4,,4");
});
it("rejects invalid or oversized input before showing a result", () => {
  for (const text of [
    "",
    "-2 1",
    "NaN 1",
    "0 1 1",
    "0 0",
    "0 2 4\n0 4 2",
    "1 2 5\n2 2",
  ]) {
    expect(() => explicitFiltration(parseCells(text))).toThrow();
  }
  expect(() => ph({ kind: "rips", points: ring(40) }, 2)).toThrow("size");
});
it("agrees with the independent union-find implementation at every threshold", () => {
  for (const graph of [
    sample(),
    ...range(10).map((seed) => percolate(10, 0.25, seed, false, 0)),
  ]) {
    const result = ph({ kind: "flag", graph }, 2);
    expect(
      result.intervals
        .filter((b) => b.dimension === 0)
        .map((b) => b.death ?? Infinity),
    ).toEqual(barcode(graph));
    for (const t of result.levels)
      expect(betti(result, t)[0]).toBe(
        components({ ...graph, edges: graph.edges.filter((e) => e.w <= t) })
          .count,
      );
  }
});
it("returns actual cycles and matches Euler characteristics across seeded filtrations", () => {
  for (const seed of range(6)) {
    const data = ph({ kind: "rips", points: cloud(8, seed, 1) }, 7);
    for (const bar of data.intervals) {
      const boundary = new Set<string>();
      for (const index of bar.cycle) {
        const cell = data.cells[index];
        expect(cell.at).toBeLessThanOrEqual(bar.birth);
        expect(cell.vertices).toHaveLength(bar.dimension + 1);
        for (const face of faces(cell.vertices)) {
          const key = face.join(",");
          if (boundary.has(key)) boundary.delete(key);
          else boundary.add(key);
        }
      }
      expect(boundary.size).toBe(0);
    }
    for (const t of data.levels) {
      const chi = data.cells
        .filter((c) => c.at <= t)
        .reduce((s, c) => s + (-1) ** (c.vertices.length - 1), 0);
      expect(betti(data, t).reduce((s, b, d) => s + (-1) ** d * b, 0)).toEqual(
        chi,
      );
    }
  }
});
