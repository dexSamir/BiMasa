import { testGuest } from "./guest.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const base = "http://127.0.0.1:4292";
const errors = [];
const button = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function page(url = base) {
  const p = await browser.newPage({ viewport: { width: 1400, height: 1120 } });
  p.on("pageerror", (err) => errors.push(err.message));
  p.setDefaultTimeout(24000);
  await testGuest(p, await p.goto(url));
  await p.locator(".theme select").selectOption("dark");
  return p;
}
async function checkLayout(p, label) {
  for (const width of [1400, 375]) {
    await p.setViewportSize({ width, height: 1120 });
    await p.waitForTimeout(350);
    await p.screenshot({
      path: "test-results/" + label + width + ".png",
      fullPage: true,
    });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      label + " overflow " + width,
    );
  }
  await p.setViewportSize({ width: 1400, height: 1120 });
}
async function start(g, mode = 1, team = false) {
  const p = await page();
  await button(p, "Oyunlar");
  await p.locator(".cover").nth(g).click();
  if (team) await button(p, "2×2 takım");
  await p.locator(".mode").nth(mode).click();
  if (mode === 1) {
    await button(p, "Hazırım");
    await p.locator(".playArea").waitFor();
    assert.equal(await p.locator(".turnClock").count(), 0);
  }
  return p;
}
try {
  const p = await page();
  await p.locator("header .identity").click();
  await button(p, "Düzenle");
  await p.locator(".profileFields summary").click();
  await checkLayout(p, "editor");
  await p.locator(".profileFields button").nth(2).click();
  await p.locator('input[value="2"]').check();
  await p.locator("form select").selectOption("3");
  await button(p, "Kaydet");
  await p.getByText("Birlikte oynamayı seviyorum.").first().waitFor();
  await p.close();
  console.log("profile passed");
  const h = await start(0, 2);
  await h.locator(".invitePanel summary").click();
  const url = await h.locator(".invitePanel input").inputValue();
  const invalid = await page(
    url.slice(0, -1) + (url.endsWith("f") ? "0" : "f"),
  );
  await button(invalid, "Davete katıl");
  await invalid.getByText(/Davet geçersiz/).waitFor();
  assert.equal(await invalid.locator(".arenaPage").count(), 0);
  await invalid.close();
  const guest = await page(url);
  await button(guest, "Davete katıl");
  await Promise.all(
    [guest, h].map((t) =>
      t.getByText("Masa hazır!", { exact: true }).waitFor(),
    ),
  );
  await guest.close();
  await h.close();
  console.log("invitation passed");
  for (const g of [0, 1, 2, 3]) {
    const t = await start(g, 1, g === 0);
    await t
      .locator([".card-hand", ".rack", ".mafiaBoard", ".party"][g])
      .first()
      .waitFor();
    if (g === 0) {
      const card = t.locator(".card-hand .renk-card:not(.card-blue)").first();
      await card.waitFor();
      const color = () =>
        card.evaluate((el) => getComputedStyle(el).backgroundColor);
      const before = await color();
      await card.click();
      await t.mouse.move(0, 0);
      await t.waitForTimeout(300);
      assert.equal(await color(), before);
      assert.equal(
        await card.evaluate((el) => getComputedStyle(el).scale),
        "1.05",
      );
      assert.equal(
        await t.locator(".uno-teammate-cards .renk-card").count(),
        parseInt(await t.locator("[data-partner] small").innerText()),
      );
    }
    await checkLayout(t, "game" + g);
    if (g === 1) {
      await t.evaluate(() => {
        window.localFlights = [];
        new MutationObserver((records) => {
          for (const r of records)
            for (const node of r.addedNodes)
              if (node.dataset?.actor === "0")
                localFlights.push(node.dataset.flight);
        }).observe(document.body, { childList: true, subtree: true });
      });
      const rack = t.locator(".rack");
      const area = await rack.boundingBox();
      const drag = async (item, x, y) => {
        await item.hover();
        await t.mouse.down();
        await t.mouse.move(x, y, { steps: 8 });
      };
      await drag(
        rack.locator("[data-tile]").first(),
        area.x + area.width * 0.8,
        area.y - 45,
      );
      await t.locator('[data-drop="0"][data-aim]').waitFor();
      await t.mouse.up();
      await t.locator("[data-source=draw]:enabled").waitFor();
      const left = t.locator("[data-source=take]");
      const slot = rack.locator(".gapSlot").first();
      const top = await slot.boundingBox();
      await drag(left, top.x + top.width / 2, top.y + top.height / 2);
      await rack.locator("[data-hit]").waitFor();
      await t.mouse.move(top.x, area.y - 65);
      await t.mouse.up();
      await t.locator("[data-source=draw]:enabled").waitFor();
      const rect = await slot.boundingBox();
      await drag(
        t.locator("[data-source=draw]"),
        rect.x + rect.width / 2,
        rect.y + rect.height + 2,
      );
      const target = await rack.locator("[data-hit]").getAttribute("data-slot");
      await t.mouse.up();
      await rack.locator('[data-slot="' + target + '"][data-tile]').waitFor();
      await t.waitForTimeout(300);
      await rack
        .locator("[data-tile]")
        .first()
        .dragTo(t.locator('[data-drop="0"]'));
      await t.locator("[data-source=take]:enabled").waitFor();
      const destination = rack.locator(".gapSlot").first();
      const slotId = await destination.getAttribute("data-slot");
      await left.dragTo(destination);
      await rack.locator('[data-slot="' + slotId + '"][data-tile]').waitFor();
      await t.waitForTimeout(250);
      assert.deepEqual(await t.evaluate(() => localFlights), []);
    }
    await t.close();
    console.log("game", g, "passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
