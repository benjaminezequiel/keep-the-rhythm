/** Extracts the visible text of a `.canvas` file: the `text` field of
 * every `type: "text"` node, joined with newlines. Returns null when
 * the content is not a canvas JSON document, so callers can fall back
 * to treating it as uncountable instead of counting raw JSON. */
export function extractCanvasText(content: string): string | null {
	let parsed: unknown;
	try {
		parsed = JSON.parse(content);
	} catch {
		return null;
	}
	if (typeof parsed !== "object" || parsed === null) return null;
	const nodes = (parsed as { nodes?: unknown }).nodes;
	if (!Array.isArray(nodes)) return null;
	const texts: string[] = [];
	for (const node of nodes) {
		if (typeof node !== "object" || node === null) continue;
		const record = node as { type?: unknown; text?: unknown };
		if (record.type === "text" && typeof record.text === "string") {
			texts.push(record.text);
		}
	}
	return texts.join("\n");
}
