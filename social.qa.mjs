import { testGuest } from "./regression/guest.mjs";
import { direct } from "./regression/direct31.mjs";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const file = mkdtempSync(tmpdir() + "/family-") + "/state.json";
async function boot() {
  const server = spawn(process.execPath, ["--import", "tsx", "server.ts"], {
    env: { ...process.env, FAMILY_QA: "1", BM_TEST_FILE: file },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await once(server.stdout, "data");
  return server;
}
let server = await boot();
const browser = await chromium.launch();
const url = "http://127.0.0.1:" + (process.env.BM_TEST_PORT || 4292);
const pages = [];
const click = (p, name) =>
  p
    .getByRole("button", { name, exact: typeof name === "string" })
    .first()
    .click();
const emit = (p, ...args) =>
  p.evaluate((args) => window.ws.send("42" + JSON.stringify(args)), args);
const wait = (p, fn) => p.waitForFunction(fn);
const snap = async (p, name) => {
  await p.waitForTimeout(230);
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    name + " overflow",
  );
  const theme = await p.locator("html").getAttribute("data-theme");
  await p.screenshot({
    path:
      "test-results/screenshots/" +
      p.viewportSize().width +
      "-" +
      theme +
      "-" +
      name +
      ".png",
    fullPage: true,
  });
  console.log(name, p.viewportSize().width);
};
try {
  for (const width of [1440, 390, 430, 1024, 360]) {
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      hasTouch: width < 500,
      colorScheme: width < 500 ? "dark" : "light",
      reducedMotion: "reduce",
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(6000);
    pages.push(p);
    p.on("pageerror", console.error);
    await p.addInitScript(() => {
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
    await testGuest(p, await p.goto(url));
    await wait(p, () => window.v);
  }
  const [a, b, c, d, e] = pages;
  const id = (p) => p.evaluate(() => v.me.id);
  async function playToEnd(g) {
    for (let j = 0; j < 400; j++) {
      const r = await a.evaluate(() => v.room);
      if (!r || r.winner) break;
      const { turn, step, revision } = r.board;
      const p = pages[g === "UNO" ? turn : r.board.done.indexOf(false)];
      if (!p) {
        await a.waitForTimeout(40);
        continue;
      }
      const board = await p.evaluate(() => v.room?.board);
      if (!board || board.step !== step || board.revision !== revision)
        continue;
      const move = { kind: "pick", n: step % 2 ? 255 : 0, step, revision };
      if (g === "Çizgi Zinciri")
        Object.assign(
          move,
          step % 2
            ? {
                kind: "painting",
                drawing: {
                  strokes: [
                    {
                      tool: "pencil",
                      points: [
                        [0, 0],
                        [1, 1],
                      ],
                      color: "#112233",
                      size: 7,
                    },
                  ],
                },
              }
            : { kind: "sentence", text: "Bir uçurtma" },
        );
      if (g === "UNO") {
        const u = board.uno;
        const card = u.hand.find(
          (x) =>
            u.playable.includes(x.id) &&
            !(
              x.kind === "wild4" &&
              u.hand.some((y) => y.color && y.color === u.color)
            ),
        );
        const type = u.legal.find((t) =>
          ["accept", "chooseColor", "pass", "draw"].includes(t),
        );
        Object.assign(move, {
          kind: "card",
          card: card
            ? {
                type: "play",
                id: card.id,
                ...(!card.color ? { color: "blue" } : {}),
                declare: u.hand.length === 2,
              }
            : { type, ...(type === "chooseColor" ? { color: "blue" } : {}) },
        });
      }
      await emit(p, "action", "move", move, r.id, r.round);
      await a.waitForFunction(
        (b) => !v.room || JSON.stringify(v.room.board) !== b,
        JSON.stringify(r.board),
      );
    }
    await wait(a, () => v.room?.winner);
  }
  const host = await id(a);
  await emit(a, "action", "start", 0, "quick");
  await wait(a, () => v.room);
  await emit(b, "action", "start", 0, "quick");
  await wait(b, () => v.room?.players.length === 2);
  for (const p of [a, b]) await emit(p, "action", "ready");
  await wait(a, () => v.live?.playing);
  const quick = await a.evaluate(() => v.live.id);
  assert(await a.evaluate(() => !v.friends.length && !v.spaces.length));
  await emit(a, "action", "chat", 0);
  await wait(b, () => v.live?.messages.length === 1);
  await playToEnd("UNO");
  await a.waitForFunction(() => !v.room && v.live?.continuation?.expires, null, { timeout: 10000 });
  await testGuest(b, await b.reload());
  await wait(b, () => window.v?.live?.continuation);
  assert(await b.evaluate((id) => v.live.id === id && v.live.messages.length === 1, quick));
  for (const p of [a, b]) await snap(p, "quick-result");
  await click(a, "Başka bir şey");
  await a.getByText(/Öneriyi paylaş/).waitFor();
  await click(a, "Bir tur daha");
  await wait(a, () => v.live.proposal);
  const proposal = await a.evaluate(() => v.live.proposal.id);
  for (let i = 0; i < 2; i++) await emit(a, "living", "yes", quick, proposal);
  await wait(b, () => v.live.proposal?.ready === 1);
  await click(b, "Şimdi değil");
  await b.getByText("Sohbette kalıyorsun").waitFor();
  assert(await a.evaluate(() => v.live.proposal.ready === 1 && !v.room));
  await click(b, "Hazırım");
  await wait(a, () => v.room && !v.live.continuation.expires);
  await emit(a, "action", "leave");
  await wait(b, () => !v.room && v.live.continuation.expires);
  await click(a, "Devam etsin");
  await wait(a, () => v.live.continuation.mine);
  assert.deepEqual(await b.evaluate(() => Object.keys(v.live.continuation)), ["expires"]);
  await click(b, "Devam etsin");
  await wait(a, () => !v.live.continuation && v.spaces.length === 1);
  assert(await a.evaluate((id) => v.live.id === id && v.live.members.length === 2 && !v.friends.length, quick));
  const kept = JSON.parse(readFileSync(file, "utf8")).spaces.find(s => s.id === quick);
  assert(kept && !kept.quick && !kept.temporary && !kept.lastGame);
  await emit(a, "living", "delete", quick);
  for (const p of [a, b]) {
    await wait(p, () => !v.live);
    await p.reload();
    await wait(p, () => window.v);
  }
  console.log("quick finish, reconnect, private consent, replay and conversion passed");
  for (const p of [b, c, d]) {
    await emit(p, "action", "hidden");
    const target = await id(p);
    await a.waitForFunction((t) => v.people.some((q) => q.id === t), target);
    await emit(a, "action", "request", target);
    await wait(p, () => v.requests.length);
    await emit(p, "action", "accept", host);
    await wait(p, () => v.friends.length);
  }
  await snap(a, "friends-home");
  assert.equal(await a.getByText("Başka soru").count(),0);
  await a.locator(".palLine").first().getByText("Davet et").click();
  await wait(a, () => v.live?.pending.length);
  const guest = await a.evaluate(() => v.live.pending[0]);
  const invited = (await Promise.all([b, c, d].map(id))).indexOf(guest);
  const peer = [b, c, d][invited];
  await snap(peer, "invitation");
  await click(peer, "Katıl");
  await wait(peer, () => v.live?.members.length === 2);
  assert.equal(await peer.evaluate(() => v.live.prompt),undefined);
  await click(peer,"Sual kartı");
  await click(peer,"Birlikte ne tasarlayalım?");
  await click(peer, /Konuşan bir orman/);
  await snap(peer, "pair");
  await click(peer, "Seçimini anlat");
  assert(
    (await peer.getByLabel("Mesaj yaz").inputValue()).startsWith(
      "Konuşan bir orman",
    ),
  );
  assert.equal(await a.evaluate(() => v.live.messages.length), 0);
  await peer.getByLabel("Mesaj yaz").fill("Ormanda hangi ağaç konuşurdu?");
  await click(peer, "Gönder");
  await a.getByText("Ormanda hangi ağaç konuşurdu?").waitFor();
  await click(a, "Çık");
  await click(peer, "Çık");
  await click(a, "Buluş");
  await wait(a, () => v.live?.prompt?.counts[1] === 1);
  await emit(a, "living", "delete", await a.evaluate(() => v.live.id));
  await wait(a, () => !v.live);
  await click(a,"Arkadaş masası kur");
  await a.getByPlaceholder("Cuma sohbeti").fill("Hayal Atölyesi");
  await snap(a, "create");
  await click(a, "Özel masa kur");
  await click(a, "Arkadaş davet et");
  const sid = await a.evaluate(() => v.live.id);
  await emit(e, "living", "enter", sid);
  await e.locator(".toast").waitFor();
  assert(!(await e.evaluate(() => v.live)));
  await snap(e, "denied");
  await emit(e, "living", "create", "Süre deneyi");
  await wait(e, () => v.live);
  const timerId = await e.evaluate(() => v.live.id);
  await emit(e, "living", "suggest", timerId, 0);
  await wait(e, () => v.live.proposal);
  await click(e, "Hazırım");

  for (const p of [b, c, d]) {
    const name = await p.evaluate(() => v.me.name);
    await click(a, name + " · Davet et");
    await click(p, "Katıl");
    await wait(p, () => v.live);
  }
  await click(a, /Üyeler/);
  await a.getByLabel("Mesaj yaz").fill("Bugün ne keşfedelim?");
  await a.getByLabel("Mesaj yaz").press("Enter");
  await b.getByText("Bugün ne keşfedelim?").first().waitFor();
  for (const width of [360, 390, 430, 768, 1024, 1920, 1440]) {
    await a.setViewportSize({ width, height: 900 });
    for (const theme of ["dark", "light"]) {
      await a.locator(".theme select").selectOption(theme);
      await snap(a, "conversation");
    }
  }
  await click(a, "Sual kartı");
  await a.getByLabel("Sual kartı kategorisi").selectOption("Müzik");
  await a.getByText("Yağmur sesine hangisi eşlik etsin?").waitFor();
  await a.getByLabel("Sual kartı kategorisi").selectOption("Hayal");
  await click(a, /Hangi dünyayı/);
  await click(b, /Uzak bir gezegen/);
  await click(a, "Kaydet");
  await snap(a, "prompts");
  await click(b, /Hafıza/);
  await snap(b, "memory");
  await click(b, /Hafıza/);
  await click(c, "Birlikte tapmaca");
  await wait(a, () => v.live.puzzle && v.live.prompt.counts[1] === 1);
  const oldPrompt = await a.evaluate(() => v.live.prompt.id);
  await click(d, "Sıradaki kart");
  await wait(a, () => v.live.prompt.card.id === "design");
  await wait(d, () => v.live.prompt.card.id === "design");
  const current = await d.evaluate(() => v.live.prompt.id);
  await emit(d, "living", "nextPrompt", sid, current);
  await d.locator(".toast").waitFor();
  assert.equal(await d.evaluate(() => v.live.prompt.id), current);
  await emit(b, "living", "vote", sid, oldPrompt, 1);
  await b.locator(".toast").waitFor();
  assert.deepEqual(await b.evaluate(() => v.live.prompt.counts), [0, 0]);
  await click(a, "Kapat");
  await wait(b, () => !v.live.prompt && v.live.puzzle);
  console.log("independent puzzle, next card throttle and stale vote passed");
  await click(a, "İpucu aç");
  await wait(b, () => v.live.puzzle?.clues.length === 2);
  await snap(a, "uc-iz");
  await snap(b, "uc-iz");
  const puzzle = await b.evaluate(() => v.live.puzzle);
  assert(!("answer" in puzzle));
  for (const [n, option] of puzzle.options.entries()) {
    await click(b, option);
    await a.waitForFunction(
      (n) =>
        v.live.puzzle.solved || v.live.puzzle.misses.includes(n),
      n,
    );
    if (await a.evaluate(() => v.live.puzzle.solved)) break;
  }
  await a.getByText(/Buldunuz/).waitFor();
  await snap(a, "uc-iz-result");
  await click(b, "Hafıza · kayıtlı sual kartları");
  await click(b, "Aç");
  await wait(a, () => v.live.prompt?.card.id === "world");
  await click(a, "Tapmacayı kapat");
  await wait(a, () => !v.live.puzzle && v.live.prompt);
  await click(a, "Kapat");

  for (const p of [a, b])
    console.log(
      "axe",
      (await new AxeBuilder({ page: p }).analyze()).violations.map((x) => [
        x.id,
        x.nodes[0].target,
      ]),
    );
  for (const [g, n] of [
    ["Çizgi Zinciri", 3],
    ["UNO", 2],
    ["Mafya", 4],
    ["Okey", 4],
  ]) {
    const proposer =
      g === "Okey" ? d : g === "Mafya" ? c : g === "UNO" ? b : a;
    await a.getByLabel("Mesaj yaz").fill("Yarım kalan fikir");
    await click(proposer, "Oyun öner");
    await click(proposer, g);
    if(g==="Mafya")await proposer.getByLabel(/Oyuncu sayısı/).selectOption("4");
    await snap(proposer, "picker");
    await click(proposer, /Öneriyi paylaş/);
    await wait(a, () => v.live.proposal);
    await snap(a, "proposal-" + g);
    if (n < 4) await click(d, "Şimdi değil");
    await click(a, "Hazırım");
    await snap(b, "ready-" + g);
    for (const p of pages.slice(1, n)) await click(p, "Hazırım");
    await wait(a, () => v.room);
    await a.locator(".playArea").waitFor();
    await snap(a, "living-" + g);
    assert.equal(
      await a.getByLabel("Mesaj yaz").inputValue(),
      "Yarım kalan fikir",
    );
    await snap(b, "living-" + g);
    if (n < 4) {
      assert(!(await d.evaluate(() => v.room)));
      await d.locator("summary").filter({ hasText: "Tribün" }).click();
      await d.locator(".standStatus").waitFor();
      assert.equal(await d.evaluate(() => v.live.playing.view.kind), g === "UNO" ? "uno" : "chain");
      assert(!(await d.evaluate(() => v.live.playing.view.pictures)));
      await snap(d, "spectator-" + g);
      await d.setViewportSize({ width: 390, height: 900 });
      await snap(d, "spectator-" + g);
      await d.setViewportSize({ width: 1024, height: 900 });
      if (g === "UNO") {
        const before = await a.evaluate(() => v.room.board.revision);
        await emit(d, "action", "move", { kind: "card", card: { type: "draw" }, revision: before, step: 0 },
          await a.evaluate(() => v.room.id), 1);
        await d.locator(".toast").waitFor();
        assert.equal(await a.evaluate(() => v.room.board.revision), before);
      }
    }
    if (g === "UNO") {
      await b.reload();
      await wait(b, () => window.v?.room);
      await click(b, /Sohbeti aç/);
      await click(b, "Sohbeti kapat");
    }
    if (g === "Mafya") {
      const group = pages.slice(0, 4);
      const pick = async (p, n) => {
        const r = await p.evaluate(() => v.room);
        await emit(p, "action", "move", {kind: "pick", step: r.board.step, revision: r.board.revision, n}, r.id, r.round);
      };
      for (const p of group) await pick(p, -1);
      for (const p of group) await wait(p, () => v.room.board.mafia.phase === "night");
      const victim = await a.evaluate(() => v.room.board.mafia.role === "mafia" ? 1 : 0);
      for (const p of group)
        await pick(p, await p.evaluate(() => v.room.board.mafia.role === "mafia") ? victim : -1);
      const eliminated = group[victim];
      await eliminated.waitForFunction((seat) =>
        v.room.board.mafia.phase === "day" && !v.room.board.mafia.alive[seat], victim);
      if (victim === 1) await click(eliminated, /Sohbeti aç/);
      const composer = eliminated.getByLabel("Mesaj yaz");
      const draft = await composer.inputValue();
      await composer.fill("Masadayım");
      await composer.press("Enter");
      await wait(d, () => v.live.messages.some(m => m.text === "Masadayım"));
      await composer.fill(draft);
      if (victim === 1) await click(eliminated, "Sohbeti kapat");
      console.log("Eliminated Mafia player can use table chat");
    }
    if (g === "Okey") await direct(pages, snap);
    if (g === "Okey" || g === "Mafya") await emit(a, "action", "leave");
    else {
      await playToEnd(g);
      await snap(a, "result-" + g);
      if (g === "Çizgi Zinciri") {
        await d.locator(".stand canvas").first().waitFor();
        assert.equal(await d.locator(".stand canvas").count(), 3);
        assert.equal(await d.locator(".stand").getByText("Bildir", {exact:true}).count(), 3);
        await snap(d, "spectator-reveal");
        await d.locator(".stand").getByText("Bildir", {exact:true}).first().click();
        await d.getByText(/Şikâyet kaydedildi/).waitFor();
        assert.equal(await d.locator(".stand canvas").count(), 2);
        assert(!await e.evaluate(() => JSON.stringify(v).includes("#112233")));
        assert(!readFileSync(file, "utf8").includes("#112233"));
      }
    }
    await a.waitForFunction(() => !v.room, null, { timeout: 16000 });
    assert.equal(await a.evaluate(() => v.live.id), sid);
    assert.equal(
      await b.evaluate(() => v.live.messages[0].text),
      "Bugün ne keşfedelim?",
    );
    await b.locator(".living .bubble").first().waitFor();
    await a.locator(".living .bubble").first().waitFor();
    assert.equal(
      await a.getByLabel("Mesaj yaz").inputValue(),
      "Yarım kalan fikir",
    );
    await a.getByLabel("Mesaj yaz").fill("");
    await snap(a, "return-" + g);
    await snap(b, "return-" + g);
  }
  await e.waitForFunction(() => !v.live.proposal, null, { timeout: 96000 });
  assert(!(await e.evaluate(() => v.room)));
  console.log("unfilled proposal expired without starting");
  await click(a, "Çık");
  await snap(a, "saved");
  server.kill();
  await once(server, "exit");
  // Recreate a v3 snapshot in the temporary QA directory, with real guest keys.
  const snapshot = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(snapshot.version, 6);
  assert(snapshot.tableReports.some(r => r.entry && r.reason === "Çizgi Zinciri içeriği"));
  assert(snapshot.users.every(p => p.data.adultDeclared === true));
  const saved = snapshot.spaces.find(s => s.id === sid);
  assert.deepEqual(saved.memory, ["Hangi dünyayı keşfedelim?"]);
  assert(!("prompt" in saved || "puzzle" in saved));
  snapshot.spaces = snapshot.spaces.filter(s => s.visibility === "private");
  snapshot.version = 3;
  saved.memory = [0];
  writeFileSync(file, JSON.stringify(snapshot));
  server = await boot();
  await testGuest(a, await a.reload());
  await wait(a, () => window.v?.spaces.length);
  await click(a, "Masaya dön");
  await wait(a, () => v.live);
  assert.deepEqual(
    await a.evaluate(() => [
      v.live.id,
      v.live.members.length,
      v.live.memory.length,
      v.live.messages.length,
    ]),
    [sid, 4, 1, 0],
  );
  await click(a, /Hafıza/);
  await a.getByText("Hangi dünyayı keşfedelim?", { exact: true }).waitFor();
  await click(a, /Hafıza/);
  assert.equal(JSON.parse(readFileSync(file, "utf8")).version, 6);
  console.log("restart and migrated v3 memory passed");
  await emit(a, "living", "suggest", sid, 0);
  await wait(a, () => v.live.proposal);
  const token = await a.evaluate(() => v.live.proposal.id);
  await emit(a, "living", "suggest", sid, 1);
  await emit(a, "living", "yes", sid, token);
  await emit(a, "living", "yes", sid, token);
  await wait(a, () => v.live.proposal.ready === 1);
  await emit(a, "living", "cancel", sid, token);
  await wait(a, () => !v.live.proposal);
  await emit(a, "living", "yes", sid, token);
  await emit(a, "living", "suggest", sid, 0);
  await a.waitForTimeout(300);
  assert(!(await a.evaluate(() => v.live.proposal || v.room)));
  const other = await a.evaluate(() => v.live.members[1]);
  await emit(a, "action", "block", other);
  await wait(a, () => v.live.members.length === 3);
  await testGuest(b, await b.reload());
  await wait(b, () => window.v);
  assert(!(await b.evaluate(() => v.spaces.length)));
  await emit(a, "living", "delete", sid);
  await wait(a, () => !v.live && !v.spaces.length);
  console.log(
    "conflict, duplicate, stale, throttle, block and deletion passed",
  );
  await testGuest(e, await e.reload());
  await wait(e, () => window.v && !v.live);
  await emit(a, "living", "createPublic", {
    title: "Yazılım", theme: "teknoloji", capacity: 4,
  });
  await wait(a, () => v.live?.visibility === "public");
  await click(a, "Kuralları okudum");
  await wait(a, () => v.rulesRead);
  const table = await a.evaluate(() => v.live.id);
  await emit(e, "living", "enter", table);
  await wait(a, () => v.live.members.length === 2);
  const target = await id(e);
  await emit(a, "action", "report", target, "Spam");
  await wait(a, () => v.live.members.length === 1);
  const report = JSON.parse(readFileSync(file, "utf8")).tableReports.at(-1);
  assert(report.time > 0);
  assert.deepEqual(report, {
    id: report.id, reporter: await id(a), target, table, time: report.time, reason: "Spam",
  });
  assert(report.id);
  await testGuest(c, await c.reload());
  await emit(c, "living", "enter", table);
  await wait(a, () => v.live.members.length === 2);
  const banned = await id(c);
  await emit(a, "living", "removeMember", table, banned);
  await wait(a, () => v.live.members.length === 1);
  server.kill();
  await once(server, "exit");
  server = await boot();
  await a.reload();
  await wait(a, () => window.v?.rulesRead && v.live?.visibility === "public");
  await c.reload();
  await wait(c, () => window.v);
  await emit(c, "living", "enter", table);
  await c.locator(".toast").waitFor();
  assert(!await c.evaluate(() => v.live));
  const restored = JSON.parse(readFileSync(file, "utf8"));
  const publicTable = restored.spaces.find(s => s.id === table);
  assert.equal(publicTable.name, "Yazılım");
  assert.equal(publicTable.theme, "teknoloji");
  assert.equal(publicTable.capacity, 4);
  assert.deepEqual(publicTable.bans, [banned]);
  assert.deepEqual(restored.tableReports.at(-1), report);
  console.log("guest declaration, rules, public metadata, reports and bans survived restart");
} finally {
  await browser.close();
  server.kill();
}
