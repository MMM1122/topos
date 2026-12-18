"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Play, Save, Download, Pause, Square } from "lucide-react";
import {
  agents,
  defaults,
  type Config,
  type Metric,
  type Result,
  world,
  csv,
  comparisons,
  plan,
  variables,
  type Variable,
} from "@/lib/arena";
import {
  type Batch,
  useLab,
  useT,
  download,
  createEntry,
} from "@/stores/useLab";
import { registry } from "@/data/hypotheses";
import { Network, Pick, Slider, Stats } from "./ui";
const fmt = (n: number | null) => (n === null ? "—" : +n.toFixed(3));
const measures: Metric[] = [
  "operations",
  "success",
  "expanded",
  "runtime",
  "transform",
  "restructures",
  "switches",
  "cost",
  "gap",
  "optimal",
  "quality",
];
export function Arena() {
  const t = useT(),
    { zh, batches, batch, entries, save } = useLab();
  const [c, config] = useState<Config>(defaults),
    [runs, results] = useState<Result[]>([]),
    [index, select] = useState(0),
    [step, scrub] = useState(0);
  const [total, setTotal] = useState(0),
    [running, run] = useState(false),
    [paused, pause] = useState(false),
    [msg, message] = useState(""),
    [metric, measure] = useState<Metric>("operations"),
    [subset, filter] = useState("all"),
    [animate, play] = useState(false);
  const worker = useRef<Worker | null>(null),
    pending = useRef<Batch | null>(null);
  const labels = t(
    "Operations|Success rate|Expanded|Runtime (ms)|Transform cost|Restructurings|Scope changes|Path cost|Gap|Optimum|Quality",
    "操作数|成功率|扩展数|运行时间 (ms)|变换成本|重组次数|范围切换|路径成本|差距|最优值|质量",
  ).split("|");
  const names = t(
    "Fixed search|Adaptive attention|Structural reasoner|Meta-reasoner",
    "固定搜索|自适应注意力|结构推理|元推理",
  ).split("|");
  const batchId =
    !running && runs.length
      ? batches.find((b) => b.rows[0]?.id === runs[0].id)?.id
      : undefined;
  const row = runs[index],
    current = row?.configuration ?? c,
    g = world(current, row?.seed ?? c.seed);
  const visible = runs.filter(
    (r) =>
      subset === "all" ||
      r.independentVariables.holdout === (subset === "held"),
  );
  const setup = runs[0]?.configuration ?? c;
  const summary = comparisons(visible, metric, setup);
  const variableNames = t(
    "Agent only|Noise|Edge probability|Work budget|Restructuring fee|Vertices|Clusters|Cost weight λ|Local priority probes",
    "仅智能体|噪声|连边概率|操作预算|重组额外开销|顶点|簇|成本权重 λ|局部优先级探测数",
  ).split("|");
  const conditionName = (condition: number) =>
    setup.variable === "agent" ? "" : (condition ? "B" : "A") + " · ";
  const variable = setup.variable as Variable;
  useEffect(
    () => () => {
      worker.current?.terminate();
      if (pending.current?.rows.length) batch(pending.current);
    },
    [batch],
  );
  useEffect(() => {
    if (animate && row) {
      const timer = setTimeout(() => {
        if (step >= row.visited.length) play(false);
        else scrub(step + 1);
      }, 160);
      return () => clearTimeout(timer);
    }
  }, [animate, step, row]);
  function patch(data: Partial<Config>) {
    config({ ...c, ...data });
    message("");
  }
  function finish(msg: string) {
    worker.current?.terminate();
    worker.current = null;
    const b = pending.current;
    if (b?.rows.length) batch(b);
    pending.current = null;
    run(false);
    pause(false);
    message(msg);
  }
  function start(count: number) {
    const settings = { ...c, trials: count, metric };
    pending.current = {
      config: settings,
      date: new Date().toISOString(),
      rows: [],
      id: crypto.randomUUID(),
    };
    setTotal(plan(settings, 0).total);
    results([]);
    select(0);
    play(false);
    scrub(0);
    message("");
    run(true);
    filter("all");
    const thread = new Worker(
      new URL("../workers/experiment.ts", import.meta.url),
    );
    worker.current = thread;
    thread.onmessage = ({
      data,
    }: {
      data: { done?: boolean; row?: Result };
    }) => {
      if (data.done)
        finish(t("Completed · saved locally", "已完成 · 已保存至本地"));
      else if (data.row && pending.current) {
        if (!pending.current.rows.length) scrub(data.row.visited.length);
        pending.current.rows.push(data.row);
        results([...pending.current.rows]);
      }
    };
    thread.onerror = () =>
      finish(
        t(
          "Worker stopped. Completed records were retained.",
          "计算进程已停止，已保留完成的记录。",
        ),
      );
    thread.postMessage(settings);
  }
  function load(b: Batch) {
    config({ ...defaults, ...b.config });
    results(b.rows);
    select(0);
    scrub(b.rows[0]?.visited.length ?? 0);
    message("");
    measure(b.config.metric as Metric);
    play(false);
    filter("all");
  }
  const scale = Math.max(0.00001, ...summary.map((r) => r.mean || 0));
  const controls: [keyof Config, string, number, number, number][] = [
    ["size", t("Vertices", "顶点"), 30, 180, 3],
    ["clusters", t("Clusters", "簇"), 2, 10, 1],
    ["complexity", t("Edge probability", "连边概率"), 0, 0.75, 0.01],
    ["noise", t("Noise", "噪声"), 0, 1, 0.05],
    ["cost", t("Restructuring fee", "重组额外开销"), 0, 500, 5],
    ["lambda", t("Cost weight λ", "成本权重 λ"), 0, 4, 0.1],
    ["localWidth", t("Local priority probes", "局部优先级探测数"), 1, 32, 1],
    ["budget", t("Budget per agent", "单智能体预算"), 10, 10000, 10],
    ["trials", t("Trials", "试验次数"), 1, 80, 1],
  ];
  const sweep = controls.find(([k]) => k === c.variable);
  const identical = sweep && Number(c[sweep[0]]) === c.contrast;
  const smallest =
    c.variable === "size" ? Math.min(c.size, c.contrast) : c.size;
  const largestK =
    c.variable === "clusters" ? Math.max(c.clusters, c.contrast) : c.clusters;
  const invalidSize = c.family === "variants" && 6 * largestK > smallest;
  const locked = c.lockedControls;
  return (
    <div className="workspace">
      <div className="stack">
        <div className="row spread">
          <span className="mono">
            {row
              ? t("Run inspection", "运行检查")
              : t("Environment preview", "环境预览")}{" "}
            · {row?.seed ?? c.seed}
          </span>
          <span className="caption">
            {g.nodes.length} V · {g.edges.length} E
          </span>
        </div>
        <Network
          g={g}
          colors={g.groups}
          selected={row ? row.visited.slice(0, step) : [0, g.goal]}
          path={row && step === row.visited.length ? row.path : []}
        />
        <p className="caption">
          {current.family === "clusters"
            ? t(
                "Colors show public cluster IDs. Search runs from vertex 1 to the final vertex.",
                "颜色表示公开簇编号。从第一个顶点搜索至最后一个顶点。",
              )
            : t(
                "Each site has three variants with distracting cues. Reaching any variant of the last site solves the task.",
                "每个地点有三个带干扰线索的变体。到达最后地点的任一变体即成功。",
              )}{" "}
          {t(
            "Gold marks endpoints in preview and expanded states during replay.",
            "预览中金色标记端点，回放中标记已扩展状态。",
          )}
        </p>
        {row && (
          <>
            <div className="row spread">
              <strong>
                {names[agents.indexOf(row.independentVariables.agent)]} ·{" "}
                {row.status}
              </strong>
              <button
                className="btn"
                onClick={() => {
                  if (step >= row.visited.length) scrub(0);
                  play(!animate);
                }}
              >
                {animate ? <Pause size={15} /> : <Play size={15} />}
                {t("Replay", "回放")}
              </button>
            </div>
            <Slider
              label={t("Expanded states", "扩展状态")}
              value={step}
              max={row.visited.length}
              step={1}
              set={(v) => {
                play(false);
                scrub(v);
              }}
            />
            <Stats
              data={Object.fromEntries(
                measures.map((m, i) => [labels[i], fmt(row.metrics[m])]),
              )}
            />
            {row.decisions.length > 0 && (
              <details>
                <summary>
                  {t("Heuristic operation values", "启发式操作价值")}
                </summary>
                <p>
                  {t(
                    "Heuristic VOC = estimated work saved − λ × estimated conversion cost. Positive values trigger a switch.",
                    "启发式 VOC = 估计节省工作量 − λ × 估计转换成本。正值触发切换。",
                  )}
                </p>
                <p>
                  {row.decisions
                    .map(
                      (d) =>
                        "t" +
                        d.at +
                        (d.estimate != null
                          ? " · " +
                            fmt(d.estimate) +
                            " − " +
                            fmt(d.price) +
                            " = "
                          : " → ") +
                        fmt(d.voc),
                    )
                    .join(" · ")}
                </p>
              </details>
            )}
            {row.changes?.length > 0 && (
              <div className="stack panel">
                <h3>{t("Representation trace", "表征轨迹")}</h3>
                {row.macro.length > 0 && (
                  <p>
                    {t("Group route", "组路径")} ·{" "}
                    {row.macro.map((v) => v + 1).join(" → ")}
                  </p>
                )}
                <p>
                  {t("Validated path", "已验证路径")} ·{" "}
                  {row.path.map((v) => v + 1).join(" → ") || "—"}
                </p>
                {row.changes.map((e, i) => (
                  <button
                    key={i}
                    className="row spread"
                    onClick={() => {
                      play(false);
                      scrub(e.at);
                    }}
                  >
                    <span className="mono">t{e.at}</span>
                    {
                      t(
                        "Build group graph|Drop variant labels|Relax adjacent-only rule|Refine into real edges|Return to flat search|Global scope|Local scope",
                        "构造组图|去除变体标签|放松仅相邻规则|细化到原始边|返回平面搜索|全局观察|局部观察",
                      ).split("|")[
                        [
                          "abstract",
                          "drop-variant",
                          "relax",
                          "refine",
                          "fallback",
                          "global",
                          "local",
                        ].indexOf(e.operation)
                      ]
                    }
                    <output>{e.work} ops</output>
                  </button>
                ))}
              </div>
            )}
            <h2>{t("Paired results", "配对结果")}</h2>
            <p className="caption">
              {setup.family} · {setup.size} V · {setup.clusters}{" "}
              {t("clusters", "簇")} · {t("budget", "预算")} {setup.budget} ·{" "}
              {t("seed", "种子")} {setup.seed} · {setup.search} · v
              {row.algorithmVersion}
            </p>
            {!!setup.lockedControls?.length && (
              <p className="caption">
                {t("Locked controls", "锁定的控制变量")} ·{" "}
                {controls
                  .filter(([k]) => setup.lockedControls.includes(k))
                  .map(([k, l]) => l + " = " + setup[k])
                  .join(" · ")}
              </p>
            )}
            {variable !== "agent" && (
              <output>
                {variableNames[variables.indexOf(variable)]} · A ={" "}
                {setup[variable]} / B = {setup.contrast}
              </output>
            )}
            <div className="grid2">
              <Pick
                label={t("Dependent variable", "因变量")}
                items={measures.map((m, i) => [m, labels[i]])}
                value={metric}
                set={(v) => measure(v as Metric)}
              />
              <Pick
                label={t("Sample", "样本")}
                items={[
                  ["all", t("All trials", "所有试验")],
                  ["main", t("Development", "开发集")],
                  ["held", t("Held out", "留出集")],
                ]}
                value={subset}
                set={filter}
              />
            </div>
            <div className="stack panel">
              {summary.map((s) => (
                <div key={s.agent + s.condition}>
                  <div className="row spread small">
                    {conditionName(s.condition)}
                    {names[agents.indexOf(s.agent)]}
                    <output>{fmt(s.mean)}</output>
                  </div>
                  <div className="h-2 mt-2 bg-slate-800">
                    <div
                      style={{
                        width: ((s.mean ?? 0) / scale) * 100 + "%",
                        background: "var(--teal)",
                        height: "100%",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {t(
                      "Agent|n / total|Failed|Mean|Median|SD|Paired Δ|Pairs",
                      "智能体|样本 / 总数|失败|均值|中位数|标准差|配对差|配对数",
                    )
                      .split("|")
                      .map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                  </tr>
                </thead>
                <tbody>
                  {summary.map((s, i) => (
                    <tr key={s.agent + s.condition}>
                      {[
                        conditionName(s.condition) +
                          names[agents.indexOf(s.agent)],
                        s.n + " / " + s.total,
                        s.fail,
                        fmt(s.mean),
                        fmt(s.median),
                        fmt(s.sd),
                        i ? fmt(s.paired.mean) : "—",
                        i ? s.paired.n : "—",
                      ].map((v, j) => (
                        <td key={j}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {metric === "success" && (
              <div className="stack sm caption">
                <strong>
                  {t(
                    "95% Wilson intervals · assumes independent Bernoulli trials per group",
                    "95% Wilson 区间 · 假定组内独立伯努利试验",
                  )}
                </strong>
                {summary.map((s) => (
                  <span key={s.agent + s.condition}>
                    {conditionName(s.condition)}
                    {names[agents.indexOf(s.agent)]} ·{" "}
                    {s.interval?.map(fmt).join(" – ") ?? "—"}
                  </span>
                ))}
              </div>
            )}
            {variable !== "agent" && (
              <p className="caption">
                {t(
                  "For B rows, Δ compares each agent with its own A result at the same seed. For A rows, use the first agent as baseline.",
                  "B 行的差值与相同种子下同智能体 A 行比较。A 行以第一个智能体为基线。",
                )}
              </p>
            )}
            <p className="caption">
              {t(
                "Δ is the mean difference from the reference on shared seeds. Unsolved paths have no cost, quality or gap. All trials count toward success and work. SD is the sample standard deviation.",
                "Δ 为同种子下相对于基准的平均差。未解决路径无成本、质量和差距。所有试验均计入成功率和工作量。SD 为样本标准差。",
              )}
            </p>
            <div className="row">
              <button
                className="btn"
                onClick={() => download("topos.csv", csv(runs), "text/csv")}
              >
                <Download size={15} />
                CSV
              </button>
              <button
                className="btn"
                onClick={() =>
                  download(
                    "topos.json",
                    JSON.stringify(runs, null, 2),
                    "application/json",
                  )
                }
              >
                <Download size={15} />
                JSON
              </button>
              <button
                className="btn"
                onClick={() => {
                  save({
                    ...createEntry(
                      "Experiment result",
                      current.question ||
                        row.independentVariables.agent + " · " + row.seed,
                      JSON.stringify(row.metrics),
                    ),
                    experiment: row.id,
                    hypothesis: row.hypothesisId,
                  });
                  message(t("Observation saved", "已保存观察"));
                }}
              >
                {t("Save run to notebook", "将运行保存到笔记本")}
              </button>
              {batchId && (
                <Link href={"/research/analysis#arena/" + batchId}>
                  {t("Analyze paired results", "分析配对结果")} →
                </Link>
              )}
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      t("Seed", "种子"),
                      t("Agent", "智能体"),
                      t("Status", "状态"),
                      labels[measures.indexOf(metric)],
                      "V → V",
                    ].map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <button
                          onClick={() => {
                            select(runs.indexOf(r));
                            scrub(r.visited.length);
                            play(false);
                            document
                              .querySelector(".workspace")
                              ?.scrollIntoView();
                          }}
                        >
                          {conditionName(r.independentVariables.condition)}
                          {r.seed} ↗ {r.independentVariables.holdout ? "*" : ""}
                        </button>
                      </td>
                      <td>
                        {names[agents.indexOf(r.independentVariables.agent)]}
                      </td>
                      <td className={r.metrics.success ? "accent" : "negative"}>
                        {zh
                          ? {
                              completed: "已完成",
                              failed: "失败",
                              budget_exceeded: "超出预算",
                            }[r.status]
                          : r.status}
                      </td>
                      <td>{fmt(r.metrics[metric])}</td>
                      <td>{r.metrics.cost ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {runs.some((r) => r.metrics.restructures) && !running && (
              <em>
                {t(
                  "You changed the structure. What determined that you should change it?",
                  "你改变了结构。是什么让你决定改变它？",
                )}
              </em>
            )}
          </>
        )}
        <details className="panel">
          <summary>
            {t("Methods, costs and limitations", "方法、成本与局限")}
          </summary>
          <div className="stack">
            <p>
              {t(
                "Agent is the independent variable. All receive the same unit-weight graph, public cluster and site labels, cues, budget and goal. Every seed is paired. For five or more trials, seeds from index floor(0.8 × trials) onward are reserved for evaluation (*). No agent learns from earlier runs.",
                "自变量为智能体。所有智能体使用相同的单位权重图、簇与地点标签、线索、预算和目标。按种子配对。五次及以上试验的最后约 20% 标为留出评估集 (*)。智能体不从过去运行中学习。",
              )}
            </p>
            <p>
              {t(
                "Fixed search uses FIFO or a minimum-priority scan. A* uses a lower bound of one for non-goals. Attention alternates between the local cue and distance traveled on stagnation. Structural search lifts a shortest quotient route to an original walk. Meta estimates savings from frontier size, stagnation, revisits and mean degree, switching when estimated savings exceed preprocessing cost plus the fee. This heuristic can be wrong.",
                "固定搜索使用队列或最小优先级扫描。A* 对非目标采用 1 作为下界。注意力在停滞时切换局部线索和已行进距离。结构搜索把商图最短路线细化为原始路径。元推理根据前沿大小、停滞、重复访问和平均度估算收益，超过预处理与额外开销时切换，估算可能有误。",
              )}
            </p>
            <p>
              {t(
                "Local scope limits priority probes. Global scope scans the frontier. Group search proposes a route and searches within each group to find the next crossing. A real long edge refutes the optional neighboring-ID assumption. Restoring each deferred edge costs one unit. Meta pays for its earlier work even when it starts a fresh plan.",
                "局部限制优先级探测，全局扫描前沿。组搜索提出路线，并在组内寻找下一个交叉点。真实远边可推翻仅相邻编号可连接的假设，每条恢复边计一个单位。元推理重新规划时仍支付先前的代价。",
              )}
            </p>
            <p>
              {t(
                "Each enqueue, priority candidate, expansion, edge inspection, path reconstruction step, policy evaluation and scope switch costs one unit. Structural preprocessing charges the fee, every original edge and every abstract expansion and adjacency scan. Shared setup, logging and external validation are excluded. Gap is excess hops over BFS. Quality is optimal cost divided by path cost. Timing depends on the device.",
                "每次入队、优先级候选、扩展、查边、路径重建步骤、策略评估和范围切换计一个单位。结构预处理包括额外开销、原图每条边、抽象扩展和邻接扫描。共用初始化、日志及外部验证不计入。差距为超过 BFS 的步数。质量为最优成本除以路径成本。用时依赖设备。",
              )}
            </p>
          </div>
        </details>
      </div>
      <aside className="panel stack list arena">
        <h3>{t("Experiment setup", "实验设置")}</h3>
        <fieldset disabled={running} className="stack settings">
          <label className="field">
            {t("Research question", "研究问题")}
            <input
              value={c.question}
              placeholder={t(
                "When does restructuring help?",
                "重组何时有帮助？",
              )}
              onChange={(e) => patch({ question: e.target.value })}
            />
          </label>
          <Pick
            label={t("Linked hypothesis", "关联假说")}
            value={c.hypothesisId}
            set={(hypothesisId) => patch({ hypothesisId })}
            items={[
              ["", t("Unlinked", "无关联")],
              ...registry(entries, zh).map((e): [string, string] => [
                e.id,
                e.title,
              ]),
            ]}
          />
          <Pick
            label={t("Environment", "环境")}
            value={c.family}
            set={(family) => patch({ family })}
            items={[
              ["clusters", t("Hierarchical graph", "分层图")],
              ["variants", t("Misleading representation", "误导性表征")],
            ]}
          />
          <label className="field">
            {t("Random seed", "随机种子")}
            <input
              type="number"
              value={c.seed}
              onChange={(e) =>
                patch({ seed: Math.trunc(Number(e.target.value)) | 0 })
              }
            />
          </label>
          <div className="stack sm">
            {agents.map((agent, i) => (
              <label className="check" key={agent}>
                <input
                  type="checkbox"
                  checked={c.agents.includes(agent)}
                  onChange={() =>
                    patch({
                      agents: agents.filter((a) =>
                        a === agent
                          ? !c.agents.includes(a)
                          : c.agents.includes(a),
                      ),
                    })
                  }
                />
                {names[i]}
              </label>
            ))}
          </div>
          <Pick
            label={t("Fixed strategy", "固定策略")}
            items={["BFS", "Dijkstra", "A*"]}
            value={c.search}
            set={(search) => patch({ search })}
          />
          <label className="check">
            <input
              type="checkbox"
              checked={c.artificial}
              onChange={(e) => patch({ artificial: e.target.checked })}
            />
            {t(
              "Test the adjacent-group assumption",
              "检验仅相邻组可连通的假设",
            )}
          </label>
          <details>
            <summary>
              {t("Control variables", "控制变量")} · {locked.length}
            </summary>
            <p>
              {t(
                "All parameters except the selected factor and agent stay matched at each seed. Lock controls to protect their values while editing the setup.",
                "每个种子下，除所选因素和智能体外，其余参数保持匹配。锁定控制变量可防止编辑配置时改变数值。",
              )}
            </p>
            <div className="stack sm">
              {controls
                .filter(([k]) => k !== "trials" && k !== c.variable)
                .map(([k, l]) => (
                  <label className="check" key={k}>
                    <input
                      type="checkbox"
                      checked={locked.includes(k)}
                      onChange={() =>
                        patch({
                          lockedControls: locked.includes(k)
                            ? locked.filter((x) => x !== k)
                            : [...locked, k],
                        })
                      }
                    />
                    {t("Lock", "锁定")} {l} · {c[k]}
                  </label>
                ))}
            </div>
          </details>
          {controls.map(([k, label, min, max, step]) => (
            <fieldset key={k} disabled={locked.includes(k)} className="min-w-0">
              <Slider
                label={label}
                min={min}
                max={max}
                step={step}
                set={(v) => patch({ [k]: v })}
                value={Number(c[k])}
              />
            </fieldset>
          ))}
          <Pick
            label={t("Independent variable", "自变量")}
            items={variables
              .map((v, i): [string, string] => [v, variableNames[i]])
              .filter(([v]) => !locked.includes(v))}
            value={c.variable}
            set={(v) => {
              const base = controls.find(([k]) => k === v);
              patch({
                variable: v,
                contrast: base
                  ? Number(c[v as keyof Config]) === base[2]
                    ? base[3]
                    : base[2]
                  : 0,
              });
            }}
          />
          {sweep && (
            <Slider
              label={"B · " + sweep[1]}
              min={sweep[2]}
              max={sweep[3]}
              step={sweep[4]}
              value={c.contrast}
              set={(contrast) => patch({ contrast })}
            />
          )}
          {invalidSize && (
            <p className="negative">
              {t(
                "Use at least six vertices per cluster in the three-variant environment. Change the size or cluster count in both conditions.",
                "在每个位置有三个变体的环境下，每簇至少需要六个顶点。请调整两个条件的规模或簇数。",
              )}
            </p>
          )}
          {identical && (
            <p className="negative">
              {t("Choose distinct A and B values.", "请选择不同的 A 和 B 值。")}
            </p>
          )}
          <Pick
            label={t("Primary metric", "主要指标")}
            items={measures.map((m, i) => [m, labels[i]])}
            value={metric}
            set={(v) => measure(v as Metric)}
          />
        </fieldset>
        <div className="stack sm launch">
          {running ? (
            <>
              <output>
                {runs.length} / {total}
              </output>
              <button
                className="btn"
                onClick={() => {
                  worker.current?.postMessage(paused ? "resume" : "pause");
                  pause(!paused);
                }}
              >
                {paused ? <Play /> : <Pause />}
                {paused ? t("Resume", "继续") : t("Pause", "暂停")}
              </button>
              <button
                className="btn"
                onClick={() =>
                  finish(
                    t(
                      "Canceled · completed trials saved",
                      "已取消 · 已完成试验已保存",
                    ),
                  )
                }
              >
                <Square size={14} />
                {t("Cancel", "取消")}
              </button>
            </>
          ) : (
            <>
              <button
                className="btn primary"
                disabled={!c.agents.length || identical || invalidSize}
                onClick={() => start(c.trials)}
              >
                <Play size={16} />
                {t("Run batch", "运行批次")} · {c.trials}
              </button>
              <div className="row choices">
                <button
                  className="btn"
                  disabled={!c.agents.length || identical || invalidSize}
                  onClick={() => start(1)}
                >
                  {t("Run once", "运行一次")}
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    batch({
                      config: { ...c, metric },
                      id: crypto.randomUUID(),
                      date: new Date().toISOString(),
                      rows: [],
                    });
                    message(t("Setup saved", "配置已保存"));
                  }}
                >
                  <Save size={15} />
                  {t("Save setup", "保存配置")}
                </button>
              </div>
            </>
          )}
          <output aria-live="polite">{msg}</output>
        </div>
        {batches.length > 0 && (
          <>
            <h3>{t("Local history", "本地历史")}</h3>
            <div className="stack records">
              {batches.map((b) => (
                <button key={b.id} disabled={running} onClick={() => load(b)}>
                  <small>{new Date(b.date).toLocaleString()}</small>
                  {b.config.question || b.config.family} · {b.config.seed} ·{" "}
                  {b.rows.length}
                </button>
              ))}
            </div>
          </>
        )}
        <Link href="/research/hypotheses">
          {t("Hypothesis registry", "假说登记")} →
        </Link>
      </aside>
    </div>
  );
}
