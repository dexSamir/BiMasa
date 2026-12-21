import assert from "node:assert/strict";

// Only ephemeral Playwright profiles on the isolated QA server represent test adults.
export async function testGuest(page, response) {
  assert.equal(new URL(page.url()).hostname, "127.0.0.1");
  assert.equal(response.headers()["x-bimasa-fixture"], "isolated");
  const screen = page.locator(".welcome, .presence").first();
  await screen.waitFor({ state: "attached" });
  if (await page.locator(".welcome").count()) {
    await page.getByRole("button", { name: "18 yaşını doldurdum", exact: true }).click();
  }
  await page.locator(".presence").waitFor({ state: "attached" });
}
