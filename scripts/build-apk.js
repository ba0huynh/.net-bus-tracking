/**
 * Builds an Android APK locally without EAS: prebuild (generates ./android) then Gradle.
 *
 *   npm run build:apk             # release APK, arm64 phones only (fast, small)
 *   npm run build:apk -- --all    # release APK, every ABI (emulators / older phones)
 *   npm run build:apk -- --clean  # regenerate ./android from scratch first
 *   npm run build:dev:apk         # debug APK with expo-dev-client (Expo development build)
 *
 * Needs the Android SDK and JDK 17. On Windows, native C++ paths get very long:
 * turn on Windows long paths (see ANDROID_BUILD.md) and build from a short folder.
 * EXPO_PUBLIC_* values come from .env and are baked into the APK.
 */
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
	console.log(
		[
			"Usage: node scripts/build-apk.js [options]",
			"",
			"Options:",
			"  --dev      Build a debug APK with expo-dev-client (assembleDebug)",
			"  --all      Build all CPU ABIs instead of arm64-v8a only",
			"  --clean    Regenerate ./android from scratch before building",
			"  -h, --help Show this help message",
		].join("\n"),
	);
	process.exit(0);
}

const isWin = process.platform === "win32";
const isDev = args.includes("--dev");
const root = path.resolve(__dirname, "..");
const androidDir = path.join(root, "android");

function run(cmd, cmdArgs, cwd) {
	const executable = isWin ? "cmd.exe" : cmd;
	const executableArgs = isWin ? ["/c", cmd, ...cmdArgs] : cmdArgs;
	const r = spawnSync(executable, executableArgs, {
		cwd,
		stdio: "inherit",
		env: { ...process.env, CI: "1" },
	});
	if (r.status !== 0) process.exit(r.status ?? 1);
}

if (!fs.existsSync(path.join(root, ".env"))) {
	console.warn(
		"\n! No .env found: EXPO_PUBLIC_API_URL will be empty in the APK and the app cannot reach the API.\n  Copy .env.example to .env and set it first (see ANDROID_BUILD.md).\n",
	);
}

if (isWin && root.length > 40) {
	console.warn(
		`\n! The project path is ${root.length} characters long. Windows may stop the native build with "No such file or directory" (260-character limit).\n  Enable long paths (see ANDROID_BUILD.md) or build from a short folder like C:\\bt.\n`,
	);
}

const isClean = args.includes("--clean") || !fs.existsSync(androidDir);
const gradle = path.join(androidDir, isWin ? "gradlew.bat" : "gradlew");

if (isClean && fs.existsSync(gradle)) {
	// Stop any running Gradle daemon before --clean deletes ./android (avoids EBUSY on Windows).
	spawnSync(
		isWin ? "cmd.exe" : gradle,
		isWin ? ["/c", gradle, "--stop"] : ["--stop"],
		{
			cwd: androidDir,
			stdio: "inherit",
		},
	);
}

const prebuild = ["expo", "prebuild", "--platform", "android"];
prebuild.push(isClean ? "--clean" : "--no-clean");
run("npx", prebuild, root);

const variant = isDev ? "debug" : "release";
const gradleArgs = [isDev ? "assembleDebug" : "assembleRelease"];
if (!args.includes("--all"))
	gradleArgs.push("-PreactNativeArchitectures=arm64-v8a");
run(gradle, gradleArgs, androidDir);

const apk = path.join(
	androidDir,
	"app",
	"build",
	"outputs",
	"apk",
	variant,
	`app-${variant}.apk`,
);
console.log(
	fs.existsSync(apk)
		? `\nAPK ready: ${apk}`
		: `\nBuild finished, but app-${variant}.apk was not found in android/app/build/outputs/apk/${variant}.`,
);
