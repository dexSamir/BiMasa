import assert from "node:assert/strict";

export async function testGuest(page, response) {
  assert.equal(new URL(page.url()).hostname, "127.0.0.1");
  assert.equal(response.headers()["x-bimasa-fixture"], "isolated");
  await page.locator(".presence").waitFor({ state: "attached" });
}
