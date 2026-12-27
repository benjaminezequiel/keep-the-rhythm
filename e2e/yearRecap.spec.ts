import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import {
	createNote,
	launchObsidian,
	openNote,
	typeText,
	waitForDataJson,
	wordDeltaFor,
} from "./harness";

test("year recap computes today's writing", async () => {
	const obsidian = await launchObsidian();
	try {
		const page = obsidian.page;
		await createNote(page, "recap.md");
		await openNote(page, "recap.md");
		await typeText(page, "one two three four five");
		await waitForDataJson(
			obsidian.vault,
			(d) => wordDeltaFor(d, "recap.md") >= 5,
		);
		const recap = await page.evaluate(() =>
			(window as any).app.plugins.plugins[
				"keep-the-rhythm"
			].showYearRecap(),
		);
		expect(recap.totalWords).toBeGreaterThanOrEqual(5);
		expect(recap.bestDay?.words).toBeGreaterThanOrEqual(5);
		expect(recap.mostEditedFile?.filePath).toBe("recap.md");
		expect(recap.busiestTime?.words).toBeGreaterThanOrEqual(5);
		expect(recap.activeDays).toBe(1);
		expect(recap.topFiles[0]).toMatchObject({
			filePath: "recap.md",
			days: 1,
		});

		// The dialog itself: totals, a full year of cells, and the note.
		// It opens in Obsidian's active window, which here is the separate
		// settings window that "Trust author" brings up.
		const isOpen = await Promise.all(
			page
				.context()
				.pages()
				.map((p) => p.locator(".ktr-recap-modal").count()),
		);
		const recapPage = page.context().pages()[isOpen.indexOf(1)];
		const modal = recapPage.locator(".ktr-recap-modal");
		await expect(
			modal.locator('[data-card="intro"] .ktr-recap__total'),
		).toContainText("words");
		await expect(
			modal.locator('[data-card="intro"]').getByRole("link"),
		).toHaveAttribute("href", "https://benjaminezequiel.com");
		await expect(modal.locator(".ktr-recap__counter")).toHaveText("1 / 8");

		await modal.getByRole("button", { name: "Next", exact: true }).click();
		const daysCard = modal.locator('[data-card="days"]');
		await expect(daysCard).toHaveClass(/is-active/);
		await expect(daysCard.locator(".heatmap-square")).toHaveCount(53 * 7);

		await modal.getByRole("button", { name: "Top notes" }).click();
		await expect(
			modal.locator('.is-active[data-card="notes"] .ktr-recap__name'),
		).toHaveText("recap");

		// Arrow keys move too; the last card has everything on one page.
		await recapPage.keyboard.press("ArrowRight");
		const overview = modal.locator('[data-card="overview"]');
		await expect(overview.locator("h2")).toContainText("Keep the Rhythm");
		await expect(overview.locator(".ktr-recap__aside")).toContainText(
			`${Number(recap.totalWords).toLocaleString("en-US")} words`,
		);
		await expect(overview.locator(".heatmap-square")).toHaveCount(53 * 7);
		await expect(overview.locator(".ktr-recap__name")).toHaveText("recap");

		// A private note can be taken off the overview, and put back.
		const name = overview.locator(".ktr-recap__name");
		await name.hover();
		const hide = overview.getByRole("button", { name: "Hide this note" });
		await expect(hide).toHaveCSS("opacity", "1");
		await hide.click();
		await expect(name).toHaveCount(0);
		const reset = modal.getByRole("button", { name: "Reset" });
		await reset.click();
		await expect(reset).toHaveCount(0);
		await expect(name).toHaveText("recap");

		// Tooltips must appear in the same window as the dialog.
		await overview.locator(".ktr-recap__column").first().hover();
		await expect(
			recapPage.locator(".tooltip-content").first(),
		).toContainText("Jan");

		// The first card can be reached by its number, and back.
		await recapPage.keyboard.press("1");
		await expect(modal.locator(".ktr-recap__counter")).toHaveText("1 / 8");
		await recapPage.keyboard.press("d");
		await expect(modal.locator(".ktr-recap__counter")).toHaveText("2 / 8");
		await recapPage.keyboard.press("a");
		await expect(modal.locator(".ktr-recap__counter")).toHaveText("1 / 8");
		await recapPage.keyboard.press("7");
		await expect(overview).toHaveClass(/is-active/);

		// The overview shows everything without scrolling on a desktop.
		const body = overview.locator(".ktr-recap__body");
		expect(
			await body.evaluate((el) => el.scrollHeight - el.clientHeight),
		).toBeLessThanOrEqual(0);

		await modal.getByRole("button", { name: "Copy image" }).click();
		await expect(
			recapPage.locator(".notice", { hasText: "Image copied." }),
		).toBeVisible();

		await modal.getByRole("button", { name: "Save image" }).click();
		const image = join(
			obsidian.vault,
			`Writing recap ${new Date().getFullYear()}.png`,
		);
		await expect.poll(() => existsSync(image)).toBe(true);
		expect(readFileSync(image).subarray(1, 4).toString()).toBe("PNG");

		// The card to share comes last. Typing on it does not move the pile.
		await recapPage.keyboard.press("End");
		const share = modal.locator('[data-card="share"]');
		await expect(share).toHaveClass(/is-active/);
		await share.getByLabel("Name").fill("Ada");
		await share.getByLabel("Name").press("End");
		await share.getByLabel("Name").pressSequentially(" da 1");
		await expect(share.getByLabel("Name")).toHaveValue("Ada da 1");
		await expect(share).toHaveClass(/is-active/);

		// Another color and shape, which the images below also use.
		const recapColor = () =>
			modal
				.locator(".ktr-recap__share-field")
				.evaluate((el) => getComputedStyle(el).color);
		const ownColor = await recapColor();
		await modal.getByRole("button", { name: "Blue" }).click();
		await expect.poll(recapColor).not.toBe(ownColor);
		const hearts = modal.getByRole("button", { name: "Hearts" });
		await hearts.click();
		await expect(hearts).toHaveAttribute("aria-pressed", "true");
		// Portrait, and above the buttons and as wide, once it has slid in.
		await expect
			.poll(async () => {
				const box = await share.boundingBox();
				const nav = await modal
					.locator(".ktr-recap__nav")
					.boundingBox();
				if (!box || !nav) return null;
				return {
					ratio: Math.round((box.width / box.height) * 100) / 100,
					isAbove: box.y + box.height < nav.y,
					isAsWide: Math.abs(box.width - nav.width) < 2,
				};
			})
			.toEqual({ ratio: 0.8, isAbove: true, isAsWide: true });

		await modal.getByRole("button", { name: "Copy image" }).click();
		await expect
			.poll(() =>
				recapPage.evaluate(async () => {
					const [item] = await navigator.clipboard.read();
					const image = await createImageBitmap(
						await item.getType("image/png"),
					);
					const canvas = new OffscreenCanvas(
						image.width,
						image.height,
					);
					const context = canvas.getContext("2d")!;
					context.drawImage(image, 0, 0);
					// The corner is rounded off, so it is clear.
					const corner = context.getImageData(0, 0, 1, 1).data[3];
					return [image.width, image.height, corner];
				}),
			)
			.toEqual([1080, 1350, 0]);
		await modal.getByRole("button", { name: "Save image" }).click();
		const card = join(
			obsidian.vault,
			`Writing card ${new Date().getFullYear()}.png`,
		);
		await expect.poll(() => existsSync(card)).toBe(true);
		const bytes = readFileSync(card);
		expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([
			1080, 1350,
		]);

		// On a phone the year runs from top to bottom, and nothing is wider
		// than its card.
		const device = await recapPage.context().newCDPSession(recapPage);
		await device.send("Emulation.setDeviceMetricsOverride", {
			width: 390,
			height: 844,
			deviceScaleFactor: 1,
			mobile: false,
		});
		await recapPage.keyboard.press("2");
		await expect(daysCard.locator(".heatmap-vertical")).toBeVisible();
		await expect(daysCard.locator(".heatmap-square")).toHaveCount(53 * 7);
		expect(
			await daysCard
				.locator(".ktr-recap__body")
				.evaluate((el) => el.scrollWidth - el.clientWidth),
		).toBeLessThanOrEqual(0);
	} finally {
		await obsidian.stop();
	}
});
