import { random, range } from "./graph";
export const fieldDefaults = {
  count: 480,
  budget: 80,
  speed: 1,
  noise: 0.04,
  coherence: 0.84,
  strength: 1,
  scope: 0.33,
  x: 0.25,
  y: 0.5,
  duration: 8,
  seed: 22,
};
export type Field = typeof fieldDefaults;
export function stimulus(p: Field, pattern: string, task: string) {
  const r = random(p.seed),
    sign = r() < 0.5 ? -1 : 1,
    anomaly = Math.floor(r() * 4),
    change = r() < 0.5,
    ratio = r() < 0.5 ? 2 : 3;
  const large = r() < 0.5 ? "H" : "E",
    small = r() < 0.5 ? "H" : "E";
  const sites = range(63).filter((i) => {
    const row = Math.floor(i / 7),
      col = i % 7;
    return large === "H"
      ? col === 0 || col === 6 || row === 4
      : col === 0 || row === 0 || row === 4 || row === 8;
  });
  const points = range(p.count).map((i) => {
    const a = r() * 2 * Math.PI,
      x = r(),
      y = r(),
      group = i % 5;
    const rebel = r() > p.coherence,
      noise = r() - 0.5;
    return { x, y, group, a, rebel, noise };
  });
  function sample(t: number) {
    const speed = p.speed * t;
    return points.map(({ x, y, a, group, rebel, noise }, i) => {
      let u = x,
        v = y;
      if (pattern === "curve") {
        u = 0.5 + 0.43 * Math.cos(a + speed * 0.17);
        v = 0.5 + 0.42 * Math.sin(ratio * a + speed * 0.25);
      }
      if (pattern === "clusters") {
        u =
          0.5 +
          0.33 * Math.sin(group * 1.257 + speed * 0.25) +
          0.18 * (x - 0.5);
        v =
          0.5 +
          0.32 * Math.cos(group * 1.257 + speed * 0.25) +
          0.22 * (y - 0.5);
      }
      if (pattern === "hierarchy") {
        u = (group + 0.2 + x * 0.6) / 5;
        v = 0.5 + 0.32 * Math.sin(1.257 * group) + 0.14 * (y - 0.5);
      }
      if (pattern === "letter") {
        const site = sites[i % sites.length];
        u = 0.2 + (site % 7) * 0.1;
        v = 0.1 + Math.floor(site / 7) * 0.1;
        if (task !== "glyph") {
          u += (x - 0.5) * 0.04;
          v += (y - 0.5) * 0.04;
        }
      }
      u += p.noise * noise * Math.sin(a + t);
      v += p.noise * noise * Math.cos(a + t);
      const odd =
        (u < 0.5 ? 0 : 1) + (v < 0.5 ? 0 : 2) === anomaly && i % 3 === 0;
      let direction = sign * (rebel ? -1 : 1);
      if (task === "mislead" && u < 0.35) direction = -direction;
      if (task === "change" && change && t >= p.duration / 2)
        direction = -direction;
      return {
        u,
        v,
        direction,
        odd: task === "anomaly" && odd,
        noise,
        glyph: small,
        site: sites[i % sites.length],
      };
    });
  }
  return { sample, sign, anomaly, ratio, change, large, small };
}
export function observe(
  points: ReturnType<ReturnType<typeof stimulus>["sample"]>,
  p: Field,
  local: boolean,
) {
  const region = local
    ? points.filter((o) => Math.hypot(o.u - p.x, o.v - p.y) < p.scope / 2)
    : points;
  const budget = Math.min(region.length, p.budget);
  const visible = range(budget).map(
    (i) => region[Math.floor((i * region.length) / budget)],
  );
  const mean =
    visible.reduce((s, v) => s + v.direction, 0) / Math.max(1, visible.length);
  return {
    visible,
    uncertain: budget < p.budget * 0.5 || Math.abs(mean) < 0.48,
  };
}

// The policy sees only sampled directions and a candidate split location.
export function investigate(p: Field, pattern: string) {
  const field = stimulus(p, pattern, "mislead");
  const first = observe(field.sample(0), p, true);
  const mean = (items: typeof first.visible) =>
    items.reduce((a, o) => a + o.direction, 0) / Math.max(1, items.length);
  const repeat = first.uncertain
    ? observe(field.sample(0.25), p, true).visible
    : [];
  const local = mean([...first.visible, ...repeat]);
  const expand =
    first.uncertain || Math.abs(local) < 0.85 || p.x - p.scope / 2 < 0.35;
  const broad = expand
    ? observe(field.sample(0.5), p, false).visible
    : first.visible;
  const left = mean(broad.filter((o) => o.u < 0.35)),
    right = mean(broad.filter((o) => o.u >= 0.35));
  const global = mean(broad),
    split = left * right < 0;
  const decision = Math.sign(split ? right : global);
  return {
    local,
    repeat: repeat.length,
    global,
    left,
    right,
    decision,
    split,
    correct: decision === field.sign,
    operations:
      first.visible.length + repeat.length + (expand ? broad.length : 0),
    expand,
    revised: Math.sign(local) !== decision,
  };
}
export function scopePolicy(
  task: string,
  local: boolean,
  observed: ReturnType<typeof observe>,
) {
  const signs = observed.visible.map((v) => v.direction);
  if (task === "anomaly") return observed.visible.some((v) => v.odd);
  if (task === "shape" || task === "glyph") return false;
  if (task === "mislead" && local && observed.visible.every((v) => v.u < 0.35))
    return false;
  if (local) return !observed.uncertain;
  // Look more closely when a broad, low-resolution sample is ambiguous.
  return signs.length > 0 && observed.uncertain;
}
export function fieldTruth(field: ReturnType<typeof stimulus>, task: string) {
  switch (task) {
    case "glyph":
      return +(field.large === "E") * 2 + +(field.small === "E");
    case "anomaly":
      return field.anomaly;
    case "change":
      return +!field.change;
    case "shape":
      return field.ratio - 2;
    default:
      return +(field.sign > 0);
  }
}
export function fieldScore(task: string, choice: number, truth: number) {
  return {
    correct: choice === truth,
    miss:
      choice < 0 ||
      (task === "anomaly" && choice !== truth) ||
      (task === "change" && truth === 0 && choice !== 0),
    falsePositive:
      choice >= 0 &&
      choice !== truth &&
      (task === "anomaly" || (task === "change" && choice === 0)),
  };
}
