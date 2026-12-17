import { range } from "./graph";
export function nineDots(path: number[]) {
  if (path.length !== 5 || path.some((v, i) => v === path[i - 1])) return false;
  const pts = path.map((i) => [i % 5, Math.floor(i / 5)]);
  return [6, 7, 8, 11, 12, 13, 16, 17, 18].every((i) => {
    const x = i % 5,
      y = Math.floor(i / 5);
    return range(4).some((j) => {
      const [a, b] = pts[j],
        [c, d] = pts[j + 1];
      return (
        (c - a) * (y - b) === (d - b) * (x - a) &&
        (x - a) * (x - c) + (y - b) * (y - d) <= 0
      );
    });
  });
}

// Segment order is top, upper right, lower right, bottom, lower left, upper left, middle.
const masks = [
  "012345",
  "12",
  "01643",
  "01623",
  "5612",
  "05623",
  "056432",
  "012",
  "0123456",
  "012356",
].map((s) => [...s].sort().join(""));
export const matchStart = [6, 4, 4];
export function occupied(slot: number) {
  return (
    masks[matchStart[Math.floor(slot / 7)]]?.includes(String(slot % 7)) ?? false
  );
}
export function digits(move: number[]) {
  return matchStart.map((_, i) =>
    masks.indexOf(
      range(7)
        .filter((j) => {
          const slot = 7 * i + j;
          return (occupied(slot) && move[0] !== slot) || move[1] === slot;
        })
        .join(""),
    ),
  );
}
export function matchValid(move: number[]) {
  if (
    move.length !== 2 ||
    !occupied(move[0]) ||
    occupied(move[1]) ||
    move[1] < 0 ||
    move[1] >= 21
  )
    return false;
  const [a, b, c] = digits(move);
  return a >= 0 && b >= 0 && c >= 0 && a + b === c;
}
export const rods = [
  [0, 1],
  [1, 2],
  [2, 0],
  [0, 3],
  [1, 3],
  [2, 3],
];
export function corners(height: number) {
  return [
    [0, 0, 0],
    [1, 0, 0],
    [0.5, Math.sqrt(3) / 2, 0],
    [0.5, Math.sqrt(3) / 6, (Math.sqrt(2 / 3) * height) / 100],
  ];
}
export function faces(links: number[], height: number) {
  const pts = corners(height);
  const valid = rods.filter(
    ([a, b], i) =>
      links.includes(i) &&
      Math.abs(Math.hypot(...pts[a].map((v, k) => v - pts[b][k])) - 1) < 1e-7,
  );
  return range(4).filter(
    (v) => valid.filter((pair) => !pair.includes(v)).length === 3,
  ).length;
}
export function diameter(n: number, pair: number[]) {
  const d = range(n).map((i) => range(n).map((j) => Math.abs(i - j)));
  if (pair.length === 2) {
    const [a, b] = pair;
    d[a][b] = d[b][a] = 1;
  }
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j]);
  return Math.max(...d.flat());
}
export function rule([a, b, c]: number[]) {
  return a < b && b < c;
}
export type Board = {
  values: number[];
  height: number;
  tests: number[][];
  guess: number;
  alt: boolean;
  hints: number;
};
export function initialBoard(): Board {
  return { values: [], height: 0, tests: [], guess: -1, alt: false, hints: 0 };
}
export function mounting(actions: number[]) {
  let pins = false,
    mounted = false,
    loaded = false;
  for (const step of actions) {
    if (step === 0 && !mounted && !loaded) pins = true;
    else if (step === 1 && pins && !loaded) {
      pins = false;
      mounted = true;
    } else if (step === 2 && mounted) loaded = true;
    else return false;
  }
  return loaded;
}
export function solved(i: number, b: Board) {
  const v = b.values;
  switch (i) {
    case 0:
      return nineDots(v);
    case 1:
      return matchValid(v);
    case 2:
      return mounting(v);
    case 3:
      return v.length === 2 && diameter(5, v) === 2;
    case 4:
      return b.tests.length > 0 && b.guess === 1;
    case 5:
      return faces(v, b.height) === 4;
    default:
      return false;
  }
}
export function transferTruth(i: number) {
  return [
    true,
    digits([6, 1])[0] + 5 === 5,
    false,
    diameter(6, [0, 5]) === 2,
    rule([1, 2, 9]),
    faces(range(6), 0) === 4,
  ][i];
}
