"use client";
import { useState, useEffect } from "react";
import { range } from "@/lib/graph";
import { nineDots } from "@/lib/puzzles";
import { createEntry, useLab, useT } from "@/stores/useLab";
import { Pick, Slider, Stats, Workspace } from "./ui";
export function Insight() {
  const t = useT(),
    [i, set] = useState(0);
  const names = t(
    "Nine dots|Matchsticks|Functional fixedness|Graph bottleneck|Rule discovery|Hidden assumption",
    "九点连线|火柴棒|功能固着|图瓶颈|规则发现|隐藏假设",
  ).split("|");
  return (
    <>
      <div className="my-7 max-w-sm">
        <Pick
          label={t("Puzzle", "谜题")}
          value={String(i)}
          items={names.map((n, j) => [String(j), n])}
          set={(v) => set(+v)}
        />
      </div>
      <Puzzle key={i} i={i} name={names[i]} />
    </>
  );
}
function eventTime() {
  return Date.now();
}
type Event = { label: string; points: number[]; ms: number; answer: number };
function Puzzle({ i, name }: { i: number; name: string }) {
  const t = useT(),
    save = useLab((s) => s.save);
  const [start, begin] = useState(0),
    [path, draw] = useState<number[]>([]),
    [hint, hints] = useState(0),
    [alt, reframe] = useState(false),
    [moves, log] = useState<Event[]>([]),
    [attempts, count] = useState(0),
    [done, solve] = useState(false),
    [answer, choose] = useState(-1),
    [transfer, score] = useState(-1),
    [replay, seek] = useState(-1),
    [playing, play] = useState(false),
    [saved, mark] = useState(false),
    [before, pre] = useState(50),
    [after, post] = useState(50);
  const problems = [
    [
      t(
        "Cover nine dots with four continuous straight segments. Select five endpoints without lifting the pen.",
        "用四条连续直线段覆盖九个点。选择五个端点，中途不能抬笔。",
      ),
      "",
      t("Which endpoints are required to be dots?", "哪些端点必须位于点上？"),
      t(
        "Extend the first line beyond the last dot.",
        "让第一条线越过最后一个点。",
      ),
      t(
        "Assumed boundary removed. Faint points are also endpoints.",
        "移除假想边界，浅色点也可以是端点。",
      ),
    ],
    [
      t(
        "VI = IV. Move one I stick, keeping both numerals in standard Roman form. Which equality results?",
        "VI = IV。移动一根 I 火柴，保持标准罗马数字。哪个等式成立？",
      ),
      "IV = VI|V = V|IV = IV",
      t(
        "An I may change its position relative to V.",
        "I 可以改变相对于 V 的位置。",
      ),
      t("Move the left numeral’s final stick.", "移动左数末尾的火柴。"),
      t(
        "Read VI as 5 + 1 and IV as 5 − 1. The total need not stay fixed.",
        "VI 表示 5 + 1，IV 表示 5 − 1。总和不必固定。",
      ),
    ],
    [
      t(
        "Use a candle, a box of pins and a wall. Which plan provides a horizontal platform with a raised edge?",
        "有蜡烛、一盒图钉和一面墙。哪种方案能提供带边的水平平台？",
      ),
      t(
        "Pin the empty box to the wall|Stack pins|Attach the candle directly",
        "把空盒钉在墙上|堆叠图钉|直接固定蜡烛",
      ),
      t("List every separate object.", "列出所有独立物体。"),
      t("Remove the pins from their container.", "将图钉从容器中取出。"),
      t(
        "A container can be a support. Treat the box as a separate part.",
        "容器也可以用于支撑。把盒子视为独立部件。",
      ),
    ],
    [
      t(
        "A—B—C—D—E. Add one edge to minimize the longest shortest path. Which option achieves diameter 2?",
        "A—B—C—D—E。添加一条边以缩短最长最短路径。哪项使直径为 2？",
      ),
      "A—C|B—D|A—E",
      t("Consider the endpoints together.", "一起考虑两个端点。"),
      t("Turn the chain into a cycle.", "把链变为环。"),
      t(
        "Long edges are allowed. Place the vertices on a circle.",
        "允许长边。把顶点放到圆上。",
      ),
    ],
    [
      t(
        "2,4,6 and 3,9,10 pass. 6,4,2 fails. Which rule fits all labels?",
        "2,4,6 和 3,9,10 通过。6,4,2 失败。哪个规则符合所有标签？",
      ),
      t("Even numbers|Strict increase|Equal steps", "偶数|严格递增|等步长"),
      t("Test your rule on the second triple.", "用第二组三元组测试。"),
      t("Compare adjacent values.", "比较相邻值。"),
      t(
        "The step size need not be constant. Look at signs of differences.",
        "步长不必固定。观察差值符号。",
      ),
    ],
    [
      t(
        "Six identical rods form four equilateral triangles, with every side exactly one rod. Choose a construction.",
        "六根相同的杆组成四个等边三角形，每边恰好一根。选择构造。",
      ),
      t(
        "Tetrahedron|Flat hexagon|Two separate triangles",
        "正四面体|平面六边形|两个独立三角形",
      ),
      t("How many faces can share a side?", "多少个面能共用一条边？"),
      t("Lift one vertex above the base.", "将一个顶点抬离底面。"),
      t(
        "The plane was an assumption. Consider three dimensions.",
        "平面是假定条件。考虑三维。",
      ),
    ],
  ];
  const [question, options, h1, h2, alternative] = problems[i];
  const transfers = [
    t(
      "May you extend a line beyond a 4 × 4 grid under the same rules?",
      "同样规则下，线可以越过 4 × 4 网格吗？",
    ),
    t(
      "Does moving I in XI to form IX preserve value?",
      "移动 XI 的 I 得到 IX，数值不变吗？",
    ),
    t("Can a rigid lid also serve as a tray?", "硬盖能用作托盘吗？"),
    t(
      "Does closing a six-node chain also give diameter 2?",
      "六点链首尾相连后直径也为 2 吗？",
    ),
    t("Does 1, 2, 9 pass the selected rule?", "1, 2, 9 满足所选规则吗？"),
    t(
      "Must a cube net stay flat when assembled?",
      "组装时，立方体展开图必须保持平面吗？",
    ),
  ];
  useEffect(() => {
    if (playing) {
      const id = setTimeout(() => {
        if (replay + 1 >= moves.length) play(false);
        else seek(replay + 1);
      }, 650);
      return () => clearTimeout(id);
    }
  }, [playing, replay, moves.length]);
  function record(label: string, points = path, response = answer) {
    log([
      ...moves,
      { label, points, ms: start ? eventTime() - start : 0, answer: response },
    ]);
    seek(-1);
    play(false);
  }
  const points = replay >= 0 ? moves[replay].points : path;
  function check() {
    const valid = i === 0 ? nineDots(path) : answer === [0, 2, 0, 2, 1, 0][i];
    count(attempts + 1);
    solve(valid);
    record(valid ? t("Solved", "已解决") : t("Try again", "再试一次"));
  }
  const ms = moves.find(
    (e) => e.label === "Solved" || e.label === "已解决",
  )?.ms;
  return (
    <Workspace
      controls={
        <>
          <h3>{name}</h3>
          {!start ? (
            <>
              <Slider
                label={t("Confidence before (%)", "开始前信心 (%)")}
                max={100}
                step={1}
                value={before}
                set={pre}
              />
              <button
                className="btn primary"
                onClick={() => {
                  begin(eventTime());
                  record(t("Initial view", "初始视图"));
                }}
              >
                {t("Start puzzle", "开始谜题")}
              </button>
            </>
          ) : !done ? (
            <>
              <button
                className="btn primary"
                disabled={i === 0 ? path.length !== 5 : answer < 0}
                onClick={check}
              >
                {t("Check solution", "验证解答")}
              </button>
              <button
                className="btn"
                disabled={hint >= 2}
                onClick={() => {
                  hints(hint + 1);
                  record(t("Hint", "提示") + " " + (hint + 1));
                }}
              >
                {t("Hint", "提示")} · {hint}/2
              </button>
              {hint > 0 && <p>{hint === 1 ? h1 : h2}</p>}
              <button
                className="btn"
                disabled={alt}
                onClick={() => {
                  reframe(true);
                  record(t("Reframed", "重构"));
                }}
              >
                {t("Change representation", "改变表征")}
              </button>
              {alt && <p>{alternative}</p>}
            </>
          ) : (
            <>
              <Slider
                label={t("Confidence after (%)", "结束后信心 (%)")}
                max={100}
                step={1}
                value={after}
                set={post}
              />
              <p>{transfers[i]}</p>
              <div className="row">
                {[t("Yes", "是"), t("No", "否")].map((v, j) => (
                  <button
                    className="btn"
                    disabled={transfer >= 0}
                    key={j}
                    onClick={() => {
                      score(+(j === i % 2));
                      record(t("Transfer", "迁移"), path, j);
                    }}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <button
                className="btn"
                onClick={() => {
                  save(
                    createEntry(
                      "Observation",
                      name,
                      JSON.stringify({
                        before,
                        after,
                        attempts,
                        hint,
                        transfer,
                        moves,
                      }),
                    ),
                  );
                  mark(true);
                }}
              >
                {saved
                  ? t("Saved", "已保存")
                  : t("Save timeline", "保存时间线")}
              </button>
            </>
          )}
          <p>
            {t(
              "Timing starts when you press Start. Confidence is self-reported. A successful action cannot establish an insight experience.",
              "点击开始后计时。信心为自我报告。操作成功不能证明顿悟体验。",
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
      {start > 0 &&
        (i === 0 ? (
          <>
            <svg className="board" viewBox="0 0 500 360">
              <polyline
                fill="none"
                stroke="#ddbb78"
                strokeWidth="3"
                points={points
                  .map(
                    (v) =>
                      90 + (v % 5) * 80 + "," + (20 + Math.floor(v / 5) * 80),
                  )
                  .join(" ")}
              />
              {range(25).map((v) => {
                const x = v % 5,
                  y = Math.floor(v / 5),
                  core = x > 0 && x < 4 && y > 0 && y < 4;
                return (
                  <g
                    key={v}
                    role="button"
                    aria-label={"Point " + v}
                    className="cursor-pointer"
                    onClick={() => {
                      if (points.length === 5 || done || replay >= 0) return;
                      draw([...path, v]);
                      record("P" + v, [...path, v]);
                    }}
                  >
                    <circle
                      cx={90 + x * 80}
                      cy={20 + y * 80}
                      r={19}
                      fill="transparent"
                    />
                    <circle
                      cx={90 + x * 80}
                      cy={20 + y * 80}
                      r={core ? 7 : 4}
                      fill={
                        points.includes(v)
                          ? "#ddbb78"
                          : core
                            ? "#a7dcd5"
                            : alt
                              ? "#7493ac"
                              : "#293745"
                      }
                    />
                  </g>
                );
              })}
            </svg>
            <div className="row">
              <button
                className="btn"
                disabled={done}
                onClick={() => {
                  draw([]);
                  record(t("Clear", "清除"), []);
                }}
              >
                {t("Clear lines", "清空线条")}
              </button>
              {points.length} / 5
            </div>
          </>
        ) : (
          <div className="stack">
            {options.split("|").map((v, j) => (
              <button
                disabled={done || replay >= 0}
                key={j}
                className="chip"
                aria-pressed={
                  (replay >= 0 ? moves[replay].answer : answer) === j
                }
                onClick={() => {
                  choose(j);
                  record(v, path, j);
                }}
              >
                {v}
              </button>
            ))}
          </div>
        ))}
      <Stats
        data={{
          [t("Attempts", "尝试")]: attempts,
          [t("Solution (ms)", "解决时间（毫秒）")]: ms,
          [t("Reframes", "重构")]: +alt,
          [t("Transfer", "迁移")]: transfer < 0 ? null : transfer + "/1",
        }}
      />
      {attempts >= 2 && !done && (
        <em>
          {t(
            "Perhaps the difficulty is not in the problem, but in the representation of the problem.",
            "也许困难不在问题本身，而在于问题的表征。",
          )}
        </em>
      )}
      {moves.length > 0 && (
        <>
          <div className="row spread">
            <output>
              {(moves[replay] ?? moves.at(-1))?.label} ·{" "}
              {(moves[replay] ?? moves.at(-1))?.ms} ms
            </output>
            <button
              onClick={() => {
                seek(playing ? -1 : 0);
                play(!playing);
              }}
            >
              {t("Replay", "回放")}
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
            max={moves.length - 1}
            value={replay < 0 ? moves.length - 1 : replay}
            onChange={(e) => {
              play(false);
              seek(+e.target.value);
            }}
          />
        </>
      )}
    </Workspace>
  );
}
