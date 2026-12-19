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
    await display(tabId, "ON", "Dashboard responded at " + time + ". Click to stop.");
  } else if (result === "login" || result === "redirect") {
    await browser.alarms.clear(name);
    const reason = result === "login" ? "Sign-in required" : "Dashboard redirected";
    await display(tabId, "AUTH", reason + " at " + time + ". Check sign-in and click to restart.");
  } else if (result === "away" || result === "access") {
    await browser.alarms.clear(name);
    await display(tabId, "SITE", "Open Q-interactive, allow qiactive.com in extension permissions and click to start.");
  } else {
    await display(tabId, "!", "Check failed at " + time + ". Retrying in one minute. Click to stop.");
  }
}

browser.action.onClicked.addListener(async ({id}) => {
  const name = String(id);
  if (await browser.alarms.clear(name)) {
    await display(id, "OFF", "Stopped manually. Click to start keepalive.");
    return;
  }
  await browser.alarms.create(name, {periodInMinutes: 1});
  await tick(id, name);
});

browser.alarms.onAlarm.addListener(({name}) => tick(Number(name), name));
browser.tabs.onRemoved.addListener(id => browser.alarms.clear(String(id)));
browser.runtime.onStartup.addListener(() => browser.alarms.clearAll());
