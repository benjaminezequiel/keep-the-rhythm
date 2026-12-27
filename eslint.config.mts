import obsidianmd from "eslint-plugin-obsidianmd";
import globals from "globals";
import { globalIgnores, defineConfig } from "eslint/config";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const configDirectory = dirname(fileURLToPath(import.meta.url));

export default defineConfig(
	globalIgnores([
		"node_modules",
		// Test mock re-exports the real moment package, which Obsidian bundles at runtime.
		"test/__mocks__/**",
		"main.js",
		"esbuild.config.js",
		"eslint.config.mts",
		"site/_site/**",
		"site/assets/**",
		"scripts/**",
	]),
	{
		languageOptions: {
			globals: { ...globals.browser, ...globals.node },
			parserOptions: {
				projectService: true,
				tsconfigRootDir: configDirectory,
			},
		},
	},
	...obsidianmd.configs.recommended,
	{
		files: ["test/setup.ts", "test/fastSwitch.test.ts"],
		rules: { "obsidianmd/no-global-this": "off" },
	},
	{
		files: ["test/benchmark.test.ts", "test/yearlyCache.test.ts"],
		rules: { "obsidianmd/no-nodejs-modules": "off" },
	},
	{
		// E2E tests run in Node against a real Obsidian process; the
		// obsidianmd rules for plugin runtime code do not apply here.
		files: ["e2e/**/*.ts"],
		rules: {
			"obsidianmd/no-nodejs-modules": "off",
			"obsidianmd/hardcoded-config-path": "off",
			"obsidianmd/prefer-window-timers": "off",
			// Tests drive Obsidian's untyped window.app API via evaluate().
			"@typescript-eslint/no-unsafe-assignment": "off",
			"@typescript-eslint/no-unsafe-call": "off",
			"@typescript-eslint/no-unsafe-member-access": "off",
			"@typescript-eslint/no-unsafe-return": "off",
			"@typescript-eslint/no-explicit-any": "off",
		},
	},
	{
		// moment is a devDependency only so the Jest obsidian mock can re-export
		// the real moment that Obsidian bundles at runtime; never imported by src/.
		files: ["package.json"],
		rules: { "depend/ban-dependencies": "off" },
	},
);
