import { testGuest } from "./guest.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { AxeBuilder } from "@axe-core/playwright";
const browser = await chromium.launch(),
  origin = `http://127.0.0.1:${process.env.BM_TEST_PORT ?? 4292}`;
const shot = async (p, n) => {
  await p.waitForTimeout(220);
  await p.screenshot({
    path: "test-results/screenshots/" + n + ".png",
    fullPage: true,
  });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    n,
  );
};
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const errors = [];
async function open(width) {
  const p = await (
    await browser.newContext({
      viewport: { width, height: 960 },
      hasTouch: width < 500,
    })
  ).newPage();
  p.setDefaultTimeout(8500);
  p.on("pageerror", (e) => errors.push(e.message));
  await testGuest(p, await p.goto(origin));
  await p.locator(".theme select").selectOption("dark");
  await btn(p, "Oyunlar").click();
  await p.locator(".cover").nth(3).click();
  await btn(p, "Çiz ve tahmin et").click();
  await p.locator(".mode").first().click();
  return p;
}
try {
  const pages = [await open(1440), await open(390), await open(1000)];
  for (const p of pages) await btn(p, "Hazırım").click();
  for (let k = 0; k < 18; k++) {
    const p = pages[k % 3],
      a = pages[(k + 1) % 3],
      b = pages[(k + 2) % 3];
    const choice = p.locator(".drawingParty>.flex button").first();
    await p.locator(".drawingParty>.flex button,.result").first().waitFor();
    if (await p.locator(".result").count()) break;
    const word = await choice.textContent();
    await choice.click();
    const paper = p.locator(".studio canvas");
    await paper.waitFor();
    async function line(x, y) {
      await paper.scrollIntoViewIfNeeded();
      const box = await paper.boundingBox();
      await p.mouse.move(box.x + x, box.y + y);
      await p.mouse.down();
      await p.mouse.move(box.x + x + 55, box.y + y + 53, { steps: 6 });
      await p.mouse.up();
    }
    await line(35, 36);
    await a.locator(".sketch").waitFor();
    assert(!(await a.getByText(word, { exact: true }).count()));
    if (!k) {
      for (const [i, t] of [
        "Fırça",
        "Silgi",
        "Çizgi",
        "Dikdörtgen",
        "Daire",
        "Kare",
        "Elips",
        "Boya kovası",
      ].entries()) {
        await btn(p, t).click();
        const swatch = btn(p, "Renk " + (3 + i));
        await swatch.click();
        assert.equal(await swatch.getAttribute("aria-pressed"), "true");
        if (t === "Silgi") await btn(p, t).click();
        assert.equal(await btn(p, t).getAttribute("aria-pressed"), "true");
        if (i === 5) await btn(p, "Dolu").click();
        await line(45 + i * 64, 80 + (i % 3) * 62);
      }
      await btn(p, "Geri al").click();
      await btn(p, "Yinele").click();
      await btn(p, "Temizle").click();
      await btn(p, "Geri al").click();
      await p.waitForTimeout(450);
      const pixels = (el) => el.toDataURL();
      const hash = await paper.evaluate(pixels);
      assert(hash === (await a.locator(".sketch").evaluate(pixels)));
      await p.reload();
      await paper.waitFor();
      assert(hash === (await paper.evaluate(pixels)));
      await shot(p, "live-studio");
      await shot(a, "mobile-guess");
      console.log("tools, pixel parity, private word, reconnect passed");
      console.log(
        "axe",
        (await new AxeBuilder({ page: p }).analyze()).violations.map((v) => [
          v.id,
          v.nodes[0].target,
        ]),
      );
    }
    for (const q of [a, b]) {
      await q
        .locator(".drawingParty input")
        .fill(
          word
            .toLocaleLowerCase("tr")
            .replaceAll("ı", "i")
            .normalize("NFD")
            .replace(/\p{M}/gu, ""),
        );
      await q.locator(".drawingParty form button").click();
    }
    await p.getByText("Cevap · " + word, { exact: true }).waitFor();
    console.log("recap", k + 1);
  }
  await pages[0].locator(".result").waitFor();
  await shot(pages[0], "score-end");
  assert.deepEqual(errors, []);
  console.log("score finished");
} finally {
  await browser.close();
}
