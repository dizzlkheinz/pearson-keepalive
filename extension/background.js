const api = globalThis.browser ?? chrome;

async function display(tabId, text, title) {
  await Promise.all([
    api.action.setBadgeText({tabId, text}),
    api.action.setTitle({tabId, title})
  ]);
}

async function tick(tabId, alarm) {
  let result;
  try {
    result = await api.tabs.sendMessage(tabId, "check-dashboard");
  } catch {
    result = "missing";
  }
  if (!(await api.alarms.get(alarm))) return;
  if (result === "ok") {
    await display(tabId, "ON", "Dashboard responded. Click to stop keepalive.");
  } else if (result === "retry") {
    await display(tabId, "!", "Dashboard unavailable. Retrying in 4 minutes. Click to stop.");
  } else {
    await api.alarms.clear(alarm);
    await display(tabId, "OFF", "Open a signed-in Q-interactive page and click to start.");
  }
}

api.action.onClicked.addListener(async ({id}) => {
  const name = String(id);
  if (await api.alarms.clear(name)) {
    await display(id, "OFF", "Click to start keepalive.");
    return;
  }
  await api.alarms.create(name, {periodInMinutes: 4});
  await tick(id, name);
});

api.alarms.onAlarm.addListener(({name}) => tick(Number(name), name));
api.tabs.onRemoved.addListener(id => api.alarms.clear(String(id)));
api.runtime.onStartup.addListener(() => api.alarms.clearAll());
