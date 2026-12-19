// Firefox runs this function in the selected page's isolated context.
async function checkDashboard() {
  if (location.origin !== "https://qiactive.com" ||
      !location.pathname.startsWith("/choose-share/")) return "away";
  if (/^\/choose-share\/(login|logout)(\/|$)/i.test(location.pathname)) return "login";

  try {
    const dashboard = "https://qiactive.com/choose-share/dashboard/index";
    const response = await fetch(dashboard, {
      mode: "same-origin",
      credentials: "same-origin",
      cache: "no-store",
      redirect: "manual",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(20000)
    });
    await response.body?.cancel();
    if (response.type === "opaqueredirect") return "redirect";
    if ([401, 403].includes(response.status)) return "login";
    return response.ok ? "ok" : "retry";
  } catch {
    return "retry";
  }
}
