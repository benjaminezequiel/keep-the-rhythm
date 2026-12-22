import { createRoot } from "react-dom/client";
import type React from "react";
import {
	MarkdownRenderChild,
	type MarkdownPostProcessorContext,
} from "obsidian";

/**
 * Mounts a React element into a code-block container and registers an
 * unload hook that unmounts the root. Every code block must go through
 * here: a leaked root keeps its live queries/listeners alive after the
 * block is removed from the note (1.3).
 */
export function mountCodeBlock(
	el: HTMLElement,
	ctx: MarkdownPostProcessorContext,
	className: string,
	element: React.ReactElement,
): HTMLElement {
	const container = el.createDiv(className);
	const root = createRoot(container);
	root.render(element);

	ctx.addChild(
		new (class extends MarkdownRenderChild {
			constructor(containerEl: HTMLElement) {
				super(containerEl);
			}
			onunload() {
				root.unmount();
			}
		})(container),
	);
	return container;
}
