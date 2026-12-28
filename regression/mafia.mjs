import { testGuest } from "./guest.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const url = `http://127.0.0.1:${process.env.BM_TEST_PORT ?? 4292}/`;
const errors = [];
async function page(width = 1280) {
  const p = await browser.newPage({ viewport: { width, height: 920 } });
  p.on("pageerror", (err) => errors.push(err.message));
  p.setDefaultTimeout(10000);
  await testGuest(p, await p.goto(url));
  await p.locator(".theme select").selectOption("dark");
  return p;
}
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function start(p, g, count, mode) {
  await click(p, "Oyunlar");
  await p.locator(".cover").nth(g).click();
  if (count) await p.getByLabel(/Oyuncu sayısı/).selectOption(String(count));
  await p.locator(".mode").nth(mode).click();
}
try {
  const pages = await Promise.all([1280, 375, 1024, 768].map(page));
  const p = pages[0];
  assert.equal(
    await p.locator("link[rel=icon]").getAttribute("href"),
    "/favicon.svg",
  );
  assert.equal(
    (await p.request.get(url + "favicon.svg")).headers()["content-type"],
    "image/svg+xml",
  );
  for (const q of pages) await start(q, 2, 4, 0);
  const all = (fn) => Promise.all(pages.map(fn));
  const phase = (name) =>
    all((q) => q.locator('[data-phase="' + name + '"]').waitFor());
  await all((q) => click(q, "Hazırım"));
  await phase("deal");
  await all((q) => click(q, "Rolünü göster"));
  const roles = await all((q) =>
    q.locator(".roleCard").getAttribute("data-role"),
  );
  assert.equal(new Set(roles).size, 4);
  const mafia = roles.indexOf("mafia"),
    citizen = roles.indexOf("citizen"),
    detective = roles.indexOf("detective");
  await all((q) => click(q, "Rolümü aldım"));
  await phase("night");
  await pages[detective].reload();
  await phase("night");
  await all((q) => click(q, "Rolünü göster"));
  assert.deepEqual(
    await all((q) => q.locator(".roleCard").getAttribute("data-role")),
    roles,
  );
  await pages[1].screenshot({ path: "test-results/mafia-night.png" });
  await all(async (q, k) => {
    if (k !== citizen)
      await q
        .locator('[data-seat="' + (k === detective ? mafia : citizen) + '"]')
        .click();
    await q.locator(".mafiaAction .primary").click();
  });
  await phase("day");
  await pages[1].locator(".dayHint").waitFor();
  assert.equal(await pages[1].locator(".talkSheet[open]").count(), 0);
  await pages[detective]
    .getByText(/· Mafya$/)
    .first()
    .waitFor();
  await p.screenshot({ path: "test-results/mafia-day.png" });
  await all((q) => click(q, "Oylamaya hazırım"));
  await phase("vote");
  await pages[detective].locator(`[data-seat="${mafia}"]`).click();
  await pages[detective].locator(".mafiaAction .primary").click();
  await p.locator(`[data-seat="${mafia}"] .voteCount`, { hasText: "1 oy" }).waitFor();
  await all(async (q, k) => {
    if (k === detective) return;
    await q
      .locator('[data-seat="' + (k === mafia ? citizen : mafia) + '"]')
      .click();
    await q.locator(".mafiaAction .primary").click();
  });
  await phase("end");
  await all((q) => q.getByText("Şehir kazandı").waitFor());
  console.log(
    "4-player roles, rejoin, protected target, investigation, vote and result passed",
  );
  await all((q) => q.close());
  const t = await page(360);
  await start(t, 2, 8, 1);
  await click(t, "Hazırım");
  await click(t, "Rolünü göster");
  await t.waitForTimeout(550);
  await t.screenshot({ path: "test-results/mafia-eight.png" });
  assert(
    await t.evaluate(() => {
      const boxes = [...document.querySelectorAll(".mafiaSeat,.roleCard")].map(
        (n) => n.getBoundingClientRect(),
      );
      return boxes.every((r, i) =>
        boxes
          .slice(i + 1)
          .every(
            (s) =>
              s.left >= r.right ||
              s.right <= r.left ||
              s.top >= r.bottom ||
              s.bottom <= r.top,
          ),
      );
    }),
  );
  await t.close();
  const o = await page();
  await start(o, 1, null, 1);
  await click(o, "Hazırım");
  const tile = o.locator(".rack [data-tile]").first();
  await tile.dragTo(o.locator('[data-drop="0"]'));
  await o.locator(".rack [data-tile]").nth(14).waitFor({ state: "detached" });
  const id = await tile.getAttribute("data-tile");
  const gap = o.locator(".gapSlot").first(),
    slot = await gap.getAttribute("data-slot");
  await tile.hover();
  await o.mouse.down();
  await gap.hover();
  await o.locator("[data-hit]").waitFor();
  await o.locator('[data-drop="1"] .tile:not(.emptyTile)').waitFor();
  assert.equal(await o.locator("[data-hit]").getAttribute("data-slot"), slot);
  await o.mouse.up();
  assert.equal(
    await o.locator('[data-slot="' + slot + '"]').getAttribute("data-tile"),
    id,
  );
  console.log("Okey drag persisted across bot turns");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
