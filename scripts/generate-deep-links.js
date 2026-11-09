/**
 * Writes the two files that let the web app's domain open the native app:
 *   - public/.well-known/apple-app-site-association  (iOS Universal Links)
 *   - public/.well-known/assetlinks.json             (Android App Links)
 *
 * `expo export --platform web` copies `public/` into the build as is, so these
 * end up at https://<web app>/.well-known/… once deployed.
 *
 * Same inputs as website/scripts/generate-deep-links.ts: APPLE_TEAM_ID and
 * ANDROID_SHA256_FINGERPRINTS. Writes nothing when either is missing — a wrong
 * file is worse than none, because iOS caches it for up to a day.
 *
 * Run: `npm run export:web` (runs this first), or `node scripts/generate-deep-links.js`.
 */

const { existsSync, mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const ROOT = join(__dirname, "..");
const WELL_KNOWN_DIR = join(ROOT, "public", ".well-known");

// Plain `node` does not read .env; real env vars on a build machine win.
const ENV_FILE = join(ROOT, ".env");
if (existsSync(ENV_FILE)) {
	try {
		process.loadEnvFile(ENV_FILE);
	} catch (error) {
		console.warn(`⚠  Could not read ${ENV_FILE}:`, error);
	}
}

/** Same on both platforms — see app.config.ts. */
const BUNDLE_ID = "com.jobfling.jobfling";
const APPLE_TEAM_ID = process.env.APPLE_TEAM_ID ?? "";
const ANDROID_SHA256 = (process.env.ANDROID_SHA256_FINGERPRINTS ?? "")
	.split(",")
	.map((f) => f.trim().toUpperCase())
	.filter(Boolean);

/**
 * The paths the app opens from this domain. Must match the web app intent
 * filter in app.config.ts. The web build is the app itself, so these are the
 * app's own routes.
 */
const APP_PATHS = ["/chia-se-viec-lam/*", "/job/*", "/chat/invite/*"];

const missing = [];
if (!/^[A-Z0-9]{10}$/i.test(APPLE_TEAM_ID)) missing.push("APPLE_TEAM_ID");
if (ANDROID_SHA256.length === 0) missing.push("ANDROID_SHA256_FINGERPRINTS");

if (missing.length > 0) {
	console.warn(
		[
			"",
			"⚠  Skipping deep link files — missing: " + missing.join(", "),
			"   Nothing written (a wrong file is cached by iOS for up to 24h).",
			"   Share links will open in the browser, not the app, until these are set.",
			"",
		].join("\n"),
	);
} else {
	mkdirSync(WELL_KNOWN_DIR, { recursive: true });
	const appId = `${APPLE_TEAM_ID}.${BUNDLE_ID}`;
	// No extension, as Apple requires.
	writeFileSync(
		join(WELL_KNOWN_DIR, "apple-app-site-association"),
		JSON.stringify(
			{
				applinks: {
					details: [
						{ appIDs: [appId], components: APP_PATHS.map((p) => ({ "/": p })) },
					],
				},
				webcredentials: { apps: [appId] },
			},
			null,
			2,
		),
	);
	writeFileSync(
		join(WELL_KNOWN_DIR, "assetlinks.json"),
		JSON.stringify(
			[
				{
					relation: [
						"delegate_permission/common.handle_all_urls",
						"delegate_permission/common.get_login_creds",
					],
					target: {
						namespace: "android_app",
						package_name: BUNDLE_ID,
						sha256_cert_fingerprints: ANDROID_SHA256,
					},
				},
			],
			null,
			2,
		),
	);
	console.log(`✔ deep link files written (${APP_PATHS.join(", ")})`);
}
