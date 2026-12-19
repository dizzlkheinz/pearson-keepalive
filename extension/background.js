async function display(tabId, text, title) {
  await Promise.all([
    browser.action.setBadgeText({tabId, text}),
    browser.action.setTitle({tabId, title})
  ]);
}

async function tick(tabId, name) {
  let result;
  try {
    const tab = await browser.tabs.get(tabId);
    if (tab.status === "loading") {
      result = "retry";
    } else if (tab.url && !tab.url.startsWith("https://qiactive.com/choose-share/")) {
      result = "away";
    } else if (!tab.url) {
      result = "access";
    } else {
      const [frame] = await browser.scripting.executeScript({
        target: {tabId}, func: checkDashboard
      });
      result = frame?.result;
    }
  } catch {
    // The document may have changed during navigation. Keep the alarm.
    result = "retry";
  }
  if (!(await browser.alarms.get(name))) return;
  const time = new Date().toLocaleTimeString();
  if (result === "ok") {
    await display(tabId, "ON", "Dashboard responded at " + time + ". Click to pause all tabs.");
  } else if (result === "login" || result === "redirect") {
    await browser.alarms.clear(name);
    const reason = result === "login" ? "Sign-in required" : "Dashboard redirected";
    await display(tabId, "AUTH", reason + " at " + time + ". Sign in and reopen the dashboard.");
  } else if (result === "away" || result === "access") {
    await browser.alarms.clear(name);
    await display(tabId, "SITE", "Open Q-interactive, allow qiactive.com in extension permissions and reload.");
  } else {
    await display(tabId, "!", "Check failed at " + time + ". Retrying in one minute. Click to pause all tabs.");
  }
}

const appPattern = "https://qiactive.com/choose-share/*";

async function syncTab({id, url}) {
  if (!url?.startsWith("https://qiactive.com/choose-share/")) return;
  const name = String(id);
  if ((await browser.storage.local.get("paused")).paused) {
    await browser.alarms.clear(name);
    await display(id, "OFF", "Paused for all tabs. Click to resume.");
    return;
  }
  if (/^https:\/\/qiactive\.com\/choose-share\/(login|logout)(\/|[?#]|$)/i.test(url)) {
    await browser.alarms.clear(name);
    await display(id, "AUTH", "Checks start automatically after sign-in.");
    return;
  }
  if (await browser.alarms.get(name)) return;
  await browser.alarms.create(name, {periodInMinutes: 1});
  await tick(id, name);
}

async function syncOpenTabs() {
  const tabs = await browser.tabs.query({url: appPattern});
  await Promise.all(tabs.map(syncTab));
}

browser.tabs.onUpdated.addListener((id, change, tab) => {
  if (change.status === "complete") return syncTab(tab);
}, {urls: [appPattern], properties: ["status"]});
browser.runtime.onInstalled.addListener(syncOpenTabs);
browser.runtime.onStartup.addListener(syncOpenTabs);

browser.action.onClicked.addListener(async () => {
  const paused = !(await browser.storage.local.get("paused")).paused;
  await browser.storage.local.set({paused});
  if (paused) await browser.alarms.clearAll();
  await browser.action.setBadgeText({text: paused ? "OFF" : ""});
  await syncOpenTabs();
});

browser.alarms.onAlarm.addListener(async ({name}) => {
  if ((await browser.storage.local.get("paused")).paused) return;
  await tick(Number(name), name);
});
browser.tabs.onRemoved.addListener(id => browser.alarms.clear(String(id)));
