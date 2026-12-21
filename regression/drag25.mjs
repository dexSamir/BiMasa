import { testGuest } from "./guest.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const pages = [];
  for (let i = 0; i < 2; i++) {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 1100 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(5000);
    await testGuest(p, await p.goto(process.env.FAMILY_URL || "http://127.0.0.1:4292"));
    await p.getByRole("button", { name: "Oyunlar", exact: true }).click();
    await p.locator(".cover").first().click();
    await p.locator(".mode").first().click();
    pages.push(p);
  }
  for (const p of pages)
    await p.getByRole("button", { name: "Hazırım" }).click();
  await pages[0].locator(".card-hand").waitFor();
  let dragged = false;
  for (let j = 0; j < 40 && !dragged; j++) {
    const p =
      pages[
        Number(await pages[0].locator(".uno-game").getAttribute("data-turn"))
      ];
    const board = p.locator(".uno-game");
    const version = await board.getAttribute("data-version");
    const card = p.locator(".card-hand .playable").first();
    if (await card.count()) {
      const id = await card.getAttribute("data-piece-id");
      const start = await card.boundingBox(),
        end = await p.locator(".target-pile").boundingBox();
      await p.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
      await p.mouse.down();
      await p.mouse.move(end.x + end.width / 2, end.y + end.height / 2, {
        steps: 24,
      });
      await p.mouse.up();
      if (await p.locator(".color-option").count())
        await p.locator(".color-option").first().click();
      for (const q of pages)
        await q.locator('[data-discard-id="' + id + '"]').waitFor();
      dragged = true;
    } else if (await p.locator(".stock-card:enabled").count())
      await p.locator(".stock-card").click();
    else {
      await p
        .locator(".uno-controls button")
        .filter({ hasText: /Pas geç|Kart çek|Renk seç/ })
        .first()
        .click();
      if (await p.locator(".color-option").count())
        await p.locator(".color-option").first().click();
    }
    for (const q of pages)
      await q
        .locator('.uno-game:not([data-version="' + version + '"])')
        .waitFor();
  }
  assert(dragged);
  console.log("UNO drag accepted and discard synchronized in both browsers");
} finally {
  await browser.close();
}
