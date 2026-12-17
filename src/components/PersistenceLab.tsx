"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { type Graph, type Vertex, range } from "@/lib/graph";
import {
  alive,
  betti,
  cloud,
  intervalCSV,
  parseCells,
  persistenceVersion,
  serializeCells,
  shell,
  type Diagram,
  type Interval,
  type Source,
} from "@/lib/persistence";
import { download, createEntry, useT, useLab } from "@/stores/useLab";
import { Pick, Slider, Stats, Workspace } from "./ui";
import {
  Projection,
  Bars,
  fmt,
  signature,
  cellName,
} from "./PersistenceCharts";

type Job = { source: Source; dimension: number };
type Answer = { job: Job; diagram?: Diagram; error?: string };
function Problem({ code }: { code: string }) {
  const t = useT();
  const messages: Record<string, string> = {
    time: t(
      "Enter a finite, nonnegative time at the start of each row.",
      "每行开头应为非负有限时间。",
    ),
    vertices: t(
      "Give each simplex one or more distinct positive integer vertex IDs.",
      "每个单纯形需要一个或多个不同的正整数顶点编号。",
    ),
    duplicate: t(
      "A simplex appears twice. Use one birth time per simplex.",
      "单纯形重复。请为每个单纯形指定唯一的出生时间。",
    ),
    face: t(
      "A face is listed later than its coface. Move its birth earlier or omit its row.",
      "某个面的出现时间晚于其上单形。请将其时间提前或省略该行。",
    ),
    empty: t(
      "Add at least one vertex or simplex.",
      "请添加至少一个顶点或单纯形。",
    ),
    points: t("Use at most 60 vertices.", "最多可用 60 个顶点。"),
    size: t(
      "This input exceeds the browser limit of 8,192 simplices or 250,000 text characters. Reduce the input or the highest group for a clique construction.",
      "输入超过浏览器的 8192 个单纯形或 25 万字符限制。请减少输入，或降低团复形的最高同调维数。",
    ),
    work: t(
      "This reduction exceeds the browser work limit. Try fewer vertices or a lower dimension.",
      "本次约化超过浏览器计算上限，请减少顶点数或降低维数。",
    ),
  };
  return (
    <p className="notice" role="alert">
      {messages[code] ??
        t(
          "Calculation stopped. Change the input to retry.",
          "计算停止，请修改输入后重试。",
        )}
    </p>
  );
}

export function PersistenceLab({ graph }: { graph: Graph }) {
  const t = useT();
  const [mode, setMode] = useState("tetra"),
    [dimension, dim] = useState(2);
  const [seed, seedAt] = useState(17),
    [noise, perturb] = useState(0.2),
    [count, setCount] = useState(10);
  const [moved, move] = useState<Vertex[] | null>(null);
  const [raw, write] = useState(() => serializeCells(shell(2)));
  const [applied, apply] = useState(raw);
  const [result, finish] = useState<Answer | null>(null);
  const job = useMemo<Job | string>(() => {
    try {
      let source: Source;
      if (mode === "flag" || mode === "edges")
        source = {
          kind: mode,
          graph: { nodes: graph.nodes, edges: graph.edges },
        };
      else if (mode === "rips")
        source = { kind: "rips", points: moved ?? cloud(count, seed, noise) };
      else
        source = {
          kind: "explicit",
          cells:
            mode === "custom"
              ? parseCells(applied)
              : shell(mode === "tetra" ? 2 : mode === "sphere" ? 3 : 1),
        };
      return { source, dimension };
    } catch (err) {
      return err instanceof Error ? err.message : "unknown";
    }
  }, [mode, dimension, graph, seed, noise, count, moved, applied]);
  useEffect(() => {
    if (typeof job === "string") return;
    const worker = new Worker(
      new URL("../workers/persistence.ts", import.meta.url),
    );
    worker.onmessage = ({ data }) => finish({ job, ...data });
    worker.onerror = () => finish({ job, error: "worker" });
    worker.postMessage(job);
    return () => worker.terminate();
  }, [job]);
  const outcome = result?.job === job ? result : null;
  const code = typeof job === "string" ? job : outcome?.error;
  const ready = outcome?.diagram;
  const labels: Record<string, string> = {
    tetra: t("Hollow tetrahedron", "空心四面体"),
    loop: t("Triangle and disk", "三角形与圆盘"),
    sphere: t("Boundary of a 4-simplex", "四维单纯形的边界"),
    rips: t("Point cloud · Vietoris–Rips", "点云 · Vietoris–Rips"),
    flag: t("Graph surgery · fill cliques", "图编辑 · 填充团"),
    edges: t("Graph surgery · edges only", "图编辑 · 仅保留边"),
    custom: t("Custom filtration", "自定义过滤"),
  };
  function select(v: string) {
    setMode(v);
    dim(v === "sphere" ? 3 : v === "edges" ? 1 : 2);
  }
  const changed = mode === "custom" && raw !== applied;
  return (
    <div className="stack ph-lab">
      <div className="row spread">
        <h2>{t("Persistent homology", "持久同调")}</h2>
        <span className="mono">
          {t("Phase 2 · Local calculation", "第二阶段 · 本地计算")} · 𝔽₂
        </span>
      </div>
      <p>
        {t(
          "Start with vertices. Add edges, then faces and higher simplices. Follow components (H₀), loops (H₁) and cavities (H₂) through the filtration. Select an interval to inspect a cycle that represents it.",
          "从顶点出发，逐步添加边、面和高维单纯形。跟踪过滤中的连通分量（H₀）、环（H₁）和空腔（H₂）。选中区间可检查相应的代表循环。",
        )}
      </p>
      <div className="grid2">
        <Pick
          label={t("Filtration source", "过滤来源")}
          items={Object.entries(labels)}
          value={mode}
          set={select}
        />
        <Pick
          label={t("Highest homology group", "最高同调群")}
          value={String(dimension)}
          set={(s) => dim(+s)}
          items={range(mode === "custom" ? 13 : mode === "edges" ? 2 : 5).map(
            (i) => [String(i), "H" + i],
          )}
        />
      </div>
      {mode === "rips" && (
        <div className="grid3">
          <Slider
            label={t("Points", "点数")}
            min={4}
            max={16}
            step={1}
            value={count}
            set={(n) => {
              move(null);
              setCount(n);
            }}
          />
          <Slider
            label={t("Seed", "种子")}
            min={0}
            max={999}
            step={1}
            value={seed}
            set={(n) => {
              move(null);
              seedAt(n);
            }}
          />
          <Slider
            label={t("Radial noise", "径向噪声")}
            step={0.05}
            value={noise}
            set={(n) => {
              move(null);
              perturb(n);
            }}
          />
          {moved && (
            <button className="btn" onClick={() => move(null)}>
              {t("Reset points", "重置点云")}
            </button>
          )}
        </div>
      )}
      {(mode === "flag" || mode === "edges") && (
        <p className="notice">
          {t(
            "Edit the graph in Graph surgery, then return here. In the clique model, every complete subgraph becomes a simplex at its largest edge weight. In the edge model, triangles remain unfilled.",
            "请在图编辑中修改图，再返回这里。在团模型中，每个完全子图在最大边权处成为单纯形。在边模型中，三角形不填充。",
          )}
        </p>
      )}
      {mode === "custom" && (
        <>
          <p>
            {t(
              "One simplex per line. Enter a nonnegative birth time followed by distinct positive vertex IDs separated by spaces. For example, 0.5 1 2 3 adds a triangle at 0.5. Omitted faces enter with their earliest coface.",
              "每行输入一个单纯形。先写非负出生时间，再写用空格隔开的不同正整数顶点编号。例如 0.5 1 2 3 在 0.5 时加入一个三角形。省略的面与其最早出现的上单形同时进入。",
            )}
          </p>
          <label className="field">
            {t("Simplex rows", "单纯形列表")}
            <textarea
              rows={7}
              value={raw}
              onChange={(e) => write(e.target.value)}
              spellCheck={false}
            />
          </label>
          <div className="row">
            <button
              className="btn primary"
              disabled={!changed}
              onClick={() => apply(raw)}
            >
              {t("Compute filtration", "计算过滤")}
            </button>
            <button
              className="btn"
              onClick={() => write(serializeCells(shell(2)))}
            >
              {t("Load example", "载入示例")}
            </button>
          </div>
        </>
      )}
      {changed ? (
        <p className="notice">
          {t(
            "Apply your edits to calculate new intervals.",
            "请应用修改以计算新区间。",
          )}
        </p>
      ) : code ? (
        <Problem code={code} />
      ) : ready && outcome ? (
        <Study
          d={ready}
          job={outcome.job}
          label={labels[mode]}
          mode={mode}
          seed={seed}
          noise={noise}
          moved={!!moved}
          move={move}
          edit={() => {
            const data = serializeCells(ready.cells);
            write(data);
            apply(data);
            setMode("custom");
          }}
        />
      ) : (
        <p role="status">
          {t("Reducing the boundary matrix…", "正在约化边界矩阵…")}
        </p>
      )}
      <details className="panel">
        <summary>{t("Method and limits", "算法与局限")}</summary>
        <div className="stack sm">
          <p>
            {t(
              "A simplex enters at its assigned time. The point cloud uses the largest pairwise Euclidean distance in each simplex. All computations use coefficients modulo two. At equal times, faces enter first and vertex IDs break remaining ties.",
              "单纯形按指定时间进入。点云模式取各单纯形的最大成对欧氏距离。所有计算均在模二系数下进行。同一时刻先加入低维面，再按顶点编号排序。",
            )}
          </p>
          <p>
            {t(
              "Columns reduce from left to right. A zero column creates a class. A nonzero column kills the class indexed by its lowest remaining row. Birth is inclusive and death exclusive. Pairs with equal endpoints have zero duration and are counted separately.",
              "从左到右约化矩阵。零列产生一个同调类，非零列消灭其最下方非零行对应的类。区间左闭右开，零时长的配对另行计数。",
            )}
          </p>
          <p>
            {t(
              "For Hk we include simplices through dimension k + 1. Infinite intervals survive the supplied filtration. Choosing a different coefficient field or adding new simplices may change the answer. Limits are 60 vertices, 8,192 simplices and 30 million sparse column entries processed in additions.",
              "计算 Hk 会包含至 k + 1 维的单纯形。无限区间在给定过滤中持续存在。改变系数域或添加单纯形可能改变结果。上限为 60 个顶点、8192 个单纯形和列相加时处理的 3000 万个稀疏元素。",
            )}
          </p>
          <a
            href="https://doi.org/10.1140/epjds/s13688-017-0109-5"
            target="_blank"
            rel="noreferrer"
          >
            A roadmap for the computation of persistent homology ↗
          </a>
        </div>
      </details>
    </div>
  );
}

function Study({
  d,
  job,
  mode,
  seed,
  noise,
  moved,
  move,
  label,
  edit,
}: {
  d: Diagram;
  job: Job;
  mode: string;
  seed: number;
  noise: number;
  moved: boolean;
  move: (v: Vertex[]) => void;
  label: string;
  edit: () => void;
}) {
  const t = useT(),
    save = useLab((s) => s.save);
  const [index, seek] = useState(() => d.levels.indexOf(d.intervals[0].birth));
  const [selected, pick] = useState(d.intervals[0]);
  const [filter, group] = useState("all");
  const [cellsOpen, showCells] = useState(false);
  const [playing, play] = useState(false),
    [saved, mark] = useState(false);
  const level = d.levels[index];
  const bars = d.intervals.filter(
    (b) => filter === "all" || b.dimension === +filter,
  );
  const values = betti(d, level);
  const count = d.cells.filter((c) => c.at <= level).length;
  const rows = cellsOpen ? d.cells.slice(0, count) : [];
  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => {
      if (index >= d.levels.length - 1) play(false);
      else seek(index + 1);
    }, 500);
    return () => clearTimeout(id);
  }, [index, playing, d]);
  function go(i: number) {
    play(false);
    mark(false);
    seek(i);
  }
  function inspect(b: Interval) {
    pick(b);
    go(d.levels.indexOf(b.birth));
  }
  function record() {
    return {
      algorithm: "sparse-column-reduction",
      algorithmVersion: persistenceVersion,
      field: "F2",
      mode,
      seed: mode === "rips" ? seed : undefined,
      noise: mode === "rips" ? noise : undefined,
      manuallyMoved: mode === "rips" ? moved : undefined,
      source: job.source,
      threshold: level,
      betti: values,
      selectedCreator: selected.creator,
      deathConvention: "null means infinite",
      indexConvention: "zero-based IDs and simplex indices",
      ...d,
    };
  }
  const summary = values.map((n, i) => "β" + i + " = " + n).join(" · ");
  return (
    <Workspace
      controls={
        <>
          <h3>{t("Filtration", "过滤")}</h3>
          <label className="slider">
            <span className="row spread">
              {t("Threshold", "阈值")} <output>{fmt(level)}</output>
            </span>
            <input
              aria-label={t("Filtration step", "过滤步骤")}
              type="range"
              min={0}
              max={d.levels.length - 1}
              step={1}
              value={index}
              disabled={d.levels.length < 2}
              onChange={(e) => go(+e.target.value)}
            />
          </label>
          <div className="row choices">
            <button
              className="btn"
              disabled={index === 0}
              onClick={() => go(index - 1)}
            >
              {t("Previous", "上一步")}
            </button>
            <button
              className="btn primary"
              disabled={d.levels.length < 2}
              onClick={() => {
                if (!playing && index === d.levels.length - 1) seek(0);
                mark(false);
                play(!playing);
              }}
            >
              {playing ? t("Pause", "暂停") : t("Play", "播放")}
            </button>
            <button
              className="btn"
              disabled={index === d.levels.length - 1}
              onClick={() => go(index + 1)}
            >
              {t("Next event", "下一事件")}
            </button>
          </div>
          <span className="caption">
            {t("Step", "步骤")} {index + 1} / {d.levels.length} · {count} /{" "}
            {d.cells.length} {t("simplices", "个单纯形")}
          </span>
          <Pick
            label={t("Show intervals", "展示区间")}
            value={filter}
            set={(s) => {
              group(s);
              const b = d.intervals.find(
                (b) => s === "all" || b.dimension === +s,
              );
              if (b) inspect(b);
            }}
            items={[
              ["all", t("All groups", "所有同调群")],
              ...[...new Set(d.intervals.map((b) => b.dimension))].map(
                (n): [string, string] => [String(n), "H" + n],
              ),
            ]}
          />
          <h3>{t("Selected interval", "所选区间")}</h3>
          <output>{signature(selected)}</output>
          <p>
            {alive(selected, level)
              ? t("Alive at this threshold", "此时仍存在")
              : level < selected.birth
                ? t("Yet to appear", "尚未出生")
                : t("No longer present", "已消亡")}
          </p>
          <button className="btn" onClick={() => inspect(selected)}>
            {t("Birth", "出生")} · {cellName(d, selected.creator)}
          </button>
          {selected.killer !== null && (
            <button
              className="btn"
              onClick={() => go(d.levels.indexOf(selected.death!))}
            >
              {t("Death", "消亡")} · {cellName(d, selected.killer)}
            </button>
          )}
          <p className="caption">
            {t("Representative cycle", "代表循环")} · {selected.cycle.length}
          </p>
          <div className="ph-chain scroll">
            {selected.cycle.map((i) => cellName(d, i)).join(" + ")}
          </div>
          <p>
            {t(
              "The highlighted simplices form one representative. Other representatives can describe the same class.",
              "高亮单纯形构成一个代表循环。同一个类可有其他代表。",
            )}
          </p>
          <div className="row choices">
            <button
              className="btn"
              onClick={() =>
                download(
                  "topos-persistence.json",
                  JSON.stringify(record(), null, 2),
                  "application/json",
                )
              }
            >
              JSON
            </button>
            <button
              className="btn"
              onClick={() =>
                download("topos-intervals.csv", intervalCSV(d), "text/csv")
              }
            >
              CSV
            </button>
          </div>
          <button className="btn" onClick={edit}>
            {t("Edit simplex times", "编辑单纯形时间")}
          </button>
          <button
            className="btn primary"
            onClick={() => {
              play(false);
              save(
                createEntry(
                  "Observation",
                  t("Persistent homology", "持久同调") + " · " + label,
                  summary +
                    "\n\n" +
                    signature(selected) +
                    "\n\n~~~json\n" +
                    JSON.stringify({
                      version: persistenceVersion,
                      field: "F2",
                      threshold: level,
                      dimension: d.dimension,
                      seed: mode === "rips" ? seed : undefined,
                      source: job.source,
                      interval: selected,
                      representative: selected.cycle.map((i) => d.cells[i]),
                    }) +
                    "\n~~~",
                ),
              );
              mark(true);
            }}
          >
            {t("Save persistence observation", "保存持久同调观察")}
          </button>
          {saved && (
            <Link href="/research/notebook">
              {t("Saved · Open notebook", "已保存 · 打开笔记本")} →
            </Link>
          )}
        </>
      }
    >
      <div className="stack ph-preview">
        <Stats
          data={Object.fromEntries(
            values.map((v, i) => ["β" + i + " · H" + i, v]),
          )}
        />
        <output className="ph-summary" aria-live="polite">
          {summary}
        </output>
        <Projection
          d={d}
          t={level}
          selected={selected}
          tetra={mode === "tetra"}
          onMove={mode === "rips" ? move : undefined}
        />
      </div>
      <Bars d={d} t={level} selected={selected} bars={bars} pick={inspect} />
      <p className="caption">
        {t(
          "Select a bar, point or row to visit its birth. ∞ marks classes that survive the last event.",
          "选择条形、点或表格行可跳转到出生时刻。∞ 表示在最后事件之后仍存在。",
        )}
      </p>
      <details>
        <summary>
          {t("Interval table", "区间表")} · {bars.length}
        </summary>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>{t("Group", "同调群")}</th>
                <th>{t("Birth", "出生")}</th>
                <th>{t("Death", "消亡")}</th>
                <th>{t("Lifetime", "寿命")}</th>
                <th>{t("Creator", "产生单纯形")}</th>
                <th>{t("Killer", "消亡单纯形")}</th>
              </tr>
            </thead>
            <tbody>
              {bars.map((b) => (
                <tr key={b.creator}>
                  <td>
                    <button onClick={() => inspect(b)}>H{b.dimension} ↗</button>
                  </td>
                  <td>{fmt(b.birth)}</td>
                  <td>{fmt(b.death)}</td>
                  <td>{fmt(b.death === null ? null : b.death - b.birth)}</td>
                  <td>{cellName(d, b.creator)}</td>
                  <td>{b.killer === null ? "—" : cellName(d, b.killer)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details onToggle={(e) => showCells(e.currentTarget.open)}>
        <summary>
          {t("Active simplices", "已出现单纯形")} · {count}
        </summary>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>{t("Time", "时间")}</th>
                <th>{t("Dimension", "维数")}</th>
                <th>{t("Simplex", "单纯形")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s, i) => (
                <tr key={i}>
                  <td>{fmt(s.at)}</td>
                  <td>{s.vertices.length - 1}</td>
                  <td>{cellName(d, i)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="caption">
        {t("Column additions", "列加法")} · {d.additions}　
        {t("Zero-duration pairs", "零时长配对")} · {d.ephemeral}
      </p>
    </Workspace>
  );
}
