import { describe, expect, it, jest, beforeEach } from "@jest/globals";
import React from "react";

const unmount = jest.fn();
const render = jest.fn();
jest.mock("react-dom/client", () => ({
	createRoot: jest.fn(() => ({ render, unmount })),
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
		unmount.mockClear();
		render.mockClear();
	});

	it("unmounts exactly once when the render child is unloaded", () => {
		const { el } = fakeEl();
		const { ctx, children } = fakeCtx();
		mountCodeBlock(el, ctx, "slots-codeblock", React.createElement("div"));
		expect(render).toHaveBeenCalledTimes(1);
		expect(children).toHaveLength(1);
		children[0].onunload();
		expect(unmount).toHaveBeenCalledTimes(1);
	});

	it("10 mounts + 10 unloads leave no dead roots (was: 20 leaked listeners)", () => {
		for (let i = 0; i < 10; i++) {
			const { el } = fakeEl();
			const { ctx, children } = fakeCtx();
			mountCodeBlock(el, ctx, "slots-codeblock", React.createElement("div"));
			children[0].onunload();
		}
		expect(render).toHaveBeenCalledTimes(10);
		expect(unmount).toHaveBeenCalledTimes(10);
	});
});
