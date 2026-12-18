import assert from "node:assert/strict";

export async function workflows({ page, goto, click, see, download, btn }) {
  const mobile = async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(180);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    assert(overflow <= 2, page.url() + " overflows on mobile by " + overflow);
    await page.setViewportSize({ width: 1350, height: 900 });
  };
  await goto("/lab/insight");
  for (let i = 1; i <= 9; i++) {
    await page.getByLabel(/^Puzzle/).selectOption(String(i));
    await page.getByLabel("Confidence before").fill("35");
    await click("Start puzzle");
    await click("Check solution");
    await click("Check solution");
    await see("Perhaps the difficulty");
    await click("Hint · 0/2");
    await click("Change representation");
    if (i === 1) {
      await click("Match 6");
      await click("Match 1");
    } else if (i === 2) {
      for (const move of [
        "Empty the box",
        "Pin box to wall",
        "Place candle in box",
      ])
        await click(move);
    } else if (i === 3) {
      await click("Point 0");
      await click("Point 4");
    } else if (i === 4) {
      await page.getByPlaceholder("3, 9, 10").fill("3, 9, 10");
      await click("Test triple");
      await click("Strict increase");
    } else if (i === 6) {
      await click("Match 0");
      await click("Match 18");
    } else if (i === 7) {
      for (const step of [
        "Attach pliers to right cord",
        "Swing right cord",
        "Hold left cord",
        "Catch right cord",
      ])
        await click(step);
    } else if (i === 8) {
      await click("Point 0");
      await click("Point 5");
    } else if (i === 9) {
      await page.getByPlaceholder("3, 9, 10").fill("9, 5, 1");
      await click("Test triple");
      await click("Equal signed steps");
    } else {
      for (const edge of ["AB", "BC", "CA", "AD", "BD", "CD"])
        await click(edge);
      await page.getByRole("slider", { name: /D height/ }).fill("100");
    }
    await click("Check solution");
    await see("Solved");
    await page.getByLabel("Confidence after").fill("95");
    await click([1, 4, 6, 8, 9].includes(i) ? "Yes" : "No");
    const result = JSON.parse(await download("Export timeline ↓"));
    assert.equal(result.attempts, 3);
    assert.equal(result.repeatedChecks, 1);
    assert.equal(result.hints, 1);
    assert.equal(result.confidenceBefore, 35);
    assert.equal(result.confidenceAfter, 95);
    assert.equal(result.transferAccuracy, 1);
    assert.equal(result.representationChanges, 1);
    assert(result.timeToSolutionMs > 0);
    assert.equal(result.events.at(-1).kind, "transfer");
    await click("Replay");
    await btn("Pause").waitFor();
    await click("Live");
    await mobile();
    console.log(result.puzzle, "attempts, reframe, replay, transfer OK");
  }

  await goto("/lab/sculptor");
  await click("v1");
  await click("Activate");
  await click("Spread activation");
  await click("Switch to matrix");
  await click("v1 × v9");
  assert(await btn("Connect").isDisabled());
  await click("Relax constraint");
  await click("v1 × v9");
  await click("Connect");
  assert.equal(await btn("v9 × v1").innerText(), "0.50");
  await click("Restore constraint");
  await page.getByLabel("Compare snapshots").check();
  await mobile();
  await click("Switch to graph");
  await click("Switch to ring");
  await page.getByLabel("Hide labels").check();
  await see("What remains when the names disappear?");
  await page.getByLabel("Timeline").fill("3");
  await see("Weighted adjacency");
  await click("Save observation");
  await see("Saved · Open notebook");
  await goto("/lab/topology");
  await click("Invariant detective");
  await page.getByLabel(/Large graph/).check();
  await click("Signatures match");
  console.log("Sculptor, matrix, constraints, comparison and signatures OK");

  await goto("/lab/understanding");
  await page.getByLabel("Show all six seeds").check();
  const sweep = JSON.parse(await download("Export sweep ↓"));
  assert.equal(sweep.data.length, 26);
  for (const row of sweep.data) {
    const values = Array.from({ length: 6 }, (_, i) => row[sweep.seed + i]);
    assert.equal(row.S, values[0]);
    assert.equal(row.μ, values.reduce((a, b) => a + b, 0) / 6);
  }
  await goto("/lab/abstraction");
  await click("Analogy");
  for (const [i, answer] of ["0", "1", "2", "0", "1"].entries()) {
    await page
      .locator("article select")
      .nth(i + 1)
      .selectOption(answer);
  }
  await see("Structural correspondence");
  await mobile();
  await goto("/lab/attention");
  await page.getByLabel("Task").selectOption("glyph");
  await click("Adaptive");
  await click("Start trial");
  await page.waitForTimeout(900);
  await click("H / H");
  const [trial] = JSON.parse(await download("Export trials"));
  assert.equal(trial.task, "glyph");
  assert(trial.observations.length > 0);
  assert(trial.observations.every((o) => o.count <= trial.parameters.budget));
  assert.equal(
    trial.operations,
    trial.observations.reduce((count, o) => count + o.count, 0),
  );
  assert.equal(trial.scopes.length, trial.switches + 1);
  await goto("/lab/dynamics");
  await page.getByLabel(/Internal thought/).check();
  await click("Single step");
  const trace = JSON.parse(await download("Export trajectories"));
  assert.equal(trace.data.at(-1).t, 1);
  assert.equal(trace.internal, true);
  console.log(
    "Sweep means, analogy, attention accounting and trajectory export OK",
  );

  await goto("/research/library");
  const records = page.locator("article details.panel");
  assert.equal(await records.count(), 16);
  const topic = page.getByLabel(/^Topic/);
  assert.equal(await topic.locator("option").count(), 14);
  for (let i = 0; i < 13; i++) {
    await topic.selectOption(String(i));
    assert((await records.count()) > 0);
  }
  await goto("/research/notebook");
  await page.getByLabel("Title", { exact: true }).fill("Linked observations");
  await page.locator("#body").fill("Different representations");
  await page.getByLabel("Related entry").selectOption({ index: 1 });
  await page.getByLabel("Relationship").selectOption("Extends");
  await click("Add another link");
  await page.getByLabel("Related entry").selectOption({ index: 1 });
  await page.getByLabel("Relationship").selectOption("Questions");
  await click("Save entry");
  await page.reload({ waitUntil: "networkidle" });
  const notes = JSON.parse(await download("JSON"));
  const linked = notes.find((e) => e.title === "Linked observations");
  assert.deepEqual(
    linked.links.map((l) => l.relation),
    ["Extends", "Questions"],
  );
  assert((await download("Markdown")).includes("Questions →"));
  await mobile();
  console.log("Topic filters, typed notebook links and Markdown export OK");

  await goto("/research/hypotheses");
  await page.getByRole("button", { name: /Testable prediction/ }).click();
  await page.getByText("Inspect linked outcomes").click();
  const evidence = page.getByLabel(/^Evidence for/);
  assert.equal(await evidence.count(), 44);
  const id = (await evidence.first().getAttribute("aria-label")).slice(
    "Evidence for ".length,
  );
  await evidence.first().selectOption("against");
  await click("Save hypothesis");
  const registry = JSON.parse(await download("JSON"));
  const hypothesis = registry.find((r) => r.title === "Testable prediction");
  assert.equal(hypothesis.evidence[id], "against");
  assert.equal(hypothesis.status, "Proposed");
  await mobile();
  console.log("Linked outcomes and independent hypothesis status OK");
  await goto("/research/experiments");
  await page
    .locator("summary")
    .filter({ hasText: "Control variables" })
    .click();
  await page.getByLabel(/Lock Noise/).check();
  assert(
    await page.getByRole("slider", { name: "Noise", exact: true }).isDisabled(),
  );
  await page.getByLabel("Independent variable").selectOption("lambda");
  await click("Run once");
  await see("Completed · saved locally");
  const costPair = JSON.parse(await download("JSON"));
  assert.equal(costPair.length, 8);
  assert(
    costPair.every(
      (row) =>
        row.configuration.lockedControls.includes("noise") &&
        row.configuration.noise === costPair[0].configuration.noise,
    ),
  );
  assert.equal(costPair[0].independentVariables.level, 1);
  assert.equal(costPair[4].independentVariables.level, 0);
  await page.getByLabel("Independent variable").selectOption("agent");
  await page.getByRole("slider", { name: "Trials", exact: true }).fill("80");
  await click("Save setup");
  await page.reload({ waitUntil: "networkidle" });
  await page.locator("aside .records button").first().click();
  await click("Run batch · 80");
  const progress = page.locator(".launch output").first();
  await page.waitForFunction(
    () => parseInt(document.querySelector(".launch output")?.textContent) > 0,
  );
  await click("Pause");
  await btn("Resume").waitFor();
  await page.waitForTimeout(200);
  const paused = await progress.innerText();
  await page.waitForTimeout(120);
  assert.equal(await progress.innerText(), paused);
  await click("Resume");
  await page.waitForFunction(
    (old) =>
      parseInt(document.querySelector(".launch output")?.textContent) > old,
    parseInt(paused),
  );
  await click("Cancel");
  await see("Canceled · completed trials saved");
  const partial = JSON.parse(await download("JSON"));
  assert(partial.length > 0 && partial.length < 320);
  const keys = partial.map((r) =>
    [r.seed, r.independentVariables.agent].join("/"),
  );
  assert.equal(new Set(keys).size, partial.length);
  await mobile();
  console.log("Pause, resume and partial export after cancellation OK");
  await page.getByRole("link", { name: /Analyze paired results/ }).click();
  await page.getByLabel("Held-out seeds only").uncheck();
  await click("Run analysis");
  await see("Archive report");
  const arena = JSON.parse(await download("JSON"));
  assert.equal(arena.metadata.origin, "arena");
  assert.equal(arena.count, new Set(partial.map((r) => r.seed)).size);
  assert.equal(arena.results.full.length, 3);
  console.log("Partial Arena batch matched by seed in Analysis OK");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Settings");
  await page.getByLabel("Reduced motion").check();
  await page.keyboard.press("Escape");
  await click("Language");
  await click("简体中文");
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.locator("html").getAttribute("lang"), "zh-CN");
  assert(await page.locator("html.still").count());
  await click("Menu");
  await page
    .locator(".popup")
    .getByRole("link", { name: "假说", exact: true })
    .click();
  await see("登记假说");
  console.log("Mobile Chinese navigation and reduced motion persistence OK");
}
