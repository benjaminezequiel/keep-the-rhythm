/** One regex per line of the `excludedPaths` setting; invalid lines are
 * ignored so a typo can never crash tracking. */
export function parseExcludedPatterns(text: string | undefined): RegExp[] {
	if (!text) return [];
	const patterns: RegExp[] = [];
	for (const line of text.split(/\r?\n/)) {
		const trimmed = line.trim();
		if (!trimmed) continue;
		try {
			patterns.push(new RegExp(trimmed));
		} catch {
			// Invalid regex: ignore it, keep the rest.
		}
	}
	return patterns;
}

export function isPathExcluded(
	filePath: string,
	patterns: RegExp[],
): boolean {
	return patterns.some((pattern) => pattern.test(filePath));
}
