/**
 * Dev server only: forwards the backend's paths to EXPO_PUBLIC_API_URL, so the
 * web app on localhost calls its own origin. The backend allows cookies for one
 * HTTPS origin only, so the browser refuses direct calls from localhost.
 *
 * Google sign-in is not forwarded: Google returns to the backend's own domain.
 * WebSockets are not forwarded either; SignalR falls back to HTTP transports.
 */
const http = require("node:http");
const https = require("node:https");

// Not all of /auth: /auth/callback is a screen of the app itself.
const PROXIED = /^\/(api\/|hubs\/|auth\/(csrf|logout)(\?|$))/;

function devApiProxy(target) {
	return (middleware) => (req, res, next) => {
		if (!target || !PROXIED.test(req.url)) return middleware(req, res, next);

		const url = new URL(req.url, target);
		const headers = { ...req.headers, host: url.host };
		// Same-origin to the browser, so the backend need not see a foreign origin.
		delete headers.origin;
		delete headers.referer;

		const transport = url.protocol === "https:" ? https : http;
		const upstream = transport.request(
			url,
			{ method: req.method, headers },
			(reply) => {
				const replyHeaders = { ...reply.headers };
				// Cookies must belong to localhost, not to the backend's domain.
				if (replyHeaders["set-cookie"]) {
					replyHeaders["set-cookie"] = replyHeaders["set-cookie"].map((c) =>
						c.replace(/;\s*domain=[^;]*/gi, ""),
					);
				}
				res.writeHead(reply.statusCode, replyHeaders);
				reply.pipe(res);
			},
		);
		upstream.on("error", (error) => {
			if (res.headersSent) return res.destroy();
			res.writeHead(502, { "content-type": "application/problem+json" });
			res.end(
				JSON.stringify({
					status: 502,
					code: "DEV_PROXY_ERROR",
					detail: error.message,
				}),
			);
		});
		res.on("close", () => upstream.destroy());
		req.pipe(upstream);
	};
}

module.exports = devApiProxy;
