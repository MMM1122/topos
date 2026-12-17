import { useRef, useState } from "react";
import { pointer } from "d3";
import { type Diagram, type Interval, alive } from "@/lib/persistence";
import { type Vertex } from "@/lib/graph";
import { useT } from "@/stores/useLab";

const palette = ["#79b8b5", "#ddbb78", "#b6aeff", "#df9191", "#99c3ee"];
const ink = (d: number) => palette[d % palette.length];
export const fmt = (n: number | null) =>
  n === null ? "∞" : String(+n.toPrecision(5));
export const signature = (bar: Interval) =>
  "H" + bar.dimension + " · [" + fmt(bar.birth) + ", " + fmt(bar.death) + ")";
export const cellName = (d: Diagram, i: number) =>
  "⟨" + d.cells[i].vertices.map((x) => x + 1).join(", ") + "⟩";

type ViewProps = { d: Diagram; t: number; selected: Interval };
export function Projection({
  d,
  t,
  selected,
  onMove,
  tetra,
}: { onMove?: (points: Vertex[]) => void; tetra: boolean } & ViewProps) {
  const translate = useT();
  const drag = useRef<number | null>(null);
  const [preview, place] = useState<Vertex | null>(null);
  const [show, fill] = useState(true);
  const [degrees, rotate] = useState(24);
  const active = alive(selected, t);
  const highlighted = new Set(active ? selected.cycle : []);
  const support = new Set(
    active ? selected.cycle.flatMap((i) => d.cells[i].vertices) : [],
  );
  const angle = (degrees * Math.PI) / 180;
  const world = [
    [1, 1, 1],
    [1, -1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
  ].map(([x, y, z]) => {
    const u = x * Math.cos(angle) + z * Math.sin(angle),
      w = z * Math.cos(angle) - x * Math.sin(angle);
    const v = y * Math.cos(0.37) - w * Math.sin(0.37),
      depth = w * Math.cos(0.37) + y * Math.sin(0.37);
    return { x: 340 + u * 116, y: 205 + v * 116, depth };
  });
  const points = d.vertices.map((v, i) =>
    tetra ? { id: v.id, ...world[i] } : preview?.id === v.id ? preview : v,
  );
  const coords = new Map(points.map((p) => [p.id, p]));
  const faces = [],
    edges = [],
    vertices = [];
  let solids = 0;
  for (const [i, s] of d.cells.entries()) {
    if (s.at > t) break;
    if (s.vertices.length > 3) {
      solids++;
      continue;
    }
    const hot = highlighted.has(i);
    const ps = s.vertices.map((v) => coords.get(v)!);
    const [a, b] = ps;
    const color = hot ? ink(selected.dimension) : "#79b8b5";
    if (ps.length === 3 && show) {
      faces.push(
        <polygon
          key={i}
          points={ps.map((v) => v.x + "," + v.y).join(" ")}
          fill={color}
          fillOpacity={
            tetra
              ? (hot ? 0.21 : 0.11) +
                s.vertices.reduce((n, id) => n + world[id].depth, 0) * 0.055
              : hot
                ? 0.24
                : 0.05
          }
          stroke={hot ? color : "none"}
          strokeWidth="2.5"
        />,
      );
    }
    if (ps.length === 2)
      edges.push(
        <line
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          key={i}
          stroke={color}
          strokeWidth={hot ? 4 : 1.8}
          strokeDasharray={
            tetra && world[a.id].depth + world[b.id].depth < -1.25
              ? "6 6"
              : undefined
          }
          strokeOpacity={hot ? 1 : 0.55}
        />,
      );
    if (ps.length === 1)
      vertices.push(
        <g
          key={i}
          transform={"translate(" + a.x + " " + a.y + ")"}
          onPointerDown={(e) => {
            if (!onMove) return;
            drag.current = a.id;
            e.currentTarget.ownerSVGElement!.setPointerCapture(e.pointerId);
          }}
          style={{ cursor: onMove ? "grab" : "default" }}
        >
          <circle
            r={d.vertices.length > 20 ? 9 : 16}
            stroke={support.has(a.id) ? ink(selected.dimension) : "#a7dcd5"}
            strokeWidth="2"
            fill="#101923"
          />
          <text y={5} fill="#e5e9ef">
            {a.id + 1}
          </text>
        </g>,
      );
  }
  return (
    <>
      <svg
        className="board ph-space"
        role="img"
        aria-label={translate("Simplicial complex", "单纯复形")}
        viewBox="0 0 680 410"
        style={{ touchAction: onMove ? "none" : "auto" }}
        onPointerMove={(e) => {
          if (drag.current === null) return;
          const [x, y] = pointer(e.nativeEvent, e.currentTarget);
          place({
            id: drag.current,
            x: Math.round(Math.max(24, Math.min(656, x))),
            y: Math.round(Math.max(24, Math.min(385, y))),
          });
        }}
        onPointerUp={() => {
          if (preview && drag.current !== null) onMove?.(points);
          drag.current = null;
          place(null);
        }}
        onPointerCancel={() => {
          drag.current = null;
          place(null);
        }}
      >
        {faces}
        {edges}
        {vertices}
      </svg>
      {tetra && (
        <label className="slider">
          <span className="row spread">
            {translate("Rotate view", "旋转视图")}
            <output>{degrees}°</output>
          </span>
          <input
            type="range"
            min="0"
            max="360"
            step="1"
            value={degrees}
            aria-label={translate("Rotate view", "旋转视图")}
            onChange={(e) => rotate(+e.target.value)}
          />
        </label>
      )}
      <div className="row spread caption">
        <label className="check">
          <input
            type="checkbox"
            checked={show}
            onChange={(e) => fill(e.target.checked)}
          />
          {translate("Shade triangles", "三角形着色")}
        </label>
        <span>
          {translate("Active simplices", "已出现单纯形")} ·{" "}
          {translate("vertices", "点")} {vertices.length} ·{" "}
          {translate("edges", "边")} {edges.length} ·{" "}
          {translate("triangles", "面")}{" "}
          {d.cells.filter((c) => c.at <= t && c.vertices.length === 3).length} ·
          ≥3D {solids}
        </span>
      </div>
      <p className="caption">
        {tetra
          ? solids
            ? translate(
                "The tetrahedron now includes its interior. Its surface bounds a volume, so the cavity has closed.",
                "四面体内部已填充。表面成为体积的边界，空腔消失。",
              )
            : faces.length === 4 || (!show && t >= 0.45)
              ? translate(
                  "Four triangular faces enclose an empty interior. Advance one event to fill it.",
                  "四个三角面围成空腔。前进一步即可填充。",
                )
              : translate(
                  "Advance the filtration to build the tetrahedral surface.",
                  "推进过滤以构建四面体表面。",
                )
          : onMove
            ? translate(
                "Drag a point to recompute Euclidean distances. A distance of 1 spans half the board width.",
                "拖动点可重新计算欧氏距离。半个画板宽度对应距离 1。",
              )
            : translate(
                "This projection shows the 2-skeleton. Crossings in the drawing create no vertices. Inspect higher simplices in the table below.",
                "此投影显示二维骨架，图中交叉点不产生顶点。下表列出高维单纯形。",
              )}
      </p>
    </>
  );
}

export function Bars({
  d,
  t,
  selected,
  bars,
  pick,
}: { bars: Interval[]; pick: (b: Interval) => void } & ViewProps) {
  const trans = useT();
  const end = d.levels.at(-1) || 1;
  const [plot, change] = useState(false);
  const x = (value: number) => 8 + 84 * (value / end);
  return (
    <div className="stack sm">
      <div className="row spread">
        <h3>
          {trans("Persistence", "持久性")} · {bars.length}
        </h3>
        <button className="btn" onClick={() => change(!plot)}>
          {plot
            ? trans("Show barcode", "显示条形码")
            : trans("Show diagram", "显示持久图")}
        </button>
      </div>
      {plot ? (
        <svg
          className="board"
          viewBox="0 0 480 375"
          role="img"
          aria-label={trans("Persistence diagram", "持久图")}
        >
          <path
            d="M94 60V310H344 M94 310L344 60 M94 30H344"
            fill="none"
            stroke="#64758a"
            strokeWidth="1.5"
          />
          <text x={70} y={35} fill="#a7dcd5">
            ∞
          </text>
          <text x={72} y={65} fill="#a7dcd5">
            {fmt(end)}
          </text>
          <text x={72} y={315} fill="#a7dcd5">
            0
          </text>
          <text x={344} y={333} fill="#a7dcd5">
            {fmt(end)}
          </text>
          <text x={219} y={355} fill="#a7dcd5">
            {trans("Birth", "出生")}
          </text>
          <text transform="translate(30 184) rotate(-90)" fill="#a7dcd5">
            {trans("Death", "消亡")}
          </text>
          {bars.map((b) => (
            <circle
              key={b.creator}
              cx={94 + 250 * (b.birth / end)}
              cy={b.death === null ? 30 : 310 - 250 * (b.death / end)}
              r={selected === b ? 8 : 5}
              fill={ink(b.dimension)}
              stroke={selected === b ? "white" : "transparent"}
              strokeWidth="2"
              className="cursor-pointer"
              onClick={() => pick(b)}
            >
              <title>{signature(b)}</title>
            </circle>
          ))}
        </svg>
      ) : (
        <div className="scroll ph-bars">
          {bars.map((b) => (
            <button
              key={b.creator}
              aria-label={signature(b)}
              aria-pressed={selected === b}
              className="ph-bar"
              onClick={() => pick(b)}
            >
              <span style={{ color: ink(b.dimension) }}>H{b.dimension}</span>
              <i
                style={{
                  left: x(b.birth) + "%",
                  width:
                    (b.death === null ? 97 : x(b.death)) - x(b.birth) + "%",
                  background: ink(b.dimension),
                  opacity: alive(b, t) ? 1 : 0.42,
                }}
              />
              <b style={{ left: x(t) + "%" }} />
              {b.death === null && <span>∞</span>}
            </button>
          ))}
        </div>
      )}
      <div className="row spread caption">
        {plot ? (
          <span>
            {trans(
              "Equal intervals overlap. Select individual rows below.",
              "相同区间的点会重合。可在下表逐一选择。",
            )}
          </span>
        ) : (
          <>
            <span>0</span>
            <span>
              {trans("Threshold", "阈值")} · {fmt(t)}
            </span>
            <span>{fmt(end)}　∞</span>
          </>
        )}
      </div>
      <div className="row caption">
        {[...new Set(bars.map((b) => b.dimension))].map((dim) => (
          <span key={dim} style={{ color: ink(dim) }}>
            H{dim} · {bars.filter((b) => b.dimension === dim).length}
          </span>
        ))}
      </div>
    </div>
  );
}
