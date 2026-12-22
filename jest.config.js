export default {
	preset: "ts-jest",
	testEnvironment: "node",
	setupFiles: ["<rootDir>/test/setup.ts"],
	moduleNameMapper: {
		"^@/(.*)$": "<rootDir>/src/$1",
		"^obsidian$": "<rootDir>/test/__mocks__/obsidian.ts",
	},
};
