import assert from "node:assert/strict";
import { createHash } from "node:crypto";
export async function researchChecks({
  page,
  btn,
  click,
  see,
  goto,
  download,
}) {
  const open = (route) => goto("/research/" + route);
  const label = (name) => page.getByLabel(name);
  const json = async () => JSON.parse(await download("JSON"));
  const mobile = async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 2,
      ),
      "Mobile overflow on " + page.url(),
    );
    await page.setViewportSize({ width: 1350, height: 900 });
  };
  await open("learning");
  await click("Train and evaluate");
  await see("Evaluation complete");
  const run = await json();
  assert(run.completed && run.trainingWork > 0);
  assert.equal(run.rows.length, 60);
  assert.equal(run.rows[0].seed, run.config.seed + run.config.episodes);
  assert(
    run.rows.every(
      (r, i) =>
        r.seed === run.rows[0].seed + i &&
        r.scores.length === 5 &&
        r.scores.every((s) => s.operations <= run.config.budget),
    ),
  );
  assert.equal((await download("CSV")).trim().split("\n").length, 301);
  const records = (await download("JSONL"))
    .trim()
    .split("\n")
    .map((row) => JSON.parse(row));
  assert.equal(new Set(records.map((x) => x.id)).size, 300);
  assert(
    records.every(
      (x) =>
        x.algorithmVersion &&
        x.environmentVersion &&
        x.metrics.operations === x.computationalCost &&
        x.configuration &&
        x.independentVariables.holdout,
    ),
  );
  await page.getByText("Inspect and replay a seed").click();
  await page.getByRole("slider", { name: "Observation number" }).fill("27");
  await click("Replay five policies");
  await see("All five outcomes match");
  await mobile();
  await page.getByRole("slider", { name: "Held-out seeds" }).fill("10000");
  await click("Train and evaluate");
  await click("Pause");
  await click("Resume");
  await click("Cancel");
  await see("Canceled");
  console.log("Frozen policy, matched outcomes, pause, resume and cancel OK");
  await page
    .locator(".records button")
    .filter({ hasText: "60 / 60" })
    .first()
    .click();
  await page.getByRole("link", { name: /Analyze paired results/ }).click();
  await see("60 units");
  assert.equal(await label("Dataset").inputValue(), run.id);
  await click("Run analysis");
  await see("Archive report");
  const report = await json();
  assert.equal(report.results.full.length, 4);
  assert.equal(report.results.full[0].n, 60);
  assert.equal(report.results.replication[0].n, 30);
  assert.equal(report.metadata.values, undefined);
  assert.match(report.digest, /^[a-f0-9]{64}$/);
  assert((await download("Markdown")).includes(report.digest));
  assert((await download("LaTeX")).includes("\\end{document}"));
  assert((await download("SVG")).startsWith("<svg"));
  assert.equal((await download("CSV")).trim().split("\n").length, 13);
  await click("Archive report");
  await see("Report archived");
  await mobile();
  await open("reports");
  await see("Compare a replication");
  assert.equal((await json()).digest, report.digest);
  await page.emulateMedia({ media: "print" });
  assert((await page.pdf()).length > 1000);
  await page.emulateMedia({ media: "screen" });
  await open("analysis");
  await label("Data source").selectOption("file");
  const csv = "unit,reference,candidate\n1,0,1\n2,1,2\n3,2,3\n4,3,4\n5,NA,5";
  await label("Paired rows").fill(csv + "\n1,2,3");
  assert(await btn("Run analysis").isDisabled());
  await label("Paired rows").fill(csv);
  await click("Run analysis");
  await see("Archive report");
  const paired = (await json()).results.full[0];
  assert.deepEqual(
    [paired.n, paired.missing, paired.mean, paired.p],
    [4, 1, 1, 0.125],
  );
  await click("Archive report");
  await see("Report archived");
  await label("Paired rows").fill(csv.replace("1,0,1", "1,0,2"));
  await click("Run analysis");
  await click("Archive report");
  await see("Report archived");
  await open("reports");
  await label("Second report").selectOption({ index: 1 });
  await see("Same direction");
  const comparison = JSON.parse(await download("Export comparison"));
  assert.notEqual(comparison.original.digest, comparison.replication.digest);
  assert.equal(comparison.original.metadata.origin, "file");
  await mobile();
  console.log(
    "Paired analysis, missingness, archives, comparisons, report files and print OK",
  );
  await open("studies");
  await label("Study title").fill("Synthetic checks");
  await label("Prediction").fill("Lower accuracy on conflicting items");
  await label("What would contradict it?").fill("Equal accuracy");
  await page.getByRole("slider", { name: "Blocks of eight" }).fill("1");
  await click("Lock protocol");
  const { digest, ...plan } = JSON.parse(await download("Export protocol"));
  assert.equal(
    createHash("sha256").update(JSON.stringify(plan)).digest("hex"),
    digest,
  );
  await click("Open participant session");
  assert(await btn("Begin practice").isDisabled());
  await click("Withdraw and discard");
  assert.equal(await btn("JSON").count(), 0);
  await click("Open participant session");
  await page.getByLabel(/I understand/).check();
  await click("Begin practice");
  const respond = async (k) => {
    await page
      .locator(".study-field text")
      .first()
      .filter({ hasText: /[HE]/ })
      .waitFor();
    await page.waitForTimeout(75);
    await click(k);
  };
  await respond("H");
  await click("Begin timed trials");
  for (let i = 0; i < 8; i++) {
    await see(i + 1 + " / 8");
    await respond(i % 2 ? "E" : "H");
  }
  await click("Save responses on this device");
  await see("Delete session");
  const data = await json();
  assert.equal(data.sessions.length, 1);
  const session = data.sessions[0];
  assert.equal(session.protocol, digest);
  assert(session.consented && session.rows.length === 8);
  assert.equal(
    new Set(session.rows.map((r) => r.scope + r.big + r.small)).size,
    8,
  );
  assert(session.rows.every((r) => r.answer && r.ms > 0));
  assert.equal((await download("CSV")).trim().split("\n").length, 9);
  await mobile();
  await page.getByRole("link", { name: /Analyze sessions/ }).click();
  await see("1 units");
  assert.equal(await label("Dataset").inputValue(), plan.id);
  await click("Run analysis");
  await see("Archive report");
  const result = await json();
  assert.equal(result.results.full[0].n, 1);
  assert.equal(result.results.full[0].p, null);
  assert(!JSON.stringify(result).includes(session.id));
  await open("studies");
  await click("Delete session");
  await click("Confirm deletion");
  await btn("Delete session").waitFor({ state: "detached" });
  await page.getByText("Import study data").click();
  const upload = async (contents) =>
    label("Local study JSON").setInputFiles({
      name: "sessions.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(contents)),
    });
  await upload({ ...data, protocol: { ...data.protocol, title: "Changed" } });
  await see("Invalid file");
  await upload(data);
  await click("Merge on this device");
  await see("Study data merged locally");
  await upload(data);
  await click("Merge on this device");
  await see("Already on this device");
  const conflict = structuredClone(data);
  conflict.sessions[0].createdAt = "2020-01-01T00:00:00.000Z";
  await upload(conflict);
  await click("Merge on this device");
  await see("ID conflict");
  assert.deepEqual(await json(), data);
  await click("Delete session");
  await click("Confirm deletion");
  await btn("Delete session").waitFor({ state: "detached" });
  console.log(
    "Consent, withdrawal, practice, eight timed stimuli, session-level analysis, local import, conflicts and deletion OK",
  );
  await open("team");
  await label("Research alias").fill("Test");
  await label("Board message").fill("重复实验");
  await label("Attach training settings only").selectOption(run.id);
  await click("Post locally");
  await see("Posted locally");
  await click("Reply");
  await label("Board message").fill("Please test fresh seeds");
  await click("Post locally");
  await see("Research board · 2");
  const raw = await download("Export board");
  const board = JSON.parse(raw);
  assert.equal(board.posts.length, 2);
  assert.deepEqual(board.posts.find((x) => x.training).training, run.config);
  assert.equal(
    board.posts.find((x) => x.parent).parent,
    board.posts.find((x) => x.training).id,
  );
  assert(!raw.includes("rows") && !raw.includes(session.id));
  await label("Merge board file").setInputFiles({
    name: "board.json",
    mimeType: "application/json",
    buffer: Buffer.from(raw),
  });
  await see("Merged locally");
  let write;
  const api = "https://api.github.com/**";
  await page.route(api, async (route) => {
    const request = route.request();
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,PUT,OPTIONS",
    };
    const respond = (json) => route.fulfill({ headers, json });
    if (request.method() === "OPTIONS")
      return route.fulfill({ headers, status: 204 });
    if (request.method() === "PUT") {
      write = request.postDataJSON();
      return respond({ content: { sha: "next" } });
    }
    if (request.url().endsWith("topos-board.json"))
      return respond({
        sha: "first",
        size: Buffer.byteLength(raw),
        type: "file",
        encoding: "base64",
        content: Buffer.from(raw).toString("base64"),
      });
    return respond({
      full_name: "test/board",
      visibility: "private",
      private: true,
    });
  });
  try {
    await page.getByText("Optional private GitHub sync").click();
    await label("Private repository").fill("test/board");
    await label("Temporary GitHub token").fill("synthetic-test-only");
    await click("Pull and merge");
    await see("Pulled and merged");
    assert(await btn("Publish reviewed board").isDisabled());
    await mobile();
    await label("I reviewed these posts for sharing").check();
    await click("Publish reviewed board");
    await see("Published to the private repository");
    assert.equal(write.sha, "first");
    assert.equal(Buffer.from(write.content, "base64").toString(), raw);
    await click("Disconnect");
    assert.equal(await label("Temporary GitHub token").inputValue(), "");
  } finally {
    await page.unroute(api);
  }
  await page
    .getByRole("button", { name: /Load for replication/ })
    .first()
    .click();
  await see("Replication settings loaded");
  if (process.env.STRESS) {
    await page.getByRole("slider", { name: "Held-out seeds" }).fill("10000");
    await click("Train and evaluate");
    await page
      .getByText("Evaluation complete", { exact: true })
      .first()
      .waitFor({ timeout: 180000 });
    const large = await json();
    assert.equal(large.rows.length, 10000);
    assert(
      large.rows.every(
        (r, i) => r.seed === run.rows[0].seed + i && r.scores.length === 5,
      ),
    );
    assert.deepEqual(large.rows.slice(0, 60), run.rows);
    await page.getByRole("link", { name: /Analyze paired results/ }).click();
    await see("10000 units");
    await page.getByRole("slider", { name: "Resampling draws" }).fill("500");
    await click("Run analysis");
    await btn("Archive report").waitFor({ timeout: 60000 });
    assert.equal((await json()).results.full[0].n, 10000);
    console.log(
      "50,000 outcomes, exact initial replay and 10,000-pair analysis OK",
    );
  }
  await open("learning");
  await page.getByText("Reproduce a benchmark").click();
  await click("Seed 7231 · Budget 350");
  assert.equal(
    await page.getByRole("slider", { name: "Starting seed" }).inputValue(),
    "7231",
  );
  assert.equal(
    await page.getByRole("slider", { name: "Work budget" }).inputValue(),
    "350",
  );
  await click("Language");
  await click("简体中文");
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [slug, title] of [
    ["learning", "策略学习"],
    ["studies", "参与者研究"],
    ["analysis", "统计分析"],
    ["team", "协作"],
    ["reports", "研究报告"],
  ]) {
    await open(slug);
    await page.getByRole("heading", { level: 1, name: title }).waitFor();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 2,
      ),
      "Chinese mobile overflow on " + slug,
    );
  }
  await click("Language");
  await click("English");
  await page.setViewportSize({ width: 1350, height: 900 });
  console.log(
    "Board replies, merge, mocked private sync, review gate and replication OK",
  );
}
