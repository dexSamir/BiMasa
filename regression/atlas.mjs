import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const url = "http://127.0.0.1:4292/";
const errors = [];
async function page(width = 1280) {
  const p = await browser.newPage({ viewport: { width, height: 920 } });
  p.on("pageerror", (err) => errors.push(err.message));
  p.setDefaultTimeout(10000);
  await p.goto(url);
  await p.locator(".theme select").selectOption("dark");
  return p;
}
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function start(p, g, count, mode) {
  await click(p, "Etkinlikler");
  await p.locator(".cover").nth(g).click();
  if (count) await p.getByLabel(/Oyuncu sayısı/).selectOption(String(count));
  await p.locator(".mode").nth(mode).click();
}
try {
  const p = await page(1400);
  await start(p, 4, 6, 1);
  await click(p, "Hazırım");
  await p.locator(".atlasMap").waitFor();
  assert.equal(await p.locator(".atlasStop").count(), 32);
  for (const width of [1400, 1024, 768, 390, 320]) {
    await p.setViewportSize({ width, height: 960 });
    await p.waitForTimeout(180);
    await p.screenshot({ path: "test-results/atlas-" + width + ".png" });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      String(width),
    );
  }
  await click(p, "Bakü");
  await p.getByRole("dialog").waitFor();
  await click(p, "Kapat");
  await click(p, "Zar at");
  await p.locator(".tumble").first().waitFor();
  if ((await p.locator(".atlas").getAttribute("data-phase")) === "buy")
    await click(p, "Satın al");
  await click(p, "Takas");
  await p.getByText("Teklif gönder").waitFor();
  await click(p, "Kapat");
  if (await p.getByText("Tekrar atışa geç").count())
    await click(p, "Tekrar atışa geç");
  else await click(p, "Sırayı bitir");
  await p.locator(".atlas[data-phase=roll]").waitFor();
  const a = await page(),
    b = await page(390);
  for (const q of [a, b]) await start(q, 4, 2, 0);
  for (const q of [a, b]) await click(q, "Hazırım");
  await a.locator(".atlas").waitFor();
  const [actor, other] = (await a.getByText("Zar at", { exact: true }).count())
    ? [a, b]
    : [b, a];
  await click(actor, "Zar at");
  await other.locator(".tumble").first().waitFor();
  const dice = (q) =>
    q.locator(".atlasDie").evaluateAll((ds) => ds.map((d) => d.ariaLabel));
  assert.deepEqual(await dice(actor), await dice(other));
  await other.reload();
  await other.locator(".atlas").waitFor();
  assert.deepEqual(await dice(actor), await dice(other));
  assert.deepEqual(errors, []);
  console.log("Atlas responsive, practice, roll sync, reconnect OK");
} finally {
  await browser.close();
}
