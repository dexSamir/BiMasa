import { readFileSync } from "node:fs";
import { storageVersion, writeSnapshot } from "./snapshot";
import type { Space, TableReport } from "./publicTables";

// Offline only. Read directly so listing never migrates or extends a snapshot.
const [file, command, ...args] = process.argv.slice(2);
function moderate() {
  if (!file || !command) throw Error("Expected a snapshot path and command");
  const state = JSON.parse(readFileSync(file, "utf8"));
  if (
    state.version !== storageVersion ||
    !Array.isArray(state.tableReports) ||
    !Array.isArray(state.spaces)
  )
    throw Error("Unsupported snapshot");
  const reports: TableReport[] = state.tableReports;
  const tables: Space[] = state.spaces.filter(
    (s: Space) => s.visibility === "public",
  );
  if (command === "list" && !args.length) {
    const bans = tables.flatMap((s) =>
      s.bans.map((guest) => ({
        table: s.id,
        name: s.name,
        guest,
      })),
    );
    console.log(JSON.stringify({ reports, bans }, null, 2));
    return;
  }
  if (command === "clear-report" && args.length === 1) {
    const index = reports.findIndex((r) => r.id === args[0]);
    if (index < 0) throw Error("Report not found");
    reports.splice(index, 1);
  } else if (command === "clear-ban" && args.length === 2) {
    const table = tables.find((s) => s.id === args[0]);
    if (!table?.bans.includes(args[1])) throw Error("Ban not found");
    table.bans = table.bans.filter((id) => id !== args[1]);
  } else throw Error("Expected list, clear-report ID or clear-ban TABLE GUEST");
  writeSnapshot(file, state);
  console.log("Snapshot updated");
}
try {
  moderate();
} catch (error) {
  console.error(error instanceof Error ? error.message : "Moderation failed");
  process.exitCode = 1;
}
