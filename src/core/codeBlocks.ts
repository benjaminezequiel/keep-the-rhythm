import { Entries } from "@/ui/components/Entries";
import { SlotWrapper } from "@/ui/components/SlotWrapper";
import { parseSlotQuery } from "./codeBlockQuery";
import { state } from "./pluginState";
import { MarkdownPostProcessorContext } from "obsidian";
import { parseQueryToJSEP } from "./codeBlockQuery";
import React from "react";
import { Heatmap } from "@/ui/components/Heatmap";
import { mountCodeBlock } from "./codeBlockMount";

///////////// HEATMAP
// Previously returned a new function for each code block, now directly processes the block through a unique function
export function createHeatmapCodeBlock(
	source: string,
	el: HTMLElement,
	ctx: MarkdownPostProcessorContext,
): void {
	if (!state.plugin.data || !state.plugin.data.settings) {
		return; // add log / error
	}

	const trimmedSource = source.trim();
	const query = parseQueryToJSEP(trimmedSource);

	if (!query?.options) return; // add log / error

	mountCodeBlock(
		el,
		ctx,
		`heatmap-codeblock ${query.options.center ? "center" : ""}`,
		React.createElement(Heatmap, {
			heatmapConfig: query?.options,
			preferredUnit: query.options.unit,
			query: query?.filter ?? undefined,
			isCodeBlock: true,
		}),
	);
	return;
}

////////////// SLOTS

export function createSlotsCodeBlock(
	source: string,
	el: HTMLElement,
	ctx: MarkdownPostProcessorContext,
): void {
	if (!state.plugin.data || !state.plugin.data.settings) {
		return; // add log / error
	}
	const config = parseSlotQuery(source);
	if (config.length === 0) return; // add log / error

	mountCodeBlock(
		el,
		ctx,
		"slots-codeblock",
		React.createElement(SlotWrapper, {
			slots: config,
			isCodeBlock: true,
		}),
	);
}

///////////////// ENTRIES

export type EntryFilter =
	| { type: "includes"; value: string }
	| { type: "excludes"; value: string }
	| { type: "startsWith"; value: string }
	| { type: "date"; value: string };

export function parseSource(source: string): {
	date?: string;
	filters: EntryFilter[];
} {
	const trimmed = source.trim();
	if (!trimmed) return { filters: [] };

	const filters: EntryFilter[] = [];
	let date: string | undefined;

	const lines = trimmed
		.split("\n")
		.map((l) => l.trim())
		.filter(Boolean);

	for (const line of lines) {
		const includesMatch = line.match(/^filePath\s+includes\s+"([^"]+)"$/);
		const excludeMatch = line.match(/^filePath\s+excludes\s+"([^"]+)"$/);
		const startsWithMatch = line.match(
			/^filePath\s+starts_with\s+"([^"]+)"$/,
		);

		if (includesMatch) {
			filters.push({ type: "includes", value: includesMatch[1] });
		} else if (excludeMatch) {
			filters.push({ type: "excludes", value: excludeMatch[1] });
		} else if (startsWithMatch) {
			filters.push({ type: "startsWith", value: startsWithMatch[1] });
		} else {
			// Treat unrecognised lines as a date (existing behaviour)
			date = line;
		}
	}

	return { date, filters };
}

export function createEntriesCodeBlock(
	source: string,
	el: HTMLElement,
	ctx: MarkdownPostProcessorContext,
): void {
	if (!state.plugin.data || !state.plugin.data.settings) {
		return;
	}

	const { date, filters } = parseSource(source);

	mountCodeBlock(
		el,
		ctx,
		"slots-codeblock",
		React.createElement(Entries, {
			date,
			filters,
		}),
	);
}
