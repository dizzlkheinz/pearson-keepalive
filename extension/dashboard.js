const api = globalThis.browser ?? chrome;
const dashboard = "https://qiactive.com/choose-share/dashboard/index";

async function checkDashboard() {
  try {
    const response = await fetch(dashboard, {
      credentials: "same-origin",
      cache: "no-store",
      redirect: "manual",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(20000)
    });
    // Only the status is needed. Never parse or store dashboard content.
    await response.body?.cancel();
    if (response.type === "opaqueredirect" || [401, 403].includes(response.status)) {
      return "check";
    }
    return response.ok ? "ok" : "retry";
  } catch {
    return "retry";
  }
}

api.runtime.onMessage.addListener((message, sender, respond) => {
  if (message === "check-dashboard") {
    checkDashboard().then(respond);
    return true;
  }
});
