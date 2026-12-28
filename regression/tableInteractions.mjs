import assert from "node:assert/strict";
import { chromium } from "playwright";
import { testGuest } from "./guest.mjs";

const browser = await chromium.launch();
const errors = [];
async function guest() {
  const p = await browser.newPage({
    viewport: { width: 390, height: 850 },
    hasTouch: true,
  });
  p.setDefaultTimeout(12500);
  p.on("pageerror", (err) => errors.push(err.message));
  await testGuest(
    p,
    await p.goto(`http://127.0.0.1:${process.env.BM_TEST_PORT ?? 4292}`),
  );
  return p;
}
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function start(p, g, mode) {
  await click(p, "Oyunlar");
  await p.locator(".cover").nth(g).click();
  await p.locator(".mode").nth(mode).click();
  if (mode === 1) await click(p, "Hazırım");
}
async function swipe(p, from, to) {
  await from.scrollIntoViewIfNeeded();
  await from.click({ trial: true });
  const client = await p.context().newCDPSession(p);
  const [a, b] = await Promise.all([from.boundingBox(), to.boundingBox()]);
  for (let t of [0, 0.15, 0.4, 0.7, 1]) {
    const x = (a.x + a.width / 2) * (1 - t) + (b.x + b.width / 2) * t;
    const y = (a.y + a.height / 2) * (1 - t) + (b.y + b.height / 2) * t;
    await client.send("Input.dispatchTouchEvent", {
      type: t ? "touchMove" : "touchStart",
      touchPoints: [{ x, y }],
    });
  }
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await client.detach();
}
try {
  const a = await guest(),
    b = await guest();
  await start(a, 1, 0);
  const room = b.locator(".waitingGames article").filter({ hasText: "Okey" });
  await room.getByText(/1\/4/).waitFor();
  assert(
    await b.evaluate(
      () =>
        document.querySelector(".seed").getBoundingClientRect().top -
          document.querySelector(".waitingGames").getBoundingClientRect()
            .bottom >=
        18,
    ),
  );
  await click(b, "Masalar");
  await b.locator(".tableLobby").waitFor();
  await room.locator("button").click();
  await a
    .getByText(/2 \/ 4/)
    .first()
    .waitFor();
  console.log("Quick room listed and joined");
  const p = await guest();
  await start(p, 1, 1);
  await p.locator(".rack").waitFor();
  assert.equal(await p.locator("[data-slot]").count(), 26);
  const tile = p.locator(".rack [data-tile]").first(),
    gap = p.locator(".gapSlot").last();
  const id = await tile.getAttribute("data-tile"),
    slot = await gap.getAttribute("data-slot");
  assert.equal(
    await gap.evaluate((el) => getComputedStyle(el).cursor),
    "default",
  );
  await swipe(p, tile, gap);
  await p.locator(`[data-slot="${slot}"][data-tile="${id}"]`).waitFor();
  await swipe(p, tile, p.locator('[data-drop="0"]'));
  await p.locator(".rack [data-tile]").nth(14).waitFor({ state: "detached" });
  await p.locator("[data-source=take]:enabled").waitFor();
  const target = await gap.getAttribute("data-slot");
  await swipe(p, p.locator("[data-source=take]"), gap);
  await p.locator(`[data-slot="${target}"][data-tile]`).waitFor();
  await p.locator(".chatOpen").click();
  const sheet = p.locator(".talkSheet[open]");
  await sheet.waitFor();
  await p.waitForTimeout(300);
  const box = await sheet.boundingBox();
  assert(
    box.y > 100 && box.width === 390 && Math.abs(box.y + box.height - 850) < 2,
    JSON.stringify(box),
  );
  await click(p, "Sohbeti kapat");
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.locator('[data-slot="31"]').waitFor();
  assert.equal(await p.locator(".rack [data-tile]").count(), 15);
  console.log("Rack, fast touch moves, take, discard, chat and resize passed");
  let played = false;
  for (let attempt = 0; attempt < 8; attempt++) {
    const u = await guest();
    await start(u, 0, 1);
    await u.locator(".card-hand").waitFor();
    const card = u.locator(".card-hand .playable").first();
    if (!(await card.count())) {
      await u.close();
      continue;
    }
    await card.evaluate(async (el) => {
      await Promise.allSettled(
        el.getAnimations().map((animation) => animation.finished),
      );
    });
    const key = await card.getAttribute("data-piece-id");
    await swipe(u, card, u.locator(".target-pile"));
    await u.waitForFunction(
      (id) =>
        document.querySelector(".color-picker") ||
        !document.querySelector(`[data-piece-id="${id}"]`),
      key,
    );
    played = true;
    console.log("UNO touch play passed");
    assert.deepEqual(errors, []);
    break;
  }
  assert(played);
} finally {
  await browser.close();
}
