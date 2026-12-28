import { testGuest } from "./guest.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const errors = [];
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function open(width, g) {
  const p = await browser.newPage({
    viewport: { width, height: 900 },
    hasTouch: width < 500,
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(6000);
  await testGuest(p, await p.goto(process.env.FAMILY_URL || "http://127.0.0.1:4292"));
  await p.locator(".theme select").selectOption(width < 500 ? "dark" : "light");
  await p.getByRole("button", { name: "Oyunlar", exact: true }).click();
  await p.locator(".cover").nth(g).click();
  return p;
}
async function shot(p, name) {
  await p.waitForTimeout(370);
  const width = p.viewportSize().width;
  await p.screenshot({
    path: "test-results/screenshots/" + width + "-" + name + ".png",
    fullPage: true,
  });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    name + " overflow",
  );
}
try {
  for (const width of [390, 1440])
    for (const [g, count] of [
      [0, 10],
      [1, 4],
      [2, 8],
      [3, 10],
    ]) {
      const p = await open(width, g);
      if (g === 0) await click(p, "Klasik");
      if (g === 1) {
        await click(p, "2×2 takım");
        assert.equal(await p.getByLabel(/Döngüsel seri/).count(), 0);
      } else await p.getByLabel(/Oyuncu sayısı/).selectOption(String(count));
      if (g < 2)
        await p
          .locator('select:has(option[value="standard"])')
          .selectOption("standard");
      await p.locator(".mode").nth(1).click();
      await click(p, "Hazırım");
      await p.locator([".card-hand", ".rack", ".mafiaBoard", ".party"][g]).waitFor();
      assert.equal(await p.locator(".game [data-seat]").count(), count);
      if (g === 1) {
        const bounds = await p
          .locator(".rack button")
          .evaluateAll((els) =>
            els.map((el) => el.getBoundingClientRect().toJSON()),
          );
        assert(bounds[16].top >= bounds[0].bottom - 1);
        await p.locator(".rackOptions summary").click();
        await click(p, "Atılan taşlar");
        await p.locator(".pileHistory[open]").waitFor();
        await click(p, "Kapat");
      }
      if (g === 2) {
        await click(p,"Rolünü göster");
        await click(p,"Rolünü gizle");
      }
      await shot(p, ["classic10", "pairs", "party8", "chain10"][g]);
      await p.close();
    }
  const trio = [];
  for (const width of [1440, 390, 768]) {
    const p = await open(width, 3);
    await click(p, "Çiz ve tahmin et");
    assert.equal(await p.locator(".mode").count(), 3);
    await p.locator(".mode").first().click();
    trio.push(p);
  }
  for (const p of trio) await click(p, "Hazırım");
  const [a, b, c] = trio;
  const choice = a.locator(".party>.flex>button").first();
  await choice.waitFor();
  const word = await choice.textContent();
  await choice.click();
  const canvas = a.locator(".studio canvas");
  await canvas.dragTo(canvas, {
    sourcePosition: { x: 20, y: 20 },
    targetPosition: { x: 112, y: 84 },
  });
  await click(a, "Çizimi gönder");
  await b.locator(".sketch").waitFor();
  await shot(b, "scored-guess");
  for (const p of [b, c]) {
    await p.locator(".party form input").fill(word);
    await p.locator(".party form button").click();
  }
  await a.getByText("Cevap · " + word).waitFor();
  await shot(a, "scored-recap");
  await b.locator(".party>.flex>button").first().waitFor({ timeout: 9000 });
  assert.deepEqual(errors, []);
  console.log(
    "Maximum rosters, partnership rack geometry, previews, human scoring, drawer rotation passed",
  );
} finally {
  await browser.close();
}
