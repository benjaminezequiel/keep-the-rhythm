import type { Vault } from "obsidian";

export function hashString(value: string): string {
	let hash = 0;
	for (let i = 0; i < value.length; i++) {
		hash = (hash << 5) - hash + value.charCodeAt(i);
		hash |= 0;
	}
	return Math.abs(hash).toString(36);
}

export function getVaultKey(vault: Vault): string {
	return (vault.adapter as unknown as { getResourcePath(p: string): string })
		.getResourcePath("")
		.split("?")[0];
}
