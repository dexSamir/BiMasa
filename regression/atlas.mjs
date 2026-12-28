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
  await p.addInitScript(() => {
    window.coinSounds = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && Math.abs(this.buffer.duration - 0.73) < 0.04)
        window.coinSounds++;
      return start.apply(this, args);
    };
  });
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
  if (count === 8)
    await p
      .locator(".atlasSetup")
      .screenshot({ path: "test-results/atlas-settings.png" });
  await p.locator(".mode").nth(mode).click();
}
try {
  const p = await page(1400);
  await start(p, 4, 8, 1);
  await click(p, "Hazırım");
  await p.locator(".atlasMap").waitFor();
  assert.equal(await p.locator(".atlasStop").count(), 40);
  assert.equal(await p.locator(".atlasPassport img").count(), 8);
  assert.equal(await p.getByRole("button", {name:/Mülkler/}).count(), 0);
  await p.waitForFunction(
    () =>
      [...document.querySelectorAll(".atlasFlag")].filter(
        (img) => img.naturalWidth > 0,
      ).length === 22,
  );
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
  await click(p, "Tahtayı büyüt");
  assert(await p.locator(".atlasMap").evaluate((el) => el.clientWidth >= 780));
  await click(p, "Tahtayı küçült");
  await p.setViewportSize({ width: 1400, height: 1000 });
  for (const [name, rate] of [
    ["İstanbul", "$610"],
    ["Şanghay", "$1100"],
    ["Su Şirketi", "$20"],
    ["IST Havalimanı", "$200"],
  ]) {
    await click(p, name);
    assert.equal(
      await p
        .locator(".atlasRates tbody tr:last-child td:last-child")
        .innerText(),
      rate,
    );
    if (name === "İstanbul")
      await p.screenshot({ path: "test-results/atlas-city.png" });
    await click(p, "Kapat");
  }
  await p.setViewportSize({ width: 320, height: 960 });
  await click(p, "IST Havalimanı");
  await p.getByRole("dialog").waitFor();
  await click(p, "Kapat");
  await click(p, "Zar at");
  await p.locator(".tumble").first().waitFor();
  assert(
    await p
      .locator(".atlasPawn")
      .evaluateAll((pawns) =>
        pawns.some((p) =>
          p.getAnimations().some((a) => a.effect.getKeyframes().length >= 5),
        ),
      ),
  );
  assert.equal(await p.locator('.atlasPawn[data-at="0"]').count(), 8);
  await p.waitForFunction(
    () => document.querySelector('.atlas[data-stage="result"]') !== null,
  );
  assert.equal(await p.locator('.atlasPawn[data-at="0"]').count(), 8);
  await p.locator(".atlas:not([data-stage])").waitFor();
  assert(
    await p
      .locator(".atlasDie")
      .evaluateAll(
        (ds) =>
          ds.length === 2 &&
          ds.every(
            (d) =>
              parseInt(getComputedStyle(d).backgroundPositionY) ===
              (Number(d.ariaLabel[0]) - 1) * 20,
          ),
      ),
  );
  if ((await p.locator(".atlas").getAttribute("data-phase")) === "buy") {
    await click(p, "Satın al");
    await p.locator(".atlasStop[data-owned]").waitFor();
    await click(p, "Takas");
    await p.setViewportSize({ width: 1440, height: 1000 });
    await p.screenshot({ path: "test-results/atlas-players.png" });
    await p.locator(".atlasPick button").first().click();
    await p.locator(".atlasGroup input[type=checkbox]").first().check();
    await p.locator(".atlasGroup input[type=number]").last().fill("30");
    await p.screenshot({ path: "test-results/atlas-create.png" });
    await click(p, "Teklif gönder");
    await p.locator(".atlasJournal button").first().click();
    await p.getByRole("dialog", { name: "Takas ayrıntıları" }).waitFor();
    assert.match(await p.locator(".atlasSheet").innerText(), /\$30/);
    await click(p, "Kapat");
    await p.setViewportSize({ width: 1440, height: 1100 });
    await p.waitForTimeout(700);
    await p.screenshot({ path: "test-results/atlas-trade.png" });
  }
  await p.close();
  const lobby = await page(),
    visitor = await page();
  await start(lobby, 4, 2, 3);
  const code = await lobby.locator(".atlasCode button").innerText();
  await click(visitor, "Oyunlar");
  await visitor.locator(".cover").nth(4).click();
  await visitor.getByLabel("Oda kodu").fill(code.trim());
  await click(visitor, "Kodla katıl");
  await visitor.locator(".atlasCode").waitFor();
  assert.equal(await visitor.locator(".atlasCode button").innerText(), code);
  await visitor.close();
  await lobby.close();
  const host = await page(1200);
  await click(host, "Oyunlar");
  await host.locator(".cover").nth(4).click();
  await host.setViewportSize({ width: 360, height: 900 });
  await host.locator(".atlasSetup summary").click();
  await host.getByRole("switch", { name: /Artan kira/ }).check();
  await click(host, "Sıfırla");
  assert(!(await host.getByRole("switch", { name: /Artan kira/ }).isChecked()));
  await host.locator(".atlasSetup summary").click();
  await host
    .locator(".atlasSetup")
    .screenshot({ path: "test-results/atlas-settings-mobile.png" });
  assert(
    await host.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await host.setViewportSize({ width: 1200, height: 920 });
  await host.getByLabel(/Başlangıç parası/).selectOption("3000");
  await host.getByRole("button", { name: /Büyük Dünya/ }).click();
  await host.getByRole("switch", { name: /Özel oda/ }).check();
  await host.getByRole("switch", { name: /Botlara izin/ }).uncheck();
  assert.equal(await host.locator(".mode").count(), 1);
  await host.locator(".mode").click();
  await host.locator(".invitePanel summary").click();
  const link = await host.getByLabel("Davet bağlantısı").inputValue();
  assert.equal(await host.getByText("Boş yerleri botla doldur").count(), 0);
  const guest = await page(390);
  await guest.goto(link);
  await click(guest, "Davete katıl");
  await click(host, "Hazırım");
  await click(guest, "Hazırım");
  await guest.locator(".atlasMap").waitFor();
  assert.equal(
    await guest.locator(".atlasPlayers span").first().innerText(),
    "$3000",
  );
  assert.equal(await guest.locator('.atlasStop[aria-label="Bakü"]').count(), 1);
  assert.equal(await guest.locator(".atlasStop").count(), 56);
  await guest.waitForFunction(() => {
    const flags = [...document.querySelectorAll(".atlasPassport img")];
    return flags.length === 12 && flags.every(img => img.naturalWidth &&
      img.offsetTop === flags[0].offsetTop && Number(getComputedStyle(img).opacity) < 1);
  });
  assert.equal(await guest.locator(".atlasStop .atlasFlag").count(), 40);
  await host.screenshot({
    path: "test-results/atlas-world.png",
    fullPage: true,
  });
  await guest.screenshot({
    path: "test-results/atlas-world-mobile.png",
    fullPage: true,
  });
  const currentSeat = async () => {
    await host.locator('.atlas[data-phase="roll"]').waitFor();
    return (await host.getByText("Zar at", { exact: true }).count())
      ? [host, guest]
      : [guest, host];
  };
  let [turn, partner] = await currentSeat();
  await click(partner, "Takas");
  await partner.locator(".atlasPick").waitFor();
  await partner.screenshot({ path: "test-results/atlas-pick.png" });
  await click(partner, "Kapat");
  for (let roll = 1; roll <= 12; roll++) {
    await turn
      .getByRole("button", { name: /^(Zar at|Tekrar zar at)$/ })
      .click();
    await Promise.all(
      [turn, partner].map((p) =>
        p
          .locator('.atlas:not([data-stage])[data-roll="' + roll + '"]')
          .waitFor(),
      ),
    );
    if (await host.locator('.atlas[data-phase="buy"]').count()) break;
    if (
      (await host.getByText("Tekrar zar at", { exact: true }).count()) ||
      (await guest.getByText("Tekrar zar at", { exact: true }).count())
    )
      continue;
    await turn.locator(".atlasActions .atlasPrimary").click();
    [turn, partner] = await currentSeat();
  }
  {
    const before = await Promise.all(
      [turn, partner].map((q) => q.evaluate(() => window.coinSounds)),
    );
    await click(turn, "Satın al");
    await partner.locator(".atlasStop[data-owned]").waitFor();
    await Promise.all(
      [turn, partner].map((q, i) =>
        q.waitForFunction((n) => window.coinSounds > n, before[i]),
      ),
    );
    await turn.locator(".atlasStop[data-owned]").first().click();
    await turn.getByRole("button", {name:/İpotek et/}).click();
    await partner.locator('.atlasStop[aria-description="İpotek"]').waitFor();
    await click(partner, "Takas");
    await partner.locator(".atlasPick button").first().click();
    await partner.locator(".atlasGroup input[type=checkbox]").first().check();
    await partner.locator(".atlasGroup input[type=number]").first().fill("55");
    await partner.screenshot({ path: "test-results/atlas-offer.png" });
    await click(partner, "Teklif gönder");
    await turn.getByRole("button", { name: "Kabul et" }).waitFor();
    await turn.locator(".atlasMortgage").waitFor();
    await turn.screenshot({ path: "test-results/atlas-incoming.png" });
    await click(turn, "Kapat");
    await turn.locator(".atlasPending").waitFor();
    await host.screenshot({ path: "test-results/atlas-pending.png" });
    await turn.locator(".atlasPending").click();
    await click(turn, "Kabul et");
    await partner.locator(".atlasBalance em[data-income=false]").waitFor();
    await turn.locator(".atlasBalance em[data-income=true]").waitFor();
    assert.equal(
      await partner.locator(".atlasBalance em[data-income=false]").innerText(),
      "−$55",
    );
    assert.equal(
      await turn.locator(".atlasBalance em[data-income=true]").innerText(),
      "+$55",
    );
    await turn.locator('.atlas[data-phase="manage"]').waitFor();
    await host.locator('.atlas[data-phase="manage"]').waitFor();
    await host.screenshot({
      path: "test-results/atlas-world-owner.png",
      fullPage: true,
    });
  }
  await host.locator(".atlasJournal button").first().click();
  await host.locator(".atlasOffer[data-review]").waitFor();
  await host.screenshot({ path: "test-results/atlas-review.png" });
  await click(host, "Kapat");
  await click(turn, "Takas");
  await turn.locator(".atlasPick button").first().click();
  await turn.locator(".atlasGroup input[type=checkbox]").first().check();
  await turn.locator(".atlasGroup input[type=number]").first().fill("126");
  await click(turn, "Teklif gönder");
  await click(partner, "Karşı teklif");
  assert.equal(
    await partner.locator(".atlasGroup input[type=number]").last().inputValue(),
    "126",
  );
  await partner.locator(".atlasGroup input[type=number]").last().fill("135");
  await click(partner, "Karşı teklif gönder");
  await turn.getByRole("button", { name: "Reddet" }).waitFor();
  await turn.screenshot({ path: "test-results/atlas-counter.png" });
  await click(turn, "Reddet");
  await host
    .locator(".atlasJournal div")
    .filter({ hasText: "reddetti" })
    .locator("button")
    .first()
    .click();
  const saved = host
    .locator(".atlasOffer[data-review] input[type=range]")
    .last();
  assert.equal(await saved.inputValue(), "135");
  assert(await saved.isDisabled());
  await host.screenshot({ path: "test-results/atlas-declined.png" });
  await click(host, "Kapat");
  for (let n = 0; n < 5; n++) {
    const oldRoll = await host.locator(".atlas").getAttribute("data-roll");
    if (await turn.getByText("Tekrar zar at", { exact: true }).count()) {
      await click(turn, "Tekrar zar at");
    } else {
      await turn.locator(".atlasActions .atlasPrimary").click();
      [turn, partner] = await currentSeat();
      await click(turn, "Zar at");
    }
    await host
      .locator('.atlas:not([data-stage])[data-roll="' + (+oldRoll + 1) + '"]')
      .waitFor();
    if (await host.locator('.atlas[data-phase="buy"]').count())
      await click(turn, "Satın al");
    await Promise.all(
      [turn, partner].map((p) =>
        p.locator('.atlas[data-phase="manage"]').waitFor(),
      ),
    );
  }
  await host.waitForTimeout(850);
  await host.screenshot({ path: "test-results/atlas-activity.png" });
  const journal = guest.locator(".atlasHub .atlasJournal");
  await guest.locator('.atlas[data-phase="manage"]').waitFor();
  assert(!/\d+ \+ \d+ attı/.test(await journal.innerText()));
  assert((await journal.locator(":scope > div").count()) > 5);
  assert(
    await journal.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
      return el.scrollTop > 0;
    }),
  );
  turn.once("dialog", (dialog) => dialog.accept());
  await click(turn, "Çekil");
  await host.locator(".atlasResults[open]").waitFor();
  await host.screenshot({ path: "test-results/atlas-stats.png" });
  await guest.screenshot({ path: "test-results/atlas-mobile-stats.png" });
  await click(host, "Tahtaya dön");
  await click(host, "İstatistikler");
  await host.locator(".atlasResults[open]").waitFor();
  await host.close();
  await guest.close();
  const a = await page(),
    b = await page(390);
  for (const q of [a, b]) await start(q, 4, 2, 0);
  for (const q of [a, b]) await click(q, "Hazırım");
  await a.locator(".atlas").waitFor();
  const [actor, other] = (await a.getByText("Zar at", { exact: true }).count())
    ? [a, b]
    : [b, a];
  await click(actor, "Zar at");
  await Promise.all(
    [actor, other].map((page) =>
      page.locator('.atlas[data-roll="1"] .tumble').first().waitFor(),
    ),
  );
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
