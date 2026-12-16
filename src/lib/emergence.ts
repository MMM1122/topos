import { range, random } from "./graph";
const TAU = Math.PI * 2,
  sin = Math.sin,
  cos = Math.cos;
type Point = { x: number; y: number };
export const phases = [0, 2, 4, 6, 8, 11, 14, 16];
export function connections(i: number, phase: number) {
  const ids = new Set<number>();
  function representative(v: number) {
    return phase >= 4 && phase < 7 && v % 12 < 4 ? v - (v % 12) : v;
  }
  function link(x: number, y: number) {
    const a = representative(x),
      b = representative(y);
    if (a === b) return;
    if (a === representative(i)) ids.add(b);
    if (b === representative(i)) ids.add(a);
  }
  for (let j = 0; j < 36; j++) {
    if (phase >= 1 && (j % 6 < 5 || (phase >= 3 && j !== 17)))
      link(j, (j + 1) % 36);
    if (phase >= 2 && j % 6 < 4) link(j, j + 2);
    if ((phase === 4 && j % 6 === 0) || (phase >= 7 && j % 6 === 0))
      link(j, (j + 6) % 36);
    if (phase >= 6 && j === 17) link(17, 18);
    if (phase >= 7 && j % 9 === 0) link(j, (j + 18) % 36);
  }
  return [...ids];
}
const rng = random(882);
const dust = range(1150).map(() => [rng(), rng(), rng(), rng()]);
const vectors = range(36).map(() => [rng() - 0.5, rng() - 0.5]);
// A trefoil centreline with a moving normal frame. Tracers are samples of
// the tube around it. The sparse graph on that surface is a separate object.
export function createScene(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  let width = 0,
    height = 0,
    unit = 0,
    cx = 0,
    cy = 0;
  let anchors: Point[] = [];
  const offsets = range(36).map(() => ({ x: 0, y: 0 }));
  const pointer = { x: -1000, y: -1000 };
  let dragging = -1;
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    unit = Math.min(width / 8.9, height / 7.8);
    cx = width * 0.51;
    cy = height * 0.51;
  }
  function nearest(p: Point) {
    let best = 34,
      idx = -1;
    anchors.forEach(({ x, y }, i) => {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < best) {
        best = d;
        idx = i;
      }
    });
    return idx;
  }
  function move(p: Point) {
    if (dragging >= 0) {
      offsets[dragging].x += (p.x - pointer.x) / unit;
      offsets[dragging].y += (p.y - pointer.y) / unit;
    }
    Object.assign(pointer, p);
  }
  function paint(
    seconds: number,
    local: boolean,
    selected: number,
    still: boolean,
  ) {
    if (!unit) return;
    ctx.clearRect(0, 0, width, height);
    const phase = phases.filter((s) => seconds >= s).length - 1;
    const growth = Math.min(1, seconds / 7),
      t = still ? 0 : seconds,
      theta = -0.32 + 0.14 * sin(t * 0.15);
    const focus = selected < 0 ? 3 : selected;
    const scale = unit * (local ? 1.65 : 1);
    function center(a: number) {
      const x = sin(a) + 2 * sin(2 * a),
        y = cos(a) - 2 * cos(2 * a),
        z = -1.2 * sin(3 * a + 0.25 * sin(t * 0.19));
      return {
        x: (x * cos(theta) - y * sin(theta)) * 1.1,
        y: (x * sin(theta) + y * cos(theta)) * 0.84 + z * 0.23,
        z,
      };
    }
    const f = center((focus * TAU) / 36);
    const ox = cx - (local ? scale * (f.x + offsets[focus].x) : 0),
      oy = cy - (local ? scale * (f.y + offsets[focus].y) : 0);
    // Construction lines and orbital reference plane.
    ctx.lineWidth = 0.65;
    ctx.strokeStyle = "rgba(133,180,190,.26)";
    function line(x: number, y: number, u: number, v: number) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(u, v);
      ctx.stroke();
    }
    ctx.setLineDash([1, 5]);
    line(0, cy, width, cy);
    line(cx, 0, cx, height);
    for (const [a, b, r] of [
      [4.42, 1.56, -0.39],
      [3.88, 2.72, 0.45],
      [3.4, 3.4, 0],
    ]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, a * unit, b * unit, r, 0, TAU);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const [a, b] of [
      [4.32, -0.39],
      [3.96, 0.49],
    ]) {
      ctx.strokeStyle = "rgba(137,187,195,.21)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, a * unit, 1.52 * unit, b, 0, TAU);
      ctx.stroke();
    }
    for (const [a, b, d, s] of dust) {
      const x = width * a + 4 * sin(t * 0.2 + s * 20),
        y = height * b + 6 * cos(t * 0.18 + d * 24),
        r = s ** 4 * 1.5 + 0.5;
      ctx.fillStyle = "rgba(173,214,218," + (0.12 + 0.62 * d * d) + ")";
      ctx.fillRect(x, y, r, r);
      if (s > 0.99) {
        ctx.strokeStyle = "rgba(168,212,215,.45)";
        line(x - 4, y, x + 4, y);
        line(x, y - 4, x, y + 4);
      }
    }
    const steps = 360,
      around = 60;
    const scaffold = range(steps).map((i) => {
      const a = (i * TAU) / steps,
        p = center(a),
        q = center(a + 0.001);
      let dx = q.x - p.x,
        dy = q.y - p.y,
        dz = q.z - p.z;
      const l = Math.hypot(dx, dy);
      dx /= l;
      dy /= l;
      dz /= l;
      const slope = 1 / Math.sqrt(1 + dz * dz);
      const h = (i * 36) / steps,
        j = Math.floor(h),
        k = (j + 1) % 36,
        m = h - j;
      const drift = (1 - growth) ** 2 * 3;
      const x =
        ox +
        scale *
          (p.x +
            offsets[j].x * (1 - m) +
            offsets[k].x * m +
            drift * vectors[j][0]);
      const y =
        oy +
        scale *
          (p.y +
            offsets[j].y * (1 - m) +
            offsets[k].y * m +
            drift * vectors[j][1]);
      const fold =
        phase >= 5
          ? 0.23 *
            Math.min(1, (seconds - 11) / 2) *
            (1 - 0.5 * Math.min(1, Math.max(0, seconds - 16) / 3))
          : 0;
      const radius =
        scale *
        (0.69 +
          0.12 * sin(3 * a + t * 0.33) +
          0.08 * cos(5 * a - t * 0.22) -
          fold * Math.max(0, sin(3 * a)));
      return {
        x,
        y,
        dx,
        dy,
        z: p.z,
        sl: slope * dz,
        r: radius,
        a,
        near: Math.max(
          0,
          1 - Math.hypot(pointer.x - x, pointer.y - y) / (unit * 1.5),
        ),
      };
    });
    const dots = Array.from({ length: 12 }, () => new Path2D());
    const threads = Array.from({ length: 8 }, () => new Path2D());
    anchors = [];
    for (let j = 0; j < around; j++) {
      let px = 0,
        py = 0;
      for (let i = 0; i <= steps; i++) {
        const s = scaffold[i % steps];
        const v =
          (TAU * j) / around +
          s.a * 2 +
          0.48 * sin(s.a * 3 + t * 0.2) +
          t * 0.053;
        const a = cos(v),
          b = sin(v),
          w = s.r * (1 + 0.038 * sin(7 * v + 3 * s.a));
        const scatter = (1 - growth) ** 3 * unit * 3.1;
        const x =
          s.x +
          w * (s.dy * a + s.dx * b * s.sl) +
          scatter * sin(i * 156.7 + j * 84.1);
        const y =
          s.y +
          w * (-s.dx * a + s.dy * b * s.sl) +
          scatter * cos(i * 27.1 + j * 9.2);
        const light = Math.max(
          0,
          Math.min(
            0.999,
            0.45 +
              0.19 * s.z +
              0.22 * b +
              0.11 * cos(4 * v + s.a * 3) +
              0.5 * s.near,
          ),
        );
        if (j === 0 && i % 10 === 0 && i < steps) anchors.push({ x, y });
        if (
          i &&
          phase >= 1 &&
          growth > 0.3 &&
          (phase >= 3 || i % 60 < growth * 60)
        ) {
          const thread = threads[Math.floor(light * 8)];
          thread.moveTo(px, py);
          thread.lineTo(x, y);
        }
        if (i < steps) {
          const sz = (0.5 + light * 1.3) * Math.max(0.72, unit / 86);
          dots[Math.floor(light * 12)].rect(x - sz / 2, y - sz / 2, sz, sz);
        }
        px = x;
        py = y;
      }
    }
    ctx.globalCompositeOperation = "lighter";
    for (let j = 0; j < threads.length; j++) {
      ctx.strokeStyle =
        "rgba(107,193,193," + growth * (0.032 + 0.24 * (j / 7) ** 2) + ")";
      ctx.lineWidth = 0.55;
      ctx.stroke(threads[j]);
    }
    dots.forEach((path, i) => {
      ctx.fillStyle =
        "rgba(" +
        (82 + i * 12) +
        "," +
        (162 + i * 8) +
        "," +
        (172 + i * 7) +
        "," +
        (0.22 + 0.065 * i) +
        ")";
      ctx.fill(path);
    });
    ctx.globalCompositeOperation = "source-over";
    const collapse = Math.max(
      0,
      Math.min(1, (seconds - 8) / 1.3, 17 - seconds),
    );
    if (collapse)
      for (const start of [0, 12, 24]) {
        const members = anchors.slice(start, start + 4);
        const x = members.reduce((s, a) => s + a.x, 0) / 4,
          y = members.reduce((s, a) => s + a.y, 0) / 4;
        for (const p of members) {
          p.x += (x - p.x) * collapse;
          p.y += (y - p.y) * collapse;
        }
      }
    const hover = nearest(pointer),
      pick = selected >= 0 ? selected : hover;
    const active = new Set(connections(pick, phase));
    ctx.lineWidth = 0.7;
    anchors.forEach(({ x, y }, i) => {
      if (collapse === 1 && i % 12 > 0 && i % 12 < 4) return;
      for (const j of connections(i, phase)) {
        if (j < i) continue;
        const hot = i === pick || j === pick;
        ctx.strokeStyle = hot
          ? "#e6cf97"
          : phase >= 6 && i === 17 && j === 18
            ? "#ddbb78"
            : "rgba(156,227,225,.31)";
        line(x, y, anchors[j].x, anchors[j].y);
      }
    });
    anchors.forEach(({ x, y }, i) => {
      if (collapse === 1 && i % 12 > 0 && i % 12 < 4) return;
      const hot = i === pick || active.has(i),
        large = i % 5 === 1 || hot || (collapse === 1 && i % 12 === 0);
      const r = large ? 3.4 : 1.9;
      const color = hot ? "#f9d49a" : "#bafbf2";
      const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 6);
      halo.addColorStop(0, hot ? "#ddbb78aa" : "#98f5e9aa");
      halo.addColorStop(1, "#85ebe300");
      ctx.fillStyle = halo;
      ctx.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = "#edffff";
      ctx.fill();
      if (large) {
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, hot ? 10 : 7, 0, TAU);
        ctx.stroke();
      }
    });
    return phase;
  }
  return {
    resize,
    nearest,
    move,
    paint,
    reset: () => {
      offsets.forEach((p) => {
        p.x = 0;
        p.y = 0;
      });
    },
    drag: (i: number) => {
      dragging = i;
    },
  };
}
