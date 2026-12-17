"use client";
import { useState } from "react";
import Link from "next/link";
import Markdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { Download, Plus, Save } from "lucide-react";
import { registry, statuses } from "@/data/hypotheses";
import { sources } from "@/data/library";
import { edge, ring } from "@/lib/graph";
import { type Entry, useLab, useT, download } from "@/stores/useLab";
import { Network, Pick } from "./ui";
const kinds = [
  "Observation",
  "Research idea",
  "Mathematical derivation",
  "Hypothesis",
  "Counterargument",
  "Experiment result",
  "Literature note",
  "Open question",
  "Failed idea",
];
const fields = [
  "Theoretical motivation",
  "Assumptions",
  "Operational definitions",
  "Predicted observations",
  "Competing explanations",
  "Supporting evidence",
  "Contradictory evidence",
];
const relations = [
  "Supports",
  "Contradicts",
  "Extends",
  "Questions",
  "Derives from",
];
function connections(e: Entry) {
  return [
    ...(e.links ?? []),
    ...(e.target
      ? [{ target: e.target, relation: e.relation ?? relations[0] }]
      : []),
  ];
}
function blank(h: boolean): Entry {
  return {
    id: "",
    title: "",
    body: "",
    date: "",
    kind: h ? "Registry" : "Observation",
    status: h ? "Proposed" : undefined,
    history: [],
  };
}
export function Records({ hypotheses: h = false }: { hypotheses?: boolean }) {
  const t = useT(),
    { zh, entries, save, batches } = useLab(),
    [query, search] = useState(""),
    [draft, edit] = useState(() => blank(h)),
    [saved, mark] = useState(false),
    [preview, view] = useState(false),
    [positions, move] = useState<Record<string, { x: number; y: number }>>({});
  const hs = registry(entries, zh),
    notes = entries.filter((e) => e.kind !== "Registry"),
    rows = h ? hs : notes;
  const list = rows.filter((e) =>
    [e.title, e.kind, e.tags, e.body, e.falsify]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const runs = batches.flatMap((b) => b.rows);
  const linked = draft.id
    ? runs.filter(
        (r) =>
          r.hypothesisId === draft.id ||
          r.id === draft.experiment ||
          draft.evidence?.[r.id],
      )
    : runs.filter((r) => r.id === draft.experiment);
  const patch = (e: Partial<Entry>) => {
    edit({ ...draft, ...e });
    mark(false);
  };
  const load = (e: Entry) => {
    edit(e);
    mark(false);
    view(false);
  };
  const statusNames = zh
    ? "提出|已操作化|调查中|证据混合|暂时支持|不支持|已修订|已拒绝".split("|")
    : statuses;
  const names = zh
    ? "观察|研究想法|数学推导|假说|反驳|实验结果|文献笔记|开放问题|失败想法".split(
        "|",
      )
    : kinds;
  const fieldNames = zh
    ? "理论动机|假设|操作定义|预测观察|竞争解释|支持证据|反对证据".split("|")
    : fields;
  const relNames = zh ? "支持|反驳|扩展|质疑|源自".split("|") : relations;
  const none: [string, string] = ["", t("None", "无")];
  const nodeList = ring(notes.length).map((v, i) => ({
    ...v,
    ...positions[notes[i].id],
    label: notes[i].title.slice(0, 14),
  }));
  const links = notes.flatMap((e, i) => {
    return connections(e).flatMap((link) => {
      const j = notes.findIndex((x) => x.id === link.target);
      return j < 0
        ? []
        : [
            edge(
              i,
              j,
              1,
              relNames[relations.indexOf(link.relation)] ?? link.relation,
            ),
          ];
    });
  });
  function store() {
    const id = draft.id || crypto.randomUUID();
    save({
      ...draft,
      id,
      links: connections(draft),
      target: undefined,
      relation: undefined,
    });
    load(useLab.getState().entries.find((x) => x.id === id)!);
    mark(true);
  }
  function exportMarkdown() {
    const content = rows
      .map((e) =>
        [
          "# " + e.title,
          e.kind + " · " + e.date,
          e.question,
          e.status,
          e.body,
          e.tags,
          "## " + t("What would prove me wrong?", "什么能证伪我的想法？"),
          e.falsify,
          ...Object.entries(e.extra ?? {}).map(
            ([k, v]) => "### " + k + "\n\n" + v,
          ),
          e.hypothesis,
          e.experiment,
          e.source,
          ...connections(e).map(
            (l) =>
              l.relation +
              " → " +
              (notes.find((n) => n.id === l.target)?.title ?? l.target),
          ),
          ...Object.entries(e.evidence ?? {}).map(
            ([id, state]) => id + " · " + state,
          ),
        ]
          .filter(Boolean)
          .join("\n\n"),
      )
      .join("\n\n---\n\n");
    download(h ? "hypotheses.md" : "notebook.md", content, "text/markdown");
  }
  return (
    <section className="workspace">
      <div className="stack">
        <div className="row spread">
          <h3>
            {draft.id
              ? t("Edit record", "编辑记录")
              : h
                ? t("Register a hypothesis", "登记假说")
                : t("New entry", "新建笔记")}
          </h3>
          {draft.createdAt && (
            <span className="caption">
              {t("Created", "创建")} ·{" "}
              {new Date(draft.createdAt).toLocaleString()}
            </span>
          )}
          {draft.date && (
            <small className="mono">
              {new Date(draft.date).toLocaleString()}
            </small>
          )}
        </div>
        <div className="grid2">
          <label className="field">
            {t("Title", "标题")}
            <input
              value={draft.title}
              onChange={(e) => patch({ title: e.target.value })}
            />
          </label>
          {h ? (
            <Pick
              label={t("Status", "状态")}
              items={statuses.map((v, i) => [v, statusNames[i]])}
              value={draft.status ?? statuses[0]}
              set={(status) => patch({ status })}
            />
          ) : (
            <Pick
              label={t("Entry type", "笔记类型")}
              items={kinds.map((v, i) => [v, names[i]])}
              value={draft.kind}
              set={(kind) => patch({ kind })}
            />
          )}
        </div>
        {h && (
          <label className="field">
            {t("Research question", "研究问题")}
            <input
              value={draft.question ?? ""}
              onChange={(e) => patch({ question: e.target.value })}
            />
          </label>
        )}
        <div className="row spread">
          <label htmlFor="body">
            {h ? t("Formal hypothesis", "正式假说") : t("Notes", "笔记")} ·
            Markdown + KaTeX
          </label>
          <button className="accent" onClick={() => view(!preview)}>
            {preview ? t("Edit", "编辑") : t("Preview", "预览")}
          </button>
        </div>
        {preview ? (
          <div className="panel markdown">
            <Markdown
              remarkPlugins={[remarkMath]}
              rehypePlugins={[rehypeKatex]}
              skipHtml
              disallowedElements={["img"]}
            >
              {draft.body}
            </Markdown>
          </div>
        ) : (
          <textarea
            id="body"
            rows={h ? 5 : 9}
            value={draft.body}
            onChange={(e) => patch({ body: e.target.value })}
            placeholder={t(
              "Describe a prediction or observation. Use $...$ for equations.",
              "描述预测或观察。使用 $...$ 输入公式。",
            )}
          />
        )}
        <label className="field">
          {t("What would prove me wrong?", "什么能证伪我的想法？")}
          {h ? " *" : ""}
          <textarea
            placeholder={t(
              "Specify an observable counterexample.",
              "给出可观察的反例。",
            )}
            value={draft.falsify ?? ""}
            onChange={(e) => patch({ falsify: e.target.value })}
          />
        </label>
        {h ? (
          <details className="panel">
            <summary>
              {t("Definitions, predictions and evidence", "定义、预测与证据")}
            </summary>
            <div className="stack">
              {fields.map((k, i) => (
                <label className="field" key={k}>
                  {fieldNames[i]}
                  <textarea
                    value={draft.extra?.[k] ?? ""}
                    onChange={(e) =>
                      patch({ extra: { ...draft.extra, [k]: e.target.value } })
                    }
                  />
                </label>
              ))}
            </div>
          </details>
        ) : (
          <label className="field">
            {t("Tags", "标签")}
            <input
              value={draft.tags ?? ""}
              onChange={(e) => patch({ tags: e.target.value })}
            />
          </label>
        )}
        <div className="grid2">
          <Pick
            label={t("Related literature", "相关文献")}
            items={[
              none,
              ...sources.map(([title, , , url]): [string, string] => [
                url,
                title,
              ]),
            ]}
            value={draft.source ?? ""}
            set={(source) => patch({ source })}
          />
          <Pick
            label={t("Linked experiment", "关联实验")}
            items={[
              none,
              ...runs.map((r): [string, string] => [
                r.id,
                r.independentVariables.agent +
                  " · " +
                  r.seed +
                  " · " +
                  r.createdAt.slice(0, 19),
              ]),
            ]}
            value={draft.experiment ?? ""}
            set={(experiment) => patch({ experiment })}
          />
          {!h && (
            <>
              <Pick
                label={t("Linked hypothesis", "关联假说")}
                items={[
                  none,
                  ...hs.map((x): [string, string] => [x.id, x.title]),
                ]}
                value={draft.hypothesis ?? ""}
                set={(hypothesis) => patch({ hypothesis })}
              />
              <Pick
                label={t("Related entry", "关联笔记")}
                items={[
                  none,
                  ...notes
                    .filter(
                      (e) =>
                        e.id !== draft.id &&
                        !draft.links?.some((l) => l.target === e.id),
                    )
                    .map((x): [string, string] => [x.id, x.title]),
                ]}
                value={draft.target ?? ""}
                set={(target) =>
                  patch({ target, relation: draft.relation ?? relations[0] })
                }
              />
              {draft.target && (
                <>
                  <Pick
                    label={t("Relationship", "关系")}
                    items={relations.map((v, i) => [v, relNames[i]])}
                    value={draft.relation || relations[0]}
                    set={(relation) => patch({ relation })}
                  />
                  <button
                    className="btn"
                    onClick={() =>
                      patch({
                        links: connections(draft),
                        target: "",
                        relation: undefined,
                      })
                    }
                  >
                    {t("Add another link", "再添加一条关系")}
                  </button>
                </>
              )}
            </>
          )}
        </div>
        {!h &&
          draft.links?.map((link, i) => (
            <div key={link.target} className="row spread">
              <span>
                {relNames[relations.indexOf(link.relation)]} →{" "}
                {notes.find((n) => n.id === link.target)?.title}
              </span>
              <button
                onClick={() =>
                  patch({ links: draft.links?.filter((_, j) => j !== i) })
                }
              >
                {t("Remove link", "删除关系")}
              </button>
            </div>
          ))}
        {h && (
          <p>
            {t(
              "Runs linked from the experiment builder",
              "来自实验构建器的关联运行",
            )}{" "}
            · {linked.length}{" "}
            <Link href="/research/experiments">
              {t("Open experiments", "打开实验")} ↗
            </Link>
          </p>
        )}
        {h && linked.length > 0 && (
          <details className="panel">
            <summary>{t("Inspect linked outcomes", "查看关联结果")}</summary>
            <div className="scroll">
              <table>
                <tbody>
                  {linked.map((r) => (
                    <tr key={r.id}>
                      <td>{r.seed}</td>
                      <td>{r.independentVariables.agent}</td>
                      <td>{r.status}</td>
                      <td>{r.metrics.operations} ops</td>
                      <td>
                        <select
                          aria-label={
                            t("Evidence for", "证据归类") + " " + r.id
                          }
                          value={draft.evidence?.[r.id] ?? ""}
                          onChange={(e) =>
                            patch({
                              evidence: {
                                ...draft.evidence,
                                [r.id]: e.target.value,
                              },
                            })
                          }
                        >
                          {["", "support", "against", "mixed"].map((k, j) => (
                            <option key={k} value={k}>
                              {
                                t(
                                  "Unclassified|Supporting|Contradictory|Inconclusive",
                                  "未分类|支持|反对|不确定",
                                ).split("|")[j]
                              }
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
        <div className="row">
          <button
            className="btn primary"
            disabled={
              !draft.title.trim() ||
              !draft.body.trim() ||
              (h && !draft.falsify?.trim())
            }
            onClick={store}
          >
            <Save size={15} />
            {h ? t("Save hypothesis", "保存假说") : t("Save entry", "保存笔记")}
          </button>
          {saved && <output>{t("Saved locally", "已保存至本地")}</output>}
        </div>
        <details className="panel">
          <summary>
            {t("Revision history", "修订历史")} · {draft.history.length}
          </summary>
          {draft.history.map((v, i) => (
            <div className="stack panel" key={i}>
              <p>
                {v.date} · {v.title}
              </p>
              <p>{v.body}</p>
              <p>{v.falsify}</p>
              {v.status && <p>{v.status}</p>}
              {v.extra &&
                Object.entries(v.extra).map(
                  ([k, s]) =>
                    s && (
                      <p key={k}>
                        {fieldNames[fields.indexOf(k)]} · {s}
                      </p>
                    ),
                )}
              <button onClick={() => patch({ ...v, history: draft.history })}>
                {t("Restore as draft", "恢复到草稿")}
              </button>
            </div>
          ))}
        </details>
        {!h && notes.length > 0 && (
          <>
            <h2>{t("Idea graph", "想法网络")}</h2>
            <p>
              {t(
                "Choose a node to open the entry. Each line carries the relationship recorded by its author.",
                "选择节点打开笔记。每条连线对应作者记录的关系。",
              )}
            </p>
            <Network
              directed
              g={{ nodes: nodeList, edges: links }}
              move={(i, x, y) =>
                move({ ...positions, [notes[i].id]: { x, y } })
              }
              pick={(i) => load(notes[i])}
              selected={notes.flatMap((e, i) => (e.id === draft.id ? [i] : []))}
            />
          </>
        )}
      </div>
      <aside className="panel stack list">
        <div className="row spread">
          <h3>
            {h ? t("Hypotheses", "假说") : t("Entries", "笔记")} · {rows.length}
          </h3>
          <button onClick={() => load(blank(h))}>
            <Plus size={15} />
            {t("New", "新建")}
          </button>
        </div>
        <input
          aria-label="Search"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder={t("Search records", "搜索记录")}
        />
        <div className="records stack sm">
          {list.map((e) => (
            <button
              key={e.id}
              aria-pressed={draft.id === e.id}
              onClick={() => load(e)}
            >
              <small>
                {h
                  ? (e.id.length < 5 ? e.id + " · " : "") +
                    statusNames[statuses.indexOf(e.status!)]
                  : names[kinds.indexOf(e.kind)]}
              </small>
              {e.title}
            </button>
          ))}
        </div>
        {rows.length > 0 && (
          <div className="row choices">
            <button className="btn" onClick={exportMarkdown}>
              <Download size={14} />
              Markdown
            </button>
            <button
              className="btn"
              onClick={() =>
                download(
                  h ? "hypotheses.json" : "notebook.json",
                  JSON.stringify(rows, null, 2),
                  "application/json",
                )
              }
            >
              JSON
            </button>
          </div>
        )}
        <p>
          {t(
            "Records stay in this browser. Export a copy before clearing site data.",
            "记录保存在此浏览器中。清除网站数据前请导出副本。",
          )}
        </p>
      </aside>
    </section>
  );
}
