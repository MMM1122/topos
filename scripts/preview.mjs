import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH,
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (err) => console.error(err));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 300));
  });
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(
      (process.env.BASE_URL || "http://127.0.0.1:3107") +
        (process.argv[2] || "/"),
      { waitUntil: "networkidle" },
    );
    await page.waitForTimeout(700);
    await page.screenshot({ path: "/tmp/topos" + width + ".png" });
  }
} finally {
  await browser.close();
}
