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
