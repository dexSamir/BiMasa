// Standalone browser regression for the ported Web Audio envelopes and buffer.
import { chromium } from "playwright";
import ts from "typescript";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const source = readFileSync(
  new URL("../src/original/tones.ts", import.meta.url),
  "utf8",
);
const js = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
  },
}).outputText;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.addScriptTag({
    type: "module",
    content: js + "\nwindow.cue=originalCue;",
  });
  await page.waitForFunction(() => typeof window.cue === "function");
  for (const [key, count] of Object.entries({
    play: 1,
    skip: 1,
    reverse: 2,
    draw2: 2,
    wild4: 4,
    declare: 2,
    uno: 1,
    draw: 1,
    color: 3,
    tile: 1,
    discard: 1,
    turn: 2,
    win: 3,
    message: 2,
    unknown: 0,
  })) {
    const result = await page.evaluate(async (key) => {
      const c = new OfflineAudioContext(1, 24000, 48000),
        out = c.createGain(),
        active = new Set();
      out.connect(c.destination);
      const used = window.cue(key, c, out, 0, active),
        nodes = active.size;
      const samples = (await c.startRendering()).getChannelData(0);
      return {
        used,
        nodes,
        peak: samples.reduce((p, n) => Math.max(p, Math.abs(n)), 0),
      };
    }, key);
    assert.equal(result.used, count > 0);
    assert.equal(result.nodes, count);
    assert.equal(result.peak > 0, count > 0);
    assert(result.peak < 1);
    console.log(key, result);
  }
} finally {
  await browser.close();
}
