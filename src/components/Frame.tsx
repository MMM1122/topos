"use client";
import Link from "next/link";
import { useT } from "@/stores/useLab";
import { labs, research } from "@/data/pages";
export function Frame({
  id,
  lab,
  children,
}: {
  id: number;
  lab?: boolean;
  children: React.ReactNode;
}) {
  const t = useT(),
    pages = lab ? labs : research;
  const [, en, cn, q, cq] = pages[id],
    next = pages[(id + 1) % pages.length];
  return (
    <article className="wrap page">
      <div className="eyebrow">
        <b />
        {lab
          ? t("Laboratory", "实验室") + " 0" + (id + 1)
          : t("Research center", "研究中心")}{" "}
        ·{" "}
        {lab && id !== 5
          ? t("Demonstration", "演示")
          : t("Local workspace", "本地工作区")}
      </div>
      <h1>{t(en, cn)}</h1>
      {q && <p className="lede">{t(q, cq)}</p>}
      {!lab && (
        <nav
          className="row research-nav"
          aria-label={t("Research center", "研究中心")}
        >
          {research.map(([slug, english, chinese], i) => (
            <Link
              key={slug}
              aria-current={i === id ? "page" : undefined}
              href={"/research/" + slug}
            >
              {t(english, chinese)}
            </Link>
          ))}
        </nav>
      )}
      {children}
      <div className="row spread related">
        <Link href={lab ? "/theory" : "/lab/meta-reasoning"}>
          {lab
            ? t("Read the theory", "阅读理论")
            : t("Meta-Reasoning Arena", "元推理竞技场")}
        </Link>
        <Link href={(lab ? "/lab/" : "/research/") + next[0]}>
          {t(next[1], next[2])} →
        </Link>
      </div>
    </article>
  );
}
