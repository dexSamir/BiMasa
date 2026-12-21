import { testGuest } from "./regression/guest.mjs";
import { existsSync } from "node:fs";
async function capture(page, options) {
  if (
    process.env.KEEP_SHOTS === "1" &&
    existsSync(options.path) &&
    !options.path.endsWith("-route.png")
  )
    return;
  await page.screenshot(options);
}
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const url = "http://127.0.0.1:4292",
  errors = [];
const btn = (p, name) =>
  p.getByRole("button", { name, exact: typeof name === "string" });
const click = async (p, name) => btn(p, name).first().click();
const wait = (p, name) => p.getByText(name, { exact: true }).first().waitFor();
async function open(width) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    hasTouch: width < 500,
    reducedMotion: "reduce",
  });
  const p = await context.newPage();
  p.setDefaultTimeout(4000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (!r.url().startsWith(url)) errors.push(r.url());
  });
  await p.addInitScript(() => {
    window.probe = { contexts: 0, peak: 0, starts: 0 };
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest, ...rest) {
      if (dest instanceof AudioDestinationNode) {
        window.probe.contexts++;
        const meter = this.context.createAnalyser();
        connect.call(this, meter);
        const values = new Float32Array(meter.fftSize);
        setInterval(() => {
          meter.getFloatTimeDomainData(values);
          for (const v of values)
            window.probe.peak = Math.max(window.probe.peak, Math.abs(v));
        }, 15);
      }
      return connect.call(this, dest, ...rest);
    };
    for (const Type of [OscillatorNode, AudioBufferSourceNode]) {
      const start = Type.prototype.start;
      Type.prototype.start = function (...args) {
        window.probe.starts++;
        return start.apply(this, args);
      };
    }
    window.metrics = { lcp: 0, cls: 0 };
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) window.metrics.lcp = e.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        if (!e.hadRecentInput) window.metrics.cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await testGuest(p, await p.goto(url));
  await wait(p, "Oyunlar");
  return p;
}
async function shot(p, name, audit = false) {
  if (
    process.env.QUICK === "1" &&
    !["route", "lounge", "okey", "drawing", "mafia"].includes(name)
  ) {
    await p.locator(".theme select").selectOption("dark");
    return;
  }
  if (["route", "okey", "mafia", "drawing"].includes(name))
    assert((await p.locator(".countdown").count()) > 0);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(200);
  await p.locator(".toast").waitFor({ state: "hidden" });
  const width = p.viewportSize().width;
  const overflow = await p.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  if (overflow > 0) errors.push({ width, name, overflow });
  for (const theme of ["light", "dark"]) {
    await p.locator(".theme select").selectOption(theme);
    await p.waitForTimeout(170);
    await capture(p, {
      path:
        "test-results/screenshots/" + width + "-" + theme + "-" + name + ".png",
      fullPage: true,
    });
    if (audit && process.env.FAST !== "1") {
      const { violations } = await new AxeBuilder({ page: p }).analyze();
      for (const v of violations) {
        const item = [name, width, theme, v.id, v.nodes[0].target];
        console.log("issue", item);
        errors.push(item);
      }
    }
  }
  console.log(name, width);
}
try {
  const a = await open(1440),
    b = await open(390);
  await a.waitForTimeout(550);
  assert.equal(await a.evaluate(() => window.probe.contexts), 0);
  assert.equal(await a.locator(".cover").count(), 0);
  await click(a, "Oyunlar");
  assert.deepEqual(await a.locator(".cover b").allTextContents(), [
    "UNO",
    "Okey",
    "Mafya",
    "Çizgi Zinciri","Atlas",
  ]);
  await click(a, "BiMasa");
  const initial = await a.evaluate(() => window.metrics);
  for (const width of [360, 390, 430, 768, 1024, 1920, 1440]) {
    await a.setViewportSize({ width, height: 900 });
    await shot(a, "home", width === 1440 || width === 360);
  }
  const both = async (name, audit = true) => {
    await Promise.all([shot(a, name, audit), shot(b, name, audit)]);
    if (["route", "mafia", "okey", "drawing"].includes(name)) {
      await b.setViewportSize({ width: 844, height: 390 });
      await shot(b, name + "-landscape");
      await b.setViewportSize({ width: 390, height: 900 });
    }
    for (const width of [360, 430, 768, 1024, 1920, 1440]) {
      await a.setViewportSize({ width, height: 900 });
      if (
        await a.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        errors.push([name, width, "overflow"]);
    }
  };
  const nav = (p, label) => click(p, label);
  const home = (p) => click(p, "BiMasa");
  const alerts = (p) => click(p, /^Bildirimler/);
  const profile = (p) => p.locator("header .identity").click();
  const card = async (p, i) => {
    if (!(await p.locator(".cover").count())) await click(p, "Oyunlar");
    await p.locator(".cover").nth(i).click();
  };
  const mode = (p, i) => p.locator(".mode").nth(i).click();
  await a.reload();
  await wait(a, "Oyunlar");
  assert.equal(await a.locator("html").getAttribute("data-theme"), "dark");
  await a.locator(".theme select").selectOption("system");
  for (const colorScheme of ["dark", "light"]) {
    await a.emulateMedia({ colorScheme });
    await a.waitForFunction(
      (t) => document.documentElement.dataset.theme === t,
      colorScheme,
    );
  }
  await click(a, "Oyunlar");
  await click(a, "Okey favori");
  await a.reload();
  await wait(a, "Oyunlar");
  await click(a, "Oyunlar");
  assert((await a.locator(".cover").first().textContent()).includes("Okey"));
  await click(a, "Okey favori");
  for (const p of [a, b]) await click(p, "Oyunlar");
  await both("selection");
  for (const p of [a, b]) await card(p, 0);
  await both("modes");
  for (const p of [a, b]) await profile(p);
  await both("profile");
  for (const p of [a, b]) await click(p, "Düzenle");
  await both("edit");
  await a.locator("form select").first().selectOption("3");
  await a.locator('input[value="2"]').check();
  for (const p of [a, b]) {
    await click(p, "Kaydet");
    await click(p, "Ayarlar");
  }
  await both("settings");
  const range = a.getByRole("slider");
  await range.focus();
  await a.keyboard.press("ArrowRight");
  await a.getByLabel("Bildirim sesleri").uncheck();
  await a.getByLabel("Oyun efektleri").uncheck();
  assert(await btn(a, "Sesi dene").isDisabled());
  await a.getByLabel("Oyun efektleri").check();
  await a.getByLabel("Arayüz sesleri").uncheck();
  await click(a, "Sesi dene");
  await a.waitForFunction(() => window.probe.peak > 0);
  console.log("audio output", await a.evaluate(() => window.probe));
  await a.reload();
  await wait(a, "Oyunlar");
  await profile(a);
  await click(a, "Ayarlar");
  assert.equal(await range.inputValue(), "46");
  assert(!(await a.getByLabel("Bildirim sesleri").isChecked()));
  assert(!(await a.getByLabel("Arayüz sesleri").isChecked()));
  await a.getByLabel("Arayüz sesleri").check();
  await a.getByLabel("Bildirim sesleri").check();
  for (const p of [a, b]) {
    await nav(p, "Arkadaşlar");
    await click(p, /Keşifte görünürlük · Kapalı/);
  }
  await btn(a, "Ekle").first().waitFor();
  await both("friends");
  const an = await a.locator("header strong").textContent();
  assert(an.startsWith("Mavi"));
  await b.getByRole("textbox").fill(an);
  await click(b, "Ekle");
  await alerts(a);
  await click(a, "Reddet");
  await click(b, "Ekle");
  await click(a, "Kabul et");
  await click(b, "Mesaj");
  async function say(p, t) {
    await click(p, "Hazır mesaj seç");
    await click(p, t);
    await p
      .locator(".talk")
      .getByRole("button", { name: "Gönder", exact: true })
      .click();
  }
  await say(b, /Selam/);
  await wait(a, "Selam! 👋");
  await shot(a, "inbox", true);
  await shot(b, "message", true);
  await alerts(b);
  await shot(b, "inbox", true);
  await nav(a, "Arkadaşlar");
  await click(a, "Mesaj");
  await a.getByLabel("Mesaj yaz").fill("Birlikte oynayalım mı? ✨");
  await a.getByLabel("Mesaj yaz").press("Enter");
  await a.locator(".bubble").getByText("Birlikte oynayalım mı? ✨").waitFor();
  await shot(a, "message", true);
  await home(a);
  await card(a, 0);
  await mode(a, 2);
  await click(a, "Davet et");
  await alerts(b);
  await click(b, "Reddet");
  await wait(a, "Davet reddedildi.");
  await click(a, "Davet et");
  await click(b, "Katıl");
  await wait(a, "Masa hazır!");
  await both("lobby");
  await click(b, /Sohbeti aç/);
  await click(b, "Sohbeti kapat");
  await a.waitForTimeout(700);
  await say(a, /Selam/);
  await a.locator(".bubble").first().waitFor();
  await click(b, "Sohbeti aç 1");
  await b.locator(".bubble").waitFor();
  const box = await b.locator(".bubble").boundingBox();
  const touch = await b.context().newCDPSession(b);
  async function press(type, offset = 0) {
    await touch.send("Input.dispatchTouchEvent", {
      type,
      touchPoints:
        type === "touchEnd" ? [] : [{ x: box.x + 15 + offset, y: box.y + 22 }],
    });
  }
  await press("touchStart");
  await press("touchMove", 85);
  await press("touchEnd");
  await click(b, "Yanıttan vazgeç");
  await press("touchStart");
  await b.waitForTimeout(600);
  await press("touchEnd");
  await b.locator(".reactionBar button").first().click();
  await a.locator(".counts button").waitFor();
  await click(b, "Yanıtla");
  await say(b, /İyi oyunlar/);
  await a.locator(".quote").click();
  await a.locator(".flash").waitFor();
  const time = await a.locator("time").last().getAttribute("datetime");
  assert(Math.abs(Date.now() - Date.parse(time)) < 10000);
  const chatShot = async (name) => {
    for (const pp of [a, b])
      for (const theme of ["light", "dark"]) {
        await pp.locator(".theme select").selectOption(theme, { force: true });
        await pp.waitForTimeout(150);
        if (process.env.FAST !== "1") {
          const audit = await new AxeBuilder({ page: pp })
            .include(".talk")
            .analyze();
          for (const v of audit.violations) {
            const issue = [
              name,
              pp.viewportSize().width,
              theme,
              v.id,
              v.nodes[0].target,
              v.nodes[0].failureSummary,
            ];
            console.log("issue", issue);
            errors.push(issue);
          }
        }
        await capture(pp, {
          path:
            "test-results/screenshots/" +
            pp.viewportSize().width +
            "-" +
            theme +
            "-" +
            name +
            ".png",
          fullPage: true,
        });
      }
  };
  await chatShot("chat");
  for (const pp of [a, b]) await pp.locator(".ops button").first().click();
  await chatShot("reply");
  for (const pp of [a, b]) {
    await click(pp, "Yanıttan vazgeç");
    await pp.locator(".bubble").first().click({ button: "right" });
  }
  for (const p of [a, b]) {
    const bar = p.locator(".reactionBar");
    await bar.waitFor();
    assert.equal(await bar.count(), 1);
    const rect = await bar.boundingBox(),
      bubble = await p.locator(".bubble").first().boundingBox();
    assert(rect.x >= 0 && rect.x + rect.width <= p.viewportSize().width + 1);
    assert(rect.x < bubble.x + bubble.width && rect.x + rect.width > bubble.x);
    assert(
      Math.min(
        Math.abs(rect.y + rect.height - bubble.y),
        Math.abs(rect.y - bubble.y - bubble.height),
      ) < 4,
    );
  }
  await chatShot("reactions");
  await b.locator(".reactionBar button").nth(1).click();
  await a.locator(".counts button").filter({ hasText: "❤️" }).waitFor();
  await b.waitForTimeout(320);
  await b.locator(".counts button").click();
  await a.locator(".counts button").waitFor({ state: "detached" });
  await a.keyboard.press("Escape");
  for (const pp of [a, b]) await click(pp, "Emoji");
  await chatShot("emoji");
  await b.getByLabel("Emoji ara").fill("kedi");
  await b.locator(".icons button").click();
  await click(b, "Gönder");
  await a.getByText("🐱", { exact: true }).first().waitFor();
  for (const pp of [a, b]) {
    await click(pp, "Sohbet teması");
    await click(pp, "Orman");
  }
  await chatShot("themes");
  await click(a, "Vazgeç");
  await click(b, "Uygula");
  await click(b, "Sohbeti kapat");
  await click(b, /Sohbeti aç/);
  assert((await b.locator(".talk").getAttribute("style")).includes("19684f"));
  assert(!(await a.locator(".talk").getAttribute("style")).includes("19684f"));
  await click(b, "Sohbeti kapat");
  await a.reload();
  await wait(a, "Masa hazır!");
  await b.reload();
  await click(b, /Sohbeti aç/);
  assert((await b.locator(".talk").getAttribute("style")).includes("19684f"));
  await click(b, "Sohbeti kapat");
  await click(a, "Emoji");
  await a.locator(".icons button").first().focus();
  await a.keyboard.press("ArrowRight");
  await a.keyboard.press("Enter");
  await click(a, "Gönder");
  await a.locator(".bubble").getByText("❤️", { exact: true }).first().waitFor();
  for (let j = 0; j < 9; j++) {
    await a.waitForTimeout(640);
    await say(a, /Harika hamle/);
    await a
      .locator(".bubble")
      .nth(4 + j)
      .waitFor();
  }
  await a.locator(".history").evaluate((el) => (el.scrollTop = 0));
  await a.waitForTimeout(150);
  await click(b, /Sohbeti aç/);
  await say(b, /Harika hamle/);
  await a.locator(".latest").waitFor();
  assert((await a.locator(".history").evaluate((el) => el.scrollTop)) < 12);
  await a.locator(".latest").click();
  await click(b, "Sohbeti kapat");
  console.log("chat gestures, send, reply, reactions, themes passed");
  await click(a, "Sesi kapat");
  const silent = await a.evaluate(() => window.probe.starts);
  await click(b, "Hazırım");
  await a.getByText("✓ Hazır", { exact: true }).first().waitFor();
  assert.equal(await a.evaluate(() => window.probe.starts), silent);
  await click(a, "Sesi aç");
  await click(b, "İptal");
  await wait(a, "Oyunlar");
  await home(b);
  await card(a, 0);
  await mode(a, 3);
  await nav(b, "Oyunlar");
  await shot(b, "tables", true);
  await click(b, "Katıl");
  await click(b, "İptal");
  await wait(a, "Oyunlar");
  await home(b);
  await card(b, 0);
  await mode(b, 0);
  await shot(b, "search");
  await click(b, "İptal");
  await card(b, 0);
  await mode(b, 3);
  await nav(a, "Oyunlar");
  await btn(a, "Katıl").waitFor();
  await shot(a, "tables");
  await click(b, "İptal");
  await home(a);
  for (const p of [a, b]) {
    await card(p, 0);
    await mode(p, 0);
    if (p === a) await shot(p, "search", true);
  }
  for (const p of [a, b]) await click(p, "Hazırım");
  await a.locator(".card-hand").waitFor();
  await click(a, "Genişlet");
  await a.locator(".expanded").waitFor();
  await click(a, "Daralt");
  await both("route");
  await a.reload();
  await a.locator(".card-hand").waitFor();
  await b.context().setOffline(true);
  await wait(a, "Bağlantı yok");
  await b.context().setOffline(false);
  await b
    .getByText("Bağlantı kesildi.", { exact: false })
    .waitFor({ state: "hidden" });
  const moves = [];
  for (let j = 0; j < 500; j++) {
    if (await a.locator(".result").count()) break;
    const p =
      (await a.locator(".uno-game").getAttribute("data-turn")) === "0" ? a : b;
    const version = await a.locator(".uno-game").getAttribute("data-version");
    const t = Date.now();
    const active = p.locator(".card-hand .playable").first();
    if (await active.count()) {
      const declare = p.locator(".uno-controls button[aria-pressed=false]").filter({ hasText: "UNO!" });
      if (await declare.count()) await declare.click();
      await active.click();
      await click(p, "Oyna");
    } else if (await p.locator(".stock-card:enabled").count())
      await p.locator(".stock-card").click();
    else
      await p
        .locator(".uno-controls button")
        .filter({ hasText: /Pas geç|Kart çek|Renk seç/ })
        .first()
        .click();
    if (await p.locator(".color-option").count())
      await p.locator(".color-option").first().click();
    await Promise.all(
      [a, b].map((page) =>
        page
          .locator('.result,.uno-game:not([data-version="' + version + '"])')
          .first()
          .waitFor(),
      ),
    );
    moves.push(Date.now() - t);
  }
  assert(await a.locator(".result").count());
  async function afterGame(p) {
    await btn(p, "Bir tur daha").waitFor({ timeout: 16000 });
  }
  await afterGame(b);
  await b.getByLabel("Mesaj yaz").fill("Güzel oyundu, bir tur daha? 🎯");
  await click(b, "Gönder");
  await a.getByRole("log").getByText("Güzel oyundu, bir tur daha? 🎯").waitFor();
  await chatShot("after-game");
  await both("lounge");
  await replay([a, b], ".card-hand");
  async function leaveQuick(group) {
    group[0].once("dialog", (d) => d.accept());
    await click(group[0], "Sohbete dön");
    for (const p of group) {
      await afterGame(p);
      await click(p, "Çık");
      await wait(p, "Oyunlar");
    }
  }
  async function leave(p) {
    p.once("dialog", (d) => d.accept());
    await click(p, "Ayrıl");
    await wait(p, "Oyunlar");
  }

  const c = await open(768),
    d = await open(1024);
  async function join(group, g) {
    for (const p of group) {
      await card(p, g);
      if(g===2)await p.getByLabel(/Oyuncu sayısı/).selectOption("4");
      await mode(p, 0);
    }
    for (const p of group) await click(p, "Hazırım");
  }
  await join([a, b, c, d], 1);
  await a.locator(".rack").waitFor();
  await both("okey");
  const tile = (p, k) => p.locator(".rack button[data-tile]").nth(k);
  const labels = (p) =>
    p
      .locator(".rack button[data-tile]")
      .evaluateAll((els) => els.map((el) => el.ariaLabel));
  assert.equal(await a.locator("[data-slot]").count(), 32);
  await a.evaluate(() => {
    window.slotMotions = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (keys, timing) {
      if (this.hasAttribute("data-tile"))
        window.slotMotions.push(timing.duration);
      return animate.call(this, keys, timing);
    };
  });
  const changed = async () => {
    const id = await tile(a, 0).getAttribute("data-tile");
    const gap = await a.locator(".gapSlot").first().getAttribute("data-slot");
    await tile(a, 0).dragTo(a.locator(".gapSlot").first());
    assert.equal(
      await a.locator('[data-slot="' + gap + '"]').getAttribute("data-tile"),
      id,
    );
  };
  await changed();
  assert.deepEqual(await a.evaluate(() => window.slotMotions), []);
  await a.locator(".rackOptions summary").click();
  await click(a, "Geri al");
  await a.emulateMedia({ reducedMotion: "no-preference" });
  await changed();
  assert.deepEqual(await a.evaluate(() => window.slotMotions), []);
  await a.emulateMedia({ reducedMotion: "reduce" });
  console.log("Original rack movement and reduced motion passed");
  await a.locator(".rackOptions summary").click();
  await click(a, "Geri al");
  const start = await labels(a);
  const other = 1;
  await a.locator(".rackOptions summary").click();
  await click(a, "Renk");
  const firstBox = await tile(a, 0).boundingBox(),
    secondBox = await tile(a, other).boundingBox();
  const firstId = await tile(a, 0).getAttribute("data-tile");
  await a.mouse.move(
    firstBox.x + firstBox.width / 2,
    firstBox.y + firstBox.height / 2,
  );
  await a.mouse.down();
  await a.mouse.move(
    secondBox.x + secondBox.width * 0.75,
    secondBox.y + secondBox.height / 2,
    { steps: 6 },
  );
  await a.locator(".moving [data-hit]").waitFor();
  assert(
    (await tile(a, 1).getAttribute("style")).includes("translateX(-100%)"),
  );
  await shot(a, "okey-drag");
  await a.mouse.up();
  assert.equal(await tile(a, 1).getAttribute("data-tile"), firstId);
  assert.deepEqual((await labels(a)).sort(), [...start].sort());
  await a.locator(".rackOptions summary").click();
  await click(a, "Seri");
  await a.locator(".rackOptions summary").click();
  await click(a, "Çift");
  await a.locator(".rackOptions summary").click();
  await click(a, "Renk");
  await a.locator(".rackOptions summary").click();
  await click(a, "Sayı");
  await tile(a, 0).click();
  await click(a, "Taşı at");
  await b.locator("[data-source=take]:enabled").waitFor();
  await btn(b, "Soldan al").press("Enter");
  await wait(b, "Bir taş seç ve at");
  await b.locator(".rackOptions summary").click();
  await click(b, "Düzenle");
  const firstTouch = tile(b, 0);
  await firstTouch.scrollIntoViewIfNeeded();
  const targetGap = b.locator(".gapSlot").first();
  const touchId = await firstTouch.getAttribute("data-tile");
  const targetIndex = await targetGap.getAttribute("data-slot");
  const from = await firstTouch.boundingBox(),
    to = await targetGap.boundingBox();
  for (const [type, box] of [
    ["touchStart", from],
    ["touchMove", to],
    ["touchEnd", null],
  ]) {
    await touch.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: box
        ? [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }]
        : [],
    });
  }
  await b
    .locator('[data-slot="' + targetIndex + '"][data-tile="' + touchId + '"]')
    .waitFor();
  console.log("Touch drag into empty rack slot passed");
  await b.locator(".rackOptions summary").click();
  await click(b, "Geri al");
  const old = await labels(b),
    k = old.findIndex((t) => t !== old[0]);
  await tile(b, 0).tap();
  await tile(b, k).tap();
  assert.deepEqual((await labels(b)).sort(), [...old].sort());
  await b.locator(".rackOptions summary").click();
  await click(b, "Bitir");
  await tile(b, 12).tap();
  await click(b, "Taşı at");
  const group = [a, b, c, d];
  for (let j = 2; j < 55; j++) {
    const p = group[j % 4];
    await p.locator(".result,[data-source=draw]:enabled").first().waitFor();
    if (await p.locator(".result").count()) break;
    const empty = await btn(p, "Çek · 0").count();
    if (j === 4) {
      const gap = await p.locator(".gapSlot").first().getAttribute("data-slot");
      await p
        .locator('[data-source="draw"]')
        .dragTo(p.locator(".gapSlot").first());
      await p.locator('[data-slot="' + gap + '"][data-tile]').waitFor();
      console.log("Draw into chosen rack slot passed");
    } else await btn(p, /Çek ·/).press("Enter");
    if (empty) {
      await p.locator(".result").waitFor();
      break;
    }
    await p.locator(".result,[data-drop='0']").first().waitFor();
    if (await p.locator(".result").count()) break;
    await wait(p, "Bir taş seç ve at");
    await tile(p, 0).click();
    await click(p, "Taşı at");
  }
  await afterGame(a);
  await both("okey-end");
  async function replay(group, selector) {
    await afterGame(group[0]);
    await click(group[0], "Bir tur daha");
    for (const [i, pp] of group.entries()) {
      await wait(pp, i + "/" + group.length + " hazır");
      await click(pp, "Hazırım");
    }
    await a.locator(selector).first().waitFor();
    await leaveQuick(group);
  }
  await replay(group, ".rack");
  const trio = [a, b, c];
  await join(group, 2);
  await a.locator(".mafiaBoard").waitFor();
  await both("mafia");
  for(const p of group){
    await click(p,"Rolünü göster");
    await click(p,"Rolümü aldım");
  }
  await a.locator('[data-phase="night"]').waitFor();
  await leaveQuick(group);
  await join(trio, 3);
  for (const p of trio) {
    await p.getByLabel("Cümle", { exact: true }).fill("Uçan bir kedi");
    await p.locator(".party form button").click();
  }
  for (const p of trio) {
    const board = p.locator(".studio canvas");
    await board.waitFor();
    await board.dragTo(board, {
      sourcePosition: { x: 25, y: 28 },
      targetPosition: { x: 130, y: 100 },
    });
  }
  await click(a, "Geri al");
  assert(await btn(a, "Çizimi gönder").isDisabled());
  await click(a, "Yinele");
  assert(await btn(a, "Çizimi gönder").isEnabled());
  await a.waitForTimeout(300);
  await a.reload();
  await a.locator(".studio canvas").waitFor();
  assert(await btn(a, "Çizimi gönder").isEnabled());
  await both("drawing");
  for (const p of trio) await click(p, "Çizimi gönder");
  await both("guess");
  for (const p of trio) {
    await p.getByLabel("Tahmin", { exact: true }).fill("Bir uçurtma");
    await p.locator(".party form button").click();
  }
  await both("stories");
  await a.locator(".playArea .flex button").nth(1).click();
  await a.locator(".story").waitFor();
  await click(a, "Adım adım");
  await click(a, "Sonraki");
  await a.locator(".story .sketch").waitFor();
  await click(a, "Oynat");
  await click(a, "Duraklat");
  await click(a, "Önceki");
  await click(a, "Tümünü gör");
  await replay(trio, ".party");
  for (const p of [a, b]) await profile(p);
  await both("history");
  await a.locator(".records").waitFor();
  await a.locator('select[aria-label="Geçmişi filtrele"]').selectOption("3");
  assert.equal(await a.locator(".record").count(), 1);
  for (const p of [a, b]) {
    await nav(p, "Arkadaşlar");
    await p.locator(".row .identity").first().click();
  }
  await both("person");
  a.once("dialog", (d) => d.accept());
  await click(a, "Bildir ve engelle");
  await wait(a, "Henüz arkadaş eklemedin.");
  await profile(a);
  await click(a, "Ayarlar");
  await click(a, /Engeli kaldır/);
  await click(a, /Sohbet ve mesajlar · Açık/);
  await home(a);
  await card(a, 1);
  await mode(a, 3);
  await click(a, "Boş yerleri botla doldur");
  await wait(a, "Sohbet kapalı.");
  await click(a, "İptal");
  await profile(a);
  await click(a, "Ayarlar");
  await click(a, /Sohbet ve mesajlar · Kapalı/);
  await a.emulateMedia({ reducedMotion: "no-preference" });
  await home(a);
  for (let g = 0; g < 4; g++) {
    await card(a, g);
    await mode(a, 1);
    await click(a, "Hazırım");
    await wait(a, "Antrenman sırasında sohbet kapalı.");
    await a.locator([".card-hand", ".rack", ".mafiaBoard", ".party"][g]).waitFor();
    await leave(a);
  }
  for (let g = 0; g < 4; g++) {
    await card(a, g);
    await mode(a, 0);
    await click(a, "Boş yerleri botla doldur");
    await click(a, "Hazırım");
    await a.locator([".card-hand", ".rack", ".mafiaBoard", ".party"][g]).waitFor();
    if (g) await a.waitForTimeout(650); // Per-guest chat throttle persists between tables.
    await say(a, /Selam/);
    await a.locator(".bubble").first().waitFor();
    await a.locator(".bubble").waitFor();
    console.log("Solo public chat", g);
    assert.equal(await a.locator(".bubble").count(), 1);
    await leaveQuick([a]);
  }
  console.log(JSON.stringify({ initial, moves, errors }));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
