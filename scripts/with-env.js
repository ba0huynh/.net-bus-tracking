/**
 * Runs a command with an extra env file loaded first.
 *
 *   node scripts/with-env.js .env.prod npm run export:web
 *
 * The file's values win over .env: they are set on process.env before the
 * command starts, and Expo never overwrites a variable that is already set.
 * Not named .env.production on purpose — `expo export` always runs in
 * production mode and would load that file on its own, turning every web
 * export into a production one.
 */

const { existsSync } = require("node:fs");
const { resolve } = require("node:path");
const { spawnSync } = require("node:child_process");

const [file, ...command] = process.argv.slice(2);
if (!file || command.length === 0) {
	console.error("Usage: node scripts/with-env.js <env file> <command…>");
	process.exit(1);
}

const path = resolve(__dirname, "..", file);
if (!existsSync(path)) {
	console.error(
		`✖ ${file} not found — copy .env.prod.example to ${file} and fill it in.`,
	);
	process.exit(1);
}
process.loadEnvFile(path);
console.log(
	`✔ loaded ${file} (API ${process.env.EXPO_PUBLIC_API_URL ?? "not set"})`,
);

// Run through a shell (npx is a .cmd on Windows), so an argument with spaces —
// `--message "Fix the editor"` — has to be quoted again, or it arrives as
// separate words.
const quote = (arg) =>
	/^[\w@%+=:,./-]+$/.test(arg) ? arg : `"${arg.replace(/"/g, '\\"')}"`;
const result = spawnSync(command.map(quote).join(" "), {
	stdio: "inherit",
	shell: true,
	env: process.env,
});
process.exit(result.status ?? 1);
