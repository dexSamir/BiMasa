import { testGuest } from "./guest.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch(),
  url = "http://127.0.0.1:4292";
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function open(ctx) {
  const p = await ctx.newPage();
  p.setDefaultTimeout(6500);
  await p.addInitScript(() => {
    const animate = Element.prototype.animate;
    window.transfers = [];
    Element.prototype.animate = function (...args) {
      if (
        this.matches(".transit,[data-discard-id]") &&
        args[1]?.duration === 285
      )
        window.transfers.push([
          this.matches(".transit") ? "back" : "face",
          this.textContent,
          args[0][0].transform,
          getComputedStyle(this).backgroundImage,
        ]);
      return animate.apply(this, args);
    };
  });
  await testGuest(p, await p.goto(url));
  await p.locator(".presence").waitFor();
  return p;
}
const count = (p) =>
  p.locator(".presence").evaluate((el) => parseInt(el.textContent));
const expectCount = (p, n) =>
  p.waitForFunction(
    (n) => parseInt(document.querySelector(".presence")?.textContent) === n,
    n,
  );
try {
  const ctx = await browser.newContext();
  const [a, b] = await Promise.all([open(ctx), open(ctx)]);
  const n = await count(a);
  assert.equal(
    await a.evaluate(() => sessionStorage.familyKey || localStorage.familyKey),
    await b.evaluate(() => sessionStorage.familyKey || localStorage.familyKey),
  );
  await expectCount(b, n);
  const other = await open(await browser.newContext());
  await expectCount(a, n + 1);
  await b.close();
  await a.waitForTimeout(250);
  assert.equal(await count(a), n + 1);
  await other.reload();
  await expectCount(other, n + 1);
  await other.close();
  await expectCount(a, n);
  console.log("same profile, distinct guest, disconnect, reload passed");
  for (const mode of ["Düello", "Klasik", "2×2 takım"]) {
    const p = await open(await browser.newContext());
    await click(p, "Oyunlar");
    await p.locator(".cover").first().click();
    await click(p, mode);
    await p.locator(".mode").nth(1).click();
    await click(p, "Hazırım");
    await p.locator(".card-hand").waitFor();
    await expectCount(a, n + 1);
    for (let j = 0; j < 60; j++) {
      const events = await p.evaluate(() => window.transfers);
      if (
        events.some((e) => e[0] === "back") &&
        events.some((e) => e[0] === "face")
      )
        break;
      if (await p.locator(".color-option").count())
        await p.locator(".color-option").first().click();
      else if (await p.locator(".stock-card:enabled").count())
        await p.locator(".stock-card").click();
      else if (await p.locator(".uno-controls button.primary:enabled").count())
        await p.locator(".uno-controls button.primary:enabled").first().click();
      else if (await p.locator(".card-hand .playable:enabled").count()) {
        await p.locator(".card-hand .playable:enabled").first().click();
        await click(p, "Oyna");
      } else if (await p.getByText("Pas geç", { exact: true }).count())
        await click(p, "Pas geç");
      await p.waitForTimeout(300);
    }
    const events = await p.evaluate(() => window.transfers);
    console.log(
      mode,
      events.map((e) => e[0]),
    );
    assert(
      events.some((e) => e[0] === "back") &&
        events.some((e) => e[0] === "face"),
    );
    assert(
      events
        .filter((e) => e[0] === "back")
        .every((e) => e[1] === "" && e[3] !== "none"),
    );
    await p.close();
    await expectCount(a, n);
  }
} finally {
  await browser.close();
}
