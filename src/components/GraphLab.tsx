"use client";
import { useEffect, useState } from "react";
import { PersistenceLab } from "./PersistenceLab";
import { line, curveLinearClosed } from "d3";
import {
  Plus,
  Undo2,
  Redo2,
  Play,
  Pause,
  RotateCcw,
  NotebookPen,
} from "lucide-react";
import Link from "next/link";
import {
  type Graph,
  barcode,
  components,
  compress,
  expand,
  propagate,
  lossReport,
  edge,
  isomorphic,
  key,
  metrics,
  random,
  ring,
  sample,
  range,
} from "@/lib/graph";
import { boundary } from "@/lib/models";
import { createEntry, useT, useLab } from "@/stores/useLab";
import { Network, Pick, Slider, Stats, Tabs, Workspace } from "./ui";

function Properties({ g }: { g: Graph }) {
  const t = useT(),
    m = metrics(g);
  return (
    <>
      <Stats
        data={{
          [t("Vertices", "顶点")]: m.n,
          [t("Edges", "边")]: m.m,
          [t("Components β₀", "连通分量 β₀")]: m.count,
          [t("Cycle rank β₁", "环秩 β₁")]: m.rank,
          [t("Density", "密度")]: m.density.toFixed(3),
          [t("Mean finite distance", "平均有限距离")]: m.length?.toFixed(3),
          [t("Mean clustering", "平均聚类系数")]: m.cc.toFixed(3),
        }}
      />
      <p className="caption">
        {t("Degree → count", "度 → 个数")} ·{" "}
        {Object.entries(m.degrees)
          .map(([d, n]) => d + " → " + n)
          .join("  /  ")}
      </p>
    </>
  );
}
function nextId(g: Graph) {
  return (
    1 +
    Math.max(
      -1,
      ...g.nodes.map((v) => v.id),
      ...(g.folds ?? []).flatMap((f) => f.members.map((v) => v.id)),
    )
  );
}
function Matrix({
  g,
  hide,
  selected = [],
  select,
}: {
  g: Graph;
  hide: boolean;
  selected?: number[];
  select?: (ids: number[]) => void;
}) {
  const t = useT();
  const weights = new Map(g.edges.map((e) => [key(e.a, e.b), e.w]));
  const name = (id: number) => "v" + (id + 1);
  return (
    <div className="scroll matrix">
      <table>
        <caption>
          {t(
            "Weighted adjacency · a dot means no edge",
            "加权邻接矩阵 · 点表示无边",
          )}
        </caption>
        <thead>
          <tr>
            <th scope="col">W</th>
            {g.nodes.map((v) => (
              <th key={v.id} scope="col">
                {!hide && name(v.id)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {g.nodes.map(({ id: a }) => (
            <tr key={a}>
              <th scope="row">{!hide && name(a)}</th>
              {g.nodes.map(({ id: b }) => {
                const value = weights.get(key(a, b));
                const label = value?.toFixed(2) ?? (a === b ? "—" : "·");
                return (
                  <td key={b}>
                    {select ? (
                      <button
                        aria-label={name(a) + " × " + name(b)}
                        aria-pressed={
                          selected.includes(a) && selected.includes(b)
                        }
                        className={value ? "" : "muted"}
                        onClick={() => select(a === b ? [a] : [a, b])}
                      >
                        {label}
                      </button>
                    ) : (
                      label
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Editor({
  mode = "edit",
  onGraph,
}: {
  mode?: "edit" | "chunk" | "sculpt";
  onGraph?: (g: Graph) => void;
}) {
  const t = useT(),
    save = useLab((s) => s.save);
  const [frames, record] = useState(() => [
      {
        g: sample(),
        label: t("Original graph", "原图"),
        constraint: true,
        matrix: false,
      },
    ]),
    [at, seek] = useState(0);
  const [preview, setPreview] = useState<Graph | null>(null);
  const [sel, choose] = useState<number[]>(mode === "chunk" ? [0, 1, 2] : []),
    [w, weight] = useState(0.5),
    [colors, color] = useState(false),
    [hide, labels] = useState(false),
    [weights, show] = useState(false),
    [compare, setCompare] = useState(false),
    [other, from] = useState(0),
    [playing, play] = useState(false),
    [saved, mark] = useState(false);
  const frame = frames[at],
    g = preview || frame.g,
    original = frames[0].g,
    sculpt = mode === "sculpt",
    chunk = mode === "chunk";
  const [a, b] = sel,
    two = sel.length === 2,
    single = sel.length === 1,
    any = sel.length > 0,
    locked = g.nodes.some((v) => v.pinned && sel.includes(v.id));
  const has = two && g.edges.some((e) => key(a, b) === key(e.a, e.b));
  const allowMerge = sel.length >= 2 && !locked,
    contracted = g.folds?.length ?? 0;
  const fold = g.folds?.at(-1);
  const hidden = g.folds?.flatMap((f) => f.members.map((v) => v.id)) ?? [];
  const expandable =
    fold &&
    !g.nodes.some(
      (n) =>
        n.pinned &&
        (n.id === fold.id ||
          g.edges.some((e) => key(e.a, e.b) === key(fold.id, n.id))),
    );
  useEffect(() => {
    onGraph?.(frame.g);
  }, [frame.g, onGraph]);
  useEffect(() => {
    if (playing) {
      const timer = setInterval(() => {
        if (at >= frames.length - 1) play(false);
        else seek(at + 1);
      }, 620);
      return () => clearInterval(timer);
    }
  }, [playing, at, frames.length]);
  function go(i: number) {
    choose([]);
    play(false);
    seek(i);
    mark(false);
    setPreview(null);
  }
  function add(
    next: Graph,
    label: string,
    constraint = frame.constraint,
    matrix = frame.matrix,
  ) {
    record([
      ...frames.slice(0, at + 1),
      { g: next, label, constraint, matrix },
    ]);
    from(Math.min(at, other));
    go(at + 1);
  }
  function updateSelected(
    changes: Partial<Graph["nodes"][number]>,
    label: string,
  ) {
    add(
      {
        ...g,
        nodes: g.nodes.map((v) =>
          sel.includes(v.id) ? { ...v, ...changes } : v,
        ),
      },
      label,
    );
  }
  function connect(remove = false) {
    const edges = g.edges.filter((e) => key(e.a, e.b) !== key(a, b));
    if (!remove) edges.push(edge(a, b, w));
    add(
      { ...g, edges },
      remove
        ? t("Disconnect", "断开")
        : has
          ? t("Reweight", "重新赋权")
          : t("Connect", "连接"),
    );
  }
  function split() {
    const id = nextId(g),
      v = g.nodes.find((n) => n.id === a)!;
    let count = 0;
    const edges = g.edges.map((e) => {
      if ((e.a === a || e.b === a) && count++ % 2)
        return edge(e.a === a ? id : e.a, e.b === a ? id : e.b, e.w);
      return e;
    });
    add(
      {
        ...g,
        nodes: [...g.nodes, { id, x: v.x > 560 ? v.x - 58 : v.x + 58, y: v.y }],
        edges: [...edges, edge(a, id, w)],
      },
      t("Split", "拆分"),
    );
  }
  function newNode() {
    const id = nextId(g),
      r = random(id + at + 1);
    add(
      {
        ...g,
        nodes: [...g.nodes, { id, x: 65 + r() * 550, y: 55 + r() * 290 }],
      },
      t("Add node", "添加节点"),
    );
  }
  function compareGraphs() {
    const prev = metrics(frames[Math.min(other, frames.length - 1)].g),
      now = metrics(g);
    return (
      <div className="stack">
        <Slider
          label={t("Compare with step", "比较步骤")}
          value={Math.min(other, frames.length - 1)}
          set={from}
          max={frames.length - 1}
          step={1}
        />
        {frames[other].matrix ? (
          <Matrix g={frames[other].g} hide={hide} />
        ) : (
          <Network
            g={frames[other].g}
            hide={hide}
            weights={weights}
            colors={colors ? components(frames[other].g).colors : undefined}
          />
        )}
        <div className="row">
          {(["n", "m", "count", "rank", "density", "cc"] as const).map(
            (k, i) => (
              <span
                key={k}
                className={prev[k] === now[k] ? "accent" : "text-amber-200"}
              >
                {["V", "E", "β₀", "β₁", "ρ", "C"][i]} {+prev[k].toFixed(3)}{" "}
                {prev[k] === now[k] ? "=" : "→"} {+now[k].toFixed(3)}
              </span>
            ),
          )}
        </div>
      </div>
    );
  }
  const frozen =
    locked ||
    g.edges.some(
      (e) =>
        (sel.includes(e.a) && g.nodes.find((v) => v.id === e.b)?.pinned) ||
        (sel.includes(e.b) && g.nodes.find((v) => v.id === e.a)?.pinned),
    );
  const tools = (
    <>
      <div className="row spread">
        <h3>{chunk ? t("Chunking", "组块") : t("Graph tools", "图工具")}</h3>
        <button
          aria-label="Reset"
          onClick={() => {
            record(frames.slice(0, 1));
            from(0);
            go(0);
          }}
        >
          <RotateCcw size={17} />
        </button>
      </div>
      <p>
        {chunk
          ? t(
              "Select two or more vertices. Collapse them, then expand to recover the original relationships.",
              "选择至少两个顶点，合并后可展开以恢复原关系。",
            )
          : frame.matrix
            ? t(
                "Select a cell to edit that pair. Select a diagonal cell to work on one vertex.",
                "点击单元格可编辑一对顶点，点击对角线单元格可选择单个顶点。",
              )
            : t(
                "Click to select vertices. Dragging changes their positions only.",
                "点击选择顶点。拖动仅改变位置。",
              )}
      </p>
      <div className="row spread">
        <span className="mono">
          {t("Selected", "已选")} · {sel.map((i) => i + 1).join(", ") || "—"}
        </span>
        <button className="small" onClick={() => choose([])}>
          {t("Clear", "清除")}
        </button>
      </div>
      {!chunk && (
        <>
          <Slider
            label={t("Edge weight", "边权重")}
            value={w}
            min={0.05}
            step={0.05}
            set={weight}
          />
          <div className="row choices">
            <button
              className="btn primary"
              onClick={newNode}
              disabled={g.nodes.length >= 60}
            >
              <Plus size={15} />
              {t("Add node", "添加节点")}
            </button>
            <button
              className="btn"
              disabled={!any || frozen || sel.some((id) => hidden.includes(id))}
              onClick={() =>
                add(
                  {
                    ...g,
                    nodes: g.nodes.filter((v) => !sel.includes(v.id)),
                    edges: g.edges.filter(
                      (e) => !sel.includes(e.a) && !sel.includes(e.b),
                    ),
                  },
                  t("Delete", "删除"),
                )
              }
            >
              {t("Delete", "删除")}
            </button>
            <button
              className="btn"
              disabled={
                !two ||
                locked ||
                (sculpt && frame.constraint && !has && Math.abs(a - b) > 3)
              }
              onClick={() => connect()}
            >
              {has ? t("Reweight", "重新赋权") : t("Connect", "连接")}
            </button>
            <button
              className="btn"
              disabled={!has || locked}
              onClick={() => connect(true)}
            >
              {t("Disconnect", "断开")}
            </button>
            <button
              className="btn"
              disabled={!single || frozen || hidden.includes(a)}
              onClick={split}
            >
              {t("Split", "拆分")}
            </button>
            <button
              className="btn"
              disabled={!any}
              onClick={() =>
                updateSelected(
                  { pinned: !locked },
                  t("Freeze toggle", "切换冻结"),
                )
              }
            >
              {locked ? t("Unfreeze", "解冻") : t("Freeze", "冻结")}
            </button>
          </div>
        </>
      )}
      <div className="row choices">
        <button
          className="btn primary"
          disabled={!allowMerge || !!frozen || (chunk && contracted > 0)}
          onClick={() => add(compress(g, sel), t("Abstract", "抽象"))}
        >
          {chunk || sculpt ? t("Abstract", "抽象") : t("Merge", "合并")}
        </button>
        <button
          className="btn"
          disabled={!expandable}
          onClick={() => add(expand(g), t("Expand", "展开"))}
        >
          {t("Expand", "展开")}
        </button>
      </div>
      {fold && (
        <p>
          {t(
            "Expand restores the most recent group. New links attach to its first member. Changed weights apply to every merged link.",
            "展开恢复最近的组。新边连接到首个成员，修改的权重应用于所有合并的边。",
          )}
        </p>
      )}
      {sculpt && (
        <>
          <button
            className="btn"
            disabled={!g.nodes.some((n) => n.activation)}
            onClick={() =>
              add(propagate(g), t("Spread activation", "传播激活"))
            }
          >
            {t("Spread activation", "传播激活")}
          </button>
          <p>
            {t(
              "Each step retains 45% of current activity and adds normalized weighted input from neighbors. Frozen nodes stay fixed.",
              "每一步保留当前激活的 45%，并加入相邻节点的归一化加权输入。冻结节点保持不变。",
            )}
          </p>
          <div className="row choices">
            {[1, 0].map((v, i) => (
              <button
                key={v}
                className="btn"
                disabled={locked || !any}
                onClick={() =>
                  updateSelected(
                    { activation: v },
                    t("Activation", "激活度") + " " + v,
                  )
                }
              >
                {i ? t("Inhibit", "抑制") : t("Activate", "激活")}
              </button>
            ))}
            <button
              className="btn"
              onClick={() =>
                add(
                  g,
                  frame.matrix
                    ? t("Node-link diagram", "节点连线图")
                    : t("Adjacency matrix", "邻接矩阵"),
                  frame.constraint,
                  !frame.matrix,
                )
              }
            >
              {frame.matrix
                ? t("Switch to graph", "切换至图")
                : t("Switch to matrix", "切换至矩阵")}
            </button>
            <button
              className="btn"
              disabled={frame.matrix || g.nodes.some((v) => v.pinned)}
              onClick={() => {
                const layout = ring(g.nodes.length);
                add(
                  {
                    ...g,
                    nodes: g.nodes.map((v, i) => ({
                      ...v,
                      x: layout[i].x,
                      y: layout[i].y,
                    })),
                  },
                  t("Ring layout", "圆形布局"),
                );
              }}
            >
              {t("Switch to ring", "切换至环形")}
            </button>
            <button
              className="btn"
              onClick={() =>
                add(g, t("Constraint toggle", "切换约束"), !frame.constraint)
              }
            >
              {frame.constraint
                ? t("Relax constraint", "放松约束")
                : t("Restore constraint", "恢复约束")}
            </button>
          </div>
          <p>
            {t("Assumed rule for new edges", "新边的假定规则")} · |i − j| ≤ 3{" "}
            {frame.constraint ? "✓" : "—"}
          </p>
        </>
      )}
      <div className="stack sm">
        {[
          ...(!frame.matrix || (compare && !frames[other].matrix)
            ? [
                [colors, color, t("Color components", "标出连通分量")],
                [weights, show, t("Show weights", "显示权重")],
              ]
            : []),
          [hide, labels, t("Hide labels", "隐藏标签")],
          [compare, setCompare, t("Compare snapshots", "比较快照")],
        ].map(([value, set, name]) => (
          <label key={String(name)} className="check">
            <input
              type="checkbox"
              checked={!!value}
              onChange={(e) => (set as (v: boolean) => void)(e.target.checked)}
            />
            {String(name)}
          </label>
        ))}
      </div>
      {hide && (
        <em>
          {t(
            "What remains when the names disappear?",
            "名称消失后，还剩下什么？",
          )}
        </em>
      )}
      <button
        className="btn"
        onClick={() => {
          save(
            createEntry(
              "Observation",
              frame.label,
              "**" +
                frames
                  .slice(0, at + 1)
                  .map((f) => f.label)
                  .join(" → ") +
                "**\n\n" +
                JSON.stringify(metrics(g)) +
                "\n\n```json\n" +
                JSON.stringify(g) +
                "\n```",
            ),
          );
          mark(true);
        }}
      >
        <NotebookPen size={16} />
        {t("Save observation", "保存观察")}
      </button>
      {saved && (
        <Link href="/research/notebook">
          {t("Saved · Open notebook", "已保存 · 打开笔记本")} →
        </Link>
      )}
    </>
  );
  const task = original.edges.filter((e) => e.a === 0 || e.b === 0);
  const retained = task.filter(
    (e) =>
      g.nodes.some((v) => v.id === e.a && !v.label) &&
      g.nodes.some((v) => v.id === e.b && !v.label) &&
      g.edges.some((f) => key(e.a, e.b) === key(f.a, f.b) && e.w === f.w),
  ).length;
  return (
    <Workspace controls={tools}>
      <div className="row spread">
        <div className="row">
          <button aria-label="Undo" disabled={!at} onClick={() => go(at - 1)}>
            <Undo2 size={18} />
          </button>
          <button
            aria-label="Redo"
            disabled={at === frames.length - 1}
            onClick={() => go(at + 1)}
          >
            <Redo2 size={18} />
          </button>
          <span className="mono">
            {at} / {frames.length - 1} · {frame.label}
          </span>
        </div>
        <button
          className="small"
          disabled={frames.length === 1}
          onClick={() => {
            if (at === frames.length - 1) go(0);
            play(!playing);
          }}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
          {t("Replay", "回放")}
        </button>
      </div>
      {frames.length > 1 && (
        <input
          type="range"
          aria-label="Timeline"
          min={0}
          max={frames.length - 1}
          value={at}
          onChange={(e) => go(+e.target.value)}
        />
      )}
      {frames.length > 1 && (
        <details>
          <summary>
            {t("Operation history", "操作历史")} · {frames.length - 1}
          </summary>
          <div className="records stack sm">
            {frames.map((f, j) => (
              <button key={j} aria-pressed={j === at} onClick={() => go(j)}>
                {j} · {f.label} · {f.g.nodes.length} V / {f.g.edges.length} E
              </button>
            ))}
          </div>
        </details>
      )}
      <div className={compare ? "grid2" : ""}>
        <div
          className="min-w-0"
          onPointerUp={() => {
            if (preview) add(preview, t("Deform", "变形"));
          }}
          onPointerCancel={() => setPreview(null)}
        >
          {frame.matrix ? (
            <Matrix g={g} hide={hide} selected={sel} select={choose} />
          ) : (
            <Network
              g={g}
              colors={colors ? components(g).colors : undefined}
              hide={hide}
              weights={weights}
              selected={sel}
              pick={(id) =>
                choose(
                  sel.includes(id) ? sel.filter((n) => n !== id) : [...sel, id],
                )
              }
              move={
                chunk
                  ? undefined
                  : (id, x, y) => {
                      if (!g.nodes.find((v) => v.id === id)?.pinned)
                        setPreview({
                          ...g,
                          nodes: g.nodes.map((v) =>
                            v.id === id ? { ...v, x, y } : v,
                          ),
                        });
                    }
              }
            />
          )}
        </div>
        {compare && compareGraphs()}
      </div>
      {sculpt && (
        <div className="row">
          <span className="mono">{t("Activation", "激活度")}</span>
          {g.nodes.map((n) => (
            <span key={n.id}>
              {!hide && "v" + (n.id + 1)}{" "}
              <output>{(n.activation ?? 0).toFixed(2)}</output>
            </span>
          ))}
        </div>
      )}
      {chunk && contracted > 0 && (
        <details>
          <summary>{t("Inspect edge loss", "检查边损失")}</summary>
          {lossReport(original, g).map((e) => (
            <p key={key(e.a, e.b)}>
              v{e.a + 1}—v{e.b + 1} · {e.w.toFixed(2)} ·{" "}
              {e.state === "internal"
                ? t("internal", "内部")
                : e.state === "parallel"
                  ? t("merged parallel link", "合并的平行边")
                  : t("retained", "保留")}
            </p>
          ))}
        </details>
      )}
      {chunk ? (
        <>
          <Stats
            data={{
              [t("Original nodes", "原顶点数")]: original.nodes.length,
              [t("Compressed nodes", "压缩后顶点数")]: g.nodes.length,
              [t("Size ratio", "大小比例")]: (
                g.nodes.length / original.nodes.length
              ).toFixed(2),
              [t("Retained edges", "保留边")]: g.edges.length,
              [t("Lost edges", "丢失边")]:
                original.edges.length - g.edges.length,
              [t("Exact links at v1", "顶点 1 原始关系")]:
                retained + " / " + task.length,
            }}
          />
          <p>
            {t(
              "Internal edges disappear and parallel edges keep the lowest weight. The retrieval task checks the original endpoints and weights of links at vertex 1.",
              "内部边消失，平行边保留最小权重。检索任务检查顶点 1 的边是否保留原始端点和权重。",
            )}
          </p>
        </>
      ) : (
        <>
          <Properties g={g} />
          <p>
            {t(
              "For a graph as a one-dimensional complex, β₁ = E − V + β₀. Distances use positive edge weights. Isolated vertices contribute zero to mean clustering.",
              "视图为一维复形时，β₁ = E − V + β₀。距离采用正权重，孤立顶点的聚类系数记为零。",
            )}
          </p>
        </>
      )}
    </Workspace>
  );
}
function Deform() {
  const t = useT(),
    [amount, set] = useState(0.42),
    [mode, change] = useState(0);
  const curve = line<number[]>()
    .x((d) => d[0])
    .y((d) => d[1])
    .curve(curveLinearClosed);
  return (
    <Workspace
      controls={
        <>
          <Pick
            label={t("Transformation", "变换")}
            items={t(
              "Circle to square|Irregular curve|Stretch and bend",
              "圆到方形|不规则曲线|拉伸与弯曲",
            )
              .split("|")
              .map((x, i) => [String(i), x])}
            value={String(mode)}
            set={(s) => change(+s)}
          />
          <Slider label={t("Deformation", "变形量")} value={amount} set={set} />
          <p>
            {t(
              "These maps keep the boundary simple and closed by positive radial scaling or an invertible stretch and shear. Arbitrary deformations may tear or identify points.",
              "这些映射通过正径向缩放或可逆拉伸剪切保持简单闭曲线。任意变形可能撕裂或粘合点。",
            )}
          </p>
        </>
      }
    >
      <svg className="board" viewBox="0 0 680 410">
        <path
          d={curve(boundary(0, mode))!}
          fill="none"
          stroke="#657986"
          strokeDasharray="4 5"
        />
        <path
          d={curve(boundary(amount, mode))!}
          fill="#79b8b514"
          stroke="#a7dcd5"
          strokeWidth={2}
        />
        {boundary(amount, mode)
          .filter((_, i) => i % 10 === 0)
          .map(([x, y], i) => (
            <circle cx={x} cy={y} key={i} r="3" fill="#a7dcd5" />
          ))}
      </svg>
      <Stats
        data={{
          [t("Components", "连通分量")]: 1,
          [t("Independent loops", "独立环")]: 1,
          [t("Boundary type", "边界类型")]: "S¹",
        }}
      />
    </Workspace>
  );
}
function Persistent({ g }: { g: Graph }) {
  const t = useT(),
    [threshold, set] = useState(0.5),
    filtered = { ...g, edges: g.edges.filter((e) => e.w <= threshold) },
    bars = barcode(g);
  return (
    <Workspace
      controls={
        <>
          <Slider
            label={t("Edge threshold", "边阈值")}
            value={threshold}
            set={set}
          />
          <Stats data={{ "β₀": components(filtered).count }} />
          <p>
            {t(
              "All vertices are born at zero. Each union closes one bar, breaking ties by vertex ID. Gold lines persist beyond the filtration. This is a zero-dimensional graph filtration only.",
              "所有顶点出生于零。每次合并结束一条区间，同龄时按编号选择。金色表示持续存在。此处只做图的零维过滤。",
            )}
          </p>
        </>
      }
    >
      <Network g={filtered} colors={components(filtered).colors} />
      <svg
        viewBox={"0 0 680 " + Math.max(75, 30 + bars.length * 18)}
        className="board"
      >
        {bars.map((d, i) => (
          <g key={i}>
            <text x={24} y={24 + i * 18} fill="#a7dcd5">
              {g.nodes[i].id + 1}
            </text>
            <line
              x1={46}
              x2={46 + Math.min(1, d) * 600}
              y1={20 + i * 18}
              y2={20 + i * 18}
              stroke={isFinite(d) ? "#79b8b5" : "#ddbb78"}
              strokeWidth={6}
            />
          </g>
        ))}
        <path
          d={"M" + (46 + threshold * 600) + " 4v" + (bars.length * 18 + 6)}
          stroke="white"
        />
      </svg>
    </Workspace>
  );
}
function Detective() {
  const t = useT(),
    [n, next] = useState(2),
    [large, toggle] = useState(false),
    [guess, answer] = useState<boolean | null>(null);
  const g = large
      ? { nodes: ring(14), edges: range(14).map((i) => edge(i, (i + 1) % 14)) }
      : sample(),
    r = random(n),
    order = range(g.nodes.length);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const h = {
    nodes: ring(order.length),
    edges: g.edges.map((e, i) =>
      edge(order[e.a], order[i === 0 && r() < 0.5 ? 5 : e.b]),
    ),
  };
  const same = isomorphic(g, h);
  return (
    <div className="stack">
      <p>
        {t(
          "Ignoring weights, can a relabeling preserve every adjacency?",
          "忽略权重，能否通过重命名保留所有邻接关系？",
        )}
      </p>
      <div className="grid2">
        <Network g={g} />
        <Network g={h} />
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={large}
          onChange={(e) => {
            toggle(e.target.checked);
            answer(null);
          }}
        />
        {t(
          "Large graph · preliminary signatures only",
          "大图 · 仅初步结构签名",
        )}
      </label>
      <div className="row">
        {[true, false].map((v) => (
          <button key={String(v)} className="btn" onClick={() => answer(v)}>
            {v
              ? large
                ? t("Signatures match", "签名相符")
                : t("Isomorphic", "同构")
              : t("Different", "不同构")}
          </button>
        ))}
        <button
          className="btn"
          onClick={() => {
            next(n + 1);
            answer(null);
          }}
        >
          {t("Next pair", "下一对")}
        </button>
      </div>
      {guess !== null && (
        <div className="notice">
          {guess === (same ?? true)
            ? t("Correct. ", "正确。")
            : t("Try again. ", "再试一次。")}
          {same === null
            ? t(
                "Vertex count, edge count, degree sequence and component count agree. Isomorphism remains undecided.",
                "点数、边数、度序列与分量数一致。同构性仍然未知。",
              )
            : same
              ? t(
                  "A bijection preserves adjacency despite the layout.",
                  "存在保持邻接性的双射，布局无关紧要。",
                )
              : t(
                  "No adjacency-preserving bijection exists.",
                  "不存在保持邻接性的双射。",
                )}
        </div>
      )}
    </div>
  );
}
export function Topology() {
  const [graph, track] = useState(sample);
  const [visited, visit] = useState(false);
  const t = useT(),
    [i, set] = useState(0);
  useEffect(() => {
    const sync = () => {
      if (window.location.hash === "#persistence") {
        visit(true);
        set(4);
      } else set(0);
    };
    const id = requestAnimationFrame(sync);
    window.addEventListener("hashchange", sync);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("hashchange", sync);
    };
  }, []);
  return (
    <>
      <Tabs
        items={t(
          "Graph surgery|Continuous deformation|Invariant detective|Persistent structure|Persistent homology",
          "图编辑|连续变形|不变量侦探|持久结构|持久同调",
        ).split("|")}
        value={i}
        onChange={(value) => {
          set(value);
          if (value === 4) visit(true);
          window.history.replaceState(
            window.history.state,
            "",
            window.location.pathname +
              window.location.search +
              (value === 4 ? "#persistence" : ""),
          );
        }}
      />
      {visited && (
        <div hidden={i !== 4}>
          <PersistenceLab graph={graph} />
        </div>
      )}
      <div hidden={i !== 0}>
        <Editor onGraph={track} />
      </div>
      {
        [
          null,
          <Deform key={1} />,
          <Detective key={2} />,
          <Persistent key={3} g={graph} />,
        ][i]
      }
    </>
  );
}
