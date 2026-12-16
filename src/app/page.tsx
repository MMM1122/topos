"use client";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, FlaskConical } from "lucide-react";
import { useT } from "@/stores/useLab";
import { Emergence } from "@/components/Emergence";
import { range } from "@/lib/graph";
function Diagram({ mode }: { mode: number }) {
  return (
    <svg
      className="diagram"
      viewBox="0 0 100 74"
      fill="none"
      stroke="currentColor"
      strokeWidth=".75"
    >
      {range(16).map((i) =>
        mode === 0 ? (
          <ellipse
            key={i}
            cx="50"
            cy="37"
            rx={8 + 22 * Math.sin((Math.PI * i) / 16)}
            ry="32"
            transform="rotate(-32 50 37)"
          />
        ) : mode === 1 ? (
          <ellipse
            key={i}
            cx={29 + i * 2.8}
            cy={42 - 10 * Math.sin(i / 8)}
            rx="17"
            ry="29"
            transform={
              "rotate(" + (-30 + i * 5) + " " + (29 + i * 2.8) + " 36)"
            }
          />
        ) : (
          <ellipse
            key={i}
            cx={50}
            cy={29}
            rx="14"
            ry="26"
            transform={"rotate(" + i * 22.5 + " 50 37)"}
          />
        ),
      )}
    </svg>
  );
}
export default function Home() {
  const t = useT();
  return (
    <>
      <section className="hero">
        <div className="wrap stage">
          <div className="intro">
            <div className="eyebrow">
              <b />
              {t("Computational Cognition Lab", "计算认知实验室")}
            </div>
            <h1>
              {t("The Architecture", "思维的")}
              <br />
              {t("of ", "")}
              <em>{t("Thought", "结构")}</em>
            </h1>
            <p>
              {t(
                "What if understanding is not the accumulation of information, but the discovery of structure?",
                "如果理解不是信息的积累，而是结构的发现呢？",
              )}
            </p>
            <div className="actions">
              <Link className="btn primary" href="/lab/topology">
                {t("Enter the Laboratory", "进入实验室")}{" "}
                <ArrowUpRight size={18} />
              </Link>
              <Link className="btn" href="/theory">
                {t("Explore the Theory", "探索理论")} <ArrowRight size={17} />
              </Link>
            </div>
          </div>
          <Emergence />
        </div>
      </section>
      <section className="wrap pathways">
        {[
          [
            "Representation",
            "表征",
            "How is knowledge organized?",
            "知识是如何组织的？",
            "understanding",
          ],
          [
            "Transformation",
            "变换",
            "How does thinking change existing representations?",
            "思维如何改变现有表征？",
            "abstraction",
          ],
          [
            "Meta-Reasoning",
            "元推理",
            "How does an intelligent system determine when its current representation is inadequate?",
            "智能系统如何判断当前表征是否充分？",
            "meta-reasoning",
          ],
        ].map(([en, cn, q, cq, slug], i) => (
          <Link key={slug} href={"/lab/" + slug}>
            <div className="row spread">
              <span className="mono">0{i + 1} /</span>
              <ArrowUpRight size={20} />
            </div>
            <Diagram mode={i} />
            <h2>{t(en, cn)}</h2>
            <p>{t(q, cq)}</p>
          </Link>
        ))}
      </section>
      <div className="wrap invitation">
        <h2>
          {t(
            "Is thinking a search through space, or a transformation of space itself?",
            "思维是在空间中搜索，还是变换空间本身？",
          )}
        </h2>
        <Link href="/research/experiments" className="btn primary">
          <FlaskConical size={17} />
          {t("Run an Experiment", "运行实验")}
        </Link>
      </div>
    </>
  );
}
