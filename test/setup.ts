import "fake-indexeddb/auto";

// Jest node environment has no window/document.
const g = globalThis as Record<string, unknown>;
if (!g.window) {
	// Code under test uses window.setTimeout/clearTimeout; in Node these are globals.
	g.window = g;
}
if (!g.document) {
	g.document = { addEventListener: () => undefined };
}
