const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

module.exports = function withModularHeaders(config) {
  return withDangerousMod(config, [
    'ios',
    async (config) => {
      const podfilePath = path.join(config.modRequest.platformProjectRoot, 'Podfile');
      let podfileContent = fs.readFileSync(podfilePath, 'utf-8');

      // The exact snippet to force modular headers on problematic dependencies
      const modularHeadersSnippet = `
# --- Force Modular Headers Block ---
pod 'GoogleUtilities', :modular_headers => true
pod 'RecaptchaInterop', :modular_headers => true
pod 'AppCheckCore', :modular_headers => true
# -----------------------------------
`;

      // Inject right at the top of the Podfile so it processes early
      if (!podfileContent.includes("Force Modular Headers Block")) {
        podfileContent = modularHeadersSnippet + podfileContent;
        fs.writeFileSync(podfilePath, podfileContent, 'utf-8');
        console.log('✅ Successfully injected explicit modular headers for Google pods into Podfile.');
      }

      return config;
    },
  ]);
};