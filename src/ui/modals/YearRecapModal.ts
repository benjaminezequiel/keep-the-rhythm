import { App, Modal, Notice, TFile } from "obsidian";
import * as React from "react";
import { createRoot, Root } from "react-dom/client";
import type { RecapView } from "@/core/yearRecap";
import type { HeatmapConfig } from "@/defs/types";
import { TooltipContainer } from "@/ui/components/Tooltip";
import type { ExportImage, VaultTotals } from "@/ui/components/recap/parts";
import { YearRecapView } from "@/ui/components/YearRecap";

export class YearRecapModal extends Modal {
	private root: Root | null = null;

	constructor(
		app: App,
		private initial: RecapView,
		private heatmapConfig: HeatmapConfig,
		private loadYear: (year: number) => Promise<RecapView>,
		private loadVaultTotals: () => Promise<VaultTotals>,
	) {
		super(app);
		// Only for screen readers: each card has its own visible heading.
		this.setTitle("Your writing year");
	}

	onOpen(): void {
		this.modalEl.addClass("ktr-recap-modal");
		this.containerEl.addClass("ktr-recap-container");
		this.root = createRoot(this.contentEl);
		this.root.render(
			React.createElement(
				TooltipContainer.Provider,
				{ value: this.contentEl.ownerDocument.body },
				React.createElement(YearRecapView, {
					initial: this.initial,
					loadYear: this.loadYear,
					loadVaultTotals: this.loadVaultTotals,
					heatmapConfig: this.heatmapConfig,
					noteExists: (filePath) =>
						this.app.vault.getAbstractFileByPath(
							filePath,
						) instanceof TFile,
					onOpenNote: (filePath) => this.openNote(filePath),
					vaultName: this.app.vault.getName(),
					onExport: this.exportImage,
				}),
			),
		);
	}

	onClose(): void {
		this.root?.unmount();
		this.root = null;
		this.contentEl.empty();
	}

	/** Saves the image with the vault's attachments, which also works on
	 * mobile, or copies it. */
	private exportImage: ExportImage = async (draw, name, target) => {
		try {
			const image = draw(this.contentEl);
			if (target === "clipboard") {
				// Takes the unfinished image: some systems only allow copying
				// directly in the click. Both come from the dialog's window,
				// because only the focused window can copy.
				const win = this.contentEl.win as Window & typeof window;
				await win.navigator.clipboard.write([
					new win.ClipboardItem({ "image/png": image }),
				]);
				new Notice("Image copied.");
				return;
			}
			const path =
				await this.app.fileManager.getAvailablePathForAttachment(
					`${name}.png`,
				);
			await this.app.vault.createBinary(
				path,
				await (await image).arrayBuffer(),
			);
			new Notice(`Image saved to ${path}`);
		} catch (error) {
			console.error("Could not export the year recap", error);
			const reason =
				error instanceof Error ? error.message : String(error);
			new Notice(
				target === "clipboard"
					? `The image could not be copied: ${reason}. Try saving it instead.`
					: `The image could not be saved: ${reason}`,
			);
		}
	};

	private openNote(filePath: string) {
		const file = this.app.vault.getAbstractFileByPath(filePath);
		if (!(file instanceof TFile)) return;
		this.close();
		void this.app.workspace.getLeaf("tab").openFile(file);
	}
}
