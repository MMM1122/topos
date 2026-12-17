"use client";
import { useId, useRef, type ReactNode } from "react";
import { pointer, scaleOrdinal, schemeTableau10 } from "d3";
import { motion } from "framer-motion";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import { type Graph, key } from "@/lib/graph";
import { useT } from "@/stores/useLab";
export function Tabs({
  items,
  value,
  onChange,
}: {
  items: string[];
  value: number;
  onChange: (i: number) => void;
}) {
  return (
    <div className="tabs">
      {items.map((s, i) => (
        <button key={s} aria-pressed={i === value} onClick={() => onChange(i)}>
          {s}
        </button>
      ))}
    </div>
  );
}
export function Slider({
  label,
  value,
  min = 0,
  max = 1,
  step = 0.01,
  set,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  set: (n: number) => void;
}) {
  return (
    <label className="slider">
      <span className="row spread">
        {label}
        <output>{Number(value.toFixed(4))}</output>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
export function Pick({
  label,
  items,
  value,
  set,
}: {
  label: string;
  items: (string | [string, string])[];
  value: string;
  set: (v: string) => void;
}) {
  return (
    <label className="field">
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {items.map((item) => {
          const [v, n] = typeof item === "string" ? [item, item] : item;
          return (
            <option value={v} key={v}>
              {n}
            </option>
          );
        })}
      </select>
    </label>
  );
}
export function Stats({ data }: { data: Record<string, ReactNode> }) {
  return (
    <div className="stats">
      {Object.entries(data).map(([k, v]) => (
        <div key={k}>
          <span>{k}</span>
          <strong>{v ?? "—"}</strong>
        </div>
      ))}
    </div>
  );
}
export function Workspace({
  children,
  controls,
}: {
  children: ReactNode;
  controls: ReactNode;
}) {
  return (
    <div className="workspace">
      <div className="stack">{children}</div>
      <aside className="stack panel">{controls}</aside>
    </div>
  );
}
const palette = [
  "#a7dcd5",
  "#ddbb78",
  "#949ee2",
  "#da8e89",
  "#7bb4d4",
  "#7db58a",
];
export function Plot({
  rows,
  series,
  x = "x",
}: {
  rows: Record<string, number | string | null>[];
  series: string[];
  x?: string;
}) {
  return (
    <div className="plot">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart data={rows} margin={{ left: -12, right: 15, top: 10 }}>
          <CartesianGrid vertical={false} stroke="#263645" />
          <XAxis dataKey={x} tick={{ fill: "#98a9b9" }} />
          <YAxis width={65} tick={{ fill: "#98a9b9" }} />
          <Tooltip
            contentStyle={{
              background: "#101923",
              border: "1px solid #37434e",
            }}
          />
          <Legend />
          {series.map((s, i) => (
            <Line
              dataKey={s}
              key={s}
              stroke={palette[i % palette.length]}
              dot={rows.length < 30}
              isAnimationActive={false}
              strokeWidth={1.8}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
type VizProps = {
  g: Graph;
  selected?: number[];
  colors?: number[];
  move?: (id: number, x: number, y: number) => void;
  pick?: (id: number) => void;
  path?: number[];
  hide?: boolean;
  weights?: boolean;
  directed?: boolean;
};
export function Network({
  g,
  selected = [],
  move,
  pick,
  colors,
  path = [],
  hide = false,
  weights = false,
  directed = false,
}: VizProps) {
  const marker = useId().replaceAll(":", "");
  const drag = useRef<{
      id: number;
      x: number;
      y: number;
      moved: boolean;
    } | null>(null),
    svg = useRef<SVGSVGElement>(null);
  const points = new Map(g.nodes.map((n) => [n.id, n])),
    scale = scaleOrdinal<number, string>([...palette, ...schemeTableau10]);
  const route = new Set(path.slice(1).map((v, i) => key(v, path[i])));
  const r = g.nodes.length > 35 ? 5 : g.nodes.length > 15 ? 10 : 17;
  const t = useT();
  return (
    <svg
      className="network"
      viewBox="0 0 680 410"
      ref={svg}
      aria-label={t("Network", "网络")}
      onPointerMove={(e) => {
        if (!drag.current || !move) return;
        const [x, y] = pointer(e.nativeEvent, svg.current),
          a = drag.current;
        if (Math.hypot(x - a.x, y - a.y) > 4) a.moved = true;
        if (a.moved)
          move(
            a.id,
            Math.min(656, Math.max(24, x)),
            Math.min(382, Math.max(24, y)),
          );
      }}
      onPointerUp={() => {
        const a = drag.current;
        if (a && !a.moved) pick?.(a.id);
        drag.current = null;
      }}
      onPointerCancel={() => (drag.current = null)}
    >
      {directed && (
        <defs>
          <marker
            id={marker}
            orient="auto"
            markerWidth={9}
            markerHeight={8}
            refX={8}
            refY={4}
          >
            <path d="M0 0L8 4L0 8Z" fill="#a7dcd5" />
          </marker>
        </defs>
      )}
      {g.edges.map((e, i) => {
        const a = points.get(e.a)!,
          b = points.get(e.b)!,
          strong = route.has(key(e.a, e.b));
        const dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.max(1, Math.hypot(dx, dy));
        const bend =
          directed && g.edges.some((f) => f.b === e.a && f.a === e.b) ? 25 : 0;
        const mx = (a.x + b.x) / 2 - (dy / d) * bend,
          my = (a.y + b.y) / 2 + (dx / d) * bend,
          dist = Math.max(1, Math.hypot(b.x - mx, b.y - my));
        return (
          <g key={i}>
            {directed ? (
              <path
                d={
                  "M" +
                  a.x +
                  " " +
                  a.y +
                  " Q" +
                  mx +
                  " " +
                  my +
                  " " +
                  (b.x - ((b.x - mx) * (r + 3)) / dist) +
                  " " +
                  (b.y - ((b.y - my) * (r + 3)) / dist)
                }
                markerEnd={"url(#" + marker + ")"}
                fill="none"
                stroke="#79b8b5"
                strokeWidth={1.6}
              />
            ) : (
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={strong ? "#ddbb78" : "#79b8b5"}
                strokeOpacity={strong ? 1 : r < 10 ? 0.35 : 0.65}
                strokeWidth={strong ? 4 : 1.45}
              />
            )}
            {!hide && (e.type || weights) && (
              <text
                x={(a.x + 2 * mx + b.x) / 4}
                y={(a.y + 2 * my + b.y) / 4 - 6}
                className="edgeLabel"
              >
                {e.type ?? +e.w.toFixed(2)}
              </text>
            )}
          </g>
        );
      })}
      {g.folds?.at(-1)?.members.map((n) => (
        <motion.circle
          key={"fold" + g.folds!.length + "-" + n.id}
          r={r}
          initial={{ cx: n.x, cy: n.y, opacity: 0.9 }}
          animate={{
            cx: g.folds!.at(-1)!.cx,
            cy: g.folds!.at(-1)!.cy,
            opacity: 0,
          }}
          transition={{ duration: 0.45 }}
          fill="#a7dcd5"
          pointerEvents="none"
        />
      ))}
      {g.nodes.map((v, i) => {
        const on = selected.includes(v.id),
          c = on ? "#ddbb78" : colors ? scale(colors[i]) : "#a7dcd5";
        return (
          <motion.g
            key={v.id}
            initial={false}
            animate={{ x: v.x, y: v.y }}
            transition={{ duration: move ? 0 : 0.38 }}
            role={pick ? "button" : undefined}
            aria-label={v.label || "v" + (v.id + 1)}
            tabIndex={pick ? 0 : undefined}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") pick?.(v.id);
            }}
            style={{
              cursor: move && !v.pinned ? "grab" : pick ? "pointer" : "default",
              touchAction: move ? "none" : "auto",
            }}
            onPointerDown={(e) => {
              if (!pick && !move) return;
              const [x, y] = pointer(e.nativeEvent, svg.current);
              drag.current = { id: v.id, x, y, moved: false };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
          >
            <circle
              r={r + 6}
              stroke={c}
              fill="none"
              opacity={on || v.pinned ? 0.6 : 0}
              strokeDasharray={v.pinned ? "3 2" : ""}
            />
            <circle r={r} fill="#101923" stroke={c} strokeWidth="1.6" />
            <circle
              r={r}
              fill={c}
              opacity={v.activation ?? (on ? 0.4 : r <= 10 ? 0.86 : 0.13)}
            />
            {!hide && r > 10 && (
              <text
                fill={v.activation && v.activation > 0.6 ? "#080d14" : c}
                y={5}
              >
                {v.label?.startsWith("Σ") ? v.label : v.id + 1}
              </text>
            )}
            {!hide && v.label && !v.label.startsWith("Σ") && (
              <text y={r + 20} className="edgeLabel">
                {v.label}
              </text>
            )}
          </motion.g>
        );
      })}
    </svg>
  );
}
