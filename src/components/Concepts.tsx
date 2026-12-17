"use client";
import { useMemo, useState } from "react";
import { Network, Pick, Slider, Stats, Tabs, Workspace, Plot } from "./ui";
import {
  components,
  percolate,
  range,
  edge,
  ring,
  type Graph,
} from "@/lib/graph";
import { classify } from "@/lib/models";
import { useT, useLab, createEntry, download } from "@/stores/useLab";
import {
  directTruth,
  falseClaims,
  evaluateClaims,
  sweep,
  correspondence,
  transferQueries,
  recallQueries,
} from "@/lib/concepts";
import { Editor } from "./GraphLab";
function Percolation() {
  const t = useT(),
    [p, change] = useState(0.06),
    [n, size] = useState(64),
    [seed, reseed] = useState(42),
    [noise, level] = useState(0),
    [model, choose] = useState("er");
  const lattice = model === "grid",
    g = percolate(n, p, seed, lattice, noise),
    c = components(g);
  const [all, show] = useState(false);
  const data = useMemo(
    () => sweep(n, seed, lattice, noise),
    [n, seed, lattice, noise],
  );
  return (
    <Workspace
      controls={
        <>
          <Pick
            label={t("Network", "网络")}
            items={[
              ["er", "Erdős–Rényi"],
              ["grid", t("Square lattice", "方格")],
            ]}
            value={model}
            set={(v) => {
              choose(v);
              change(v === "grid" ? 0.48 : 0.06);
            }}
          />
          <Slider
            label={t("Vertices", "顶点")}
            value={n}
            min={16}
            max={144}
            step={1}
            set={size}
          />
          <Slider
            label={t("Edge probability", "连边概率") + " p"}
            value={p}
            step={0.002}
            set={change}
          />
          <Slider
            label={t("Noise", "噪声")}
            value={noise}
            max={0.3}
            set={level}
          />
          <Slider
            label={t("Seed", "种子")}
            value={seed}
            max={999}
            step={1}
            set={reseed}
          />
          <p>
            {t(
              "Noise replaces a fraction of edge decisions with fair coin flips. Compare runs at fixed seed to isolate changes in p.",
              "噪声用公平抛硬币替代部分连边决策。固定种子以隔离概率变化的影响。",
            )}
          </p>
        </>
      }
    >
      <Network g={g} colors={c.colors} />
      <Stats
        data={{
          [t("Components", "连通分量")]: c.count,
          [t("Largest", "最大分量")]: c.largest,
          [t("Isolates", "孤立点")]: c.isolated,
          "S(p)": (c.largest / n).toFixed(3),
        }}
      />
      <h3>{t("Connectivity sweep", "连通性扫描")}</h3>
      <Plot
        rows={data}
        series={
          all ? [...range(6).map((j) => String(seed + j)), "μ"] : ["S", "μ"]
        }
      />
      <div className="row spread">
        <label className="check">
          <input
            type="checkbox"
            checked={all}
            onChange={(e) => show(e.target.checked)}
          />
          {t("Show all six seeds", "显示全部六个种子")}
        </label>
        <button
          onClick={() =>
            download(
              "sweep.json",
              JSON.stringify({ model, n, seed, noise, data }, null, 2),
              "application/json",
            )
          }
        >
          {t("Export sweep", "导出扫描结果")} ↓
        </button>
      </div>
      <p>
        {t(
          "S = largest component / N for the selected seed. μ averages six consecutive seeds. The horizontal axis shows p. This finite-size transition alone says nothing about human understanding.",
          "S 为给定种子下最大分量大小除以 N，μ 为六个连续种子的均值。横轴为 p。有限规模的转变不能说明人类的理解能力。",
        )}
      </p>
    </Workspace>
  );
}
function Construction() {
  const t = useT(),
    [domain, choose] = useState("0"),
    [sel, pick] = useState<number[]>([]),
    [g, set] = useState<Graph>({ nodes: ring(10), edges: [] }),
    [relation, type] = useState("0"),
    [drafts, remember] = useState<Record<string, Graph>>({}),
    [saved, mark] = useState(false),
    save = useLab((s) => s.save);
  const domains = t(
    "Linear algebra|Bayesian inference|Machine learning|Economics|Computer networks|Cognitive psychology",
    "线性代数|贝叶斯推断|机器学习|经济学|计算机网络|认知心理学",
  ).split("|");
  const labels = [
    t(
      "Vector|Basis|Matrix|Linear transformation|Eigenvector|Eigenvalue|Projection|Rank|Null space|SVD",
      "向量|基|矩阵|线性变换|特征向量|特征值|投影|秩|零空间|奇异值分解",
    ),
    t(
      "Prior|Likelihood|Evidence|Posterior|Data|Hypothesis",
      "先验|似然|证据|后验|数据|假说",
    ),
    t(
      "Features|Model|Loss|Gradient|Training|Test",
      "特征|模型|损失|梯度|训练|测试",
    ),
    t(
      "Supply|Demand|Price|Cost|Output|Utility",
      "供给|需求|价格|成本|产量|效用",
    ),
    t(
      "Router|Packet|Address|Protocol|Latency|Path",
      "路由器|数据包|地址|协议|延迟|路径",
    ),
    t(
      "Attention|Recall|Perception|Memory|Cue|Learning",
      "注意|回忆|知觉|记忆|线索|学习",
    ),
  ].map((x) => x.split("|"));
  const relations = t(
    "Prerequisite|Equivalent under assumptions|Part of|Causes|Depends on|Analogous to|Contradicts",
    "前提|假设下等价|属于|导致|依赖|类似于|矛盾",
  ).split("|");
  const options = (xs: string[]) =>
    xs.map((x, i): [string, string] => [String(i), x]);
  const names = labels[+domain];
  return (
    <Workspace
      controls={
        <>
          <Pick
            label={t("Domain", "领域")}
            items={options(domains)}
            value={domain}
            set={(s) => {
              remember({ ...drafts, [domain]: g });
              choose(s);
              pick([]);
              mark(false);
              set(drafts[s] ?? { nodes: ring(labels[+s].length), edges: [] });
            }}
          />
          <Pick
            label={t("Relationship", "关系")}
            items={options(relations)}
            value={relation}
            set={type}
          />
          <p>
            {t(
              "Choose source, then target. These links are your claims.",
              "先选源，再选目标。这些关系由你提出。",
            )}
          </p>
          <output>{sel.map((i) => names[i]).join(" → ")}</output>
          <button
            className="btn primary"
            disabled={
              sel.length !== 2 ||
              g.edges.some(
                (e) => e.a === sel[0] && e.b === sel[1] && e.type === relation,
              )
            }
            onClick={() => {
              mark(false);
              set({
                ...g,
                edges: [...g.edges, edge(sel[0], sel[1], 1, relation)],
              });
              pick([]);
            }}
          >
            {t("Add relationship", "添加关系")}
          </button>
          <button
            className="btn"
            disabled={!g.edges.length}
            onClick={() => {
              save(
                createEntry(
                  "Observation",
                  domains[+domain],
                  g.edges
                    .map(
                      (e) =>
                        "- " +
                        names[e.a] +
                        " → " +
                        relations[+e.type!] +
                        " → " +
                        names[e.b],
                    )
                    .join("\n"),
                ),
              );
              mark(true);
            }}
          >
            {saved
              ? t("Saved", "已保存")
              : t("Save claims to notebook", "将关系存为笔记")}
          </button>
        </>
      }
    >
      <Network
        directed
        g={{
          nodes: g.nodes.map((v) => ({ ...v, label: names[v.id] })),
          edges: g.edges.map((e) => ({ ...e, type: relations[+e.type!] })),
        }}
        selected={sel}
        pick={(id) =>
          pick(
            sel.includes(id)
              ? sel.filter((v) => v !== id)
              : [...sel.slice(-1), id],
          )
        }
        move={(id, x, y) =>
          set({
            ...g,
            nodes: g.nodes.map((v) => (v.id === id ? { ...v, x, y } : v)),
          })
        }
      />
      {g.edges.map((e, i) => (
        <div key={i} className="row spread">
          <span>
            {names[e.a]} → {relations[+e.type!]} → {names[e.b]}
          </span>
          <button
            onClick={() => {
              mark(false);
              set({ ...g, edges: g.edges.filter((v) => v !== e) });
            }}
          >
            {t("Remove", "移除")}
          </button>
        </div>
      ))}
    </Workspace>
  );
}
function Coherence() {
  const t = useT(),
    [extra, set] = useState(4),
    [answers, answer] = useState<Record<number, boolean>>({});
  const names = t(
    "Square|Rectangle|Rhombus|Triangle|Polygon",
    "正方形|矩形|菱形|三角形|多边形",
  ).split("|");
  const valid = directTruth,
    wrong = falseClaims;
  return (
    <div className="stack">
      <p>
        {t(
          "Each directed claim means “every A is a B” in Euclidean geometry. Use the numbered lists to read direction.",
          "有向关系表示在欧几里得几何中，每一个 A 都是 B。通过下方编号读取方向。",
        )}
      </p>
      <Slider
        label={t("False claims added to B", "向 B 加入的错误关系")}
        min={1}
        max={wrong.length}
        step={1}
        value={extra}
        set={set}
      />
      <div className="grid2">
        {[valid, [...valid, ...wrong.slice(0, extra)]].map((list, i) => (
          <div className="stack" key={i}>
            <span className="mono">{i ? "B" : "A"}</span>
            <Network
              directed
              g={{
                nodes: ring(5).map((v, j) => ({ ...v, label: names[j] })),
                edges: list.map(([a, b]) => edge(a, b)),
              }}
            />
            <p>{list.map(([a, b]) => a + 1 + " → " + (b + 1)).join(" · ")}</p>
            <Stats
              data={{
                [t("Directed density", "有向密度")]: list.length / 20,
                [t("Link retrieval", "关系检索")]:
                  evaluateClaims(list).retrieval + "/" + recallQueries.length,
                [t("Transfer via paths", "路径迁移")]:
                  evaluateClaims(list).transfer + "/" + transferQueries.length,
                [t("Valid ratio", "有效比例")]: (
                  valid.length / list.length
                ).toFixed(2),
              }}
            />
          </div>
        ))}
      </div>
      <p>
        {t(
          "These ratios score a graph lookup rule. Retrieval checks for a direct claim. Transfer follows chains. Your own responses are recorded separately below.",
          "这些比例评估图检索规则。检索检查直接关系，迁移检查有向路径。下方单独评估你的回答。",
        )}
      </p>
      <details>
        <summary>{t("Inspect the answer key", "查看答案表")}</summary>
        {[recallQueries, transferQueries].map((xs, k) => (
          <div className="panel" key={k}>
            {xs.map(([a, b, actual]) => (
              <p key={a + "-" + b}>
                {names[a]} → {names[b]}? {actual ? "✓" : "×"} · A / B{" "}
                {[valid, [...valid, ...wrong.slice(0, extra)]]
                  .map((list) =>
                    evaluateClaims(list)[k ? "derived" : "direct"][a][b]
                      ? "✓"
                      : "×",
                  )
                  .join(" / ")}
              </p>
            ))}
          </div>
        ))}
      </details>
      {extra > 5 && <em>{t("Coherence is not truth.", "连贯不等于真理。")}</em>}
      {[
        t(
          "Retrieval · Is every square a rhombus?",
          "检索 · 每个正方形都是菱形吗？",
        ),
        t(
          "Transfer · Must a rectangle with unequal adjacent sides be a square?",
          "迁移 · 邻边不相等的矩形一定是正方形吗？",
        ),
      ].map((s, i) => (
        <div className="row" key={s}>
          {s}
          {[true, false].map((v) => (
            <button
              className="btn"
              key={String(v)}
              onClick={() => answer({ ...answers, [i]: v === (i === 0) })}
            >
              {v ? t("Yes", "是") : t("No", "否")}
            </button>
          ))}
          <output>
            {i in answers ? (answers[i] ? "1 / 1" : "0 / 1") : "—"}
          </output>
        </div>
      ))}
    </div>
  );
}
export function Understanding() {
  const t = useT(),
    [i, set] = useState(0);
  return (
    <>
      <Tabs
        items={t(
          "Percolation|Concept construction|Coherence vs. connectivity",
          "渗流|概念构建|连贯性与连通性",
        ).split("|")}
        value={i}
        onChange={set}
      />
      <div hidden={i !== 1}>
        <Construction />
      </div>
      {[<Percolation key={0} />, null, <Coherence key={2} />][i]}
    </>
  );
}
function Generalize() {
  const t = useT(),
    [seed, reseed] = useState(43),
    [noise, level] = useState(0.05),
    [keep, select] = useState([0, 1]);
  return (
    <Workspace
      controls={
        <>
          <Slider
            label={t("Label noise", "标签噪声")}
            value={noise}
            max={0.5}
            set={level}
          />
          <Slider
            label={t("Seed", "种子")}
            value={seed}
            max={999}
            step={1}
            set={reseed}
          />
          {range(10).map((i) => (
            <label key={i} className="check">
              <input
                type="checkbox"
                checked={keep.includes(i)}
                disabled={keep.length === 1 && keep[0] === i}
                onChange={() =>
                  select(
                    keep.includes(i)
                      ? keep.filter((v) => v !== i)
                      : [...keep, i],
                  )
                }
              />
              x{i + 1} ·{" "}
              {i < 2
                ? t("Relevant", "相关")
                : i === 2
                  ? t("Copy of x1", "复制 x1")
                  : t("Distractor", "干扰")}
            </label>
          ))}
        </>
      }
    >
      <p>
        {t(
          "The class is x1 + x2 > 1 before random label flips. A nearest-neighbor model uses 80 training and 80 unseen examples. Training scores exclude the query itself. Cost counts feature comparisons on the test set. Try removing x2.",
          "翻转标签前的类别由 x1 + x2 > 1 决定。最近邻模型使用 80 个训练样本与 80 个留出样本。训练评分排除自身，成本统计测试集特征比较次数。尝试移除 x2。",
        )}
      </p>
      {[range(10), keep].map((xs, i) => {
        const r = classify(seed, noise, xs);
        return (
          <div key={i} className="stack">
            <h3>
              {i
                ? t("Compressed", "压缩")
                : t("Full representation", "完整表征")}
            </h3>
            <Stats
              data={{
                [t("Features", "特征")]: xs.length + " / 10",
                [t("Compression", "压缩倍数")]:
                  (10 / xs.length).toFixed(2) + "×",
                [t("Training", "训练")]: r.training,
                [t("Test", "测试")]: r.test,
                [t("Relevant inputs lost", "丢失的相关输入")]: r.lost,
                [t("Comparisons", "比较")]: r.cost,
              }}
            />
          </div>
        );
      })}
    </Workspace>
  );
}
function Analogy() {
  const t = useT(),
    [domain, set] = useState("1"),
    [answers, change] = useState(["", "", ""]),
    [links, link] = useState(["", ""]);
  const systems = t(
    "Water|Circuit|Transport|Finance|Information",
    "水流|电路|交通|金融|信息",
  ).split("|");
  const roles = [
    t("Reservoir|Pipe|Drain", "水库|水管|排水口"),
    t("Supply|Wire|Load", "电源|导线|负载"),
    t("Origin|Road|Destination", "起点|道路|目的地"),
    t("Payer|Transfer|Recipient", "付款人|转账|收款人"),
    t("Sender|Channel|Receiver", "发送者|信道|接收者"),
  ].map((s) => s.split("|"));
  return (
    <div className="stack">
      <Pick
        label={t("Map water flow to", "将水流映射到")}
        items={systems.slice(1).map((s, i) => [String(i + 1), s])}
        value={domain}
        set={(v) => {
          set(v);
          change(["", "", ""]);
          link(["", ""]);
        }}
      />
      <p>
        {t(
          "Assume a single directed transfer with a source, conduit and sink. Ignore return paths, feedback, storage, losses and copying. Only roles and their order are being compared.",
          "假定单次有向传输存在源头、通道、终点。忽略回路、反馈、存储、损失和复制。仅比较角色及顺序。",
        )}
      </p>
      <div className="grid3">
        <p className="notice md:col-span-3">
          {
            [
              "",
              t(
                "Compare a single circuit branch under steady flow. The supply maintains a potential difference and charge circulates.",
                "只比较稳态电路的一条支路。电源维持电势差，电荷在回路中循环。",
              ),
              t(
                "Use one route with no intermediate stops or changes in vehicle count.",
                "只考虑无中转且车辆数不变的一条路线。",
              ),
              t(
                "Use a single settled payment, with no fees or credit creation.",
                "只考虑单笔已结算支付，忽略手续费与信用创造。",
              ),
              t(
                "Trace one message along a lossless channel without duplication.",
                "追踪一条经过无损信道且没有复制的消息。",
              ),
            ][+domain]
          }
        </p>
        {roles[0].map((name, i) => (
          <Pick
            label={name + " →"}
            key={i}
            value={answers[i]}
            items={[
              ["", "—"],
              ...[2, 0, 1].map((v): [string, string] => [
                String(v),
                roles[+domain][v],
              ]),
            ]}
            set={(v) => change(answers.map((a, j) => (i === j ? v : a)))}
          />
        ))}
      </div>
      <div className="grid2">
        {links.map((value, i) => (
          <Pick
            key={i}
            label={roles[0][i] + " → " + roles[0][i + 1]}
            value={value}
            items={[
              ["", "—"],
              ...[1, 0].map((j): [string, string] => [
                String(j),
                roles[+domain][j] + " → " + roles[+domain][j + 1],
              ]),
            ]}
            set={(v) => link(links.map((s, k) => (i === k ? v : s)))}
          />
        ))}
      </div>
      <div className="notice">
        {
          {
            unfinished: t(
              "Matching words only suggests surface similarity. Map the three roles and both directed relations.",
              "词语相似仅表示表面相似。匹配三个角色与两条有向关系。",
            ),
            structural: t(
              "Structural correspondence. Both directed relations survive.",
              "结构对应。两条有向关系均保留。",
            ),
            partial: t(
              "Relational similarity. One directed link survives.",
              "关系相似。一条有向边被保留。",
            ),
            invalid: t(
              "Invalid mapping. Check distinct roles and direction.",
              "映射无效。请检查角色是否唯一以及关系方向。",
            ),
          }[correspondence(answers, links)]
        }
      </div>
    </div>
  );
}
function Hunter() {
  const t = useT(),
    [i, set] = useState(0),
    [a, answer] = useState(-1);
  const questions = [
    [
      t("Rename vertices A,B,C to 7,8,9.", "重命名顶点 A,B,C 为 7,8,9。"),
      t("Edge count", "边数"),
      t("Labels", "标签"),
    ],
    [
      t("Rotate a scalene triangle by 60°.", "将不等边三角形旋转 60°。"),
      t("Orientation angle", "方向角"),
      t("Side lengths", "边长"),
    ],
    [
      t("Translate the coordinate origin.", "平移坐标原点。"),
      t("Pairwise distances", "点间距离"),
      t("Point coordinates", "点坐标"),
    ],
    [
      t("Shuffle features ignored by a classifier.", "打乱分类器忽略的特征。"),
      t("Column order", "列顺序"),
      t("Predictions", "预测"),
    ],
    [
      "2(x + 1) → 2x + 2",
      t("Value at x = 4", "x = 4 时的值"),
      t("Parentheses", "括号"),
    ],
  ];
  const q = questions[i];
  return (
    <div className="panel stack">
      <h3>{q[0]}</h3>
      <p>{t("What remains invariant?", "什么保持不变？")}</p>
      <div className="row">
        {q.slice(1).map((v, j) => (
          <button key={j} className="btn" onClick={() => answer(j)}>
            {v}
          </button>
        ))}
      </div>
      {a >= 0 && (
        <output>
          {a === i % 2 ? "✓" : "×"} {q[1 + (i % 2)]} ·{" "}
          {t("preserved", "保持不变")} ·{" "}
          {
            [
              t("Renaming changes no endpoint pair.", "重命名不改变端点对。"),
              t("Rotation is an isometry.", "旋转保持距离。"),
              t(
                "Subtracting a common offset cancels in differences.",
                "相同偏移量在差值中抵消。",
              ),
              t(
                "The classifier never reads those columns.",
                "分类器不读取这些列。",
              ),
              t(
                "Both evaluate to 10 by distribution.",
                "分配律使两式的值均为 10。",
              ),
            ][i]
          }
        </output>
      )}
      <button
        className="btn"
        onClick={() => {
          set((i + 1) % 5);
          answer(-1);
        }}
      >
        {t("Next", "下一个")} →
      </button>
    </div>
  );
}
export function Abstraction() {
  const t = useT(),
    [i, set] = useState(0);
  return (
    <>
      <Tabs
        items={t(
          "Chunking|Analogy|Generalization|Invariant hunter",
          "组块|类比|泛化|寻找不变量",
        ).split("|")}
        value={i}
        onChange={set}
      />
      <div hidden={i !== 0}>
        <Editor mode="chunk" />
      </div>
      {
        [null, <Analogy key={1} />, <Generalize key={2} />, <Hunter key={3} />][
          i
        ]
      }
    </>
  );
}
