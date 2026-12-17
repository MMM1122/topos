import assert from "node:assert/strict";

export async function persistenceChecks({ page, goto, click, see, download }) {
  await goto("/lab/topology#persistence");
  const lab = page.locator(".ph-lab");
  const ready = () => lab.locator(".ph-space").waitFor();
  const json = async () => JSON.parse(await download("JSON"));
  const source = async (v) => {
    await lab.getByLabel("Filtration source").selectOption(v);
    await ready();
  };
  const expectBetti = async (values) =>
    assert.deepEqual((await json()).betti, values);
  const mobile = async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 2,
      ),
      "Persistence lab overflows on mobile",
    );
    await page.setViewportSize({ width: 1350, height: 900 });
  };
  await ready();
  const tetra = await json();
  assert.equal(tetra.mode, "tetra");
  assert.equal(tetra.field, "F2");
  assert.deepEqual(tetra.betti, [1, 0, 1]);
  assert.equal(tetra.threshold, 0.45);
  assert.equal(tetra.intervals[0].cycle.length, 4);
  await lab.getByRole("slider", { name: "Rotate view" }).fill("147");
  assert.deepEqual((await json()).intervals, tetra.intervals);
  await click("Next event");
  await expectBetti([1, 0, 0]);
  await click("Previous");
  await lab.getByLabel("Show intervals").selectOption("1");
  await expectBetti([1, 3, 0]);
  await lab.getByLabel("Show intervals").selectOption("2");
  await click("Show diagram");
  await lab.getByRole("img", { name: "Persistence diagram" }).waitFor();
  await mobile();
  await click("Show barcode");
  await click("Save persistence observation");
  await see("Saved · Open notebook");
  await source("sphere");
  await expectBetti([1, 0, 0, 1]);
  await lab.getByRole("button", { name: /^Death/ }).click();
  await expectBetti([1, 0, 0, 0]);
  await source("loop");
  await expectBetti([1, 1, 0]);
  assert((await download("CSV")).includes("1,0.2,0.9"));
  await click("Edit simplex times");
  const input = lab.getByLabel("Simplex rows");
  await input.fill("0 1 2 3\n1 1 2");
  await click("Compute filtration");
  await lab
    .getByRole("alert")
    .getByText(/face is listed later/)
    .waitFor();
  await input.fill("0 1 2\n0 1 3\n0 2 3\n2 1 2 3");
  await click("Compute filtration");
  await expectBetti([1, 1, 0]);
  await click("Next event");
  await expectBetti([1, 0, 0]);
  await lab.getByLabel("Highest homology group").selectOption("5");
  await ready();
  assert.equal((await json()).betti.length, 6);
  await mobile();
  await source("edges");
  const graph = await json();
  assert.equal(graph.vertices.length, 9);
  await click("Graph surgery");
  await click("Add node");
  await click("Persistent homology");
  await ready();
  assert.equal((await json()).vertices.length, 10);
  await source("flag");
  const flag = await json();
  assert(flag.cells.some((s) => s.vertices.length === 3));
  await source("rips");
  const cloud = await json();
  assert(cloud.seed !== undefined);
  const circle = lab.locator("svg.ph-space circle").first();
  await circle.scrollIntoViewIfNeeded();
  const box = await circle.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x - 48, box.y + 32, { steps: 7 });
  await page.mouse.up();
  await ready();
  const moved = await json();
  assert(moved.manuallyMoved);
  assert.notDeepEqual(moved.source.points, cloud.source.points);
  await click("Reset points");
  assert.deepEqual((await json()).intervals, cloud.intervals);
  await click("Play");
  await click("Pause");
  await lab.getByLabel("Highest homology group").selectOption("4");
  await lab.getByRole("slider", { name: "Points", exact: true }).fill("16");
  await lab
    .getByRole("alert")
    .getByText(/exceeds/)
    .waitFor();
  await lab.getByLabel("Highest homology group").selectOption("1");
  await ready();
  assert.equal((await json()).vertices.length, 16);
  await click("Language");
  await click("简体中文");
  await see("最高同调群");
  await mobile();
  await click("Language");
  await click("English");
  await goto("/research/notebook");
  const note = JSON.parse(await download("JSON")).find((n) =>
    n.title.includes("Persistent homology"),
  );
  assert(note.body.includes("β2 = 1"));
  console.log(
    "Persistence worker, H0–H3, custom input, point edits, graph link, limits, mobile, translations and exports OK",
  );
}
