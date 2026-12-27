// Adds made-up activity to this vault's data.json, for working on the
// interface. Existing entries win over made-up ones, and the previous file
// is kept next to it. Usage: npm run mock-data
import { copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createMockActivity } from "../src/utils/mockActivity.ts";

const pluginDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const vaultDir = join(pluginDir, "..", "..", "..");
const dataPath = join(pluginDir, "data.json");
if (!existsSync(dataPath)) {
	console.error("No data.json yet. Enable the plugin in this vault first.");
	process.exit(1);
}

const data = JSON.parse(readFileSync(dataPath, "utf8"));
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupPath = join(pluginDir, `data.before-mock-${stamp}.json`);
copyFileSync(dataPath, backupPath);

// Real notes come first, so that the top notes can be opened.
const notes = readdirSync(vaultDir).filter((name) => name.endsWith(".md"));
data.stats ??= {};
const existing = data.stats.dailyActivity ?? [];
const key = (row) => `${row.date}|${row.filePath}`;
const taken = new Set(existing.map(key));
const added = createMockActivity(new Date(), notes).filter(
	(row) => !taken.has(key(row)),
);
data.stats.dailyActivity = [...existing, ...added];

const goal = data.settings?.dailyWritingGoal ?? 500;
const words = new Map();
for (const row of data.stats.dailyActivity) {
	const sum = row.changes.reduce((total, change) => total + change.w, 0);
	words.set(row.date, (words.get(row.date) ?? 0) + sum);
}
data.stats.daysWithCompletedGoal = [
	...new Set([
		...(data.stats.daysWithCompletedGoal ?? []),
		...[...words].filter(([, sum]) => sum >= goal).map(([date]) => date),
	]),
].sort();

writeFileSync(dataPath, JSON.stringify(data, null, 2));
console.log(`Added ${added.length} entries. Previous data: ${backupPath}`);
