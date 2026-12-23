import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: ".",
	testMatch: "**/*.spec.ts",
	globalSetup: "./global-setup.ts",
	workers: 1,
	timeout: 180_000,
	reporter: "line",
});
