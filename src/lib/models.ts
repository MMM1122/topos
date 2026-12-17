import { type Graph, range, random } from "./graph";
export const params = {
  strength: 1.7,
  threshold: 1.1,
  inhibition: 0.4,
  input: 0.7,
  initial: 0.8,
  rate: 4,
  noise: 0,
  feedback: 0.4,
};
export function activate(
  g: Graph,
  x: number[],
  p: typeof params,
  t: number,
  internal: boolean,
) {
  const r = random(t + 318);
  const sums = x.map(
    (v, i) =>
      p.feedback * v +
      (i === 0 && !internal ? p.input : 0) -
      p.threshold +
      p.noise * (2 * r() - 1),
  );
  for (const e of g.edges) {
    const w = e.a < 4 !== e.b < 4 ? -p.inhibition : p.strength * e.w;
    sums[e.a] += w * x[e.b];
    sums[e.b] += w * x[e.a];
  }
  return sums.map((v) => 1 / (1 + Math.exp(-v)));
}
export function classify(seed: number, noise: number, keep: number[]) {
  const r = random(seed);
  const rows = range(160).map(() => {
    const a = r(),
      b = r();
    return {
      x: [a, b, a, ...range(7).map(() => r())],
      y: a + b > 1 !== r() < noise,
    };
  });
  const train = rows.slice(0, 80);
  function accuracy(start: number) {
    let correct = 0;
    for (let i = start; i < start + 80; i++) {
      let min = Infinity,
        guess = false;
      for (const row of train) {
        if (row === rows[i]) continue;
        const d = keep.reduce((s, k) => s + (row.x[k] - rows[i].x[k]) ** 2, 0);
        if (d < min) {
          min = d;
          guess = row.y;
        }
      }
      correct += Number(guess === rows[i].y);
    }
    return correct / 80;
  }
  return {
    training: accuracy(0),
    test: accuracy(80),
    cost: 80 * 80 * keep.length,
    lost: [0, 1].filter(
      (i) => !keep.includes(i) && !(i === 0 && keep.includes(2)),
    ).length,
  };
}
export function boundary(amount: number, mode: number) {
  return range(241).map((i) => {
    const t = (i * Math.PI) / 120,
      c = Math.cos(t),
      s = Math.sin(t);
    const r =
      130 *
      (1 +
        amount *
          (mode === 0
            ? 1 / Math.max(Math.abs(c), Math.abs(s)) - 1
            : 0.18 * Math.sin(3 * t) + 0.12 * Math.cos(5 * t)));
    return mode === 2
      ? [
          340 + 130 * c * (1 + amount * 0.7),
          205 + 100 * s + amount * 65 * c * c,
        ]
      : [340 + r * c, 205 + r * s];
  });
}

export function classifyWindow(xs: number[][], epsilon = 0.00001) {
  const gap = (a: number[], b: number[]) =>
    Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  if (xs.length < 12) return 0;
  for (let lag = 1; lag <= 4; lag++) {
    if (
      xs
        .slice(-8)
        .every((row, i) => gap(row, xs[xs.length - 8 + i - lag]) < epsilon)
    )
      return lag;
  }
  return -1;
}
