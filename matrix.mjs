import { io } from "socket.io-client";
import assert from "node:assert/strict";
import { setTimeout as pause } from "node:timers/promises";
const origin = "http://127.0.0.1:4292";
const fixture = await fetch(origin);
assert.equal(fixture.headers.get("x-bimasa-fixture"), "isolated");
await fixture.body?.cancel();
async function client() {
  const s = io(origin, {
    transports: ["websocket"],
    extraHeaders: { Origin: origin },
    forceNew: true,
  });
  const c = { s, send: (...args) => s.emit("action", ...args) };
  s.on("view", (v) => {
    c.v = v;
  });
  s.on("notice", (n) => {
    c.notice = n;
  });
  await until(() => c.v);
  return c;
}
async function until(check, attempts=300) {
  for (let n = 0; n < attempts; n++) {
    if (check()) return;
    await pause(10);
  }
  throw Error("Missing server state " + check);
}
for (const mode of ["quick", "open", "private", "bot"])
  for (const g of [0, 1, 2, 3, 4]) {
    const a = await client(),
      b = await client();
    try {
      if (mode === "private") {
        b.send("hidden");
        await until(() => a.v.people.some((p) => p.id === b.v.me.id));
        a.send("request", b.v.me.id);
        await until(() => b.v.requests.length);
        b.send("accept", a.v.me.id);
        await until(() => a.v.friends.length);
      }
      a.send("start", g, mode);
      await until(() => a.v.room);
      const id = a.v.room.id;
      if (mode !== "bot") {
        if (mode === "quick") b.send("start", g, mode);
        else {
          if (mode === "private") {
            a.send("invite", b.v.me.id);
            await until(() => b.v.invites.length);
          }
          b.send("join", id);
        }
        await until(() => a.v.room.players.length === 2);
        if (g !== 0 && g !== 4) a.send("fill", id);
        await until(() => b.v.room?.players.length === [2, 4, 5, 3, 2][g]);
        assert.equal(
          b.v.people.filter((p) => p.name.endsWith("· Bot")).length,
          [0, 2, 3, 1, 0][g],
        );
        b.send("ready");
      }
      a.send("ready");
      await until(() => a.v.room.ready.length === a.v.room.players.length);
      a.send("chat", 0);
      if (mode === "bot") {
        await until(() => a.notice);
        assert.equal(a.v.room.messages.length, 0);
      } else {
        await until(() => b.v.room.messages.length === 1);
        assert.equal(b.v.room.messages[0].from, a.v.me.id);
        b.send("chat", 1);
        await until(() => a.v.room.messages.length === 2);
        assert.deepEqual(
          a.v.room.messages.map((x) => x.index),
          [0, 1],
        );
        b.send("quiet");
        await until(() => b.v.quiet);
        assert.equal(b.v.room.messages.length, 0);
        if (g === 1) {
          const act = (p, kind, n) =>
            p.send(
              "move",
              { kind, n, revision: p.v.room.board.revision, step: 0 },
              id,
              1,
            );
          act(a, "discard", a.v.room.board.hand[0]);
          await until(() => b.v.room.board.turn === 1);
          act(b, "draw");
          await until(() => b.v.room.board.hand.length === 15);
          act(b, "discard", b.v.room.board.hand[0]);
          await until(
            () => a.v.room.board.revision >= 7 && a.v.room.board.turn === 0,
            700, // Two bots each draw and discard at one-second intervals.
          );
          assert.equal(a.v.room.board.turn, 0);
        }
      }
      a.send("leave");
      await until(() => !a.v.room);
    } finally {
      a.s.disconnect();
      b.s.disconnect();
    }
  }
console.log("20 mode and chat checks passed");
{
  const a = await client(),
    b = await client(),
    c = await client();
  const msg = (u, data) => u.s.timeout(2500).emitWithAck("message23", data);
  try {
    b.send("hidden");
    await until(() => a.v.people.some((p) => p.id === b.v.me.id));
    a.send("request", b.v.me.id);
    await until(() => b.v.requests.includes(a.v.me.id));
    b.send("accept", a.v.me.id);
    await until(() => a.v.friends.includes(b.v.me.id));
    const to = b.v.me.id;
    assert(!(await msg(c, { to, text: "izinsiz" })));
    assert(!(await msg(a, { to, text: "  " })));
    assert(!(await msg(a, { to, text: "😀".repeat(241) })));
    assert(!(await msg(a, { to, text: "a".repeat(240), icon: "🔥" })));
    assert(await msg(a, { to, text: "  Selam 👋  " }));
    await until(() => b.v.mail.length);
    assert.equal(b.v.mail[0].text, "Selam 👋");
    assert(!(await msg(a, { to, text: "throttle" })));
    const dm = b.v.mail[0].id;
    assert(!(await msg(a, { to, index: 2 })));
    assert(await msg(b, { to: a.v.me.id, reply: dm, index: 2 }));
    assert(!(await msg(c, { to, react: dm, icon: "🔥" })));
    a.send("start", 1, "open");
    await until(() => a.v.room);
    const room = a.v.room.id;
    b.send("join", room);
    await until(() => b.v.room);
    await pause(640);
    assert(!(await msg(a, { room, react: dm, icon: "🔥" })));
    assert(!(await msg(a, { room, reply: dm, index: 0 })));
    assert(!(await msg(a, { room, index: 99 })));
    assert(!(await msg(a, { room, icon: "unapproved" })));
    assert(!(await msg(c, { room, text: "izinsiz" })));
    assert(!(await msg(a, { room, text: "bad", index: 1 })));
    assert(await msg(a, { room, text: "🙂".repeat(240) }));
    const id = a.v.room.messages[0].id;
    assert(!(await msg(c, { room, react: id, icon: "👍" })));
    assert(!(await msg(c, { room, reply: id, index: 0 })));
    assert(await msg(b, { room, react: id, icon: "👍" }));
    assert(await msg(b, { room, reply: id, text: "Çox yaxşı!" }));
    await until(() => a.v.room.messages.length === 2);
    assert.equal(a.v.room.messages[1].reply, id);
    b.send("quiet");
    await until(() => b.v.quiet);
    assert.equal(b.v.mail.length, 0);
    await pause(640);
    assert(!(await msg(a, { to, text: "kapalı" })));
    assert(!(await msg(b, { room, react: id, icon: "😂" })));
    b.send("quiet");
    await until(() => !b.v.quiet);
    a.send("follow", b.v.me.id);
    await until(() => a.v.following.includes(b.v.me.id));
    b.send("block", a.v.me.id);
    await until(() => !a.v.room);
    assert(!(await msg(a, { to, text: "kapalı" })));
    assert.equal(a.v.mail.length, 0);
    assert.equal(a.v.following.length, 0);
    a.send("start", 0, "open");
    await until(() => a.v.room);
    assert(!(await msg(a, { room: a.v.room.id, reply: id, index: 1 })));
    assert(!(await msg(a, { room: a.v.room.id, react: id, icon: "👍" })));
    console.log(
      "Lobby, friend, rate, block, quiet, room isolation checks passed",
    );
  } finally {
    for (const u of [a, b, c]) u.s.disconnect();
  }
}
{
  const a = await client(),
    b = await client(),
    c = await client();
  const config = {
    id: "classic",
    count: 3,
    length: "quick",
    pace: "normal",
    target: 100,
  };
  try {
    a.send("start", 0, "quick", config);
    b.send("start", 0, "quick", { ...config, count: 4 });
    c.send("start", 0, "quick", config);
    await until(
      () =>
        a.v.room?.players.length === 2 &&
        c.v.room?.players.length === 2 &&
        b.v.room,
    );
    assert.notEqual(a.v.room.id, b.v.room.id);
    assert.equal(a.v.room.id, c.v.room.id);
    const host = a.v.room.host === a.v.me.id ? a : c;
    host.send("fill", host.v.room.id);
    await until(() => a.v.room.players.length === 3);
    a.send("ready");
    c.send("ready");
    await until(() => a.v.room.board.uno && c.v.room.board.uno);
    const invalid = await a.s
      .timeout(2000)
      .emitWithAck(
        "action",
        "move",
        {
          step: 0,
          revision: a.v.room.board.revision,
          kind: "card",
          card: { type: "play", id: "not-dealt" },
        },
        a.v.room.id,
        1,
      );
    assert.equal(invalid, false);
    assert(
      !a.v.room.board.uno.hand.some((x) =>
        c.v.room.board.uno.hand.some((y) => x.id === y.id),
      ),
    );
    b.send("leave");
    await until(() => !b.v.room);
    b.notice = null;
    b.send("start", 3, "bot", { ...config, id: "score" });
    await until(() => b.notice);
    assert(!b.v.room);
    console.log(
      "Distinct counts, invalid network move, private hands and practice restrictions passed",
    );
  } finally {
    for (const u of [a, b, c]) u.s.disconnect();
  }
}
{
  const trio = await Promise.all([client(), client(), client()]);
  const [a, b, c] = trio;
  const config = {
    id: "classic", count: 3, length: "quick", pace: "normal", target: 100,
  };
  try {
    for (const p of trio) p.send("start", 0, "quick", config);
    await until(() => trio.every(p => p.v.room?.players.length === 3));
    for (const p of trio) p.send("ready");
    await until(() => trio.every(p => p.v.live?.playing));
    const id = a.v.live.id;
    a.send("leave");
    await until(() => trio.every(p => p.v.live?.continuation?.expires));
    for (const p of [a, b]) p.s.emit("living", "continueTable", id, true);
    await until(() => a.v.live.continuation.mine && b.v.live.continuation.mine);
    assert.deepEqual(Object.keys(c.v.live.continuation), ["expires"]);
    c.s.emit("living", "continueTable", id, false);
    await until(() => !c.v.live && [a, b].every(p => !p.v.live.continuation));
    for (const p of [a, b]) {
      assert.equal(p.v.live.id, id);
      assert.deepEqual([...p.v.live.members].sort(), [a.v.me.id, b.v.me.id].sort());
      assert.equal(p.v.spaces.length, 1);
      assert.equal(p.v.friends.length, 0);
    }
    assert.equal(c.v.spaces.length, 0);
    assert.equal(c.v.history.length, 0);
    console.log("Three guests, private choices and exactly two continuing members passed");
    a.s.emit("living", "suggest", id, 0);
    await until(() => a.v.live.proposal);
    const token = a.v.live.proposal.id;
    for (const p of [a, b]) {
      p.notice = null;
      p.s.emit("living", "yes", id, token);
      p.s.emit("living", "yes", id, token);
      if (p === a) await until(() => b.v.live.proposal?.ready === 1);
    }
    await until(() => a.v.room && b.v.room);
    // A subsequent per-socket view ensures both retries have been processed.
    for (const p of [a, b]) p.send("quiet");
    await until(() => a.v.quiet && b.v.quiet);
    assert.equal(a.v.room.id, b.v.room.id);
    assert.equal(a.v.room.players.length, 2);
    assert(!a.notice && !b.notice);
    console.log("Duplicate consent before and after the final seat passed");
  } finally {
    for (const p of trio) p.s.disconnect();
  }
}
