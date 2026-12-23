import { test, expect } from "@playwright/test";
import {
	createNote,
	launchObsidian,
	openNote,
	quitObsidian,
	typeText,
	waitForDataJson,
	wordDeltaFor,
} from "./harness";

test("quitting right after typing preserves the words", async () => {
	const first = await launchObsidian();
	try {
		await createNote(first.page, "note.md");
		await openNote(first.page, "note.md");
		await typeText(first.page, "one two three");
		// Quit immediately: the unload flush must persist the words.
		await quitObsidian(first);
	} finally {
		await first.stop();
	}

	const second = await launchObsidian({
		reuse: { userDataDir: first.userDataDir, vault: first.vault },
	});
	try {
		const data = await waitForDataJson(second.vault, (d) =>
			wordDeltaFor(d, "note.md") >= 3,
		);
		expect(wordDeltaFor(data, "note.md")).toBe(3);
	} finally {
		await second.stop();
	}
});

test("crashing after the save debounce preserves the words", async () => {
	const first = await launchObsidian();
	try {
		await createNote(first.page, "note.md");
		await openNote(first.page, "note.md");
		await typeText(first.page, "one two three four");
		// Let the 1s save debounce elapse, then hard-kill the process.
		await first.page.waitForTimeout(1500);
	} finally {
		await first.stop(); // SIGKILL, no unload hooks run
	}

	const second = await launchObsidian({
		reuse: { userDataDir: first.userDataDir, vault: first.vault },
	});
	try {
		const data = await waitForDataJson(second.vault, (d) =>
			wordDeltaFor(d, "note.md") >= 4,
		);
		expect(wordDeltaFor(data, "note.md")).toBe(4);
	} finally {
		await second.stop();
	}
});
