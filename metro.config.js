// Learn more https://docs.expo.io/guides/customizing-metro
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

config.resolver.unstable_enablePackageExports = true;

/**
 * Native-only packages, swapped for small stand-ins when bundling for web.
 *
 * None of these has a web build — importing them on web fails the whole bundle
 * (Agora and AdMob pull in `codegenNativeComponent`, for one). The stand-ins in
 * web-shims/ export just what the app uses, as no-ops or placeholders, so web
 * runs with those features (calls, ads, native Google sign-in, maps) switched
 * off. iOS and Android still resolve the real packages — the swap is keyed on
 * `platform === 'web'`.
 *
 * Metro reads this file once at start-up: restart `expo start` after editing.
 */
const WEB_SHIMS = {
  'react-native-agora': 'react-native-agora.js',
  'expo-callkit-telecom': 'expo-callkit-telecom.js',
  'react-native-google-mobile-ads': 'react-native-google-mobile-ads.js',
  '@react-native-google-signin/google-signin': 'google-signin.js',
  'react-native-webview': 'react-native-webview.js',
  '@maplibre/maplibre-react-native': 'maplibre-react-native.js',
  'expo-tracking-transparency': 'expo-tracking-transparency.js',
  '@codemagic/react-native-patch': 'codemagic-patch.js',
};

const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && WEB_SHIMS[moduleName]) {
    return {
      type: 'sourceFile',
      filePath: path.join(__dirname, 'web-shims', WEB_SHIMS[moduleName]),
    };
  }
  return (defaultResolveRequest ?? context.resolveRequest)(
    context,
    moduleName,
    platform,
  );
};

module.exports = config;
