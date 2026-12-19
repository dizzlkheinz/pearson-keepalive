// Firefox runs this function in the selected page's isolated context.
// oxlint-disable-next-line no-unused-vars -- injected by background.js via Firefox scripting.
async function checkDashboard() {
	if (
		location.origin !== "https://qiactive.com" ||
		!location.pathname.startsWith("/choose-share/")
	) {
		return "away";
	}
	if (/^\/choose-share\/(?:login|logout)(?:\/|$)/iu.test(location.pathname)) {
		return "login";
	}

	try {
		const timeoutMs = 20_000;
		const unauthorized = 401;
		const forbidden = 403;
		const dashboard = "https://qiactive.com/choose-share/dashboard/index";
		const response = await fetch(dashboard, {
			mode: "same-origin",
			credentials: "same-origin",
			cache: "no-store",
			redirect: "manual",
			referrerPolicy: "no-referrer",
			signal: AbortSignal.timeout(timeoutMs),
		});
		await response.body?.cancel();
		if (response.type === "opaqueredirect") {
			return "redirect";
		}
		if ([unauthorized, forbidden].includes(response.status)) {
			return "login";
		}
		return response.ok ? "ok" : "retry";
	} catch {
		return "retry";
	}
}
