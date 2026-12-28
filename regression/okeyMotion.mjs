import { testGuest } from "./guest.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 950 },
    reducedMotion: "no-preference",
  });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await testGuest(p, await p.goto(`http://127.0.0.1:${process.env.BM_TEST_PORT ?? 4292}`));
  await p.locator(".theme select").selectOption("dark");
  await p.getByRole("button", { name: "Oyunlar", exact: true }).click();
  await p.locator(".cover").nth(1).click();
  await p.locator(".mode").nth(1).click();
  await p.getByRole("button", { name: "Hazırım" }).click();
  await p.locator(".rack").waitFor();
  await p.evaluate(() => {
    window.moves = [];
    new MutationObserver((records) => {
      for (const r of records)
        for (const el of r.addedNodes)
          if (el.dataset?.flight)
            moves.push([el.dataset.actor, el.dataset.flight, el.textContent]);
    }).observe(document.body, { childList: true, subtree: true });
  });
  const snap = async (name) =>
    p.screenshot({
      path: "test-results/screenshots/" + name + ".png",
      fullPage: true,
    });
  for (let i = 0; i < 32; i++) {
    if (i) {
      await p
        .locator(".handResult,[data-source=draw]:enabled")
        .first()
        .waitFor();
      if (await p.locator(".handResult").count()) break;
      if (i === 1) {
        await p.waitForTimeout(300);
        await snap("okey-table");
      }
      await p.locator("[data-source=draw]").press("Enter");
      await p.locator(".handResult,.rackLine:has-text('15')").first().waitFor();
      if (await p.locator(".handResult").count()) break;
    }
    await p
      .locator(".rack [data-tile]")
      .first()
      .dragTo(p.locator('[data-drop="0"]'));
  }
  await p.locator(".handResult").waitFor();
  await p.waitForTimeout(500);
  const moves = await p.evaluate(() => window.moves);
  console.log("Flight count", moves.length);
  for (const seat of ["0", "1", "2", "3"]) {
    assert(moves.some(([s, k]) => s === seat && ["draw", "take"].includes(k)));
    const sent = moves.some(([s, k]) => s === seat && ["discard", "finish"].includes(k));
    assert.equal(sent, seat !== "0", "Only remote discards should fly after a drag");
  }
  assert(moves.every(([, k, t]) => k !== "draw" || !t));
  assert.equal(await p.locator(".handResult tbody tr").count(), 4);
  assert.equal(await p.locator(".melds .tile").count(), 14);
  assert(await p.getByText("Oyun sonrası sohbet", { exact: true }).isVisible());
  await snap("okey-result");
  await p.reload();
  await p.locator(".handResult").waitFor();
  assert.equal(await p.locator("[data-flight]").count(), 0);
  await p.setViewportSize({ width: 375, height: 820 });
  await p.waitForTimeout(400);
  await snap("okey-mobile");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert(
    (await p.locator(".chatOpen").boundingBox()).y >=
      (await p
        .locator(".handResult")
        .evaluate((el) => el.getBoundingClientRect().bottom)),
  );
  await p.locator(".chatOpen").click();
  const input = p.getByPlaceholder("Mesaj yaz");
  await input.fill("Güzel el");
  await input.press("Enter");
  await p.getByText("Güzel el", { exact: true }).waitFor();
  await p.getByRole("button", { name: "Sohbeti kapat" }).click();
  await p.getByRole("button", { name: "Tekrar oyna" }).click();
  await p.getByRole("button", { name: "Hazırım" }).click();
  const joker = p.locator('[data-tile="1"]');
  await joker.locator(".jokerBack").waitFor();
  await joker.dblclick();
  await joker.locator(".tile-print").waitFor();
  await joker.dblclick();
  await joker.locator(".jokerBack").waitFor();
  await p.locator('[data-tile="52"]').dblclick();
  assert.equal(await p.locator(".rack .jokerBack").count(), 2);
  await p.locator('[data-tile="52"]').dragTo(p.locator("[data-finish]"));
  await p.getByText("Kazandın!", { exact: true }).waitFor();
  assert.equal(await p.locator(".melds section").count(), 7);
  assert.deepEqual(
    await p.locator("tbody tr td:last-child").allTextContents(),
    ["20", "16", "16", "16"],
  );
  await p.waitForTimeout(400);
  await snap("okey-pairs");
  await p.setViewportSize({ width: 1440, height: 950 });
  await p.getByRole("button", { name: "Tekrar oyna" }).click();
  await p.getByRole("button", { name: "Hazırım" }).click();
  await p.locator('[data-tile="34"]').waitFor();
  await p.waitForTimeout(500);
  await snap("pictured-hand");
  await p.locator('[data-tile="92"]').dragTo(p.locator("[data-finish]"));
  await p
    .getByText(/El bitmedi/)
    .first()
    .waitFor();
  await p.locator('[data-tile="34"]').dragTo(p.locator("[data-finish]"));
  await p.getByText("Kazandın!", { exact: true }).waitFor();
  assert.equal(await p.locator(".melds .tile").count(), 14);
  await p.waitForTimeout(500);
  assert.equal(await p.locator(".toast").count(), 0);
  await snap("pictured-win");
  assert.deepEqual(errors, []);
  console.log("Result groups", await p.locator(".melds section").count());
} finally {
  await browser.close();
}
