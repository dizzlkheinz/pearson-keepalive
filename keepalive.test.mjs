import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { setImmediate as settle } from "node:timers/promises";
import vm from "node:vm";

import manifest from "./extension/manifest.json" with { type: "json" };

const scripts = await Promise.all(
	manifest.background.scripts.map(async (file) => readFile(`extension/${file}`, "utf8")),
);
function event() {
	return {
		addListener(fn) {
			this.fire = async (...args) => {
				fn(...args);
				await settle();
			};
		},
	};
}
function setup() {
	const active = new Map();
	const state = {
		id: 7,
		url: "https://qiactive.com/choose-share/dashboard/index",
		reply: new Response("ok"),
		active,
		calls: 0,
	};
	const browser = {
		action: {
			onClicked: event(),
			setBadgeText({ text }) {
				state.badge = text;
			},
			setTitle({ title }) {
				state.title = title;
			},
		},
		runtime: { onStartup: event(), onInstalled: event() },
		storage: {
			local: {
				get: () => ({ paused: state.paused }),
				set: ({ paused }) => {
					state.paused = paused;
				},
			},
		},
		alarms: {
			onAlarm: event(),
			create: (k, v) => active.set(k, v),
			clear: async (k) => active.delete(k),
			get: (k) => active.get(k),
			clearAll: () => {
				active.clear();
			},
		},
		tabs: { onUpdated: event(), query: () => [state], onRemoved: event(), get: () => state },
		scripting: {
			async executeScript({ target, func }) {
				state.target = target.tabId;
				if (state.navigating === true) {
					throw new Error("document unloaded");
				}
				const check = vm.runInNewContext(`(${func.toString()})`, {
					location: new URL(state.url),
					AbortSignal,
					fetch(url, options) {
						state.calls++;
						state.request = { url, options };
						return state.reply;
					},
				});
				return [{ result: await check() }];
			},
		},
	};
	const context = vm.createContext({ browser, reportError: assert.fail });
	for (const script of scripts) {
		vm.runInContext(script, context);
	}
	state.open = () => browser.tabs.onUpdated.fire(7, { status: "complete" }, state);
	state.install = () => browser.runtime.onInstalled.fire();
	state.startup = () => browser.runtime.onStartup.fire();
	state.click = () => browser.action.onClicked.fire({ id: 7 });
	// Firefox removes a one-time alarm when it fires.
	state.tick = () => {
		active.delete("7");
		return browser.alarms.onAlarm.fire({ name: "7" });
	};
	state.close = () => browser.tabs.onRemoved.fire(7);
	return state;
}

function assertRegularDelay(s) {
	const { delayInMinutes } = s.active.get("7");
	assert.ok(delayInMinutes >= 15 && delayInMinutes <= 25, `delay was ${delayInMinutes}`);
	return delayInMinutes;
}

test("each check schedules the next one at a new random delay", async () => {
	const s = setup();
	await s.install();
	const delays = new Set([assertRegularDelay(s)]);
	for (let i = 0; i < 20; i++) {
		// oxlint-disable-next-line no-await-in-loop -- alarms fire one after another.
		await s.tick();
		delays.add(assertRegularDelay(s));
	}
	assert.equal(s.calls, 21);
	assert.ok(delays.size > 1);
});

test("already open tab, authenticated request, manual stop and cleanup", async () => {
	const s = setup();
	await s.install();
	assert.equal(s.badge, "ON");
	assert.equal(s.target, 7);
	assertRegularDelay(s);
	assert.equal(s.request.url, s.url);
	assert.equal(s.request.options.redirect, "manual");
	assert.equal(s.request.options.credentials, "same-origin");
	assert.equal(s.reply.bodyUsed, true);
	await s.click();
	await s.open();
	await s.startup();
	assert.equal(s.calls, 1);
	assert.equal(s.badge, "OFF");
	assert.equal(s.active.size, 0);
	await s.click();
	assert.equal(s.calls, 2);
	await s.close();
	assert.equal(s.active.size, 0);
});

test("loading, interrupted injection and HTTP errors recover on the next alarm", async () => {
	const s = setup();
	s.status = "loading";
	await s.install();
	assert.equal(s.badge, "!");
	assert.equal(s.active.get("7").delayInMinutes, 1);
	s.status = "complete";
	s.navigating = true;
	await s.tick();
	assert.equal(s.badge, "!");
	s.navigating = false;
	s.reply = new Response(null, { status: 503 });
	await s.tick();
	assert.equal(s.badge, "!");
	s.reply = new Response("ok");
	await s.tick();
	assert.equal(s.badge, "ON");
	assert.equal(s.calls, 2);
	assertRegularDelay(s);
});

test("login redirects and access denials stop with AUTH", async () => {
	await Promise.all(
		[{ type: "opaqueredirect" }, { status: 401 }, { status: 403 }].map(async (reply) => {
			const s = setup();
			s.reply = reply;
			await s.open();
			assert.equal(s.badge, "AUTH");
			assert.equal(s.active.size, 0);
		}),
	);
});

test("no requests outside the app, without access or on the login page", async () => {
	await Promise.all(
		[undefined, "https://example.org/", "https://qiactive.com/choose-share/login/auth"].map(
			async (url) => {
				const s = setup();
				s.url = url;
				await s.open();
				assert.equal(s.badge, url?.includes("login") === true ? "AUTH" : undefined);
				assert.equal(s.calls, 0);
				assert.equal(s.active.size, 0);
			},
		),
	);
});

test("automatic start after login and no duplicate checks on navigation", async () => {
	const s = setup();
	const dashboard = s.url;
	s.url = "https://qiactive.com/choose-share/login/welcome";
	await s.open();
	assert.equal(s.calls, 0);
	s.url = dashboard;
	await s.open();
	await s.open();
	assert.equal(s.calls, 1);
	assert.equal(s.badge, "ON");
	await s.click();
	await s.tick();
	assert.equal(s.calls, 1);
});
