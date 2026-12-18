import { researchChecks } from "./research.mjs";
import { persistenceChecks } from "./persistence.mjs";
import { workflows } from "./workflows.mjs";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const base = process.env.BASE_URL || "http://127.0.0.1:3108";
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH,
});
const page = await browser.newPage({ acceptDownloads: true });
const failures = [];
page.on("pageerror", (err) => failures.push(err.message.slice(0, 500)));
page.on("console", (m) => {
  if (m.type() === "error") failures.push(m.text().slice(0, 250));
});
page.setDefaultTimeout(12000);
const goto = async (path) => {
  const res = await page.goto(base + path, { waitUntil: "networkidle" });
  assert.equal(res?.status(), 200);
  await page.locator("h1").first().waitFor();
};
const btn = (name) => page.getByRole("button", { name, exact: true }).first();
const click = (name) => btn(name).click();
const see = async (s) =>
  page
    .getByText(s, { exact: false })
    .filter({ visible: true })
    .first()
    .waitFor();
const download = async (name) => {
  const file = page.waitForEvent("download");
  await click(name);
  return readFile(await (await file).path(), "utf8");
};
try {
  const routes = [
    "/",
    "/theory",
    "/about",
    ...[
      "topology",
      "understanding",
      "abstraction",
      "attention",
      "insight",
      "dynamics",
      "meta-reasoning",
      "sculptor",
    ].map((x) => "/lab/" + x),
    ...[
      "library",
      "notebook",
      "hypotheses",
      "experiments",
      "learning",
      "studies",
      "analysis",
      "team",
      "reports",
    ].map((x) => "/research/" + x),
  ];
  if (!process.env.SKIP_LAYOUT) {
    for (const path of routes) {
      await goto(path);
      for (const width of [1366, 390]) {
        await page.setViewportSize({ width, height: 860 });
        await page.waitForTimeout(100);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        if (overflow > 2)
          failures.push("Overflow " + path + " " + width + "px +" + overflow);
      }
      console.log(path, "OK");
    }
  }
  if (!process.env.READ_ONLY && !process.env.ONLY_PERSISTENCE) {
    await page.setViewportSize({ width: 1350, height: 900 });
    await researchChecks({ page, btn, click, see, goto, download });
  }
  if (!process.env.READ_ONLY && !process.env.ONLY_RESEARCH)
    await persistenceChecks({ page, goto, click, see, download });
  if (
    !process.env.READ_ONLY &&
    !process.env.ONLY_PERSISTENCE &&
    !process.env.ONLY_RESEARCH
  ) {
    await page.setViewportSize({ width: 1350, height: 900 });
    await goto("/");
    await click("Pause");
    await click("Local");
    await click("Global");
    await click("Restart");
    await click("Language");
    await click("简体中文");
    await see("进入实验室");
    await page.reload({ waitUntil: "networkidle" });
    await see("进入实验室");
    await click("Language");
    await click("English");
    await click("Laboratories");
    await page.getByRole("link", { name: /Topology Playground/ }).click();
    await see("Graph tools");
    const nodeCount = () => page.locator("svg.network g[role=button]").count();
    assert.equal(await nodeCount(), 9);
    await click("Add node");
    assert.equal(await nodeCount(), 10);
    await click("Undo");
    assert.equal(await nodeCount(), 9);
    await click("v1");
    await click("v2");
    await click("Disconnect");
    await click("v1");
    await click("v2");
    await click("Connect");
    await click("v1");
    await click("v2");
    await click("Merge");
    assert.equal(await nodeCount(), 8);
    await click("Expand");
    assert.equal(await nodeCount(), 9);
    const box = await btn("v1").boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 90, box.y + 100, { steps: 12 });
    await page.mouse.up();
    await see("Deform");
    await click("Save observation");
    await see("Saved · Open notebook");
    for (const tab of [
      "Continuous deformation",
      "Invariant detective",
      "Persistent structure",
    ])
      await click(tab);
    console.log("Navigation, language, graph edits, drag, restore OK");
    await goto("/lab/understanding");
    await click("Concept construction");
    await click("Vector");
    await click("Basis");
    await click("Add relationship");
    await see("Vector → Prerequisite → Basis");
    await click("Coherence vs. connectivity");
    await click("Yes");
    await see("1 / 1");
    await goto("/lab/abstraction");
    await click("Abstract");
    await click("Expand");
    await click("Generalization");
    await goto("/lab/attention");
    await click("Global");
    await click("Start trial");
    await click("Top left");
    await see("Last observations");
    await page.getByLabel("Task").selectOption("mislead");
    await click("Run the sampling agent");
    await see("Local mean");
    await goto("/lab/insight");
    await click("Start puzzle");
    for (const i of [6, 9, 21, 6, 18]) await click("Point " + i);
    await click("Check solution");
    await see("Solved");
    await click("Yes");
    await click("Save timeline");
    await goto("/lab/dynamics");
    await click("Start");
    await page.waitForTimeout(800);
    await click("Pause");
    assert(!(await page.getByText("t = 0 ·").count()));
    console.log("Concept construction, task checks, dynamics OK");
    await goto("/research/hypotheses");
    await page.getByLabel("Title", { exact: true }).fill("Testable prediction");
    await page.locator("#body").fill("Fixed search has fewer failures");
    await page
      .getByPlaceholder("Specify an observable counterexample.")
      .fill("More failures for fixed search");
    await click("Save hypothesis");
    await see("Saved locally");
    await goto("/research/experiments");
    await page
      .getByLabel("Linked hypothesis")
      .selectOption({ label: "Testable prediction" });
    await click("Run batch · 8");
    await see("Completed · saved locally");
    const data = JSON.parse(await download("JSON"));
    assert.equal(data.length, 32);
    assert(data.every((r) => r.hypothesisId && r.algorithmVersion));
    assert.equal((await download("CSV")).trim().split("\n").length, 33);
    await click("Save run to notebook");
    await click("Run once");
    await see("Completed · saved locally");
    const repeat = JSON.parse(await download("JSON"));
    assert.deepEqual(
      data.slice(0, 4).map((r) => r.visited),
      repeat.map((r) => r.visited),
    );
    await page.getByLabel("Independent variable").selectOption("budget");
    await click("Run once");
    await see("Completed · saved locally");
    const pair = JSON.parse(await download("JSON"));
    assert.equal(pair.length, 8);
    assert(
      pair
        .slice(4)
        .every(
          (r) =>
            r.configuration.budget === 10 && r.status === "budget_exceeded",
        ),
    );
    await page.getByLabel(/^Dependent variable/).selectOption("success");
    await see("95% Wilson");
    await page.reload({ waitUntil: "networkidle" });
    await see("Local history");
    console.log("Worker, storage, reproducibility and exports OK");
    await goto("/research/notebook");
    await see("Deform");
    await page.getByLabel("Title", { exact: true }).fill("Research note");
    await page.locator("#body").fill("## Model\n\n$x^2$");
    await click("Preview");
    await page.locator(".katex").first().waitFor();
    await click("Save entry");
    await see("Saved locally");
    await page.reload({ waitUntil: "networkidle" });
    await see("Research note");
    await page
      .getByRole("button", { name: /Research note/ })
      .first()
      .click();
    await page.locator("#body").fill("Revision");
    await click("Save entry");
    await see("Revision history · 1");
    const notes = JSON.parse(await download("JSON"));
    assert(notes.some((n) => n.body === "Revision" && n.history.length === 1));
    await goto("/research/library");
    await page.locator("summary").first().click();
    await page.locator("textarea").first().fill("Interesting");
    await page.reload({ waitUntil: "networkidle" });
    await page.locator("summary").first().click();
    assert.equal(
      await page.locator("textarea").first().inputValue(),
      "Interesting",
    );
    console.log("Hypothesis, notes, revisions, literature OK");
    await workflows({ page, goto, btn, click, see, download });
  }
  assert.deepEqual([...new Set(failures)], []);
} catch (e) {
  console.error(failures);
  console.log(
    await page
      .locator("body")
      .innerText()
      .then((t) => t.slice(0, 1000)),
  );
  throw e;
} finally {
  await browser.close();
}
