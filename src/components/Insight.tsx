"use client";
import { useEffect, useState } from "react";
import { range } from "@/lib/graph";
import { puzzles } from "@/data/puzzles";
import {
  type Board,
  initialBoard,
  solved,
  occupied,
  exchangeStart,
  matchStart,
  digits,
  diameter,
  faces,
  rods,
  corners,
  rule,
  transferTruth,
} from "@/lib/puzzles";
import { createEntry, useLab, useT, download } from "@/stores/useLab";
import { Pick, Slider, Stats, Workspace } from "./ui";

function eventTime() {
  return performance.now();
}
export function Insight() {
  const t = useT(),
    [i, set] = useState(0),
    [trial, restart] = useState(0);
  const names = t(
    "Nine dots|Matchsticks|Functional fixedness|Graph bottleneck|Rule discovery|Hidden assumption|Matchstick exchange|Two cords|Six-node shortcut|Rule discovery II",
    "九点连线|火柴棒|功能固着|图瓶颈|规则发现|隐藏假设|跨数字移火柴|双绳问题|六点捷径|规则发现二",
  ).split("|");
  return (
    <>
      <div className="my-7 row">
        <Pick
          label={t("Puzzle", "谜题")}
          value={String(i)}
          items={names.map((n, j) => [String(j), n])}
          set={(v) => set(+v)}
        />
        <button className="btn" onClick={() => restart(trial + 1)}>
          {t("Restart puzzle", "重新开始")}
        </button>
      </div>
      <Puzzle key={i + "-" + trial} i={i} name={names[i]} />
    </>
  );
}
type Action = { state: Board; label: string; ms: number; kind: string };
function Puzzle({ i, name }: { i: number; name: string }) {
  const t = useT(),
    { zh, save } = useLab();
  const [start, begin] = useState(0),
    [events, log] = useState<Action[]>([]),
    [cursor, seek] = useState(-1),
    [playing, play] = useState(false),
    [saved, mark] = useState(false),
    [before, pre] = useState(""),
    [after, post] = useState(""),
    [answer, respond] = useState<boolean | null>(null);
  const [question, rules, h1, h2, assumption, alternative, transfer] = puzzles[
    i
  ].map((pair) => pair[+zh]);
  const current = events[cursor] ?? events.at(-1),
    b = current?.state ?? initialBoard(),
    attempts = events.filter((e) => e.kind === "miss" || e.kind === "solved"),
    solution = attempts.find((e) => e.kind === "solved");
  const enabled = !!start && cursor < 0 && !solution;
  function record(label: string, patch: Partial<Board> = {}, kind = "edit") {
    const event = {
      label,
      state: { ...b, ...patch },
      ms: start ? eventTime() - start : 0,
      kind,
    };
    log([...events, event]);
    mark(false);
  }
  const accuracy = answer === null ? null : Number(answer === transferTruth(i));
  const report = {
    puzzle: name,
    puzzleId: i,
    taskVersion: "2.1.0",
    repeatedChecks: events.filter(
      (e, j) => e.kind === "miss" && events[j - 1]?.kind === "miss",
    ).length,
    events,
    attempts: attempts.length,
    timeToSolutionMs: solution?.ms ?? null,
    confidenceBefore: before ? +before : null,
    confidenceAfter: after ? +after : null,
    hints: events.filter((e) => e.kind === "hint").length,
    representationChanges: events.filter((e) => e.kind === "switch").length,
    transferAnswer: answer,
    transferAccuracy: accuracy,
  };
  useEffect(() => {
    if (playing) {
      const id = setTimeout(() => {
        if (cursor + 1 >= events.length) play(false);
        else seek(cursor + 1);
      }, 700);
      return () => clearTimeout(id);
    }
  }, [playing, cursor, events.length]);
  function confidence(value: string, set: (s: string) => void, when: string) {
    return (
      <label className="field">
        {when}
        <input
          type="number"
          min={0}
          max={100}
          value={value}
          placeholder={t("Optional · 0–100%", "选填 · 0–100%")}
          onChange={(e) => {
            set(
              e.target.value === ""
                ? ""
                : String(Math.max(0, Math.min(100, +e.target.value))),
            );
            mark(false);
          }}
        />
      </label>
    );
  }
  return (
    <Workspace
      controls={
        <>
          <h3>{name}</h3>
          {!start ? (
            <>
              {confidence(before, pre, t("Confidence before", "开始前信心"))}
              <button
                className="btn primary"
                onClick={() => {
                  begin(eventTime());
                  record(t("Initial view", "初始视图"), {}, "start");
                }}
              >
                {t("Start puzzle", "开始谜题")}
              </button>
            </>
          ) : !solution ? (
            <>
              <button
                className="btn primary"
                disabled={!enabled}
                onClick={() => {
                  const ok = solved(i, b);
                  record(
                    ok ? t("Solved", "已解决") : t("Try again", "再试一次"),
                    {},
                    ok ? "solved" : "miss",
                  );
                }}
              >
                {t("Check solution", "验证解答")}
              </button>
              <button
                className="btn"
                disabled={!enabled || b.hints >= 2}
                onClick={() =>
                  record(
                    t("Hint", "提示") + " " + (b.hints + 1),
                    { hints: b.hints + 1 },
                    "hint",
                  )
                }
              >
                {t("Hint", "提示")} · {b.hints}/2
              </button>
              <button
                className="btn"
                disabled={!enabled}
                onClick={() =>
                  record(
                    b.alt
                      ? t("Initial view", "初始视图")
                      : t("Representation changed", "表征已改变"),
                    { alt: !b.alt },
                    "switch",
                  )
                }
              >
                {b.alt
                  ? t("Original view", "原始视图")
                  : t("Change representation", "改变表征")}
              </button>
              <button
                className="btn"
                disabled={!enabled}
                onClick={() =>
                  record(t("Clear attempt", "清除尝试"), {
                    ...initialBoard(),
                    alt: b.alt,
                    hints: b.hints,
                  })
                }
              >
                {t("Clear attempt", "清除尝试")}
              </button>
            </>
          ) : cursor < 0 ? (
            <>
              {confidence(after, post, t("Confidence after", "结束后信心"))}
              <p>{transfer}</p>
              <div className="row">
                {[true, false].map((v) => (
                  <button
                    className="btn"
                    disabled={answer !== null}
                    key={String(v)}
                    onClick={() => {
                      respond(v);
                      record(
                        t("Transfer", "迁移") +
                          " · " +
                          (v ? t("Yes", "是") : t("No", "否")),
                        {},
                        "transfer",
                      );
                    }}
                  >
                    {v ? t("Yes", "是") : t("No", "否")}
                  </button>
                ))}
              </div>
            </>
          ) : null}
          {events.length > 0 && (
            <>
              <button
                className="btn"
                onClick={() => {
                  save(
                    createEntry(
                      "Observation",
                      name,
                      "~~~json\n" + JSON.stringify(report, null, 2) + "\n~~~",
                    ),
                  );
                  mark(true);
                }}
              >
                {saved
                  ? t("Saved", "已保存")
                  : t("Save timeline", "保存时间线")}
              </button>
              <button
                onClick={() =>
                  download(
                    "insight.json",
                    JSON.stringify(report, null, 2),
                    "application/json",
                  )
                }
              >
                {t("Export timeline", "导出时间线")} ↓
              </button>
            </>
          )}
          <p>
            {t(
              "Timing starts on Start. Confidence is self-reported. Failed attempts and pauses cannot establish the presence of insight or a mental impasse.",
              "点击开始后计时。信心为自我报告。失败和停顿不能证明顿悟或心理僵局。",
            )}
          </p>
        </>
      }
    >
      <h3>
        {start
          ? question
          : t(
              "Start when ready to reveal the problem.",
              "准备好后开始查看问题。",
            )}
      </h3>
      {start > 0 && (
        <>
          <p>{rules}</p>
          {b.hints > 0 && <p className="notice">{b.hints === 1 ? h1 : h2}</p>}
          {(b.hints === 2 || b.alt) && <em>{assumption}</em>}
          {b.alt && <p>{alternative}</p>}
          <fieldset disabled={!enabled} className="stack">
            <BoardView i={i} b={b} record={record} enabled={enabled} />
          </fieldset>
          {attempts.length >= 2 && !solution && cursor < 0 && (
            <em>
              {t(
                "Perhaps the difficulty is not in the problem, but in the representation of the problem.",
                "也许困难不在问题本身，而在于问题的表征。",
              )}
            </em>
          )}
          <Stats
            data={{
              [t("Attempts", "尝试")]: attempts.length,
              [t("Time to solve (ms)", "解决时间（毫秒）")]: solution
                ? Math.round(solution.ms)
                : null,
              [t("Reframes", "重构")]: report.representationChanges,
              [t("Transfer", "迁移")]:
                accuracy === null ? null : accuracy + "/1",
            }}
          />
          <h3>{t("Insight timeline", "洞察时间线")}</h3>
          <p className="caption">
            {t(
              "Repeated checks of an unchanged attempt mark observable search stagnation. The timeline does not infer a mental state.",
              "未改变操作便重复检查，标记为可观察的搜索停滞。时间线不推断心理状态。",
            )}
          </p>
          <div className="row choices">
            {events.map((e, j) => {
              const label =
                e.kind === "start"
                  ? t("Initial view", "初始视图")
                  : e.kind === "miss"
                    ? events[j - 1]?.kind === "miss"
                      ? t("Repeated check", "重复检查")
                      : t("Unsolved", "未解决")
                    : e.kind === "hint" && e.state.hints === 2
                      ? t("Assumption shown", "显示假设")
                      : e.kind === "edit"
                        ? null
                        : e.label;
              return (
                label && (
                  <button
                    key={j}
                    className="chip"
                    aria-pressed={current === e}
                    onClick={() => {
                      play(false);
                      seek(j);
                    }}
                  >
                    {Math.round(e.ms)} ms · {label}
                  </button>
                )
              );
            })}
          </div>
          <div className="row spread">
            <output>
              {current?.label} · {Math.round(current?.ms ?? 0)} ms
            </output>
            <button
              onClick={() => {
                if (!playing) seek(0);
                play(!playing);
              }}
            >
              {playing ? t("Pause", "暂停") : t("Replay", "回放")}
            </button>
            <button
              onClick={() => {
                seek(-1);
                play(false);
              }}
            >
              {t("Live", "当前")}
            </button>
          </div>
          <input
            aria-label="Timeline"
            type="range"
            min={0}
            max={events.length - 1}
            value={cursor < 0 ? events.length - 1 : cursor}
            onChange={(e) => {
              play(false);
              seek(+e.target.value);
            }}
          />
          <details>
            <summary>
              {t("Recorded actions", "操作记录")} · {events.length}
            </summary>
            <div className="records stack sm">
              {events.map((e, j) => (
                <button
                  key={j}
                  aria-pressed={cursor === j}
                  onClick={() => {
                    play(false);
                    seek(j);
                  }}
                >
                  {Math.round(e.ms)} ms · {e.label}{" "}
                  {e.kind === "miss" && events[j - 1]?.kind === "miss"
                    ? t(
                        " · repeated check without a change",
                        " · 未变化的重复检查",
                      )
                    : ""}
                </button>
              ))}
            </div>
          </details>
        </>
      )}
    </Workspace>
  );
}
const segments = [
  [0, 0, 50, 0],
  [50, 0, 50, 50],
  [50, 50, 50, 100],
  [0, 100, 50, 100],
  [0, 50, 0, 100],
  [0, 0, 0, 50],
  [0, 50, 50, 50],
];
function BoardView({
  i,
  b,
  enabled,
  record,
}: {
  i: number;
  b: Board;
  enabled: boolean;
  record: (label: string, patch: Partial<Board>) => void;
}) {
  const t = useT(),
    [text, input] = useState(""),
    v = b.values;
  const change = (values: number[], name: string) => {
    if (enabled) record(name, { values });
  };
  const node = (
    x: number,
    y: number,
    k: number,
    on: boolean,
    fn: () => void,
    label = "",
    faint = false,
  ) => (
    <g
      key={k}
      role="button"
      tabIndex={enabled ? 0 : -1}
      aria-label={"Point " + k}
      className="cursor-pointer"
      onClick={fn}
      onKeyDown={(e) => {
        if (e.key === "Enter") fn();
      }}
    >
      <circle cx={x} cy={y} r="21" fill="transparent" />
      <circle
        cx={x}
        cy={y}
        r={label ? 16 : faint ? 4 : 8}
        fill={
          on ? "#ddbb78" : faint ? (b.alt ? "#7295a3" : "#283d4c") : "#a7dcd5"
        }
      />
      <text x={x} y={y + 5} fill="#080d14">
        {label}
      </text>
    </g>
  );
  if (i === 0)
    return (
      <>
        <svg className="board" viewBox="0 0 500 360">
          <polyline
            fill="none"
            stroke="#ddbb78"
            strokeWidth="3"
            points={v
              .map(
                (k) => 90 + (k % 5) * 80 + "," + (20 + Math.floor(k / 5) * 80),
              )
              .join(" ")}
          />
          {range(25).map((k) => {
            const x = k % 5,
              y = Math.floor(k / 5);
            return node(
              90 + x * 80,
              20 + y * 80,
              k,
              v.includes(k),
              () => {
                if (v.length < 5) change([...v, k], "P" + k);
              },
              "",
              !x || x === 4 || !y || y === 4,
            );
          })}
        </svg>
        <button
          className="btn"
          disabled={!v.length}
          onClick={() => change(v.slice(0, -1), t("Undo segment", "撤销线段"))}
        >
          {t("Undo", "撤销")} · {v.length}/5
        </button>
      </>
    );
  if (i === 1 || i === 6) {
    const start = i === 6 ? exchangeStart : matchStart;
    return (
      <>
        <svg className="board" viewBox="0 0 410 180">
          {range(21).map((k) => {
            const [x1, y1, x2, y2] = segments[k % 7],
              x = 30 + 150 * Math.floor(k / 7),
              lit = (occupied(k, start) && k !== v[0]) || k === v[1];
            const move = () => {
              if (occupied(k, start)) change([k], t("Lift", "拿起") + " " + k);
              else if (v.length === 1)
                change([...v, k], t("Place", "放置") + " " + k);
            };
            return (
              <g
                key={k}
                role="button"
                aria-label={"Match " + k}
                tabIndex={enabled ? 0 : -1}
                onClick={move}
                onKeyDown={(e) => {
                  if (e.key === "Enter") move();
                }}
                className="cursor-pointer"
              >
                <line
                  x1={x + x1}
                  x2={x + x2}
                  y1={40 + y1}
                  y2={40 + y2}
                  stroke={lit ? "#ddbb78" : b.alt ? "#75a8a6" : "#30414d"}
                  strokeWidth={lit ? 6 : 3}
                  strokeDasharray={lit ? "46 4" : "4 4"}
                />
                <rect
                  x={x + Math.min(x1, x2) - (x1 === x2 ? 10 : 0)}
                  y={40 + Math.min(y1, y2) - (y1 === y2 ? 10 : 0)}
                  width={Math.abs(x1 - x2) || 20}
                  height={Math.abs(y1 - y2) || 20}
                  fill="transparent"
                />
              </g>
            );
          })}
          <text fill="white" x={130} y={95}>
            +
          </text>
          <text fill="white" x={280} y={95}>
            =
          </text>
        </svg>
        {b.alt && (
          <output>
            {digits(v, start)
              .map((d) => (d < 0 ? "?" : d))
              .map((d, j) => ["", " + ", " = "][j] + d)}
          </output>
        )}
      </>
    );
  }
  if (i === 2 || i === 7) {
    const options =
      i === 7
        ? t(
            "Attach pliers to right cord|Swing right cord|Hold left cord|Catch right cord|Grip left cord with pliers",
            "将钳子系在右绳|摆动右绳|握住左绳|接住右绳|用钳子夹住左绳",
          ).split("|")
        : t(
            "Empty the box|Pin box to wall|Place candle in box|Pin candle to wall|Stack pins",
            "取空盒子|把盒子固定在墙上|蜡烛放入盒内|把蜡烛钉在墙上|堆图钉",
          ).split("|");
    return (
      <>
        <div className="panel stack">
          <h3>
            {i === 7
              ? b.alt
                ? t("Weight → pendulum → catch", "重物 → 摆 → 接住")
                : t("Left cord · pliers · right cord", "左绳 · 钳子 · 右绳")
              : b.alt
                ? t("Load → support → wall", "载荷 → 支撑 → 墙")
                : t("Candle · box of pins · wall", "蜡烛 · 一盒图钉 · 墙")}
          </h3>
          <div className="row">
            {v.map((k, j) => (
              <span key={k}>
                {j + 1}. {options[k]}
              </span>
            ))}
          </div>
        </div>
        <div className="row choices">
          {[3, 2, 0, 4, 1].map((k) => (
            <button
              key={k}
              className="btn"
              disabled={v.includes(k) || v.length >= (i === 7 ? 4 : 3)}
              onClick={() => change([...v, k], options[k])}
            >
              {options[k]}
            </button>
          ))}
        </div>
      </>
    );
  }
  if (i === 3 || i === 8) {
    const n = i === 8 ? 6 : 5;
    const pos = range(n).map((k) =>
      b.alt
        ? [
            250 + 152 * Math.sin((k * 2 * Math.PI) / n),
            170 - 128 * Math.cos((k * 2 * Math.PI) / n),
          ]
        : [50 + (k * 400) / (n - 1), 145],
    );
    return (
      <>
        <svg viewBox="0 0 500 330" className="board">
          {[
            ...range(n - 1).map((k) => [k, k + 1]),
            ...(v.length === 2 ? [v] : []),
          ].map(([a, c], j) => (
            <line
              key={j}
              x1={pos[a][0]}
              y1={pos[a][1]}
              x2={pos[c][0]}
              y2={pos[c][1]}
              stroke={j === n - 1 ? "#ddbb78" : "#79b8b5"}
              strokeWidth={2}
            />
          ))}
          {pos.map(([x, y], k) =>
            node(
              x,
              y,
              k,
              v.includes(k),
              () =>
                change(
                  v.length === 1 && Math.abs(k - v[0]) > 1 ? [v[0], k] : [k],
                  "ABCDEF"[k],
                ),
              "ABCDEF"[k],
            ),
          )}
        </svg>
        <output>
          {t("Diameter", "直径")} · {diameter(n, v)}
        </output>
      </>
    );
  }
  if (i === 4 || i === 9) {
    const examples = [[2, 4, 6], i === 9 ? [2, 5, 6] : [6, 4, 2]];
    const triple = text
        .trim()
        .split(/[ ,，]+/)
        .map(Number),
      allowed =
        triple.length === 3 &&
        /^[-+]?\d+(?:\s*[,，]\s*[-+]?\d+|\s+[-+]?\d+){2}$/.test(text.trim()) &&
        triple.every(Number.isSafeInteger) &&
        ![...examples, ...b.tests].some((x) => x.join() === triple.join());
    return (
      <>
        <label className="field">
          {t("New triple", "新的三元组")}
          <input
            value={text}
            onChange={(e) => input(e.target.value)}
            placeholder="3, 9, 10"
          />
        </label>
        <button
          className="btn"
          disabled={!allowed}
          onClick={() => {
            record(t("Probe", "探测") + " " + triple.join(), {
              tests: [...b.tests, triple],
            });
            input("");
          }}
        >
          {t("Test triple", "测试三元组")}
        </button>
        <div className="panel stack sm">
          {[...examples, ...b.tests].map((row, j) => (
            <output key={j}>
              {(b.alt ? [row[1] - row[0], row[2] - row[1]] : row).join(" · ")}{" "}
              {rule(row, i === 9) ? "✓" : "×"}
            </output>
          ))}
        </div>
        <div className="row">
          {(i === 9
            ? t(
                "Strict increase|Even numbers|Equal signed steps",
                "严格递增|全为偶数|等差数列",
              )
            : t(
                "Positive equal steps|Strict increase|Increasing even numbers",
                "等距递增|严格递增|递增偶数",
              )
          )
            .split("|")
            .map((x, j) => (
              <button
                className="chip"
                key={j}
                aria-pressed={b.guess === j}
                onClick={() => record(x, { guess: j })}
              >
                {x}
              </button>
            ))}
        </div>
      </>
    );
  }
  const pts = corners(b.height).map(([x, y, z]) => [
    110 + 275 * x + z * (b.alt ? 74 : 0),
    290 - 220 * y - z * (b.alt ? 202 : 0),
  ]);
  return (
    <>
      <svg viewBox="0 0 500 330" className="board">
        {rods.map(([a, c], k) => (
          <line
            key={k}
            x1={pts[a][0]}
            y1={pts[a][1]}
            x2={pts[c][0]}
            y2={pts[c][1]}
            stroke={v.includes(k) ? "#ddbb78" : "#344a53"}
            strokeWidth={v.includes(k) ? 3 : 1}
            strokeDasharray={v.includes(k) ? "" : "5 5"}
          />
        ))}
        {pts.map(([x, y], k) => (
          <text key={k} x={x} y={y - 8} fill="#a7dcd5">
            {"ABCD"[k]}
          </text>
        ))}
      </svg>
      <div className="row">
        {rods.map(([a, c], k) => {
          const label = "ABCD"[a] + "ABCD"[c];
          return (
            <button
              className="chip"
              aria-pressed={v.includes(k)}
              key={k}
              onClick={() =>
                change(
                  v.includes(k) ? v.filter((n) => n !== k) : [...v, k],
                  label,
                )
              }
            >
              {label}
            </button>
          );
        })}
      </div>
      <Slider
        label={t("D height · % of √(2/3)", "D 高度 · √(2/3) 的百分比")}
        min={0}
        max={140}
        step={5}
        value={b.height}
        set={(height) => record("D " + height, { height })}
      />
      <output>
        {t("Unit faces", "单位等边面")} · {faces(v, b.height)} / 4
      </output>
    </>
  );
}
