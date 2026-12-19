import { spawn } from "node:child_process";
import { once } from "node:events";
const server = spawn(process.execPath, ["--import", "tsx", "server.ts"], {
  env: { ...process.env, FAMILY_QA: "1" },
  stdio: ["ignore", "pipe", "inherit"],
});
try {
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("QA server failed");
    }),
  ]);
  if (process.env.ATLAS === "1") await import("./regression/atlas.mjs");
  else if (process.env.MAFIA === "1") await import("./regression/mafia.mjs");
  else if (process.env.STUDIO === "1") await import("./regression/studio.mjs");
  else if (process.env.INTERACTION === "1")
    await import("./regression/interaction.mjs");
  else if (process.env.OKEY_MOTION === "1")
    await import("./regression/okeyMotion.mjs");
  else if (process.env.EXTRA31 === "1") {
    process.env.FAMILY_URL = "http://127.0.0.1:4292";
    await import("./regression/drag25.mjs");
    await import("./regression/modes25.mjs");
    await import("./regression/audio.mjs");
  } else {
    if (process.env.MATRIX_ONLY !== "1") await import("./browser.mjs");
    await import("./matrix.mjs");
    if (process.env.MATRIX_ONLY !== "1") {
      process.env.FAMILY_URL = "http://127.0.0.1:4292";
      await import("./regression/family24.mjs");
    }
  }
} finally {
  server.kill();
}
