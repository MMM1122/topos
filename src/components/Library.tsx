"use client";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { sources, chinese } from "@/data/library";
import { useLab, useT, download } from "@/stores/useLab";
import { Pick } from "./ui";
export function Library() {
  const { zh, reading, update } = useLab(),
    t = useT(),
    [query, search] = useState(""),
    [topic, select] = useState("");
  const labels = t(
    "Question|Contribution|Method|Limitation|TOPOS connection",
    "问题|贡献|方法|局限|与 TOPOS 的关系",
  ).split("|");
  const topics = [
    ...new Set(sources.map((s, i) => (zh ? chinese[i][0] : s[4]))),
  ];
  const matches = sources
    .map(([title, authors, year, url, ...fields], i) => {
      const [category, ...notes] = zh ? chinese[i] : fields;
      if (
        (topics.includes(topic) && category !== topic) ||
        ![title, authors, year, category, ...notes]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase())
      )
        return null;
      const item = reading[url] || { status: "0", notes: "" };
      function save(data: Partial<typeof item>) {
        update({ reading: { ...reading, [url]: { ...item, ...data } } });
      }
      return (
        <details className="panel" key={url}>
          <summary>
            <span className="mono block mb-3">
              {category} · {year}
            </span>
            <span className="text-xl">{title}</span>
            <span className="block caption mt-2">{authors}</span>
          </summary>
          <div className="stack">
            <a
              className="row"
              href={url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("Original record", "原始文献")}
              <ArrowUpRight size={16} />
            </a>
            {labels.map((s, j) => (
              <div key={s}>
                <b>{s}</b>
                <p>{notes[j]}</p>
              </div>
            ))}
            <Pick
              label={t("Reading status", "阅读状态")}
              items={t("Unread|Reading|Read", "未读|在读|已读")
                .split("|")
                .map((v, j) => [String(j), v])}
              value={item.status}
              set={(v) => save({ status: v })}
            />
            <label className="field">
              {t(
                "Personal notes · autosaved locally",
                "个人笔记 · 自动保存至本地",
              )}
              <textarea
                value={item.notes}
                onChange={(e) => save({ notes: e.target.value })}
              />
            </label>
          </div>
        </details>
      );
    })
    .filter(Boolean);
  return (
    <section className="stack">
      <p className="lede">
        {t(
          "Source records and reading prompts. The limitations and connections below are editorial observations.",
          "文献记录与阅读提示。以下局限及联系为编辑性评述。",
        )}
      </p>
      <div className="grid2">
        <label className="field">
          {t("Search library", "搜索文库")}
          <input value={query} onChange={(e) => search(e.target.value)} />
        </label>
        <Pick
          label={t("Topic", "主题")}
          value={topics.includes(topic) ? topic : ""}
          set={select}
          items={[["", t("All topics", "所有主题")], ...topics]}
        />
      </div>
      <div className="row spread">
        <span className="mono">
          {matches.length} / {sources.length}
        </span>
        <button
          className="btn"
          onClick={() =>
            download(
              "reading.json",
              JSON.stringify(reading, null, 2),
              "application/json",
            )
          }
        >
          {t("Export notes", "导出笔记")}
        </button>
      </div>
      {matches}
      <p>
        {t(
          "Planned reading lists include topological data analysis, hierarchical planning, global and local attention, and dynamical systems.",
          "计划补充拓扑数据分析、分层规划、全局与局部注意以及动力系统文献。",
        )}
      </p>
    </section>
  );
}
