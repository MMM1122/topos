"use client";
import { useEffect, useRef, useState } from "react";
import {
  fieldDefaults,
  stimulus,
  observe,
  investigate,
  scopePolicy,
  fieldTruth,
  fieldScore,
} from "@/lib/attention";
import { Pick, Slider, Stats, Tabs, Workspace } from "./ui";
import { useT, useLab, createEntry, download } from "@/stores/useLab";
function eventTime() {
  return performance.now();
}
type Score = {
  hz: number;
  correct: boolean;
  rt: number;
  miss: boolean;
  falsePositive: boolean;
  switches: number;
  operations: number;
  task: string;
  choice: number;
  truth: number;
  seed: number;
};
export function Attention() {
  const t = useT(),
    { reduced, save } = useLab();
  const [agent, inspect] = useState<ReturnType<typeof investigate> | null>(
    null,
  );
  const [p, change] = useState(fieldDefaults),
    [pattern, model] = useState("swarm"),
    [task, choose] = useState("anomaly"),
    [mode, scope] = useState(0),
    [scores, add] = useState<Score[]>([]),
    [active, set] = useState(false),
    [local, zoom] = useState(true),
    [saved, mark] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null),
    clock = useRef({
      start: 0,
      operations: 0,
      switches: 0,
      local: true,
      tick: -1,
      scopes: [] as [number, boolean][],
      observations: [] as {
        tick: number;
        local: boolean;
        mode: number;
        x: number;
        y: number;
        diameter: number;
        count: number;
      }[],
    }),
    [report, show] = useState("");
  const controls: [keyof typeof p, string, number, number, number][] = [
    ["scope", t("Local diameter", "局部直径"), 0.15, 0.85, 0.01],
    ["x", t("Focus X", "焦点 X"), 0, 1, 0.01],
    ["y", t("Focus Y", "焦点 Y"), 0, 1, 0.01],
    ["count", t("Particles", "粒子"), 100, 1200, 20],
    ["budget", t("Samples per frame", "每帧样本"), 10, 300, 5],
    ["speed", t("Speed", "速度"), 0.1, 3, 0.1],
    ["strength", t("Anomaly contrast", "异常对比度"), 0, 1, 0.05],
    ["coherence", t("Coherence", "一致性"), 0.5, 1, 0.01],
    ["noise", t("Noise", "噪声"), 0, 0.25, 0.01],
    ["duration", t("Exposure (s)", "曝光秒数"), 2, 25, 1],
    ["seed", t("Seed", "种子"), 0, 999, 1],
  ];
  const choices = (
    task === "glyph"
      ? "H / H|H / E|E / H|E / E"
      : task === "anomaly"
        ? t(
            "Top left|Top right|Bottom left|Bottom right",
            "左上|右上|左下|右下",
          )
        : task === "change"
          ? t("Changed|Unchanged", "改变|未改变")
          : task === "shape"
            ? "1 ∶ 2|1 ∶ 3"
            : t("Left|Right", "向左|向右")
  ).split("|");
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!,
      s = clock.current,
      field = stimulus(
        active ? p : { ...p, seed: p.seed + 100000 },
        pattern,
        task,
      );
    let frame = 0;
    function draw(now: number) {
      const time = active ? (now - s.start) / 1000 : 0;
      if (time > p.duration) {
        set(false);
        show(
          t(
            "Exposure ended. Choose an answer or record a miss.",
            "曝光结束。作答或记录遗漏。",
          ),
        );
        ctx.clearRect(0, 0, 800, 480);
        return;
      }
      const tick = Math.max(0, Math.floor(time * 12));
      if (active && tick === s.tick) {
        frame = requestAnimationFrame(draw);
        return;
      }
      s.tick = tick;
      const points = field.sample(tick / 12);
      const observed = observe(
        task === "glyph"
          ? [...new Map(points.map((o) => [o.site, o])).values()]
          : points,
        p,
        s.local,
      );
      ctx.clearRect(0, 0, 800, 480);
      ctx.strokeStyle = "#304452";
      ctx.beginPath();
      ctx.moveTo(400, 0);
      ctx.lineTo(400, 480);
      ctx.moveTo(0, 240);
      ctx.lineTo(800, 240);
      ctx.stroke();
      if (s.local) {
        ctx.strokeStyle = "#79b8b5";
        ctx.beginPath();
        ctx.ellipse(
          800 * p.x,
          480 * p.y,
          400 * p.scope,
          240 * p.scope,
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }
      for (const point of observed.visible) {
        if (task === "glyph") {
          ctx.fillStyle = "#a7dcd5";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          if (s.local) {
            ctx.font = "bold 22px monospace";
            ctx.fillText(point.glyph, point.u * 800, point.v * 480);
          } else ctx.fillRect(point.u * 800 - 4, point.v * 480 - 4, 8, 8);
          continue;
        }
        const d = point.direction,
          x =
            (s.local ? point.u : Math.round(point.u * 50) / 50) * 800 +
            (reduced ? 0 : (((time * p.speed * 30) % 18) - 9) * d),
          y = (s.local ? point.v : Math.round(point.v * 30) / 30) * 480;
        ctx.fillStyle = point.odd
          ? "rgba(221,187,120," + p.strength + ")"
          : "#9ccfce";
        ctx.beginPath();
        const size = point.odd
          ? (s.local ? 3 : 2) + p.strength * 3
          : s.local
            ? 3
            : 2;
        ctx.moveTo(x + size * 1.8 * d, y);
        ctx.lineTo(x - size * d, y + size);
        ctx.lineTo(x - size * d, y - size);
        ctx.fill();
      }
      if (active) {
        s.operations += observed.visible.length;
        s.observations.push({
          tick,
          local: s.local,
          mode,
          x: p.x,
          y: p.y,
          diameter: p.scope,
          count: observed.visible.length,
        });
        if (mode === 2 && tick > 0 && tick % 6 === 0) {
          const next = scopePolicy(task, s.local, observed);
          if (next !== s.local) {
            s.local = next;
            s.switches++;
            s.scopes.push([tick, next]);
            zoom(next);
          }
        }
        frame = requestAnimationFrame(draw);
      }
    }
    if (active || !s.start) draw(eventTime());
    return () => cancelAnimationFrame(frame);
  }, [active, p, pattern, task, mode, reduced, t]);
  function begin() {
    inspect(null);
    clock.current = {
      start: eventTime(),
      operations: 0,
      switches: 0,
      local: mode !== 1,
      tick: -1,
      scopes: [[0, mode !== 1]],
      observations: [],
    };
    zoom(mode !== 1);
    show("");
    set(true);
  }
  const [waiting, wait] = useState(false);
  function finish(i: number) {
    const s = clock.current,
      field = stimulus(p, pattern, task),
      truth = fieldTruth(field, task);
    const rt = Math.max(1, Math.round(eventTime() - s.start));
    const row = {
      task,
      parameters: p,
      mode,
      pattern,
      choice: i,
      truth,
      seed: p.seed,
      ...fieldScore(task, i, truth),
      rt,
      hz: +((s.switches * 1000) / rt).toFixed(2),
      scopes: s.scopes,
      observations: s.observations,
      operations: s.operations,
      switches: s.switches,
    };
    add([...scores, row]);
    mark(false);
    wait(false);
    set(false);
    show((row.correct ? "✓ " : "× ") + choices[truth] + " · " + row.rt + " ms");
    s.start = 0;
    change({ ...p, seed: (p.seed + 1) % 1000 });
  }
  const tasks = t(
    "Find the anomaly|Global motion|Rule change|The Wrong Search Direction|Lissajous ratio|Global and local letters",
    "寻找异常|全局运动|规则改变|错误的搜索方向|利萨如频率比|整体与局部字母",
  ).split("|");
  return (
    <Workspace
      controls={
        <>
          <fieldset disabled={waiting} className="stack">
            <Pick
              label={t("Task", "任务")}
              items={[
                "anomaly",
                "direction",
                "change",
                "mislead",
                "shape",
                "glyph",
              ].map((x, i) => [x, tasks[i]])}
              value={task}
              set={(v) => {
                inspect(null);
                choose(v);
                model(
                  v === "glyph" ? "letter" : v === "shape" ? "curve" : "swarm",
                );
              }}
            />
            {task !== "shape" && task !== "glyph" && (
              <Pick
                label={t("Pattern", "模式")}
                items={[
                  "swarm",
                  "curve",
                  "clusters",
                  "hierarchy",
                  "letter",
                ].map((v, i) => [
                  v,
                  t(
                    "Swarm|Lissajous|Moving clusters|Hierarchy|Letter pattern",
                    "粒子群|利萨如|移动簇|层级|字母图案",
                  ).split("|")[i],
                ])}
                value={pattern}
                set={(v) => {
                  model(v);
                  inspect(null);
                }}
              />
            )}
          </fieldset>
          {controls.map(([k, label, min, max, step]) => (
            <fieldset
              key={k}
              disabled={waiting && !["x", "y", "scope"].includes(k)}
            >
              <Slider
                label={label}
                min={min}
                max={max}
                step={step}
                value={p[k]}
                set={(v) => {
                  inspect(null);
                  change({ ...p, [k]: v });
                }}
              />
            </fieldset>
          ))}
        </>
      }
    >
      <Tabs
        items={t("Local|Global|Adaptive", "局部|全局|自适应").split("|")}
        value={mode}
        onChange={(i) => {
          const s = clock.current;
          if (s.local !== (i !== 1) && active) {
            s.switches++;
            s.scopes.push([s.tick, i !== 1]);
          }
          scope(i);
          s.local = i !== 1;
          zoom(s.local);
        }}
      />
      <div className="row spread">
        <span className="mono">
          {waiting
            ? active
              ? t("Exposing", "曝光中")
              : t("Response", "作答")
            : t("Preview", "预览")}{" "}
          · {local ? t("Local", "局部") : t("Global", "全局")}
        </span>
        <button
          className="btn primary"
          disabled={waiting}
          onClick={() => {
            wait(true);
            begin();
          }}
        >
          {t("Start trial", "开始试验")}
        </button>
      </div>
      <canvas
        className="board cursor-crosshair"
        ref={ref}
        width={800}
        height={480}
        onPointerDown={(e) => {
          inspect(null);
          const rect = e.currentTarget.getBoundingClientRect();
          change({
            ...p,
            x: (e.clientX - rect.left) / rect.width,
            y: (e.clientY - rect.top) / rect.height,
          });
        }}
      />
      <p>
        {task === "glyph"
          ? t(
              "Identify the large letter, then the small letters. Switch scope to see both.",
              "先判断整体字母，再判断局部字母。切换观察范围查看两者。",
            )
          : task === "anomaly"
            ? t("Which quadrant contains gold markers?", "哪个象限含金色标记？")
            : task === "shape"
              ? t("Which ratio generated this curve?", "哪个频率比生成了曲线？")
              : task === "change"
                ? t(
                    "Did the dominant direction reverse halfway through?",
                    "主要方向是否在中途反转？",
                  )
                : t(
                    "Which direction generates the overall field? Watch for misleading local cues.",
                    "全场的生成方向是什么？留意误导性的局部线索。",
                  )}
      </p>
      <div className="row choices">
        {[...choices, t("Miss", "遗漏")].map((x, i) => (
          <button
            key={i}
            className="btn"
            disabled={!waiting}
            onClick={() => finish(i === choices.length ? -1 : i)}
          >
            {x}
          </button>
        ))}
      </div>
      <output>{report}</output>
      <p className="caption">
        {t(
          "Click to move focus. Both views have the same sample cap. Adaptive scope uses broad views for shapes and letters, focuses on observed anomalies and responds to uncertainty in motion tasks. The preview uses a different seed. Global samples have coarser coordinates. Observations are capped per frame at 12 frames per second.",
          "点击移动焦点。两种视野具有相同的采样上限。自适应视野对形状和字母采用全局观察，对检测到的异常采用局部观察，在运动任务中根据不确定性调整。预览使用不同种子。全局坐标分辨率较低，每秒最多 12 帧，各帧设有观察上限。",
        )}
      </p>
      {task === "mislead" && !waiting && (
        <div className="panel stack">
          <button
            className="btn"
            onClick={() => inspect(investigate(p, pattern))}
          >
            {t("Run the sampling agent", "运行采样智能体")}
          </button>
          <p>
            {t(
              "The agent can repeat an uncertain local sample and broaden its view if the evidence is weak or near the candidate boundary. It knows the candidate region boundary at x = 0.35. If the two regions disagree, it estimates the generating direction from the larger region. Positive means right.",
              "局部观察不确定时，智能体可以重复采样。若证据不足或靠近候选分界线，则可扩大视野。它知道候选分界线 x = 0.35。若区域方向不一致，则根据较大的区域估计方向。正值表示向右。",
            )}
          </p>
          {agent && (
            <>
              <Stats
                data={{
                  [t("Local mean", "局部均值")]: agent.local.toFixed(2),
                  [t("Extra local samples", "额外局部样本")]: agent.repeat,
                  [t("Wider mean", "广域均值")]: agent.global.toFixed(2),
                  [t("Left region", "左侧")]: agent.left.toFixed(2),
                  [t("Right region", "右侧")]: agent.right.toFixed(2),
                  [t("Observations", "观察数")]: agent.operations,
                  [t("Expand scope", "扩大视野")]: agent.expand ? "✓" : "—",
                  [t("Revise direction", "修正方向")]: agent.revised
                    ? "✓"
                    : "—",
                }}
              />
              <output>
                {agent.split
                  ? t("Split into regions", "分区表征")
                  : t("Keep pooled estimate", "保持合并估计")}{" "}
                ·{" "}
                {agent.decision === 0
                  ? t("Undecided", "未决定")
                  : agent.decision > 0
                    ? t("Right", "向右")
                    : t("Left", "向左")}{" "}
                · {agent.correct ? "✓" : "×"}
              </output>
            </>
          )}
        </div>
      )}
      {scores.length > 0 && (
        <>
          <button
            className="btn"
            onClick={() =>
              download(
                "attention.json",
                JSON.stringify(scores, null, 2),
                "application/json",
              )
            }
          >
            {t("Export trials", "导出试验")}
          </button>
          <Stats
            data={{
              [t("Correct", "正确")]:
                scores.filter((s) => s.correct).length + " / " + scores.length,
              [t("Mean ms", "平均毫秒")]: Math.round(
                scores.reduce((a, b) => a + b.rt, 0) / scores.length,
              ),
              [t("Misses", "遗漏")]: scores.filter((s) => s.miss).length,
              [t("False positives", "误报")]: scores.filter(
                (s) => s.falsePositive,
              ).length,
              [t("Switches", "切换")]: scores.at(-1)?.switches,
              [t("Switches / s", "每秒切换次数")]: scores.at(-1)?.hz,
              [t("Last observations", "上次观察")]: scores.at(-1)?.operations,
            }}
          />
          <button
            className="btn"
            onClick={() => {
              save(
                createEntry(
                  "Observation",
                  t("Attention trials", "注意力试验"),
                  JSON.stringify(scores),
                ),
              );
              mark(true);
            }}
          >
            {saved ? t("Saved", "已保存") : t("Save trials", "保存试验")}
          </button>
        </>
      )}
    </Workspace>
  );
}
