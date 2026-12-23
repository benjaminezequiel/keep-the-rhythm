import { App, Modal, Setting } from "obsidian";

export class RestoreBackupModal extends Modal {
	constructor(
		app: App,
		private backups: string[],
		private onSelect: (path: string) => void,
	) {
		super(app);
		this.setTitle("Restore a backup");
	}

	onOpen(): void {
		this.contentEl.createEl("p", {
			text: "Your current data will be backed up first, then replaced by the backup you pick.",
		});
		if (this.backups.length === 0) {
			this.contentEl.createEl("p", { text: "No backups found." });
			return;
		}
		for (const path of this.backups) {
			new Setting(this.contentEl)
				.setName(path.split("/").pop() ?? path)
				.addButton((btn) =>
					btn.setButtonText("Restore").setDestructive().onClick(() => {
						this.close();
						this.onSelect(path);
					}),
				);
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
