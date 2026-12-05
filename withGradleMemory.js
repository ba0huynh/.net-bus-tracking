const { withGradleProperties } = require("expo/config-plugins");

/**
 * Prebuild writes org.gradle.jvmargs=-Xmx2048m, which can run out of heap
 * during release packaging and MapLibre's native compilation. `android/` is
 * generated, so the larger heap has to be set here.
 */
const JVM_ARGS = "-Xmx6g -XX:MaxMetaspaceSize=1g -XX:+HeapDumpOnOutOfMemoryError -Dfile.encoding=UTF-8";

module.exports = function withGradleMemory(config) {
	return withGradleProperties(config, (cfg) => {
		cfg.modResults = cfg.modResults.filter(
			(item) => !(item.type === "property" && item.key === "org.gradle.jvmargs"),
		);
		cfg.modResults.push({ type: "property", key: "org.gradle.jvmargs", value: JVM_ARGS });
		return cfg;
	});
};
