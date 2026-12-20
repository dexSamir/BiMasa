// Local preview only. The default invocation never reads credentials or spends credits.
import { mkdir, writeFile } from "node:fs/promises";
const effects = {
  cash: "Cash register drawer snapping open, two bright coins clinking and a short mechanical ding",
  roll: "Two resin dice tumbling then settling on a wooden board",
  jail: "Heavy metal cell door slamming, lock snapping shut",
  vacation: "Soft ocean surf and a cheerful steel pan flourish",
  purchase: "Crisp rubber stamp on paper and a cheerful pluck",
  mortgage: "Paper sliding, heavy stamp and a low spring recoil",
  country: "Triumphant short brass fanfare with a sparkling finish",
  offer: "Two separated glass notification bells in a high-low pattern",
  lap: "Fast passing whoosh and a short bright finish bell",
};
const [mode, name] = process.argv.slice(2);
if (!mode || mode === "--dry-run") {
  console.log("Offline preview. No API calls.", Object.keys(effects));
} else {
  if (mode !== "--generate" || !Object.hasOwn(effects, name))
    throw Error("Specify --generate and one listed effect name");
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw Error("ELEVENLABS_API_KEY is required for generation");
  const res = await fetch("https://api.elevenlabs.io/v1/sound-generation", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(45000),
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      text: effects[name] + ". Isolated game sound effect, no speech.",
      duration_seconds: 1.2,
    }),
  });
  if (!res.ok || !res.headers.get("content-type")?.startsWith("audio/"))
    throw Error("Sound request failed (" + res.status + ")");
  await mkdir("test-results/atlas-sfx", { recursive: true });
  await writeFile(
    "test-results/atlas-sfx/" + name + ".mp3",
    new Uint8Array(await res.arrayBuffer()),
  );
}
