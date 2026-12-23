import { App, Modal, Setting } from "obsidian";

export class DeleteTodayModal extends Modal {
	constructor(
		app: App,
		private onConfirm: () => void,
	) {
		super(app);
		this.setTitle("Delete today's entries");
	}

	onOpen(): void {
		this.contentEl.createEl("p", {
			text: "This removes everything recorded today. Your notes are not changed. This can't be undone.",
		});
		new Setting(this.contentEl)
			.addButton((btn) =>
				btn.setButtonText("Cancel").onClick(() => this.close()),
			)
			.addButton((btn) =>
				btn
					.setButtonText("Delete")
					.setDestructive()
					.onClick(() => {
						this.close();
						this.onConfirm();
					}),
			);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
