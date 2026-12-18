"use client";
import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { useT, download } from "@/stores/useLab";
import {
  actions,
  trainingDefaults,
  emptyRun,
  summary,
  policyName,
  greedy,
  runCSV,
  recordsForSeed,
  evaluate,
  benchmarkDesigns,
  type LearningRun,
  type Training,
} from "@/lib/research/learning";
import { useRecords, stamp, put, removeRecord } from "@/lib/research/storage";
import { checkTraining } from "@/lib/research/team";
import { Slider, Pick, Workspace, Plot, Stats } from "./ui";

function Replay({ run }: { run: LearningRun }) {
  const t = useT();
  const [index, select] = useState(0);
  const [match, check] = useState<boolean | null>(null);
  const row = run.rows[index];
  const records = recordsForSeed(run, row);
  return (
    <details className="panel">
      <summary>{t("Inspect and replay a seed", "检查并重放种子")}</summary>
      <div className="stack sm">
        {run.rows.length > 1 && (
          <Slider
            label={t("Observation number", "观测序号")}
            min={1}
            max={run.rows.length}
            step={1}
            value={index + 1}
            set={(n) => {
              select(n - 1);
              check(null);
            }}
          />
        )}
        <p>
          {t("Seed", "种子")} {row.seed} · {row.state} ·{" "}
          {t("Learned choice", "学习策略选择")}{" "}
          {policyName(actions[row.action])}
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {t(
                  "Policy|Status|Work|Quality|Gap|Reward",
                  "策略|状态|工作量|质量|差距|奖励",
                )
                  .split("|")
                  .map((x) => (
                    <th key={x}>{x}</th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {records.map(
                ({ id, independentVariables: v, status, metrics: m }) => (
                  <tr key={id}>
                    <td>{v.policy}</td>
                    <td>{status}</td>
                    <td>{m.operations}</td>
                    <td>{m.quality?.toFixed(3) ?? "—"}</td>
                    <td>{m.gap ?? "—"}</td>
                    <td>{m.reward.toFixed(4)}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
        <button
          className="btn"
          onClick={() => {
            const replay = evaluate(
              run.config,
              run.model,
              row.seed - run.config.seed - run.config.episodes,
            );
            check(JSON.stringify(replay) === JSON.stringify(row));
          }}
        >
          {t("Replay five policies", "重放五种策略")}
        </button>
        {match !== null && (
          <output>
            {match
              ? t(
                  "All five outcomes match the saved seed.",
                  "五项结果均与已保存的种子一致。",
                )
              : t(
                  "Replay differs. Check the saved algorithm version.",
                  "重放结果不同，请检查保存的算法版本。",
                )}
          </output>
        )}
      </div>
    </details>
  );
}
export function Learning() {
  const t = useT(),
    history = useRecords<LearningRun>("runs");
  const [config, set] = useState(trainingDefaults),
    [saved, show] = useState<LearningRun | null>(null);
  const [progress, update] = useState({
    training: 0,
    test: 0,
    curve: [] as LearningRun["curve"],
  });
  const [deleting, ask] = useState("");
  const [phase, status] = useState("idle"),
    [paused, pause] = useState(false);
  const threads = useRef<Worker[]>([]),
    active = useRef<LearningRun | null>(null),
    suspended = useRef(false);
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const pending = sessionStorage.getItem("topos-replicate");
        if (!pending) return;
        sessionStorage.removeItem("topos-replicate");
        set(checkTraining(JSON.parse(pending)));
        status("loaded");
      } catch {
        status("error");
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);
  const busy = phase === "training" || phase === "testing";
  useEffect(
    () => () => {
      for (const w of threads.current) w.terminate();
      active.current = null;
    },
    [],
  );
  function stop(done = false, error = false) {
    const run = active.current;
    if (!run) return;
    for (const w of threads.current) w.terminate();
    active.current = null;
    suspended.current = false;
    pause(false);
    run.rows.sort((a, b) => a.seed - b.seed);
    run.completed = done && run.rows.length === run.config.evaluations;
    show(run);
    status(error ? "error" : run.completed ? "done" : "stopped");
    if (run.rows.length) void put("runs", run).catch(() => status("storage"));
  }
  function start() {
    ask("");
    const run = { ...stamp(), ...emptyRun(config) };
    active.current = run;
    show(null);
    status("training");
    update({ training: 0, test: 0, curve: [] });
    function spawn() {
      const w = new Worker(new URL("../workers/learn.ts", import.meta.url));
      w.onerror = () => {
        if (active.current === run) stop(false, true);
      };
      return w;
    }
    function test() {
      status("testing");
      const count = Math.min(
        3,
        Math.max(1, navigator.hardwareConcurrency - 1 || 1),
        Math.ceil(config.evaluations / 50),
      );
      let finished = 0;
      threads.current = Array.from({ length: count }, (_, i) => {
        const w = spawn();
        w.onmessage = ({ data }) => {
          if (active.current !== run) return;
          run.rows.push(...data.rows);
          const test = run.rows.length;
          update((prev) => ({ ...prev, test }));
          if (data.done && ++finished === count) stop(true);
        };
        w.postMessage({
          config,
          model: run.model,
          start: Math.floor((i * config.evaluations) / count),
          end: Math.floor(((i + 1) * config.evaluations) / count),
        });
        if (suspended.current) w.postMessage("pause");
        return w;
      });
    }
    const w = spawn();
    threads.current = [w];
    w.onmessage = ({ data }) => {
      if (active.current !== run) return;
      run.curve = data.curve;
      run.trainingWork = data.trainingWork;
      update({ training: data.progress, test: 0, curve: data.curve });
      if (data.done) {
        run.model = data.model;
        w.terminate();
        test();
      }
    };
    w.postMessage({ config, start: 0, end: config.episodes });
  }
  const fields: [keyof Training, string, number, number, number][] = [
    ["episodes", t("Training episodes", "训练回合"), 60, 3000, 20],
    ["evaluations", t("Held-out seeds", "留出种子数"), 20, 10000, 20],
    ["exploration", t("Exploration ε", "探索率 ε"), 0, 1, 0.01],
    ["budget", t("Work budget", "计算预算"), 100, 5000, 50],
    ["fee", t("Restructuring fee", "重组开销"), 0, 400, 5],
    ["noise", t("Noise", "噪声"), 0, 1, 0.05],
    ["workPenalty", t("Work penalty", "工作惩罚"), 0, 2, 0.05],
    ["seed", t("Starting seed", "起始种子"), 0, 9999, 1],
  ];
  const curve = saved?.curve ?? progress.curve;
  const run = saved;
  const messages: Record<string, string> = {
    loaded: t("Replication settings loaded", "已加载复现设置"),
    training: t("Training", "训练中"),
    testing: t("Frozen policy · evaluating", "策略已冻结 · 评估中"),
    done: t("Evaluation complete", "评估完成"),
    stopped: t("Canceled · completed rows retained", "已取消 · 保留完成的记录"),
    error: t(
      "Worker stopped · inspect partial data",
      "计算中止 · 请检查部分数据",
    ),
    storage: t("Storage failed · export before leaving", "存储失败 · 请先导出"),
  };
  return (
    <Workspace
      controls={
        <>
          <h3>{t("Training design", "训练设计")}</h3>
          {busy ? (
            <div className="row choices">
              <button
                className="btn"
                onClick={() => {
                  suspended.current = !paused;
                  pause(!paused);
                  threads.current.forEach((w) =>
                    w.postMessage(paused ? "resume" : "pause"),
                  );
                }}
              >
                {paused ? t("Resume", "继续") : t("Pause", "暂停")}
              </button>
              <button className="btn" onClick={() => stop()}>
                {t("Cancel", "取消")}
              </button>
            </div>
          ) : (
            <button className="btn primary" onClick={start}>
              {t("Train and evaluate", "训练并评估")}
            </button>
          )}
          <fieldset disabled={busy} className="stack">
            <details>
              <summary>{t("Reproduce a benchmark", "复现实验基准")}</summary>
              <div className="stack sm">
                <p className="caption">
                  {t(
                    "Load 240 training episodes and 200 fresh test seeds. Start training to compute the results.",
                    "载入 240 次训练和 200 个留出种子。启动训练以计算结果。",
                  )}
                </p>
                {benchmarkDesigns.map((c) => (
                  <button
                    key={c.seed}
                    className="btn"
                    onClick={() => {
                      set(c);
                      show(null);
                      status("loaded");
                      ask("");
                      update({ training: 0, test: 0, curve: [] });
                    }}
                  >
                    {t("Seed", "种子")} {c.seed} · {t("Budget", "预算")}{" "}
                    {c.budget}
                  </button>
                ))}
                <a
                  href="https://github.com/MMM1122/topos/tree/main/validation"
                  rel="noreferrer"
                  target="_blank"
                >
                  {t("Methods and results", "方法与结果")} ↗
                </a>
              </div>
            </details>
            <Pick
              label={t("Task family", "任务族")}
              value={config.family}
              items={[
                ["mixed", t("Mixed", "混合")],
                ["clusters", t("Hierarchical", "层级")],
                ["variants", t("Misleading", "误导性")],
              ]}
              set={(family) => set({ ...config, family })}
            />
            {fields.map(([key, label, min, max, step]) => (
              <Slider
                key={key}
                label={label}
                min={min}
                max={max}
                step={step}
                value={Number(config[key])}
                set={(v) => set({ ...config, [key]: v })}
              />
            ))}
          </fieldset>
          <h3>
            {t("Saved evaluations", "已保存评估")} · {history.length}
          </h3>
          <div className="records stack sm">
            {history.map((r) => (
              <button
                key={r.id}
                disabled={busy}
                onClick={() => {
                  ask("");
                  show(r);
                  set(r.config);
                  status(r.completed ? "done" : "stopped");
                }}
              >
                <small>{new Date(r.createdAt).toLocaleString()}</small>
                {r.config.family} · {r.rows.length} / {r.config.evaluations} ·{" "}
                {r.config.seed}
              </button>
            ))}
          </div>
        </>
      }
    >
      <h2>
        {t(
          "Which search policy is worth its cost?",
          "哪种搜索策略值得其成本？",
        )}
      </h2>
      <p>
        {t(
          "An ε-greedy contextual bandit learns from the reward of one selected policy per episode. It observes the task family and graph size. After training, its choices freeze and all five agents face the same fresh seeds.",
          "ε 贪心上下文赌博机根据每轮选出的策略奖励学习。它观察任务族和图规模。训练后策略冻结，五个智能体在相同的新种子上评估。",
        )}
      </p>
      <div className="notice">
        {t(
          "Reward = success + 0.25 × path quality − penalty × budget fraction used. Failed trials contribute zero quality to reward. Training work is separate. Learning adds one context lookup and one comparison per candidate to the test budget.",
          "奖励 = 成功 + 0.25 × 路径质量 − 惩罚 × 已用预算比例。失败路径的质量对奖励贡献为零。训练成本单列，测试时计入一次上下文查询和每个候选的一次比较。",
        )}
      </div>
      {phase !== "idle" && <output role="status">{messages[phase]}</output>}
      {busy && (
        <progress
          className="w-full"
          aria-label={t("Training and evaluation progress", "训练和评估进度")}
          max={config.episodes + config.evaluations}
          value={progress.training + progress.test}
        />
      )}
      <Stats
        data={{
          [t("Candidates", "候选")]: actions.length,
          [t("Training work", "训练工作量")]:
            run?.trainingWork ?? curve.at(-1)?.work,
          [t("Held-out pairs", "留出配对")]: run?.rows.length ?? progress.test,
        }}
      />
      {curve.length > 0 && (
        <>
          <h3>{t("Cumulative training means", "训练累计均值")}</h3>
          <Plot rows={curve} series={["reward", "success"]} />
        </>
      )}
      {run && (
        <>
          <p className="caption">
            {run.algorithm} · {run.config.family} ·{" "}
            {t("First seed", "起始种子")} {run.config.seed} ·{" "}
            {t("Budget", "预算")} {run.config.budget} ·{" "}
            {t("Training episodes requested", "计划训练回合")}{" "}
            {run.config.episodes}
          </p>
          {!!run.rows.length && (
            <>
              <h3>{t("Held-out comparison", "留出比较")}</h3>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {t(
                        "Policy|Success|Failed|Mean work|Mean reward",
                        "策略|成功|失败|平均工作量|平均奖励",
                      )
                        .split("|")
                        .map((v) => (
                          <th key={v}>{v}</th>
                        ))}
                    </tr>
                  </thead>
                  <tbody>
                    {summary(run.rows).map((s) => (
                      <tr key={s.name}>
                        <td>{s.name}</td>
                        <td>{s.success}</td>
                        <td>{s.failures}</td>
                        <td>{s.operations.toFixed(2)}</td>
                        <td>{s.reward.toFixed(4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="row">
                <Link href={"/research/analysis#learning/" + run.id}>
                  {t("Analyze paired results", "分析配对结果")} →
                </Link>
                <button
                  className="btn"
                  onClick={() =>
                    download("evaluation.csv", runCSV(run), "text/csv")
                  }
                >
                  CSV
                </button>
                <button
                  className="btn"
                  onClick={() =>
                    download(
                      "learning.json",
                      JSON.stringify(run),
                      "application/json",
                    )
                  }
                >
                  JSON
                </button>
                <button
                  className="btn"
                  onClick={() =>
                    download(
                      "experiment-records.jsonl",
                      run.rows
                        .map((r) =>
                          recordsForSeed(run, r)
                            .map((o) => JSON.stringify(o))
                            .join("\n"),
                        )
                        .join("\n") + "\n",
                      "application/x-ndjson",
                    )
                  }
                >
                  JSONL
                </button>
                {history.some((x) => x.id === run.id) && (
                  <button
                    className="btn"
                    onClick={async () => {
                      if (deleting !== run.id) return ask(run.id);
                      try {
                        await removeRecord("runs", run.id);
                        ask("");
                        status("idle");
                        show(null);
                        update({ training: 0, test: 0, curve: [] });
                      } catch {
                        status("storage");
                      }
                    }}
                  >
                    {deleting === run.id
                      ? t("Confirm deletion", "确认删除")
                      : t("Delete evaluation", "删除评估")}
                  </button>
                )}
              </div>
              <Replay run={run} key={run.id} />
            </>
          )}
          <h3>{t("Discovered strategy", "发现的策略")}</h3>
          <p className="caption">
            {t(
              "k sets the number of local probes. λ weights the cost of changing representations. Unseen contexts use fixed search. Each context starts by trying unvisited candidates in order.",
              "k 控制局部探测次数，λ 控制表征变换成本权重。未见上下文使用固定搜索。每个上下文按顺序优先尝试未访问的候选。",
            )}
          </p>
          {Object.entries(run.model).map(([state, arms]) => (
            <details key={state} className="panel">
              <summary>
                {state} → {policyName(actions[greedy(arms)])}
              </summary>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{t("Candidate", "候选")}</th>
                      <th>n</th>
                      <th>{t("Expected reward estimate", "奖励估计")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {arms.map((a, i) => (
                      <tr key={i}>
                        <td>{policyName(actions[i])}</td>
                        <td>{a.visits}</td>
                        <td>{a.visits ? a.value.toFixed(4) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ))}
        </>
      )}
      {!busy && (
        <p className="caption">
          {t(
            "Up to 10,000 evaluation seeds, with five outcomes per seed. Stay on this page until completion. Cancel to save completed test sets. Timing is excluded from the reward.",
            "最多评估 10000 个种子，每个有五项结果。完成前请留在本页。取消可保存已完成的测试。奖励不包含计时。",
          )}
        </p>
      )}
    </Workspace>
  );
}
