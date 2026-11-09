/**
 * Builds a release APK locally: prebuild (generates ./android) then Gradle.
 *
 *   npm run build:apk            # arm64 phones only (fast, small)
 *   npm run build:apk -- --all   # every ABI (also runs on emulators / old phones)
 *   npm run build:apk -- --clean # regenerate ./android from scratch first
 *
 * Needs the Android SDK and JDK 17. On Windows, native C++ paths get very long:
 * turn on Windows long paths (see README) and build from a short folder.
 * EXPO_PUBLIC_* values come from .env and are baked into the APK.
 */
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const args = process.argv.slice(2);
const isWin = process.platform === "win32";
const root = path.resolve(__dirname, "..");
const androidDir = path.join(root, "android");

function run(cmd, cmdArgs, cwd) {
	const r = spawnSync(cmd, cmdArgs, {
		cwd,
		stdio: "inherit",
		shell: isWin,
		env: { ...process.env, CI: "1" },
	});
	if (r.status !== 0) process.exit(r.status ?? 1);
}

if (root.length > 40) {
	console.warn(
		`\n! The project path is ${root.length} characters long. Windows may stop the native build with "No such file or directory" (260-character limit).\n  Enable long paths or build from a short folder like C:\\bt.\n`,
	);
}

const prebuild = ["expo", "prebuild", "--platform", "android"];
if (args.includes("--clean") || !fs.existsSync(androidDir)) prebuild.push("--clean");
run("npx", prebuild, root);

const gradle = isWin ? "gradlew.bat" : "./gradlew";
const gradleArgs = ["assembleRelease"];
if (!args.includes("--all")) gradleArgs.push("-PreactNativeArchitectures=arm64-v8a");
run(gradle, gradleArgs, androidDir);

const apk = path.join(androidDir, "app", "build", "outputs", "apk", "release", "app-release.apk");
console.log(
	fs.existsSync(apk)
		? `\nAPK ready: ${apk}`
		: "\nBuild finished, but app-release.apk was not found in android/app/build/outputs/apk/release.",
);
