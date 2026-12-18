"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  useRecords,
  stamp,
  put,
  fingerprint,
  removeRecord,
} from "@/lib/research/storage";
import type { LearningRun } from "@/lib/research/learning";
import type { Protocol, Session } from "@/lib/research/study";
import {
  type Dataset,
  type Findings,
  analysisVersion,
  arenaData,
  learnedData,
  sessionData,
  parsePairs,
  measures,
} from "@/lib/research/analysis";
import {
  type Report,
  snapshot,
  comparable,
  markdown,
  latex,
  format,
  figure,
  reportCSV,
  tables,
  notes,
} from "@/lib/research/report";
import { download, useT, useLab, createEntry } from "@/stores/useLab";
import { Pick, Slider, Stats, Workspace } from "./ui";

function FindingsView({ r }: { r: Report }) {
  const t = useT(),
    save = useLab((s) => s.save);
  const [noted, note] = useState(false);
  const { metadata: m, settings: s } = r;
  const names = t(
    "Full sample|First block|Second block",
    "完整样本|第一组|第二组",
  ).split("|");
  return (
    <div className="stack report-paper">
      <div className="eyebrow">
        {t("Analysis snapshot", "分析快照")} · {r.createdAt.slice(0, 10)} ·{" "}
        {r.version}
      </div>
      <h2>{m.name}</h2>
      <p>
        {t("Outcome", "结果")} · {m.metric}　{t("Reference", "参照")} ·{" "}
        {m.labels[s.ref]}　{t("Unit", "单位")} · {m.unit}
      </p>
      {m.prediction && (
        <p>
          {t("Prediction", "预测")} · {m.prediction}
        </p>
      )}
      {m.counter && (
        <p>
          {t("Counterevidence", "反证")} · {m.counter}
        </p>
      )}
      <Stats
        data={{
          [t("Units", "单位数")]: r.count,
          [t(
            m.origin === "study" ? "Timeouts" : "Failed runs",
            m.origin === "study" ? "超时" : "失败运行",
          )]: m.failures,
          [t("Resampling seed", "重采样种子")]: s.seed,
          [t("Bootstrap draws", "自助重采样次数")]: s.draws,
        }}
      />
      {m.target && r.count !== m.target && (
        <p className="notice">
          {t(
            "Session count differs from the locked target.",
            "会话数与锁定的目标数不同。",
          )}{" "}
          {r.count} / {m.target}
        </p>
      )}
      <div
        className="paper-figure"
        role="img"
        aria-label={t(
          "Mean differences and bootstrap intervals",
          "均值差与自助法区间",
        )}
        dangerouslySetInnerHTML={{ __html: figure(r) }}
      />
      {tables(r).map(([name, rows], i) => (
        <div className="stack sm" key={name}>
          <h3>{names[i]}</h3>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {t(
                    "Candidate|Pairs|Missing|Mean Δ|95% CI|Holm p|p|Mean A|Mean B|Median Δ|SD|dz|Method|Flips",
                    "候选|配对数|缺失|平均差|95% 区间|Holm p|p|参照均值|候选均值|中位差|标准差|dz|方法|翻转次数",
                  )
                    .split("|")
                    .map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.label}>
                    {[
                      c.label,
                      c.n,
                      c.missing,
                      format(c.mean),
                      format(c.lo) + " … " + format(c.hi),
                      format(c.adjusted),
                      format(c.p),
                      format(c.referenceMean),
                      format(c.candidateMean),
                      format(c.median),
                      format(c.sd),
                      format(c.dz),
                      c.method,
                      c.permutations,
                    ].map((x, j) => (
                      <td key={j}>{x}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      <p>
        {t(
          "Each difference is candidate minus reference on complete pairs. The 95% percentile interval resamples whole units. The two-sided sign-flip test uses the absolute mean, enumerating every sign pattern through 15 pairs, then seeded Monte Carlo with a plus-one correction. Holm adjusts p-values across contrasts in each panel. dz divides the paired mean by its sample SD.",
          "按完整配对计算候选减参照。95% 百分位区间按单位重采样。双侧符号翻转检验使用绝对均值，最多 15 对枚举全部符号组合，更多配对采用有种子的蒙特卡洛加一校正。每张表内的多重比较用 Holm 法校正。dz 为配对差均值除以样本标准差。",
        )}
      </p>
      <p className="notice">
        {t(
          "Assumes independent units and exchangeable labels within pairs under the null. Sparse or constant differences can give unreliable intervals. Splitting this sample is an internal check only. A dash indicates insufficient data or an undefined statistic.",
          "假设各单位独立且零假设下配对标签可交换。样本很小或差值恒定时区间可能不可靠。样本拆分仅作内部检查。破折号表示数据不足或统计量未定义。",
        )}
      </p>
      <details className="panel report-detail">
        <summary>{t("Design and provenance", "设计与来源")}</summary>
        <p>{m.design}</p>
        <p>{m.provenance}</p>
        <p className="mono break-all">SHA-256 {r.digest}</p>
        {notes(r).map((n) => (
          <p key={n}>{n}</p>
        ))}
        <a
          href="https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.permutation_test.html"
          target="_blank"
          rel="noreferrer"
        >
          Permutation tests ↗
        </a>{" "}
        ·{" "}
        <a
          href="https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html"
          target="_blank"
          rel="noreferrer"
        >
          Bootstrap ↗
        </a>{" "}
        ·{" "}
        <a
          href="https://stat.ethz.ch/R-manual/R-devel/library/stats/html/p.adjust.html"
          target="_blank"
          rel="noreferrer"
        >
          Holm ↗
        </a>
      </details>
      <div className="row choices screen-only">
        {(
          [
            ["Markdown", "md", "text/markdown", markdown],
            ["LaTeX", "tex", "text/plain", latex],
            ["SVG", "svg", "image/svg+xml", figure],
            ["CSV", "csv", "text/csv", reportCSV],
            [
              "JSON",
              "json",
              "application/json",
              (x: Report) => JSON.stringify(x, null, 2),
            ],
          ] as const
        ).map(([name, extension, mime, convert]) => (
          <button
            key={name}
            className="btn"
            onClick={() =>
              download(
                "topos-" + r.digest.slice(0, 10) + "." + extension,
                convert(r),
                mime,
              )
            }
          >
            {name}
          </button>
        ))}
        <button className="btn" onClick={() => window.print()}>
          {t("Print / PDF", "打印 / PDF")}
        </button>
        <button
          className="btn"
          disabled={noted}
          onClick={() => {
            save(createEntry("Experiment result", m.name, markdown(r)));
            note(true);
          }}
        >
          {noted
            ? t("Saved in notebook", "已存入笔记本")
            : t("Copy to notebook", "复制到笔记本")}
        </button>
      </div>
    </div>
  );
}

export function Analysis() {
  const t = useT();
  const runs = useRecords<LearningRun>("runs"),
    plans = useRecords<Protocol>("plans"),
    sessions = useRecords<Session>("sessions");
  const batches = useLab((s) => s.batches).filter((b) => b.rows.length);
  const [source, choose] = useState("learning"),
    [selected, select] = useState(""),
    [metric, measure] = useState<(typeof measures)[number]>("success"),
    [held, subset] = useState(true),
    [raw, write] = useState(""),
    [ref, base] = useState(0),
    [draws, resample] = useState(2000),
    [seed, randomize] = useState(421);
  const [report, display] = useState<Report | null>(null),
    [status, msg] = useState("");
  const worker = useRef<Worker | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      const [origin, id] = location.hash.slice(1).split("/");
      if (id && ["arena", "study", "learning"].includes(origin)) {
        choose(origin);
        select(id);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );
  const options: [string, string][] =
    source === "learning"
      ? runs.map((r) => [
          r.id,
          r.config.family +
            " · " +
            r.rows.length +
            " · " +
            r.createdAt.slice(0, 19),
        ])
      : source === "arena"
        ? batches.map((b) => [
            b.id,
            (b.config.question || b.config.family) +
              " · " +
              b.rows.length +
              " · " +
              b.date.slice(0, 19),
          ])
        : source === "study"
          ? plans.map((p) => [p.id, p.title + " · " + p.digest.slice(0, 8)])
          : [];
  const id = selected
    ? options.find((x) => x[0] === selected)?.[0]
    : options[0]?.[0];
  let dataset: Dataset | undefined;
  if (source === "learning" && id)
    dataset = learnedData(
      runs.find((r) => r.id === id)!,
      metric,
    );
  if (source === "study" && id)
    dataset = sessionData(
      plans.find((p) => p.id === id)!,
      sessions,
    );
  if (source === "arena" && id)
    dataset = arenaData(
      batches.find((b) => b.id === id)!,
      metric === "reward" ? "success" : metric,
      held ? "held" : "all",
    );
  if (source === "file" && raw.trim()) {
    try {
      dataset = parsePairs(raw);
    } catch {}
  }
  const reference = dataset?.labels[ref] ? ref : 0;
  function calculate(data: Dataset) {
    const settings = { ref: reference, seed, draws };
    const job = new Worker(new URL("../workers/analysis.ts", import.meta.url));
    worker.current = job;
    msg("busy");
    display(null);
    job.onmessage = async ({
      data: response,
    }: {
      data: { result: Findings; error?: boolean };
    }) => {
      if (job !== worker.current) return;
      job.terminate();
      if (response.error) {
        msg("error");
        return;
      }
      try {
        // A row permutation or different resampling seed cannot create a separate CSV source.
        if (data.origin === "file") {
          const sorted = data.values.map((row) => JSON.stringify(row)).sort();
          data = {
            ...data,
            provenance:
              data.provenance +
              " / paired values SHA-256 " +
              (await fingerprint(sorted)),
          };
        }
        const digest = await fingerprint({
          version: analysisVersion,
          data,
          settings,
        });
        if (job !== worker.current) return;
        display({
          ...stamp(),
          ...snapshot(data, settings, response.result, digest),
        });
        msg("done");
      } catch {
        msg("error");
      }
    };
    job.onerror = () => {
      job.terminate();
      msg("error");
    };
    job.postMessage({ dataset: data, settings });
  }
  const busy = status === "busy";
  return (
    <Workspace
      controls={
        <>
          <h3>{t("Paired analysis", "配对分析")}</h3>
          <fieldset className="stack" disabled={busy}>
            <Pick
              label={t("Data source", "数据来源")}
              items={[
                ["learning", t("Policy evaluations", "策略评估")],
                ["arena", t("Arena batches", "竞技场批次")],
                ["study", t("Participant sessions", "参与者会话")],
                ["file", t("Paired CSV", "配对 CSV")],
              ]}
              value={source}
              set={(v) => {
                choose(v);
                base(0);
                select("");
                measure("success");
                display(null);
                msg("");
              }}
            />
            {source === "file" ? (
              <>
                <label className="field">
                  {t("Paired rows", "配对数据行")}
                  <textarea
                    value={raw}
                    maxLength={600000}
                    placeholder="unit,reference,candidate"
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
                <label className="field">
                  {t("Open local CSV", "打开本地 CSV")}
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        if (file.size > 600000) {
                          msg("large");
                          return;
                        }
                        write(await file.text());
                      }
                    }}
                  />
                </label>
                <p>
                  {t(
                    "Use the header unit,reference,candidate and one unique code plus two numbers per row. Blank or NA means missing. Up to 10,000 rows. Omit identifying data.",
                    "使用表头 unit,reference,candidate，每行一个唯一编号和两个数值。空值或 NA 表示缺失。上限 10000 行，请去除身份信息。",
                  )}
                </p>
                {raw && !dataset && (
                  <p role="alert">
                    {t(
                      "Check the header, unique codes and numeric fields.",
                      "请检查表头、唯一编号和数值字段。",
                    )}
                  </p>
                )}
              </>
            ) : selected && !id ? (
              <button className="btn" onClick={() => select("")}>
                {t(
                  "Requested record unavailable. Show other records",
                  "未找到所选记录，显示其他记录",
                )}
              </button>
            ) : id ? (
              <Pick
                label={t("Dataset", "数据集")}
                items={options}
                value={id}
                set={(v) => {
                  select(v);
                  base(0);
                }}
              />
            ) : (
              <Link
                href={
                  "/research/" +
                  (source === "learning"
                    ? "learning"
                    : source === "study"
                      ? "studies"
                      : "experiments")
                }
              >
                {t("Create data first", "请先生成数据")} →
              </Link>
            )}
            {source === "arena" && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={held}
                  onChange={(e) => subset(e.target.checked)}
                />
                {t("Held-out seeds only", "仅留出种子")}
              </label>
            )}
            {["arena", "learning"].includes(source) && (
              <Pick
                label={t("Analysis metric", "分析指标")}
                items={measures.filter(
                  (v) => source === "learning" || v !== "reward",
                )}
                value={metric}
                set={(v) => measure(v as typeof metric)}
              />
            )}
            {dataset && (
              <>
                <Pick
                  label={t("Reference group", "参照组")}
                  items={dataset.labels.map((s, i) => [String(i), s])}
                  value={String(reference)}
                  set={(v) => base(+v)}
                />
                <p>
                  {dataset.values.length} {t("units", "个单位")} ·{" "}
                  {dataset.metric}
                </p>
                {(!dataset.values.length || dataset.labels.length < 2) && (
                  <p>
                    {t(
                      "Choose a dataset with observations and at least two groups.",
                      "请选择包含观测和至少两组的数据。",
                    )}
                  </p>
                )}
              </>
            )}
            <Slider
              label={t("Resampling draws", "重采样次数")}
              min={500}
              max={5000}
              step={500}
              value={draws}
              set={resample}
            />
            <Slider
              label={t("Resampling seed", "重采样种子")}
              min={0}
              max={999}
              step={1}
              value={seed}
              set={randomize}
            />
            <button
              className="btn primary"
              disabled={!dataset?.values.length || dataset.labels.length < 2}
              onClick={() => dataset && calculate(dataset)}
            >
              {t("Run analysis", "运行分析")}
            </button>
          </fieldset>
          {busy && (
            <button
              className="btn"
              onClick={() => {
                worker.current?.terminate();
                worker.current = null;
                msg("");
              }}
            >
              {t("Cancel", "取消")}
            </button>
          )}
          {status === "large" && (
            <p role="alert">{t("File exceeds 600 KB", "文件超过 600 KB")}</p>
          )}
        </>
      }
    >
      {!report && (
        <>
          <h2>{t("How large is the difference?", "差异有多大？")}</h2>
          <p>
            {t(
              "Compare matched seeds, study sessions or a local table. Choose one reference. All other groups are compared with it in the same analysis. Unsolved trials remain in success and work comparisons. Missing costs and qualities are counted separately.",
              "比较匹配种子、参与者会话或本地表格。选择参照组后，同时与其他组进行比较。成功率和工作量保留未解决试验，单独统计缺失的成本与质量。",
            )}
          </p>
          <div className="row">
            <Link href="/research/learning">
              {t("Train an agent", "训练智能体")} →
            </Link>
            <Link href="/research/studies">
              {t("Design a study", "设计研究")} →
            </Link>
          </div>
        </>
      )}
      {busy && (
        <output>
          {t("Resampling paired observations…", "正在重采样配对观测…")}
        </output>
      )}
      {status === "error" && (
        <p role="alert">
          {t(
            "Could not complete the analysis or save the report.",
            "无法完成分析或保存报告。",
          )}
        </p>
      )}
      {report && (
        <>
          <div className="row screen-only">
            <button
              className="btn primary"
              disabled={status === "saved"}
              onClick={async () => {
                try {
                  await put("reports", report);
                  msg("saved");
                } catch {
                  msg("error");
                }
              }}
            >
              {status === "saved"
                ? t("Report archived", "报告已存档")
                : t("Archive report", "存档报告")}
            </button>
            <Link href="/research/reports">{t("Reports", "报告")} →</Link>
          </div>
          <p className="caption screen-only">
            {t(
              "Changing inputs configures the next analysis. Archived reports contain aggregate results and design information. They persist separately from source records.",
              "修改输入会配置下一次分析。已存档的报告包含汇总结果和设计信息，与原始记录分开保存。",
            )}
          </p>
          <FindingsView r={report} key={report.id} />
        </>
      )}
    </Workspace>
  );
}

export function Reports() {
  const t = useT(),
    rows = useRecords<Report>("reports");
  const [id, choose] = useState(""),
    [second, compare] = useState(""),
    [check, confirm] = useState(false),
    [error, warn] = useState(false);
  const r = rows.find((v) => v.id === id) ?? rows[0];
  if (!r)
    return (
      <div className="stack">
        <p>
          {t(
            "Archive an analysis to inspect it here, compare a second dataset and export a manuscript table.",
            "存档分析后可在此查看、比较第二组数据并导出论文表格。",
          )}
        </p>
        <Link href="/research/analysis">
          {t("Open analysis", "打开分析")} →
        </Link>
      </div>
    );
  const label = (v: Report): [string, string] => [
    v.id,
    v.metadata.name +
      " · " +
      v.metadata.metric +
      " · " +
      v.createdAt.slice(0, 19),
  ];
  const compatible = rows.filter((v) => comparable(r, v));
  const replication = compatible.find((x) => x.id === second);
  return (
    <div className="stack">
      <div className="screen-only stack">
        <Pick
          label={t("Archived analysis", "存档分析")}
          value={r.id}
          items={rows.map(label)}
          set={(v) => {
            choose(v);
            compare("");
            confirm(false);
          }}
        />
        <div className="row">
          <Link href="/research/analysis">{t("New analysis", "新分析")} →</Link>
          <button
            className="btn"
            onClick={async () => {
              if (!check) {
                confirm(true);
                return;
              }
              try {
                await removeRecord("reports", r.id);
                confirm(false);
              } catch {
                warn(true);
              }
            }}
          >
            {check
              ? t("Confirm deletion", "确认删除")
              : t("Delete report", "删除报告")}
          </button>
        </div>
        {error && (
          <p role="alert">{t("Could not remove report", "无法删除报告")}</p>
        )}
        <h3>{t("Compare a replication", "比较重复研究")}</h3>
        <p className="caption">
          {t(
            "Choose another archived source using the same outcome, reference and contrast. Overlapping simulation seed ranges and duplicate sources are excluded. Verify protocol comparability and independence yourself.",
            "选择使用相同指标、参照和对比的另一份存档。已排除种子范围重叠的模拟和重复来源。请自行检查方案的可比性和单位的独立性。",
          )}
        </p>
        <Pick
          label={t("Second report", "第二份报告")}
          items={[
            ["", t("Choose a separate dataset", "选择独立数据集")],
            ...compatible.map(label),
          ]}
          value={replication?.id ?? ""}
          set={compare}
        />
        {replication && (
          <div className="panel stack">
            {r.results.full.map((a) => {
              const b = replication.results.full.find(
                (x) => x.label === a.label,
              );
              if (!b) return null;
              return (
                <p key={a.label}>
                  {a.label} · Δ {format(a.mean)} / {format(b.mean)} ·{" "}
                  {a.mean && b.mean
                    ? Math.sign(a.mean) === Math.sign(b.mean)
                      ? t("Same direction", "同向")
                      : t("Opposite directions", "反向")
                    : t("No direction to compare", "无可比方向")}
                </p>
              );
            })}
            <button
              className="btn"
              onClick={() =>
                download(
                  "replication.json",
                  JSON.stringify({ original: r, replication }, null, 2),
                  "application/json",
                )
              }
            >
              {t("Export comparison", "导出比较")}
            </button>
          </div>
        )}
      </div>
      <FindingsView r={r} key={r.id} />
    </div>
  );
}
