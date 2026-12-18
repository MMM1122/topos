import { it, expect, vi, afterEach } from "vitest";
import { defaults, plan, trial } from "../lib/arena";
import { range } from "../lib/graph";
import { stamp, fingerprint } from "../lib/research/storage";
import {
  createLearner,
  trainingDefaults,
  greedy,
  actions,
  evaluate,
  scenario,
  summary,
  emptyRun,
  runCSV,
} from "../lib/research/learning";
import {
  schedule,
  target,
  answerFor,
  conditionMeans,
  participantCSV,
  readStudy,
  type Protocol,
  type Session,
} from "../lib/research/study";
import {
  signFlip,
  holm,
  analyze,
  parsePairs,
  sessionData,
  learnedData,
  arenaData,
  validateSplit,
} from "../lib/research/analysis";
import {
  snapshot,
  latex,
  markdown,
  figure,
  reportCSV,
  comparable,
} from "../lib/research/report";
import {
  checkTraining,
  mergeBoard,
  pack,
  unpack,
  privateBoard,
} from "../lib/research/team";

it("chooses only observed policies even when all observed rewards are negative", () => {
  expect(
    greedy([
      { visits: 0, value: 0 },
      { visits: 1, value: -2 },
      { visits: 3, value: -1 },
    ]),
  ).toBe(2);
  expect(
    greedy([
      { visits: 0, value: 0 },
      { visits: 0, value: 0 },
    ]),
  ).toBe(0);
});
it("charges for one selected policy per training episode with reproducible reward estimates", () => {
  const c = trainingDefaults,
    agent = createLearner(c),
    replay = createLearner(c);
  const work = range(c.episodes).map((i) => {
    const selected = agent.train(i);
    expect(selected).toEqual(replay.train(i));
    expect(selected.operations).toBeLessThanOrEqual(c.budget);
    return selected.operations;
  });
  expect(agent.work).toBe(work.reduce((a, b) => a + b));
  const arms = Object.values(agent.model).flat();
  expect(arms.reduce((n, a) => n + a.visits, 0)).toBe(c.episodes);
  expect(
    arms.reduce((total, a) => total + a.visits * a.value, 0) / c.episodes,
  ).toBeCloseTo(agent.curve.at(-1)!.reward, 10);
  expect(arms.every((a) => a.visits > 0)).toBe(true);
  expect(agent.model).toEqual(replay.model);
});
it("freezes the model, charges for selection, and evaluates every baseline on the same new seeds", () => {
  const c = { ...trainingDefaults, budget: 100, episodes: 60 },
    agent = createLearner(c);
  range(c.episodes).forEach(agent.train);
  const before = structuredClone(agent.model);
  const rows = range(30).map((i) => evaluate(c, agent.model, i));
  expect(agent.model).toEqual(before);
  expect(
    rows.every(
      (r, i) => r.seed === c.seed + c.episodes + i && r.scores.length === 5,
    ),
  ).toBe(true);
  expect(rows.flatMap((r) => r.scores).every((s) => s.operations <= 100)).toBe(
    true,
  );
  const first = rows[0],
    cost = actions.length + 1;
  const s = scenario(c, c.episodes);
  const selected = actions[first.action];
  expect(first.scores[0].operations).toBe(
    cost +
      trial(
        {
          ...s.config,
          budget: c.budget - cost,
          lambda: selected.lambda,
          localWidth: selected.width,
        },
        selected.agent,
        s.seed,
        true,
      ).metrics.operations,
  );
  expect(first.scores[1].operations).toBe(
    trial(s.config, "Fixed", s.seed, true).metrics.operations,
  );
  const run = { ...emptyRun(c), ...stamp(), rows };
  const data = learnedData(run, "success");
  expect(data.labels[0]).toBe("Fixed");
  expect(data.values[0][1]).toBe(first.scores[0].success);
  expect(data.failures).toBe(summary(rows).reduce((n, p) => n + p.failures, 0));
  expect(runCSV(run).split("\n")).toHaveLength(151);
});

async function fixture() {
  const payload = {
    title: "Letter H & E",
    prediction: "Accuracy falls",
    counter: "No change",
    blocks: 1,
    exposure: 1500,
    seed: 42,
    metric: "accuracy" as const,
    target: 4,
    hypothesis: "H4",
    version: "letters-1.0",
    ...stamp(),
  };
  const protocol: Protocol = { ...payload, digest: await fingerprint(payload) };
  const orderSeed = 19;
  const rows = schedule(1, orderSeed).map((c) =>
    answerFor(c, target(c), c.big === c.small ? 310 : 1750, protocol.exposure),
  );
  const session: Session = {
    ...stamp(),
    protocol: protocol.digest,
    orderSeed,
    rows,
    consented: true,
  };
  return { protocol, session };
}
it("randomizes a full factorial within each block and replays a session by seed", () => {
  const deck = schedule(3, 17);
  expect(deck).toEqual(schedule(3, 17));
  expect(deck).not.toEqual(schedule(3, 18));
  for (let i = 0; i < 3; i++)
    expect(
      new Set(
        deck.slice(i * 8, i * 8 + 8).map((c) => c.scope + c.big + c.small),
      ).size,
    ).toBe(8);
  const c = { scope: "local", big: "E", small: "H" } as const;
  expect(answerFor(c, "H", 999.99, 1000)).toMatchObject({
    correct: true,
    ms: 999.9,
  });
  expect(answerFor(c, "H", 1000, 1000)).toMatchObject({
    correct: false,
    answer: null,
  });
  expect(answerFor(c, null, 200, 1000)).toMatchObject({
    correct: false,
    ms: 1000,
  });
});
it("counts misses in accuracy, excludes them from latency and pairs by session and protocol", async () => {
  const { session, protocol } = await fixture();
  expect(conditionMeans(session, "accuracy")).toEqual([1, 0]);
  expect(conditionMeans(session, "latency")).toEqual([310, null]);
  const data = sessionData(protocol, [
    session,
    { ...session, protocol: "other" },
  ]);
  expect(data.values).toEqual([[1, 0]]);
  expect(data.failures).toBe(4);
  expect(participantCSV([session]).split("\n")).toHaveLength(9);
});
it("round-trips protocols and responses, rejecting tampering, repeats, invalid consent and altered trial order", async () => {
  const { protocol, session } = await fixture();
  const read = (sessions: unknown[]) =>
    readStudy(JSON.stringify({ protocol, sessions }));
  expect(await readStudy(JSON.stringify(protocol))).toEqual({
    protocol,
    sessions: [],
  });
  expect(await read([session])).toEqual({ protocol, sessions: [session] });
  await expect(
    readStudy(JSON.stringify({ ...protocol, target: 5 })),
  ).rejects.toThrow("digest");
  await expect(read([session, session])).rejects.toThrow("session");
  await expect(read([{ ...session, consented: false }])).rejects.toThrow(
    "session",
  );
  await expect(
    read([{ ...session, rows: session.rows.slice(1) }]),
  ).rejects.toThrow("session");
  await expect(
    read([{ ...session, rows: [...session.rows].reverse() }]),
  ).rejects.toThrow("response");
  await expect(read([{ ...session, orderSeed: -1 }])).rejects.toThrow(
    "session",
  );
});
const settings = { ref: 0, draws: 500, seed: 21 };
const csv = "unit,reference,candidate\n1,0,1\n2,1,2\n3,2,3\n4,3,4\n5,NA,5";
it("checks row IDs and bounds, handles missing values and never retains source codes", () => {
  const data = parsePairs(csv.replace("\n1,", "\nrandomcode,"));
  expect(JSON.stringify(data)).not.toContain("randomcode");
  for (const row of ["2,1,3", "6,1e80,1", "7,2", "8,=1,4", ",1,2", "9,1,NaN"])
    expect(() => parsePairs(csv + "\n" + row)).toThrow();
  expect(() => parsePairs("unit,reference,candidate")).toThrow();
  expect(() => parsePairs(csv.replace("unit", "code"))).toThrow();
});
it("computes paired differences, exact tails and block checks with explicit missingness", () => {
  const data = parsePairs(csv);
  const result = validateSplit(data, settings);
  expect(result.full[0]).toMatchObject({
    n: 4,
    missing: 1,
    mean: 1,
    sd: 0,
    median: 1,
    lo: 1,
    hi: 1,
    p: 0.125,
    dz: null,
    method: "exact",
    permutations: 16,
  });
  expect(result.first[0].n).toBe(2);
  expect(result.replication[0].n).toBe(2);
  expect(analyze(data, { ...settings, ref: 1 })[0].mean).toBe(-1);
  expect(validateSplit({ ...data, target: 20 }, settings).first).toEqual([]);
  expect(
    analyze(
      {
        ...data,
        values: [
          [0, null],
          [null, 1],
        ],
      },
      settings,
    )[0],
  ).toMatchObject({ mean: null, lo: null, p: null, missing: 2 });
  expect(analyze({ ...data, values: [[1, 2]] }, settings)[0]).toMatchObject({
    mean: 1,
    p: null,
    lo: null,
  });
});
it("uses sample SD, reproducible Monte Carlo with plus-one correction and monotone Holm adjustment", () => {
  const result = analyze(
    {
      ...parsePairs(csv),
      values: [
        [0, 0],
        [0, 1],
        [0, 2],
      ],
    },
    settings,
  )[0];
  expect(result.dz).toBeCloseTo(1);
  expect(signFlip([1, -1], 0, 100)?.p).toBe(1);
  expect(signFlip(Array(15).fill(1), 2, 100)?.p).toBe(2 / 32768);
  const mc = signFlip(Array(32).fill(1), 2, 100);
  expect(mc).toEqual({ p: 1 / 101, exact: false, total: 100 });
  expect(mc).toEqual(signFlip(Array(32).fill(1), 2, 100));
  expect(holm([0.04, 0.01, 0.03])).toEqual([0.06, 0.03, 0.06]);
  expect(holm([0.05, null])).toEqual([0.1, null]);
});
it("aligns Arena factor levels by agent and seed, retaining gaps for unfinished trials", () => {
  const config = { ...defaults, variable: "budget", contrast: 100, trials: 10 };
  const rows = range(plan(config, 0).total - 1).map((i) => {
    const p = plan(config, i);
    return trial(p.settings, p.agent, p.seed, p.held, p.condition);
  });
  const batch = { config, rows, date: "", id: "batch" };
  const data = arenaData(batch, "operations", "held");
  expect(data.labels).toHaveLength(8);
  expect(data.values).toHaveLength(2);
  expect(data.values[1].at(-1)).toBeNull();
  expect(analyze(data, settings).at(-1)?.missing).toBe(1);
  expect(arenaData(batch, "operations", "all").values).toHaveLength(10);
});
it("exports aggregate reports with escaped content and complete provenance", () => {
  const data = {
    ...parsePairs(csv),
    name: "A } & % # <test>",
    metric: "<script>",
    prediction: "test %",
    counter: "fail",
  };
  const r = {
    ...stamp(),
    ...snapshot(data, settings, validateSplit(data, settings), "a".repeat(64)),
  };
  expect(r.metadata).not.toHaveProperty("values");
  expect(markdown(r)).toContain(r.digest);
  expect(latex(r)).toContain("A \\} \\& \\% \\#");
  expect(latex(r)).toContain("Prediction — test \\%");
  expect(latex(r)).toMatch(/\\begin\{tabular\}[^\n]+\nCandidate/);
  expect(figure(r)).not.toContain("<script>");
  expect(figure(r)).toContain("&lt;script&gt;");
  expect(reportCSV(r).split("\n")).toHaveLength(4);
});
it("excludes the same source, mismatched outcomes and overlapping simulation seeds from replication", () => {
  const data = {
    ...parsePairs(csv),
    origin: "learning" as const,
    seedRange: [1, 100] as [number, number],
  };
  const a = {
    ...stamp(),
    ...snapshot(data, settings, validateSplit(data, settings), "a"),
  };
  const b = {
    ...a,
    digest: "b",
    metadata: { ...a.metadata, provenance: "new" },
  };
  expect(comparable(a, b)).toBe(false);
  b.metadata.seedRange = [101, 200];
  expect(comparable(a, b)).toBe(true);
  expect(
    comparable(a, {
      ...b,
      metadata: { ...b.metadata, provenance: a.metadata.provenance },
    }),
  ).toBe(false);
  expect(
    comparable(a, { ...b, metadata: { ...b.metadata, metric: "other" } }),
  ).toBe(false);
});

const post = {
  ...stamp(),
  author: "A",
  body: "测试",
  kind: "Replication",
  parent: "",
  training: trainingDefaults,
};
it("limits board payloads to validated fields and rejects conflicting IDs or configurations", () => {
  const text = pack([
    { ...post, training: { ...post.training, ...{ sessions: [21] } } },
  ]);
  expect(text).not.toContain("sessions");
  expect(unpack(text)).toEqual([post]);
  expect(mergeBoard([post], [post])).toEqual([post]);
  expect(() => mergeBoard([post], [{ ...post, body: "rewritten" }])).toThrow(
    "conflict",
  );
  expect(() => checkTraining({ ...trainingDefaults, episodes: -1 })).toThrow();
  expect(() =>
    checkTraining({ ...trainingDefaults, family: "other" }),
  ).toThrow();
  expect(() => unpack('{"format":"topos-board-v1","posts":[null]}')).toThrow();
  expect(() => privateBoard("user/../repository", "test")).toThrow();
});
afterEach(() => vi.unstubAllGlobals());
const privateMeta = {
  private: true,
  visibility: "private",
  full_name: "user/demo",
};
it("refuses public repositories and rechecks privacy before writing", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json(privateMeta))
    .mockResolvedValueOnce(new Response("", { status: 404 }))
    .mockResolvedValueOnce(Response.json({ ...privateMeta, private: false }));
  vi.stubGlobal("fetch", fetchMock);
  const client = privateBoard("user/demo", "test");
  expect(await client.read()).toEqual({ sha: "", posts: [] });
  await expect(client.publish([post], "")).rejects.toThrow("public");
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(
    fetchMock.mock.calls.every(
      ([, init]) => init.method === "GET" && init.redirect === "error",
    ),
  ).toBe(true);
});
it("preserves UTF-8 posts, sends the reviewed SHA and stops after a concurrent update", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json(privateMeta))
    .mockResolvedValueOnce(
      Response.json({
        type: "file",
        size: 500,
        encoding: "base64",
        content: Buffer.from(pack([post])).toString("base64"),
        sha: "reviewed",
      }),
    )
    .mockResolvedValueOnce(Response.json(privateMeta))
    .mockResolvedValueOnce(new Response("", { status: 409 }));
  vi.stubGlobal("fetch", fetchMock);
  const client = privateBoard("user/demo", "test");
  const remote = await client.read();
  expect(remote.posts).toEqual([post]);
  await expect(client.publish(remote.posts, remote.sha)).rejects.toThrow(
    "conflict",
  );
  expect(fetchMock).toHaveBeenCalledTimes(4);
  const payload = JSON.parse(fetchMock.mock.calls[3][1].body);
  expect(payload.sha).toBe("reviewed");
  expect(Buffer.from(payload.content, "base64").toString()).toBe(pack([post]));
});
