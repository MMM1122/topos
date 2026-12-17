import { components, percolate, range } from "./graph";
export function sweep(
  n: number,
  seed: number,
  lattice: boolean,
  noise: number,
) {
  return range(26).map((i) => {
    const p = (i / 25) * (lattice ? 1 : 0.3);
    const fractions = range(6).map(
      (j) => components(percolate(n, p, seed + j, lattice, noise)).largest / n,
    );
    return {
      x: +p.toFixed(3),
      S: fractions[0],
      μ: fractions.reduce((s, v) => s + v, 0) / fractions.length,
      ...Object.fromEntries(fractions.map((v, j) => [String(seed + j), v])),
    };
  });
}
// Truth table for the five named Euclidean polygon classes.
// A direct query is about a stored claim. Transfer allows chains of claims.
export const directTruth = [
  [0, 1],
  [0, 2],
  [1, 4],
  [2, 4],
  [3, 4],
];
export const falseClaims = [
  [1, 0],
  [3, 1],
  [2, 0],
  [0, 3],
  [4, 0],
  [1, 3],
  [3, 2],
  [4, 2],
];
export const recallQueries = [
  [0, 2, true],
  [1, 0, false],
  [3, 1, false],
  [1, 4, true],
  [0, 3, false],
  [3, 4, true],
] as const;
export const transferQueries = [
  [0, 4, true],
  [2, 1, false],
  [1, 2, false],
  [3, 0, false],
  [4, 3, false],
] as const;
export function evaluateClaims(list: number[][]) {
  const direct = range(5).map((i) =>
    range(5).map((j) => list.some(([a, b]) => a === i && b === j)),
  );
  const derived = direct.map((row) => [...row]);
  for (let k = 0; k < 5; k++)
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++)
        derived[i][j] ||= derived[i][k] && derived[k][j];
  const retrieval = recallQueries.filter(
    ([a, b, answer]) => direct[a][b] === answer,
  ).length;
  const transfer = transferQueries.filter(
    ([a, b, answer]) => derived[a][b] === answer,
  ).length;
  return { retrieval, transfer, direct, derived };
}
export function correspondence(roles: string[], links: string[]) {
  if (roles.includes("") || links.includes("")) return "unfinished";
  if (new Set(roles).size < 3 || new Set(links).size < 2) return "invalid";
  const count = links.filter(
    (v, i) => roles[i] === v && +roles[i + 1] === +v + 1,
  ).length;
  return count === 2 ? "structural" : count === 1 ? "partial" : "invalid";
}
