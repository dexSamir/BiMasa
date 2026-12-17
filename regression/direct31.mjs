import assert from "node:assert/strict";
export async function direct([a, b, c, d], snap) {
  const rack = (p) => p.locator(".rack [data-tile]");
  const at = (p, n) => p.locator('[data-slot="' + n + '"]');
  const discard = (p) => p.locator('[data-drop="0"]');
  const left = (p) => p.locator("[data-source=take]");
  const draw = (p) => p.locator("[data-source=draw]");
  const count = (p, n) =>
    p.waitForFunction(
      (n) => document.querySelectorAll(".rack [data-tile]").length === n,
      n,
    );
  const touch = async (p, from, to) => {
    const client = await p.context().newCDPSession(p);
    const start = await from.boundingBox(),
      end = await to.boundingBox();
    for (const [type, box] of [
      ["touchStart", start],
      ["touchMove", end],
      ["touchEnd", null],
    ]) {
      await client.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: box
          ? [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }]
          : [],
      });
    }
    await client.detach();
  };
  await count(a, 15);
  assert((await left(a).boundingBox()).x < (await draw(a).boundingBox()).x);
  assert((await discard(a).boundingBox()).x > (await draw(a).boundingBox()).x);
  const tile = await rack(a).first().getAttribute("data-tile");
  await rack(a).first().dragTo(left(a));
  await count(a, 15);
  await rack(a).first().dragTo(discard(a));
  await count(a, 14);
  await b.waitForFunction(() =>
    document.querySelector("[data-source=take]:enabled"),
  );
  for (const page of [a, b, c, d]) {
    const face = page.locator(".drops .tile-print").first();
    await face.waitFor();
    assert(
      await face.evaluate(
        (el) =>
          getComputedStyle(el).color ===
            getComputedStyle(el.querySelector("b")).color &&
          el.innerText.trim().length > 0,
      ),
    );
  }
  await snap(b, "left");
  await left(b).click();
  await left(b).dragTo(b.locator(".tileTable"));
  await left(b).dragTo(left(b));
  await draw(b).dragTo(b.locator(".tileTable"));
  await draw(b).click();
  await b.waitForTimeout(150);
  assert.equal(await rack(b).count(), 14);
  assert(await left(b).isEnabled());
  const session = await b.context().newCDPSession(b);
  const box = await left(b).boundingBox();
  for (const type of ["touchStart", "touchMove", "touchCancel"])
    await session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints:
        type === "touchCancel"
          ? []
          : [{ x: box.x + 15, y: box.y + (type === "touchStart" ? 15 : 70) }],
    });
  await session.detach();
  assert.equal(await b.locator(".flying31").count(), 0);
  assert.equal(await rack(b).count(), 14);
  const k = +(await rack(b).first().getAttribute("data-slot"));
  await touch(b, left(b), at(b, k));
  await count(b, 15);
  assert.equal(await at(b, k).getAttribute("data-tile"), tile);
  const other = rack(b).nth(2);
  await touch(b, other, discard(b));
  await count(b, 14);
  await c.waitForFunction(() =>
    document.querySelector("[data-source=draw]:enabled"),
  );
  const gap = c.locator(".gapSlot").first();
  const index = await gap.getAttribute("data-slot");
  await touch(c, draw(c), gap);
  await count(c, 15);
  assert(await at(c, index).getAttribute("data-tile"));
  await rack(c).first().focus();
  await c.keyboard.press("Enter");
  await discard(c).locator("button").press("Enter");
  await count(c, 14);
  await d.waitForFunction(() =>
    document.querySelector("[data-source=draw]:enabled"),
  );
  const old = await rack(d).evaluateAll((ns) => ns.map((n) => n.dataset.tile));
  const slot = await rack(d).first().getAttribute("data-slot");
  await draw(d).dragTo(at(d, slot));
  await count(d, 15);
  assert(!old.includes(await at(d, slot).getAttribute("data-tile")));
  await rack(d).first().dragTo(discard(d));
  await count(d, 14);
  await a.waitForFunction(() =>
    document.querySelector("[data-source=take]:enabled"),
  );
  await left(a).dragTo(a.locator(".gapSlot").first());
  await count(a, 15);
  console.log("Mouse, touch, keyboard and four synchronized turns passed");
}
