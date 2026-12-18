"use client";
import { useState, useEffect, useRef, useEffectEvent } from "react";
import Link from "next/link";
import { registry } from "@/data/hypotheses";
import { download, useLab, useT } from "@/stores/useLab";
import {
  stamp,
  put,
  appendRecords,
  removeRecord,
  useRecords,
  fingerprint,
} from "@/lib/research/storage";
import {
  type Protocol,
  type Session,
  type Stimulus,
  type Letter,
  type Response,
  schedule,
  readStudy,
  answerFor,
  participantCSV,
} from "@/lib/research/study";
import { Pick, Slider, Workspace, Stats } from "./ui";

const practiceCard: Stimulus = { big: "H", small: "E", scope: "global" };
function Card({
  card,
  limit,
  submit,
}: {
  card: Stimulus;
  limit: number;
  submit: (r: Response) => void;
}) {
  const t = useT();
  const [visible, show] = useState(false);
  const done = useRef(false),
    onset = useRef<number | null>(null);
  const answer = useRef<(choice: Letter | null) => void>(() => {});
  const record = useEffectEvent(submit);
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>, frame: number;
    function finish(choice: Letter | null) {
      if (done.current || onset.current === null) return;
      done.current = true;
      record(answerFor(card, choice, performance.now() - onset.current, limit));
    }
    function prepare() {
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      if (document.hidden || done.current) return;
      timeout = setTimeout(() => {
        frame = requestAnimationFrame(() => {
          if (document.hidden) return;
          onset.current = performance.now();
          answer.current = finish;
          show(true);
          timeout = setTimeout(() => finish(null), limit);
        });
      }, 450);
    }
    prepare();
    function press(e: KeyboardEvent) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toUpperCase();
      if (key === "H" || key === "E") finish(key);
    }
    function leave() {
      if (onset.current === null) prepare();
      else if (document.hidden) finish(null);
    }
    document.addEventListener("keydown", press);
    document.addEventListener("visibilitychange", leave);
    return () => {
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", press);
      document.removeEventListener("visibilitychange", leave);
    };
  }, [card, limit]);
  const shape =
    card.big === "H"
      ? ["10001", "10001", "10001", "11111", "10001", "10001", "10001"]
      : ["11111", "10000", "10000", "11111", "10000", "10000", "11111"];
  return (
    <>
      <h2>
        {card.scope === "global"
          ? t("Identify the large letter", "识别大字母")
          : t("Identify the small letters", "识别小字母")}
      </h2>
      <svg
        className="board study-field"
        viewBox="0 0 380 310"
        aria-label={t("Letter stimulus", "字母刺激")}
      >
        {visible ? (
          shape.flatMap((row, y) =>
            [...row].map((on, x) =>
              on === "1" ? (
                <text
                  key={x + "-" + y}
                  fill="#e5e9ef"
                  x={118 + x * 36}
                  y={56 + y * 36}
                  style={{ fontSize: 28, fontWeight: 600 }}
                >
                  {card.small}
                </text>
              ) : null,
            ),
          )
        ) : (
          <text x={190} y={160} fill="#a7dcd5" style={{ fontSize: 32 }}>
            +
          </text>
        )}
      </svg>
      <div className="grid2">
        {(["H", "E"] as Letter[]).map((k) => (
          <button
            className="btn primary"
            key={k}
            disabled={!visible}
            onClick={() => answer.current(k)}
          >
            {k}
          </button>
        ))}
      </div>
    </>
  );
}
function Participant({ plan, exit }: { plan: Protocol; exit: () => void }) {
  const t = useT();
  const [stage, go] = useState("consent"),
    [consent, agree] = useState(false);
  const [trial, set] = useState<Session | null>(null),
    [problem, warn] = useState(false);
  const [practice, feedback] = useState("");
  const [deck, deal] = useState<Stimulus[]>([]);
  const idx = trial?.rows.length ?? 0;
  const [saving, savingNow] = useState(false);
  useEffect(() => {
    if (stage !== "test") return;
    const before = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [stage]);
  function start() {
    const key =
      (crypto.getRandomValues(new Uint32Array(1))[0] ^ plan.seed) >>> 0;
    set({
      ...stamp(),
      protocol: plan.digest,
      orderSeed: key,
      rows: [],
      consented: true,
    });
    deal(schedule(plan.blocks, key));
    go("test");
  }
  async function retain() {
    if (!trial || saving) return;
    savingNow(true);
    try {
      await put("sessions", trial);
      exit();
    } catch {
      warn(true);
      savingNow(false);
    }
  }
  return (
    <div
      className="study-session stack"
      role="region"
      aria-label={t("Participant session", "参与者任务")}
    >
      <div className="row spread">
        <span className="mono">
          {t("Letter task", "字母任务")} ·{" "}
          {stage === "test" ? idx + 1 + " / " + deck.length : ""}
        </span>
        <button className="btn" disabled={saving} onClick={exit}>
          {t("Withdraw and discard", "退出并丢弃")}
        </button>
      </div>
      {stage === "consent" && (
        <>
          <h2>{t("Before you begin", "开始之前")}</h2>
          <p>
            {t(
              "Participation is optional. You will see large letters formed from smaller letters. Follow the cue and press H or E. There is one practice item, followed by timed trials. You may stop at any time. Take a break if the task feels uncomfortable.",
              "自愿参加。你将看到由小字母组成的大字母。根据提示按 H 或 E。一次练习后进行计时试验。可随时退出，不适时请休息。",
            )}
          </p>
          <p>
            {plan.blocks * 8} {t("trials", "次试验")} · {plan.exposure} ms{" "}
            {t("per item", "每题")}
          </p>
          <p>
            {t(
              "The browser records a random session code, time, stimulus order, choices, misses and response times. Anyone with access to this browser profile can read or export saved records. No names are requested. Your responses are kept in memory until you choose whether to save them on this device.",
              "浏览器记录随机会话代码、时间、刺激顺序、选择、遗漏和反应时。能使用此浏览器配置的人可以读取或导出已保存记录。无需姓名。回答暂存于内存，最后由你决定是否在本设备保存。",
            )}
          </p>
          <label className="check">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => agree(e.target.checked)}
            />
            {t("I understand and choose to participate", "我理解并自愿参与")}
          </label>
          <button
            className="btn primary"
            disabled={!consent}
            onClick={() => go("practice")}
          >
            {t("Begin practice", "开始练习")}
          </button>
        </>
      )}
      {stage === "practice" && (
        <Card
          card={practiceCard}
          limit={12000}
          submit={(r) => {
            feedback(
              r.correct
                ? t("Correct", "正确")
                : t("The large letter was H", "大字母为 H"),
            );
            go("ready");
          }}
        />
      )}
      {stage === "ready" && (
        <>
          <output>{practice}</output>
          <p>
            {t(
              "Practice is excluded. The cue may change on every trial. Keep this tab visible. Leaving it during a stimulus counts as a miss.",
              "练习不计入结果。每次提示可能变化。请保持此标签页可见。刺激出现时离开计为遗漏。",
            )}
          </p>
          <button className="btn primary" onClick={start}>
            {t("Begin timed trials", "开始计时试验")}
          </button>
        </>
      )}
      {stage === "test" && trial && (
        <Card
          key={idx}
          card={deck[idx]}
          limit={plan.exposure}
          submit={(r) => {
            set({ ...trial, rows: [...trial.rows, r] });
            if (idx + 1 === deck.length) go("review");
          }}
        />
      )}
      {stage === "review" && trial && (
        <>
          <h2>
            {t("Choose whether to keep this session", "是否保留本次记录")}
          </h2>
          <p>
            {t(
              "The task compared matching and conflicting letters. Use your code to identify this session for local deletion.",
              "本任务比较一致与冲突的字母。可使用会话代码识别并删除本地记录。",
            )}
          </p>
          <output className="break-all">{trial.id}</output>
          <button className="btn primary" disabled={saving} onClick={retain}>
            {t("Save responses on this device", "在本设备保存回答")}
          </button>
          {problem && (
            <p role="alert">
              {t(
                "Saving failed. Try again or discard.",
                "保存失败，请重试或丢弃。",
              )}
            </p>
          )}
        </>
      )}
    </div>
  );
}

export function Studies() {
  const t = useT(),
    { entries, zh } = useLab();
  const plans = useRecords<Protocol>("plans"),
    sessions = useRecords<Session>("sessions");
  const [draft, edit] = useState({
    title: "",
    prediction: "",
    counter: "",
    blocks: 2,
    exposure: 2500,
    seed: 42,
    metric: "accuracy" as Protocol["metric"],
    target: 20,
    hypothesis: "H4",
  });
  const [chosen, select] = useState(""),
    [running, run] = useState<Protocol | null>(null),
    [error, warn] = useState(false);
  const [preview, inspect] = useState<Awaited<
    ReturnType<typeof readStudy>
  > | null>(null);
  const [message, notify] = useState(""),
    [busy, wait] = useState(false);
  const [deleting, ask] = useState("");
  const p = plans.find((v) => v.id === chosen) ?? plans[0];
  const group = p ? sessions.filter((s) => s.protocol === p.digest) : [];
  async function freeze() {
    const payload = { ...draft, version: "letters-1.0", ...stamp() };
    try {
      const locked = { ...payload, digest: await fingerprint(payload) };
      await put("plans", locked);
      select(locked.id);
      warn(false);
    } catch {
      warn(true);
    }
  }
  if (running) return <Participant plan={running} exit={() => run(null)} />;
  return (
    <Workspace
      controls={
        <>
          <details className="panel">
            <summary>{t("Import study data", "导入研究数据")}</summary>
            <div className="stack sm">
              <p>
                {t(
                  "Open a local protocol or session export. Check permission to retain individual responses. Identical records are skipped. Conflicting IDs cancel the entire import.",
                  "打开本地方案或会话导出文件。请确认具备保存个人回答的权限。相同记录会跳过，编号冲突则取消整次导入。",
                )}
              </p>
              <label className="field">
                {t("Local study JSON", "本地研究 JSON")}
                <input
                  type="file"
                  disabled={busy}
                  accept=".json,application/json"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    inspect(null);
                    notify("");
                    wait(true);
                    try {
                      if (f.size > 6000000) throw Error("size");
                      inspect(await readStudy(await f.text()));
                    } catch {
                      notify("error");
                    } finally {
                      wait(false);
                    }
                  }}
                />
              </label>
              {preview && (
                <>
                  <p className="break-all">
                    {preview.protocol.title} · {preview.sessions.length}{" "}
                    {t("sessions", "会话")} · SHA-256 {preview.protocol.digest}
                  </p>
                  <button
                    className="btn"
                    disabled={busy}
                    onClick={async () => {
                      wait(true);
                      try {
                        const added = await appendRecords({
                          plans: [preview.protocol],
                          sessions: preview.sessions,
                        });
                        select(preview.protocol.id);
                        notify(added ? "added" : "duplicate");
                        inspect(null);
                      } catch {
                        notify("conflict");
                      } finally {
                        wait(false);
                      }
                    }}
                  >
                    {t("Merge on this device", "在本设备合并")}
                  </button>
                  <button
                    className="btn"
                    disabled={busy}
                    onClick={() => {
                      inspect(null);
                      notify("");
                    }}
                  >
                    {t("Cancel", "取消")}
                  </button>
                </>
              )}
              {message && (
                <output>
                  {message === "error"
                    ? t(
                        "Invalid file, protocol or trial data. Limit 6 MB and 500 sessions.",
                        "文件、方案或试验数据无效。上限 6 MB 和 500 个会话。",
                      )
                    : message === "conflict"
                      ? t(
                          "ID conflict or storage failure. No changes saved.",
                          "编号冲突或存储失败，未保存更改。",
                        )
                      : message === "duplicate"
                        ? t("Already on this device", "本设备已存在")
                        : t(
                            "Study data merged locally",
                            "研究数据已合并到本地",
                          )}
                </output>
              )}
            </div>
          </details>
          <h3>{t("New protocol", "新方案")}</h3>
          {(["title", "prediction", "counter"] as const).map((k, i) => (
            <label className="field" key={k}>
              {
                t(
                  "Study title|Prediction|What would contradict it?",
                  "研究标题|预测|什么会反驳预测？",
                ).split("|")[i]
              }
              <textarea
                maxLength={500}
                value={draft[k]}
                onChange={(e) => edit({ ...draft, [k]: e.target.value })}
              />
            </label>
          ))}
          <Pick
            label={t("Study hypothesis", "研究假说")}
            items={registry(entries, zh).map((h) => [h.id, h.title])}
            value={draft.hypothesis}
            set={(hypothesis) => edit({ ...draft, hypothesis })}
          />
          <Pick
            label={t("Primary outcome", "主要结果")}
            items={[
              ["accuracy", t("Accuracy", "准确率")],
              ["latency", t("Correct response time", "正确反应时")],
            ]}
            value={draft.metric}
            set={(v) => edit({ ...draft, metric: v as Protocol["metric"] })}
          />
          <Slider
            label={t("Blocks of eight", "每组八次")}
            min={1}
            max={10}
            step={1}
            value={draft.blocks}
            set={(blocks) => edit({ ...draft, blocks })}
          />
          <Slider
            label={t("Response limit (ms)", "反应时限（毫秒）")}
            min={1000}
            max={6000}
            step={250}
            value={draft.exposure}
            set={(exposure) => edit({ ...draft, exposure })}
          />
          <Slider
            label={t("Target sessions", "目标会话数")}
            min={2}
            max={200}
            step={1}
            value={draft.target}
            set={(target) => edit({ ...draft, target })}
          />
          <Slider
            label={t("Order seed salt", "排序种子偏移")}
            max={1000}
            step={1}
            value={draft.seed}
            set={(seed) => edit({ ...draft, seed })}
          />
          <button
            className="btn primary"
            disabled={
              !draft.title.trim() ||
              !draft.counter.trim() ||
              !draft.prediction.trim()
            }
            onClick={freeze}
          >
            {t("Lock protocol", "锁定方案")}
          </button>
          {error && (
            <p role="alert">
              {t("Local storage unavailable", "本地存储不可用")}
            </p>
          )}
        </>
      }
    >
      <h2>{t("Global and local letter study", "整体与局部字母研究")}</h2>
      <p>
        {t(
          "Each block balances scope, large letter and small letter in randomized order. Accuracy includes timeouts. Response time includes correct responses only. Comparisons use one paired average per session, incongruent minus congruent.",
          "每组随机平衡观察范围、大字母和小字母。准确率包含超时，反应时仅包含正确回答。每个会话提供一组配对均值，以冲突条件减一致条件。",
        )}
      </p>
      <div className="notice">
        {t(
          "For piloting. Formal studies may need institutional ethics approval, an approved consent process and controlled devices. This local protocol hash records your plan. It provides no external timestamp or ethics review. Use one session per participant for independent observations.",
          "用于预试。正式研究可能需要机构伦理审批、经批准的同意流程和受控设备。本地方案哈希记录计划，无法提供外部时间戳或伦理审查。每位参与者限一次，以保证独立观测。",
        )}
      </div>
      {p ? (
        <>
          <Pick
            label={t("Locked protocols", "已锁定方案")}
            items={plans.map((x) => [
              x.id,
              x.title + " · " + x.digest.slice(0, 8),
            ])}
            value={p.id}
            set={select}
          />
          <h3 className="break-words">{p.title}</h3>
          <p className="break-words">{p.prediction}</p>
          <p className="break-words">
            {t("Counterevidence", "反证")} · {p.counter}
          </p>
          <p className="caption break-all">
            {p.createdAt} · {p.hypothesis} · {p.version} · {p.metric} · SHA-256{" "}
            {p.digest}
          </p>
          <Stats
            data={{
              [t("Sessions", "会话")]: group.length + " / " + p.target,
              [t("Trials per session", "每会话试验")]: p.blocks * 8,
              [t("Timeout", "时限")]: p.exposure + " ms",
            }}
          />
          <div className="row">
            <button className="btn primary" onClick={() => run(p)}>
              {t("Open participant session", "开启参与者会话")}
            </button>
            <button
              className="btn"
              onClick={() =>
                download(
                  "protocol.json",
                  JSON.stringify(p, null, 2),
                  "application/json",
                )
              }
            >
              {t("Export protocol", "导出方案")}
            </button>
          </div>
          {group.length > 0 && (
            <>
              <div className="row">
                <Link href={"/research/analysis#study/" + p.id}>
                  {t("Analyze sessions", "分析会话")} →
                </Link>
                <button
                  className="btn"
                  onClick={() =>
                    download("sessions.csv", participantCSV(group), "text/csv")
                  }
                >
                  CSV
                </button>
                <button
                  className="btn"
                  onClick={() =>
                    download(
                      "sessions.json",
                      JSON.stringify({ protocol: p, sessions: group }),
                      "application/json",
                    )
                  }
                >
                  JSON
                </button>
              </div>
              <p className="caption">
                {t(
                  "Exports contain individual responses. Keep files private. Deletion here cannot remove exported copies.",
                  "导出含个人回答，请妥善保管。此处删除不影响导出副本。",
                )}
              </p>
              {group.map((s) => (
                <div key={s.id} className="row spread">
                  <span className="mono break-all">{s.id}</span>
                  <button
                    onClick={async () => {
                      if (deleting === s.id) {
                        try {
                          await removeRecord("sessions", s.id);
                          ask("");
                        } catch {
                          warn(true);
                        }
                      } else ask(s.id);
                    }}
                  >
                    {deleting === s.id
                      ? t("Confirm deletion", "确认删除")
                      : t("Delete session", "删除会话")}
                  </button>
                </div>
              ))}
            </>
          )}
        </>
      ) : (
        <p>
          {t(
            "Write and lock a prediction before opening the participant view. Each lock creates a new version.",
            "请填写并锁定预测后开启参与者界面。每次锁定创建独立版本。",
          )}
        </p>
      )}
    </Workspace>
  );
}
