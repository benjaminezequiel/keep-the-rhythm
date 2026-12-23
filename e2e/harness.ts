import { spawn, type ChildProcess } from "node:child_process";
import { execSync } from "node:child_process";
import {
	cpSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "@playwright/test";

export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const OBSIDIAN_BIN =
	process.env.OBSIDIAN_BIN ??
	join(homedir(), "obsidian", "obsidian-1.15.1", "obsidian");
/** Directory containing the plugin build to install (main.js, styles.css,
 * manifest.json). Defaults to the repo root; point it at a worktree
 * built from an older tag to run the same specs against a previous
 * release. */
export const PLUGIN_DIR = process.env.KTR_PLUGIN_DIR ?? REPO_ROOT;

export interface ObsidianHandle {
	browser: Browser;
	page: Page;
	vault: string;
	userDataDir: string;
	stop: () => Promise<void>;
}

/** Launches Obsidian under Xvfb with a fresh temp vault and user-data
 * dir, installs this plugin into the vault, enables it, and returns a
 * connected Playwright page. Pass `reuse` to relaunch the same vault
 * and profile (e.g. after a quit or crash) instead of creating new ones. */
export async function launchObsidian(options: {
	reuse?: { userDataDir: string; vault: string };
	/** Called as soon as the page is connected, before the plugin is enabled. */
	onPage?: (page: Page) => void;
} = {}): Promise<ObsidianHandle> {
	const userDataDir =
		options.reuse?.userDataDir ?? mkdtempSync(join(tmpdir(), "ktr-udd-"));
	const vault = options.reuse?.vault ?? mkdtempSync(join(tmpdir(), "ktr-vault-"));
	if (!options.reuse) {
		writeFileSync(
			join(userDataDir, "obsidian.json"),
			JSON.stringify({
				vaults: {
					ktr: { path: vault, ts: Date.now(), open: true },
				},
			}),
		);
	}

	const pluginDir = join(
		vault,
		".obsidian",
		"plugins",
		"keep-the-rhythm",
	);
	mkdirSync(pluginDir, { recursive: true });
	for (const f of ["main.js", "styles.css", "manifest.json"]) {
		cpSync(join(PLUGIN_DIR, f), join(pluginDir, f));
	}
	writeFileSync(
		join(vault, ".obsidian", "community-plugins.json"),
		JSON.stringify(["keep-the-rhythm"]),
	);

	const child: ChildProcess = spawn("xvfb-run", [
		"-a",
		OBSIDIAN_BIN,
		"--no-sandbox",
		"--disable-gpu",
		"--remote-debugging-port=0",
		`--user-data-dir=${userDataDir}`,
	], { stdio: ["ignore", "pipe", "pipe"] });

	const wsUrl = await new Promise<string>((resolve, reject) => {
		const timer = setTimeout(
			() => reject(new Error("no DevTools URL within 60s")),
			60000,
		);
		const onData = (buf: Buffer) => {
			const m = buf.toString().match(/DevTools listening on (ws:\/\/\S+)/);
			if (m) {
				clearTimeout(timer);
				resolve(m[1]);
			}
		};
		child.stdout?.on("data", onData);
		child.stderr?.on("data", onData);
		child.on("exit", (code) => {
			clearTimeout(timer);
			reject(new Error(`Obsidian exited early (${code})`));
		});
	});

	const browser = await chromium.connectOverCDP(wsUrl);
	const page = browser.contexts()[0].pages()[0];
	options.onPage?.(page);

	await page.waitForFunction(
		() => Boolean((window as unknown as { app?: unknown }).app),
		undefined,
		{ timeout: 60000 },
	);
	await page.waitForTimeout(2000);
	await page.evaluate(() =>
		(
			window as unknown as {
				app: { plugins: { setEnable: (id: string, on: boolean) => void } };
			}
		).app.plugins.setEnable("keep-the-rhythm", true),
	);
	await page.waitForFunction(
		() =>
			Boolean(
				(
					window as unknown as {
						app: { plugins: { plugins: Record<string, unknown> } };
					}
				).app.plugins.plugins["keep-the-rhythm"],
			),
		undefined,
		{ timeout: 30000 },
	);
	await page.waitForTimeout(1000);
	// First run shows a "trust the author" modal that intercepts real
	// pointer input (e.g. drags); dismiss it here so every spec starts
	// modal-free, not only specs that open a note.
	await page
		.getByRole("button", { name: /trust author/i })
		.click({ timeout: 3000 })
		.catch(() => undefined);
	await page.waitForTimeout(500);

	return {
		browser,
		page,
		vault,
		userDataDir,
		stop: async () => {
			await browser.close().catch(() => undefined);
			child.kill("SIGKILL");
			try {
				execSync("pkill -x Xvfb || true");
			} catch {
				// Best effort cleanup of the virtual display.
			}
		},
	};
}

/** Creates a note in the vault (no-op if it already exists). */
export async function createNote(
	page: Page,
	path: string,
	content = "",
): Promise<void> {
	await page.evaluate(
		async ({ path, content }) => {
			const app = (
				window as unknown as {
					app: {
						vault: {
							getAbstractFileByPath: (p: string) => unknown;
							create: (p: string, c: string) => Promise<unknown>;
						};
					};
				}
			).app;
			if (!app.vault.getAbstractFileByPath(path)) {
				await app.vault.create(path, content);
			}
		},
		{ path, content },
	);
}

/** Opens a note in the active leaf, in source mode, editor focused. */
export async function openNote(page: Page, path: string): Promise<void> {
	await page.evaluate(async (path) => {
		const app = (
			window as unknown as {
				app: {
					vault: { getAbstractFileByPath: (p: string) => never };
					workspace: {
						getLeaf: (newLeaf: boolean) => {
							openFile: (f: never) => Promise<void>;
						};
						activeLeaf?: { view?: { setMode?: (m: string) => void } };
					};
				};
			}
		).app;
		const file = app.vault.getAbstractFileByPath(path);
		await app.workspace.getLeaf(true).openFile(file);
	}, path);
	// First run shows a "trust the author" modal that intercepts clicks.
	await page
		.getByRole("button", { name: /trust author/i })
		.click({ timeout: 3000 })
		.catch(() => undefined);
	// Scope to the visible editor: getLeaf(true) leaves previous
	// editors in the DOM (hidden), and the first .cm-content match
	// may be one of those.
	await page.waitForSelector(".cm-content:visible", { timeout: 10000 });
	await page.locator(".cm-content:visible").first().click({ force: true });
}

export async function typeText(page: Page, text: string): Promise<void> {
	await page.keyboard.type(text);
}

/** Gracefully quits Obsidian by closing its window, which runs the
 * plugin's unload hooks. Returns false if the command was rejected. */
export async function quitObsidian(handle: ObsidianHandle): Promise<boolean> {
	const accepted = await handle.page
		.evaluate(() =>
			(
				window as unknown as {
					app: {
						commands: { executeCommandById: (id: string) => boolean };
					};
				}
			).app.commands.executeCommandById("workspace:close-window"),
		)
		.catch(() => false);
	if (!accepted) return false;
	// Wait until the page is gone (process exiting).
	for (let i = 0; i < 10; i++) {
		await new Promise((r) => setTimeout(r, 500));
		const alive = await handle.page
			.evaluate(() => true)
			.then(() => true)
			.catch(() => false);
		if (!alive) return true;
	}
	return false;
}

export function dataJsonPath(vault: string): string {
	return join(vault, ".obsidian", "plugins", "keep-the-rhythm", "data.json");
}

export interface DataJson {
	schema?: string;
	stats?: {
		dailyActivity?: Array<{
			date: string;
			filePath: string;
			wordCountStart: number;
			charCountStart: number;
			changes: Array<{ timeKey: string; w: number; c: number }>;
		}>;
	};
}

export function readDataJson(vault: string): DataJson | null {
	try {
		return JSON.parse(readFileSync(dataJsonPath(vault), "utf8")) as DataJson;
	} catch {
		return null;
	}
}

/** Polls data.json until the predicate holds or the timeout expires. */
export async function waitForDataJson(
	vault: string,
	predicate: (data: DataJson) => boolean,
	timeoutMs = 20000,
): Promise<DataJson> {
	const deadline = Date.now() + timeoutMs;
	for (;;) {
		const data = readDataJson(vault);
		if (data && predicate(data)) return data;
		if (Date.now() > deadline) {
			throw new Error(
				`data.json did not satisfy predicate within ${timeoutMs}ms; last content: ${JSON.stringify(readDataJson(vault))}`,
			);
		}
		await new Promise((r) => setTimeout(r, 200));
	}
}

/** Sum of the `w` deltas recorded for a file (start counts excluded,
 * matching how typing deltas are stored). */
export function wordDeltaFor(data: DataJson, filePath: string): number {
	return (data.stats?.dailyActivity ?? [])
		.filter((row) => row.filePath === filePath)
		.reduce(
			(sum, row) =>
				sum + row.changes.reduce((s, change) => s + change.w, 0),
			0,
		);
}
