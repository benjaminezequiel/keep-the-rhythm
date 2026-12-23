export default {
	preset: "ts-jest",
	testEnvironment: "node",
	setupFiles: ["<rootDir>/test/setup.ts"],
	// Playwright specs in e2e/ run via e2e/playwright.config.ts, not Jest.
	testPathIgnorePatterns: ["/node_modules/", "<rootDir>/e2e/"],
	moduleNameMapper: {
		"^@/(.*)$": "<rootDir>/src/$1",
		"^obsidian$": "<rootDir>/test/__mocks__/obsidian.ts",
	},
};
