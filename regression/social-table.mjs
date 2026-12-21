import { testGuest } from "./guest.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { io } from "socket.io-client";
import { once } from "node:events";
import { AxeBuilder } from "@axe-core/playwright";

const browser = await chromium.launch();
const url = "http://127.0.0.1:" + (process.env.BM_TEST_PORT || 4398);
const action = (p, ...args) =>
  p.evaluate(
    (args) => ws.send("42" + JSON.stringify(["action", ...args])),
    args,
  );
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
const pages = [];
const errors = [];
try {
  const unconfirmed = io(url, {
    transports: ["websocket"], extraHeaders: { Origin: url }, autoConnect: false,
  });
  let exposed = false;
  unconfirmed.on("view", () => { exposed = true; });
  try {
    unconfirmed.connect();
    await once(unconfirmed, "ageRequired");
    unconfirmed.emit("declareAdult", "true");
    unconfirmed.emit("declareAdult", false);
    unconfirmed.emit("living", "enter", "seed-sohbet");
    unconfirmed.emit("action", "start", 0, "quick");
    await assert.rejects(unconfirmed.timeout(400).emitWithAck("living", "peek", "seed-sohbet"), /timed out/);
    await assert.rejects(unconfirmed.timeout(400).emitWithAck("message23", {text:"test"}), /timed out/);
    assert.equal(exposed, false);
  } finally {
    unconfirmed.disconnect();
  }
  const denied = await (await browser.newContext({ viewport: {width: 360, height: 800}, colorScheme: "dark" })).newPage();
  await denied.goto(url);
  await denied.locator(".welcome").waitFor();
  await denied.screenshot({ path: "test-results/screenshots/age-360.png" });
  assert.deepEqual((await new AxeBuilder({page: denied}).analyze()).violations.map(v => v.id), []);
  await click(denied, "18 yaşından küçüğüm");
  await denied.getByRole("status").waitFor();
  assert.equal(await denied.locator(".presence, .talk, .tableLobby").count(), 0);
  await denied.reload();
  await denied.locator(".welcome").waitFor();
  await denied.close();
  console.log("Unconfirmed guests received no view, preview or chat, decline stayed closed");
  for (const width of [1280, 390]) {
    const page = await (await browser.newContext({ viewport: { width, height: 850 } })).newPage();
    pages.push(page);
    page.on("pageerror", (err) => errors.push(err.message));
    page.setDefaultTimeout(4000);
    await page.addInitScript(() => {
      window.WebSocket = class extends WebSocket {
        constructor(...args) {
          super(...args);
          window.ws = this;
          this.addEventListener("message", ({ data }) => {
            if (data.startsWith('42["view",'))
              window.v = JSON.parse(data.slice(2))[1];
          });
        }
      };
    });
    await testGuest(page, await page.goto(url));
    await page.waitForFunction(() => window.v);
  }
  const [a, b] = pages;
  const guest = await b.evaluate(() => v.me);
  const host = await a.evaluate(() => v.me);
  // Independent hidden guests can share a public table without a friendship.
  const row = (page, name) =>
    page.getByRole("article", { name, exact: true }).first();
  const sit = (page, name) =>
    row(page, name).getByRole("button", { name: "Otur", exact: true }).click();
  const viewReady = (p) => p.waitForFunction(() => window.v);
  assert(await a.evaluate(() => !v.friends.length && !v.spaces.length));
  for (const p of pages) {
    await click(p, "Masalar");
    await p.getByLabel("Masa teması").selectOption("sohbet");
    await p.getByLabel("Boş yer var").check();
    await row(p, "Sohbet Masası").waitFor();
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.getByLabel("Masa teması").selectOption("");
    await p.screenshot({
      path:
        "test-results/screenshots/public-" + p.viewportSize().width + ".png",
      fullPage: true,
    });
    await sit(p, "Sohbet Masası");
    await p.waitForFunction(() => v.live?.visibility === "public");
    const rules = p.getByRole("dialog", {name:"Açık masa kuralları"});
    await rules.waitFor();
    assert.equal(await rules.locator("li").count(), 3);
    if (p.viewportSize().width === 390) {
      await p.screenshot({ path: "test-results/screenshots/rules-390.png" });
      assert.deepEqual((await new AxeBuilder({page: p}).include(".tableRules").analyze()).violations.map(v => v.id), []);
    }
    await click(p, "Kuralları okudum");
    await p.waitForFunction(() => v.rulesRead);
  }
  await a.waitForFunction(() => v.live.present.length === 2);
  const tableId = await a.evaluate(() => v.live.id);
  await a.getByLabel("Mesaj yaz").fill("Film seçelim mi?");
  await a.getByLabel("Mesaj yaz").press("Enter");
  await b.getByRole("log").getByText("Film seçelim mi?").waitFor();
  await b.getByLabel("Mesaj yaz").fill("Bir komedi olsun.");
  await b.getByLabel("Mesaj yaz").press("Enter");
  await a.getByRole("log").getByText("Bir komedi olsun.").waitFor();
  await click(a, "Masalarıma ekle");
  await click(a, "Masalara bak");
  await row(a, "Kitap Masası")
    .getByRole("button", { name: "Bak", exact: true })
    .click();
  await a.getByText("Şu an masada kimse yok.").waitFor();
  assert.equal(await a.evaluate(() => v.live.id), tableId);
  await click(a, "Önizlemeyi kapat");
  await click(a, "Masaya geri dön");
  await click(b, "Çık");
  await a.waitForFunction(() => v.live.members.length === 1);
  await b.waitForFunction(() => !v.live);
  await row(b, "Sohbet Masası")
    .getByRole("button", { name: "Bak", exact: true })
    .click();
  await b
    .locator(".previewMessage")
    .filter({ hasText: "Film seçelim mi?" })
    .first()
    .waitFor();
  await click(b, "Önizlemeyi kapat");
  for (const p of pages) {
    await p.reload();
    await viewReady(p);
  }
  await a.waitForFunction(() => v.live?.present.length === 1);
  assert(await a.evaluate(() => v.rulesRead));
  assert.deepEqual(
    await a.evaluate(() => [
      v.live.id,
      v.live.members,
      v.live.saved,
      v.live.messages.length,
    ]),
    [tableId, [host.id], true, 2],
  );
  assert(
    await b.evaluate(() => !v.live && !v.friends.length && !v.spaces.length),
  );
  await click(a, "Çık");
  await a.waitForFunction(
    () => !v.live && v.tables.some((t) => t.saved && !t.members),
  );
  await click(a, "Masalarım");
  await click(a, "Masalarımdan kaldır");
  await a.waitForFunction(() => !v.tables.some((t) => t.saved));
  console.log(
    "Public lobby, two strangers, table chat, peek, saved seat-free bookmark and reconnect passed",
  );
  await click(a, "Masa aç");
  await a.getByPlaceholder("Örn. Film kulübü").fill("Kısa filmler");
  await a.getByLabel("Koltuk sayısı").selectOption("4");
  await click(a, "Masayı oluştur");
  await a.waitForFunction(() => v.live?.capacity === 4);
  await click(b, "Masalar");
  await sit(b, "Kısa filmler");
  await b.waitForFunction(() => v.live?.members.length === 2);
  await click(a, /Üyeler/);
  a.once("dialog", (dialog) => dialog.accept());
  await click(a, "Masadan çıkar");
  await b.waitForFunction(() => !v.live);
  await b.reload();
  await viewReady(b);
  assert(await b.evaluate(() => !v.tables.some(t => t.name === "Kısa filmler")));
  await click(a, "Çık");
  await a.waitForFunction(() => !v.live);
  console.log("Public table creation, host removal and ban after reload passed");
  await action(a, "start", 1, "open");
  await click(a, "Bir bot ekle");
  await a.waitForFunction(() => v.room.players.length === 2);
  const id = await a.evaluate(() => v.room.id);
  await action(b, "join", id);
  await b.waitForFunction(() => v.room?.players.length === 3);
  await action(b, "kick", id, host.id);
  await b.locator(".toast").waitFor();
  await click(a, "Pati · Bot · Masadan çıkar");
  await a.waitForFunction(() => v.room.players.length === 2);
  a.once("dialog", (d) => d.accept());
  await click(a, guest.name + " · Masadan çıkar");
  await b.waitForFunction(() => !v.room);
  await action(b, "join", id);
  await a.waitForFunction(() => v.room.players.length === 2);
  await click(a, "Bir bot ekle");
  await click(a, "Boş yerleri botla doldur");
  await a.waitForFunction(() => new Set(v.room.players).size === 4);
  await click(a, "Hazırım");
  await click(b, "Hazırım");
  await a.locator(".rack").waitFor();
  await click(a, guest.name + " · Oyuncu bilgileri");
  await a.locator(".playerInfo:popover-open .numbers").waitFor();
  await click(a, "Takip et");
  await b.locator(".messageAlert").getByText("seni takip etti").click();
  await action(a, "mail", guest.id, 0);
  await a.locator(".toast").waitFor();
  assert(await a.evaluate(() => !v.mail.length));
  await click(b, "Geri takip et");
  await click(b, "Kapat");
  await click(a, "Özel mesaj");
  const input = a.locator(".socialDialog").getByPlaceholder("Mesaj yaz");
  await input.fill("Merhaba!");
  await input.press("Enter");
  await b.locator(".messageAlert").getByText("Merhaba!").click();
  await b.locator(".socialDialog").getByText("Merhaba!").waitFor();
  assert(await b.evaluate(() => !v.room.messages.length));
  await click(a, "Kapat");
  await click(b, "Kapat");
  await click(a, guest.name + " · Oyuncu bilgileri");
  await click(a, "Takibi bırak");
  await click(a, "Arkadaş ekle");
  await b
    .locator(".messageAlert")
    .getByText("arkadaşlık isteği gönderdi")
    .click();
  await click(b, "Kabul et");
  await a.waitForFunction(() => v.friends.length === 1);
  await click(a, "Özel mesaj");
  await click(a, "Kapat");
  await click(b, "Anlık bildirimler · Açık");
  await click(b, "Kapat");
  await b.waitForTimeout(650);
  await action(a, "chat", 0);
  await b.waitForFunction(() => v.room.messages.length === 1);
  assert.equal(await b.locator(".messageAlert").count(), 0);
  for (const p of pages)
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  await action(a, "leave");
  await b.waitForFunction(() => !v.room);
  await action(a, "start", 4, "private", {
    id: "atlas",
    count: 4,
    length: "quick",
    pace: "normal",
    target: 100,
  });
  await a.waitForFunction(() => v.room?.game === 4);
  await click(a, "Bir bot ekle");
  await action(a, "invite", guest.id);
  await b.waitForFunction(() => v.invites.length === 1);
  await action(b, "join", await a.evaluate(() => v.room.id));
  await a.waitForFunction(() => v.room.players.length === 3);
  await click(a, "Boş yerleri botla doldur");
  await click(a, "Hazırım");
  await click(b, "Hazırım");
  await b.locator(".atlasPlayers .peerProfile").click();
  await b.locator(".playerInfo:popover-open .numbers").waitFor();
  await b.screenshot({ path: "/tmp/bi-atlas-mobile.png" });
  assert(
    await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click(b, "Özel mesaj");
  await b.locator(".socialDialog").getByText("Merhaba!").waitFor();
  await click(b, "Kapat");
  await action(a, "leave");
  await a.waitForFunction(() => !v.room);
  for (const game of [0, 2, 3]) {
    await action(a, "start", game, "open");
    await click(a, "Bir bot ekle");
    await a.waitForFunction(() => v.room.players.length === 2);
    await click(a, "Pati · Bot · Masadan çıkar");
    await a.waitForFunction(() => v.room.players.length === 1);
    await action(a, "leave");
    await a.waitForFunction(() => !v.room);
  }
  assert.deepEqual(errors, []);
  console.log(
    "Seat controls across five games, Okey and Atlas profiles, invitations, mutual follow, private chat, requests and muted table chat passed",
  );
} catch (error) {
  for (const p of pages) {
    console.log((await p.locator("body").innerText()).slice(0, 450));
    await p.screenshot({
      path: "/tmp/bi-debug-" + p.viewportSize().width + ".png",
    });
  }
  console.error(errors);
  throw error;
} finally {
  await browser.close();
}
