import { extendGithooks } from "../../githooks/oxlint.config.mjs";

export default extendGithooks({
	overrides: [
		// The suite uses the built-in Node test runner.
		{ files: ["*.test.mjs"], rules: { "vitest/no-import-node-test": "off" } },
		// Firefox loads these scripts in order into one background context.
		{
			files: ["extension/*.js"],
			globals: { browser: "readonly" },
			rules: { "no-implicit-globals": "off" },
		},
		{ files: ["extension/background.js"], globals: { checkDashboard: "readonly" } },
		// The signing CLI reads AMO secrets and waits for web-ext before exiting.
		{ files: ["sign.mjs"], rules: { "node/no-process-env": "off", "node/no-sync": "off" } },
	],
});
