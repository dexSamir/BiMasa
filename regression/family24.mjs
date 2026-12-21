import { testGuest } from "./guest.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { AxeBuilder } from "@axe-core/playwright";
const browser = await chromium.launch();
const click = (p, name) =>
  p
    .getByRole("button", { name, exact: typeof name === "string" })
    .first()
    .click();
const shot = async (p, name) => {
  const width = p.viewportSize().width;
  const theme = await p.locator("html").getAttribute("data-theme");
  await p.waitForTimeout(220);
  await p.screenshot({
    path:
      "test-results/screenshots/" +
      width +
      "-" +
      theme +
      "-" +
      name +
      ".png",
    fullPage: true,
  });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
};
const open = async (width, theme) => {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    hasTouch: width < 500,
  });
  const p = await context.newPage();
  p.setDefaultTimeout(5500);
  p.on("pageerror", (e) => console.log("error", e));
  await testGuest(p, await p.goto(process.env.FAMILY_URL || "http://127.0.0.1:4292"));
  await p.locator(".theme select").selectOption(theme);
  await click(p, "Arkadaşlar");
  await click(p, /Keşifte görünürlük · Kapalı/);
  await click(p, "BiMasa");
  return p;
};
try {
  const a = await open(1440, "light"),
    b = await open(390, "dark");
  for (const p of [a, b]) {
    await p.getByRole("button", { name: "Oyunlar", exact: true }).click();
    await p.locator(".cover").first().click();
    await click(p, "2×2 takım");
    await p.locator(".mode").first().click();
  }
  await click(a, "Boş yerleri botla doldur");
  for (const p of [a, b]) await click(p, "Hazırım");
  await a.locator(".card-hand").waitFor();
  assert.equal(await a.locator(".seats>[data-seat]").count(), 4);
  assert.equal(await a.locator(".seats .uno-opponent-hand").count(), 2);
  assert.equal(await a.locator(".seats [data-partner]").count(), 1);
  await a.locator(".uno-teammate-cards .uno-face").first().waitFor();
  assert.equal(await a.locator(".seats .uno-face").count(), 0);
  await a
    .locator('.current:is([data-seat="0"],[data-seat="1"]) .countdown')
    .waitFor({ timeout: 15000 });
  const ring = a.locator(".countdown circle").last();
  const initial = await ring.getAttribute("stroke-dashoffset");
  await a.waitForTimeout(650);
  assert(
    Number(await ring.getAttribute("stroke-dashoffset")) > Number(initial),
  );
  const value = "Selam! 👋 Birlikte oynayalım mı?";
  await a.getByLabel("Mesaj yaz").fill(value);
  await a.getByLabel("Mesaj yaz").press("Enter");
  await click(b, /Sohbeti aç/);
  await b.getByRole("log").getByText(value, { exact: true }).waitFor();
  await b.locator(".ops button").first().click();
  await b.getByLabel("Mesaj yaz").fill("Olur! 🎨");
  await click(b, "Gönder");
  await a.locator(".quote").waitFor();
  await shot(b, "free-chat");
  await click(b, "Sohbeti kapat");
  for (const [p, k] of [
    [a, 1],
    [b, 3],
  ]) {
    await shot(p, "team");
    await p.locator('[data-seat="' + k + '"] .playerHit').click();
    await shot(p, "player");
    await click(p, "Takip et");
    await p.getByText("Takibi bırak").waitFor();
    await shot(p, "follow");
    const audit = await new AxeBuilder({ page: p }).analyze();
    console.log(
      "team",
      p.viewportSize().width,
      audit.violations.map((v) => [v.id, v.nodes[0].target]),
    );
    assert.equal(audit.violations.length, 0);
    await click(p, "Takibi bırak");
    await click(p, "Bilgileri kapat");
  }
  await click(a, "Sohbet teması");
  await a.locator("input[type=color]").fill("#fff1aa");
  await click(a, "Geometri");
  await shot(a, "custom-theme");
  await click(a, "Uygula");
  assert.equal(await a.locator(".talk").getAttribute("data-pattern"), "2");
  assert.equal(
    await a
      .locator(".own .bubble")
      .first()
      .evaluate((el) => getComputedStyle(el).color),
    "rgb(0, 0, 0)",
  );
  await click(a, "Sohbet teması");
  await click(a, "Sıfırla");
  await click(a, "Uygula");
  assert.equal(await a.locator(".talk").getAttribute("data-pattern"), "1");
  await a.locator(".compose input").fill("👍".repeat(245));
  assert.equal(
    [...(await a.locator(".compose input").inputValue())].length,
    240,
  );
  await a.locator(".compose input").press("Enter");
  await a.locator(".bubble").last().getByText("👍".repeat(240)).waitFor();
  await shot(a, "max-message");
  console.log(
    "2×2, countdown, follow, mobile free text reply and length passed",
  );
} finally {
  await browser.close();
}
