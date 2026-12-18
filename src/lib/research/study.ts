import { random, range } from "../graph";
import { fingerprint, type Stored } from "./storage";
export type Letter = "H" | "E";
export type Protocol = Stored & {
  version: string;
  title: string;
  prediction: string;
  counter: string;
  hypothesis: string;
  blocks: number;
  exposure: number;
  seed: number;
  metric: "accuracy" | "latency";
  target: number;
  digest: string;
};
export type Stimulus = {
  scope: "global" | "local";
  big: Letter;
  small: Letter;
};
export type Response = Stimulus & {
  answer: Letter | null;
  ms: number;
  correct: boolean;
};
export type Session = Stored & {
  protocol: string;
  orderSeed: number;
  rows: Response[];
  consented: true;
};
export function schedule(blocks: number, seed: number) {
  const randomize = random(seed);
  const deck: Stimulus[] = [];
  for (const scope of ["global", "local"] as const)
    for (const big of ["H", "E"] as const)
      for (const small of ["H", "E"] as const) deck.push({ scope, big, small });
  return range(blocks).flatMap(() => {
    const cards = [...deck];
    for (let i = 7; i > 0; i--) {
      const j = Math.floor(randomize() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  });
}
export const target = (card: Stimulus) =>
  card.scope === "global" ? card.big : card.small;
export function answerFor(
  card: Stimulus,
  key: Letter | null,
  elapsed: number,
  limit: number,
): Response {
  const answer = elapsed >= limit ? null : key;
  return {
    ...card,
    answer,
    ms:
      answer === null
        ? limit
        : Math.min(limit - 0.1, Math.max(0, Math.round(elapsed * 10) / 10)),
    correct: answer === target(card),
  };
}
export function conditionMeans(session: Session, metric: Protocol["metric"]) {
  return [true, false].map((congruent) => {
    const scores = session.rows
      .filter(
        (r) =>
          (r.big === r.small) === congruent &&
          (metric === "accuracy" || r.correct),
      )
      .map((r) => (metric === "accuracy" ? Number(r.correct) : r.ms));
    return scores.length
      ? scores.reduce((s, x) => s + x, 0) / scores.length
      : null;
  });
}
export function participantCSV(sessions: Session[]) {
  return [
    "session,order_seed,trial,scope,global,local,response,correct,ms",
    ...sessions.flatMap((s) =>
      s.rows.map((r, i) =>
        [
          s.id,
          s.orderSeed,
          i + 1,
          r.scope,
          r.big,
          r.small,
          r.answer ?? "timeout",
          Number(r.correct),
          r.ms,
        ].join(","),
      ),
    ),
  ].join("\r\n");
}

const validID = (s: unknown) =>
  typeof s === "string" && /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(s);
const validDate = (s: unknown) =>
  typeof s === "string" &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString() === s;
const bounded = (x: number, lo: number, hi: number) =>
  Number.isInteger(x) && x >= lo && x <= hi;
export async function readStudy(
  text: string,
): Promise<{ protocol: Protocol; sessions: Session[] }> {
  if (text.length > 6000000) throw Error("size");
  const data = JSON.parse(text);
  const p: Protocol = data.protocol ?? data;
  const sessions: Session[] = data.protocol ? data.sessions : [];
  if (
    !Array.isArray(sessions) ||
    sessions.length > 500 ||
    p.version !== "letters-1.0" ||
    !validID(p.id) ||
    !validDate(p.createdAt) ||
    ![p.title, p.prediction, p.counter, p.hypothesis].every(
      (x) => typeof x === "string" && x.trim() && x.length <= 500,
    ) ||
    !bounded(p.blocks, 1, 10) ||
    !bounded(p.exposure, 1000, 6000) ||
    p.exposure % 250 ||
    !bounded(p.seed, 0, 1000) ||
    !bounded(p.target, 2, 200) ||
    !["latency", "accuracy"].includes(p.metric)
  )
    throw Error("protocol");
  // Rebuild the same canonical payload used at lock time. Drop unknown fields.
  const design = {
    title: p.title,
    prediction: p.prediction,
    counter: p.counter,
    blocks: p.blocks,
    exposure: p.exposure,
    seed: p.seed,
    metric: p.metric,
    target: p.target,
    hypothesis: p.hypothesis,
    version: p.version,
    id: p.id,
    createdAt: p.createdAt,
  };
  if ((await fingerprint(design)) !== p.digest) throw Error("digest");
  const seen = new Set<string>();
  const clean = sessions.map((s): Session => {
    if (
      !validID(s.id) ||
      seen.has(s.id) ||
      !validDate(s.createdAt) ||
      s.protocol !== p.digest ||
      !bounded(s.orderSeed, 0, 0xffffffff) ||
      s.consented !== true ||
      !Array.isArray(s.rows) ||
      s.rows.length !== p.blocks * 8
    )
      throw Error("session");
    seen.add(s.id);
    const rows = schedule(p.blocks, s.orderSeed).map((stimulus, i) => {
      const r = s.rows[i];
      if (
        r.scope !== stimulus.scope ||
        r.big !== stimulus.big ||
        r.small !== stimulus.small ||
        ![null, "E", "H"].includes(r.answer) ||
        !Number.isFinite(r.ms) ||
        r.ms < 0 ||
        r.ms > p.exposure ||
        (r.answer === null) !== (r.ms === p.exposure) ||
        r.correct !== (r.answer === target(stimulus))
      )
        throw Error("response");
      return { ...stimulus, answer: r.answer, ms: r.ms, correct: r.correct };
    });
    return {
      id: s.id,
      createdAt: s.createdAt,
      protocol: p.digest,
      orderSeed: s.orderSeed,
      rows,
      consented: true,
    };
  });
  return { protocol: { ...design, digest: p.digest }, sessions: clean };
}
