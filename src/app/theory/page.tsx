"use client";
import { useState } from "react";
import Link from "next/link";
import katex from "katex";
import { Network, Tabs } from "@/components/ui";
import { sample, compress, edge } from "@/lib/graph";
import { useT } from "@/stores/useLab";
function MathBlock({ tex }: { tex: string }) {
  return (
    <div
      className="panel"
      dangerouslySetInnerHTML={{
        __html: katex.renderToString(tex, { displayMode: true }),
      }}
    />
  );
}
export default function Page() {
  const t = useT(),
    [view, set] = useState(0);
  const base = sample(),
    g =
      view === 2
        ? compress(base, [0, 1, 2])
        : view === 3
          ? { ...base, edges: [...base.edges, edge(0, 6)] }
          : base;
  return (
    <article className="page wrap">
      <div className="eyebrow">
        <b />
        {t("Theory · Working hypothesis", "理论 · 工作假说")}
      </div>
      <h1>{t("The Structural Transformation Hypothesis", "结构变换假说")}</h1>
      <p className="lede">
        {t(
          "Is thinking a search through space, or a transformation of space itself?",
          "思维是在空间中搜索，还是变换空间本身？",
        )}
      </p>
      <section className="stack text">
        <div className="notice">
          {t(
            "Speculative hypothesis. In some tasks, changing how a problem is represented may lower the cost of solving it. Whether this explains human thinking is an open empirical question.",
            "推测性假说。在某些任务中，改变问题表征可能降低求解成本。它能否解释人类思维仍需实证检验。",
          )}
        </div>
        <h2>{t("A proposed representation", "一种候选表征")}</h2>
        <MathBlock tex="R_t=(G_t,C_t,B_t,A_t)" />
        <p>
          {t(
            "At step t, G records entities and their relationships. C holds the rules, including assumptions we may have added ourselves. B expresses what we believe and how uncertain we are. A describes which part of the problem receives our attention.",
            "在步骤 t 中，G 记录实体及关系。C 包含规则以及自己添加的假设。B 表示信念及不确定性。A 描述问题中获得注意的部分。",
          )}
        </p>
        <MathBlock tex="R_{t+1}=\mathcal{T}_a(R_t)" />
        <p>
          {t(
            "An operation a transforms the current state into the next. Search can uncover a path. Attention can shift to a different part of the graph. Abstraction groups elements together, while decomposition opens a group. Other operations include relaxing an inferred constraint, drawing an analogy, switching representations and updating a belief.",
            "操作 a 将当前状态变为下一状态。搜索可以找到路径，注意力可以转移。抽象将元素分组，分解将组展开。其他操作包括放松推断约束、类比、切换表征和更新信念。",
          )}
        </p>
        <Tabs
          items={t(
            "Original|Attention|Abstraction|New relation",
            "原图|注意力|抽象|新增关系",
          ).split("|")}
          value={view}
          onChange={set}
        />
        <Network g={g} selected={view === 1 ? [1, 2] : []} />
        <p>
          {t(
            "This demonstration changes one aspect at a time. The highlighted pair retains all original edges. Adding a relation changes which paths exist.",
            "此演示每次更改一个方面。高亮节点保留所有原始边。添加关系会改变可用路径。",
          )}
        </p>
        <h2>{t("When should the operation change?", "何时应改变操作？")}</h2>
        <MathBlock tex="a^*=\arg\max_a\left(\mathbb{E}[\Delta U\mid a]-\lambda C(a)\right)" />
        <p>
          {t(
            "A meta-reasoner chooses the operation with the largest estimated net benefit. ΔU is the gain in usefulness. The expectation averages possible gains given the operation. C(a) is its cost and λ is the price assigned to a unit of work. The arena substitutes an explicit heuristic for unknown expectations.",
            "元推理选择估计净收益最大的操作。ΔU 是效用的增益，期望是给定操作的可能收益均值。C(a) 是操作成本，λ 是每单位工作的价格。竞技场用启发式估算未知期望。",
          )}
        </p>
        <MathBlock tex="L(R)=L_{\text{prediction}}(R)+\lambda K(R)+\gamma C_{\text{reasoning}}(R)" />
        <p>
          {t(
            "One possible objective is to minimize total loss L. Prediction loss counts mistakes, K measures representation complexity and reasoning cost counts work. The weights λ and γ set the trade-offs. Choosing these quantities is a modeling assumption.",
            "一个候选目标是最小化总损失 L。预测损失衡量错误，K 衡量表征复杂度，推理成本衡量计算。权重 λ 和 γ 确定取舍。这些量的选择属于建模假设。",
          )}
        </p>
        <h2>{t("What kind of evidence?", "证据的类型")}</h2>
        <p>
          {t(
            "Established mathematics gives a connected graph with V vertices and E edges a cycle rank of E − V + 1. In a different category, Knoblich and colleagues tested representational change with matchstick problems. Their behavioral study motivates questions about restructuring. The arena reports outcomes of computer programs on generated graphs. These are separate kinds of evidence.",
            "在数学上，含 V 个顶点和 E 条边的连通图的环秩为 E − V + 1。Knoblich 等人用火柴算术问题检验表征改变。他们的行为实验启发了重组问题。竞技场记录计算机程序在生成图上的结果。这些属于不同类型的证据。",
          )}{" "}
          <a
            href="https://doi.org/10.1037/0278-7393.25.6.1534"
            target="_blank"
            rel="noreferrer"
          >
            Knoblich et al. (1999) ↗
          </a>
        </p>
        <h2>
          {t("Where the Topological Metaphor Breaks Down", "拓扑隐喻的局限")}
        </h2>
        <ul>
          {t(
            "Editing edges can change topology.|Structurally similar graphs can encode different meanings.|Connectivity alone does not imply understanding.|Mathematical consistency cannot establish empirical truth.|Human cognition may involve processes a graph cannot capture.|This representation abstracts away most details of the brain.",
            "编辑边可以改变拓扑。|结构相似的图可能具有不同语义。|连通性本身不代表理解。|数学一致性不能证明经验真实性。|人类认知可能包含图无法描述的过程。|此表征省略了大脑的大部分细节。",
          )
            .split("|")
            .map((s) => (
              <li key={s}>{s}</li>
            ))}
        </ul>
        <h2>{t("Competing Explanations", "竞争解释")}</h2>
        <p>
          {t(
            "Better search priorities, learned shortcuts or extra practice could account for apparent gains. Compare the same seeds, control the work budget and charge for every transformation. A fixed search that solves more held-out tasks at the same cost counts against the proposed switching policy.",
            "更好的搜索优先级、习得的捷径或额外练习都可能解释表现提升。应使用相同种子、控制预算、计算变换成本。若固定搜索以相同成本解决更多留出任务，则不利于所提切换策略。",
          )}
        </p>
        <div className="row">
          <Link className="btn" href="/lab/topology#persistence">
            {t("Explore persistent homology", "探索持久同调")} →
          </Link>
          <Link className="btn primary" href="/research/experiments">
            {t("Run an Experiment", "运行实验")} →
          </Link>
          <Link href="/research/hypotheses">
            {t("Review hypotheses", "查看假说")}
          </Link>
        </div>
      </section>
    </article>
  );
}
