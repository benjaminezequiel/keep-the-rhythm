import { describe, expect, it, jest, beforeEach } from "@jest/globals";
import React from "react";

// Each createRoot call returns a distinct root, so unloading one block
// can be checked against unmounting exactly its own root.
const mockRoots: Array<{ render: jest.Mock; unmount: jest.Mock }> = [];
jest.mock("react-dom/client", () => ({
	createRoot: jest.fn(() => {
		const root = { render: jest.fn(), unmount: jest.fn() };
		mockRoots.push(root);
		return root;
	}),
}));

import { mountCodeBlock } from "../src/core/codeBlockMount";

function fakeEl(): { el: HTMLElement; containers: HTMLElement[] } {
	const containers: HTMLElement[] = [];
	const el = {
		createDiv: (cls: string) => {
			const container = { className: cls } as unknown as HTMLElement;
			containers.push(container);
			return container;
		},
	} as unknown as HTMLElement;
	return { el, containers };
}

function fakeCtx() {
	const children: Array<{ onunload: () => void }> = [];
	const ctx = {
		addChild: (child: { onunload: () => void }) => {
			children.push(child);
		},
	};
	return { ctx: ctx as never, children };
}

describe("1.3 code blocks unmount their React roots", () => {
	beforeEach(() => {
		mockRoots.length = 0;
	});

	it("unmounts exactly once when the render child is unloaded", () => {
		const { el } = fakeEl();
		const { ctx, children } = fakeCtx();
		mountCodeBlock(el, ctx, "slots-codeblock", React.createElement("div"));
		expect(mockRoots).toHaveLength(1);
		expect(mockRoots[0].render).toHaveBeenCalledTimes(1);
		expect(children).toHaveLength(1);
		children[0].onunload();
		expect(mockRoots[0].unmount).toHaveBeenCalledTimes(1);
	});

	it("unloading one block unmounts its own root, not another block's", () => {
		const mounts: Array<{ children: Array<{ onunload: () => void }> }> = [];
		for (let i = 0; i < 3; i++) {
			const { el } = fakeEl();
			const { ctx, children } = fakeCtx();
			mountCodeBlock(el, ctx, "slots-codeblock", React.createElement("div"));
			mounts.push({ children });
		}
		mounts[1].children[0].onunload();
		expect(mockRoots[0].unmount).not.toHaveBeenCalled();
		expect(mockRoots[1].unmount).toHaveBeenCalledTimes(1);
		expect(mockRoots[2].unmount).not.toHaveBeenCalled();
	});

	it("10 mounts + 10 unloads leave no dead roots (was: 20 leaked listeners)", () => {
		for (let i = 0; i < 10; i++) {
			const { el } = fakeEl();
			const { ctx, children } = fakeCtx();
			mountCodeBlock(el, ctx, "slots-codeblock", React.createElement("div"));
			children[0].onunload();
		}
		expect(mockRoots).toHaveLength(10);
		for (const root of mockRoots) {
			expect(root.render).toHaveBeenCalledTimes(1);
			expect(root.unmount).toHaveBeenCalledTimes(1);
		}
	});
});
