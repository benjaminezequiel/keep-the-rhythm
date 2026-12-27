import { describe, expect, it } from "@jest/globals";
import { MarkdownView, type MarkdownFileInfo } from "obsidian";
import { isWholeNoteEditor } from "../src/core/events";

/** A view shown by a tab: the tab points back at it. */
function viewInTab(): MarkdownView {
	const view = Object.create(MarkdownView.prototype) as MarkdownView;
	Object.assign(view, { leaf: { view } });
	return view;
}

describe("#89 editors that hold only part of a note", () => {
	it("accepts the Markdown editor of a tab", () => {
		expect(isWholeNoteEditor(viewInTab())).toBe(true);
	});

	it("rejects a plain controller, as Kanban cards use", () => {
		const controller = { file: { path: "board.md" } };
		expect(
			isWholeNoteEditor(controller as unknown as MarkdownFileInfo),
		).toBe(false);
	});

	it("rejects a view that is not what its tab shows, as Lineage uses", () => {
		const inline = viewInTab();
		Object.assign(inline, { leaf: { containerEl: {} } });
		expect(isWholeNoteEditor(inline)).toBe(false);
	});
});
