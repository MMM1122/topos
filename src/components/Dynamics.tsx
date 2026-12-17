"use client";
import { useEffect, useState } from "react";
import { sample, range } from "@/lib/graph";
import { params, activate, classifyWindow } from "@/lib/models";
import { useT, download } from "@/stores/useLab";
import { Network, Plot, Slider, Workspace } from "./ui";
const graph = sample();
function init(initial: number) {
  return [
    {
      t: 0,
      x: range(9).map((i) => (i === 0 ? initial : 0)),
      y: range(9).map((i) => (i === 0 ? initial + 0.001 : 0)),
    },
  ];
}
export function Dynamics() {
  const t = useT(),
    [p, set] = useState(params),
    [data, update] = useState(() => init(p.initial)),
    [internal, remove] = useState(false),
    [running, run] = useState(false);
  const labels = t(
    "Connection strength|Threshold|Inhibition|External input|Initial activation|Updates per second|Noise|Self feedback",
    "连接强度|阈值|抑制|外部输入|初始激活|每秒更新|噪声|自反馈",
  ).split("|");
  useEffect(() => {
    if (running) {
      const id = setInterval(
        () =>
          update((rows) => {
            const { x, y, t } = rows.at(-1)!;
            return [
              ...rows.slice(-149),
              {
                x: activate(graph, x, p, t, internal),
                y: activate(graph, y, p, t, internal),
                t: t + 1,
              },
            ];
          }),
        1000 / p.rate,
      );
      return () => clearInterval(id);
    }
  }, [p, running, internal]);
  const { x, y, t: clock } = data.at(-1)!;
  const period = classifyWindow(data.map((row) => row.x)),
    mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  return (
    <Workspace
      controls={
        <>
          <div className="row choices">
            <button className="btn primary" onClick={() => run(!running)}>
              {running ? t("Pause", "暂停") : t("Start", "开始")}
            </button>
            <button
              className="btn"
              onClick={() => {
                run(false);
                update(init(p.initial));
              }}
            >
              {t("Reset", "重置")}
            </button>
          </div>
          <button
            className="btn"
            disabled={running}
            onClick={() =>
              update([
                ...data.slice(-149),
                {
                  x: activate(graph, x, p, clock, internal),
                  y: activate(graph, y, p, clock, internal),
                  t: clock + 1,
                },
              ])
            }
          >
            {t("Single step", "单步更新")}
          </button>
          <button
            className="btn"
            onClick={() =>
              download(
                "activation.json",
                JSON.stringify(
                  { parametersAtExport: p, internal, data },
                  null,
                  2,
                ),
                "application/json",
              )
            }
          >
            {t("Export trajectories", "导出轨迹")}
          </button>
          <label className="check">
            <input
              type="checkbox"
              checked={internal}
              onChange={(e) => remove(e.target.checked)}
            />
            {t("Internal thought · cut input", "内部思维 · 移除输入")}
          </label>
          {(Object.keys(p) as (keyof typeof p)[]).map((k, i) => (
            <Slider
              key={k}
              label={labels[i]}
              min={k === "feedback" ? -8 : k === "rate" ? 1 : 0}
              max={[6, 5, 5, 5, 1, 20, 1, 5][i]}
              step={k === "rate" ? 1 : 0.05}
              value={p[k]}
              set={(v) => {
                set({ ...p, [k]: v });
                if (k === "initial") update(init(v));
              }}
            />
          ))}
        </>
      }
    >
      <div className="row spread">
        <span className="mono">
          {t("Recent pattern", "近期模式")} ·{" "}
          {period === 0
            ? t("Collecting 12 steps", "收集 12 步")
            : period < 0
              ? t("Changing", "变化中")
              : period === 1
                ? t("Nearly constant", "近似恒定")
                : t("Period", "周期") + " " + period}
        </span>
        <span className="caption">
          {t("Last 8 comparisons · tolerance", "最近 8 次比较 · 容差")} 10⁻⁵
        </span>
      </div>
      <Network
        g={{
          ...graph,
          nodes: graph.nodes.map((v, i) => ({ ...v, activation: x[i] })),
        }}
        colors={range(9).map((i) => +(i >= 4))}
      />
      <output>
        t = {clock} · ‖Δx‖₂ ={" "}
        {Math.hypot(...x.map((v, i) => v - y[i])).toExponential(3)}
      </output>
      <Plot
        rows={data.map((d) => ({ x: d.t, v1: d.x[0], v4: d.x[3], v7: d.x[6] }))}
        series={["v1", "v4", "v7"]}
      />
      <Plot
        rows={data.map((d) => ({
          x: d.t,
          A: mean(d.x.slice(0, 4)),
          B: mean(d.x.slice(4)),
          Δ: Math.hypot(...d.x.map((v, i) => v - d.y[i])),
        }))}
        series={["A", "B", "Δ"]}
      />
      <p>
        {t(
          "A and B show cluster means. A detected period matches only the recent window. A longer run may change the classification.",
          "A 与 B 表示簇均值。检测到的周期仅适用于近期窗口，更长的运行可能改变分类。",
        )}
      </p>
      <p>
        {t(
          "A synchronous sigmoid update combines weighted neighbors, self feedback, input at v1 and a threshold. Between-group edges inhibit. Δ compares two trajectories started 0.001 apart with identical noise. Oscillations and fixed points describe this model only.",
          "同步 S 形函数更新综合邻居权重、自反馈、顶点 1 输入和阈值。跨组连接为抑制。Δ 比较初值相差 0.001 且噪声相同的轨迹。振荡和不动点仅描述此模型。",
        )}
      </p>
    </Workspace>
  );
}
