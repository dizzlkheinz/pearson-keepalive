/**
 * @param {number} tabId - Firefox tab ID.
 * @param {string} text - Toolbar badge.
 * @param {string} title - Toolbar tooltip.
 */
async function display(tabId, text, title) {
	await Promise.all([
		browser.action.setBadgeText({ tabId, text }),
		browser.action.setTitle({ tabId, title }),
	]);
}

const minIntervalMinutes = 15;
const maxIntervalMinutes = 25;
const retryMinutes = 1;

/** @param {string} name - Alarm name derived from the tab ID. */
async function scheduleNext(name) {
	const spread = maxIntervalMinutes - minIntervalMinutes;
	await browser.alarms.create(name, {
		delayInMinutes: minIntervalMinutes + Math.random() * spread,
	});
}

/**
 * @param {number} tabId - Firefox tab ID.
 * @param {string} name - Alarm name derived from the tab ID.
 */
async function tick(tabId, name) {
	// Alarms fire once, so schedule the next check first. Pausing or closing the
	// tab during this check then clears it.
	await scheduleNext(name);
	let result;
	try {
		const tab = await browser.tabs.get(tabId);
		if (tab.status === "loading") {
			result = "retry";
		} else if (tab.url === undefined) {
			result = "access";
		} else if (tab.url.startsWith("https://qiactive.com/choose-share/")) {
			const [frame] = await browser.scripting.executeScript({
				target: { tabId },
				func: checkDashboard,
			});
			result = frame?.result;
		} else {
			result = "away";
		}
	} catch {
		// The document may have changed during navigation. Keep the alarm.
		result = "retry";
	}
	if (!(await browser.alarms.get(name))) {
		return;
	}
	const time = new Date().toLocaleTimeString();
	if (result === "ok") {
		await display(tabId, "ON", `Dashboard responded at ${time}. Click to pause all tabs.`);
	} else if (result === "login" || result === "redirect") {
		await browser.alarms.clear(name);
		const reason = result === "login" ? "Sign-in required" : "Dashboard redirected";
		await display(tabId, "AUTH", `${reason} at ${time}. Sign in and reopen the dashboard.`);
	} else if (result === "away" || result === "access") {
		await browser.alarms.clear(name);
		await display(
			tabId,
			"SITE",
			"Open Q-interactive, allow qiactive.com in extension permissions and reload.",
		);
	} else {
		await browser.alarms.create(name, { delayInMinutes: retryMinutes });
		await display(
			tabId,
			"!",
			`Check failed at ${time}. Retrying in one minute. Click to pause all tabs.`,
		);
	}
}

const appPattern = "https://qiactive.com/choose-share/*";

async function isPaused() {
	const { paused } = await browser.storage.local.get("paused");
	return paused === true;
}

/** @param {browser.tabs.Tab} tab - Newly opened or restored tab. */
async function syncTab({ id, url }) {
	if (
		id === undefined ||
		url === undefined ||
		!url.startsWith("https://qiactive.com/choose-share/")
	) {
		return;
	}
	const name = String(id);
	if (await isPaused()) {
		await browser.alarms.clear(name);
		await display(id, "OFF", "Paused for all tabs. Click to resume.");
		return;
	}
	if (/^https:\/\/qiactive\.com\/choose-share\/(?:login|logout)(?:\/|[?#]|$)/iu.test(url)) {
		await browser.alarms.clear(name);
		await display(id, "AUTH", "Checks start automatically after sign-in.");
		return;
	}
	if (await browser.alarms.get(name)) {
		return;
	}
	await tick(id, name);
}

async function syncOpenTabs() {
	const tabs = await browser.tabs.query({ url: appPattern });
	await Promise.all(tabs.map(async (tab) => syncTab(tab)));
}

async function toggle() {
	const paused = !(await isPaused());
	await browser.storage.local.set({ paused });
	if (paused) {
		await browser.alarms.clearAll();
	}
	await browser.action.setBadgeText({ text: paused ? "OFF" : "" });
	await syncOpenTabs();
}

/** @param {string} name - Alarm name derived from the tab ID. */
async function onAlarm(name) {
	if (await isPaused()) {
		return;
	}
	await tick(Number(name), name);
}

// Firefox event listeners return void. Handle failures even if a tab closes mid-check.
/** @param {Promise<unknown>} operation - Work started by a Firefox event. */
function run(operation) {
	// oxlint-disable-next-line promise/prefer-await-to-then -- the listener must return void.
	operation.catch(reportError);
}
browser.tabs.onUpdated.addListener(
	(id, change, tab) => {
		if (change.status === "complete") {
			run(syncTab(tab));
		}
	},
	{ urls: [appPattern], properties: ["status"] },
);
browser.runtime.onInstalled.addListener(() => {
	run(syncOpenTabs());
});
browser.runtime.onStartup.addListener(() => {
	run(syncOpenTabs());
});
browser.action.onClicked.addListener(() => {
	run(toggle());
});
browser.alarms.onAlarm.addListener(({ name }) => {
	run(onAlarm(name));
});
browser.tabs.onRemoved.addListener((id) => {
	run(browser.alarms.clear(String(id)));
});
