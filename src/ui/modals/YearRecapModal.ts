import { App, Modal, Setting } from "obsidian";
import type { YearRecap } from "@/core/yearRecap";

export class YearRecapModal extends Modal {
	constructor(app: App, private recap: YearRecap) {
		super(app);
		this.setTitle(`Your writing year ${recap.year}`);
	}

	onOpen(): void {
		const { recap } = this;
		const line = (name: string, value: string) =>
			new Setting(this.contentEl).setName(name).setDesc(value);
		line("Total words", recap.totalWords.toLocaleString());
		line("Total characters", recap.totalChars.toLocaleString());
		line("Days tracked", String(recap.daysTracked));
		line(
			"Best day",
			recap.bestDay
				? `${recap.bestDay.date} — ${recap.bestDay.words.toLocaleString()} words`
				: "No writing recorded yet.",
		);
		line(
			"Most-edited file",
			recap.mostEditedFile
				? `${recap.mostEditedFile.filePath} — ${recap.mostEditedFile.words.toLocaleString()} words`
				: "No writing recorded yet.",
		);
		line(
			"Busiest time",
			recap.busiestTime
				? `${recap.busiestTime.timeKey} — ${recap.busiestTime.words.toLocaleString()} words`
				: "No writing recorded yet.",
		);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
