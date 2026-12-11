const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// The bundled content pack (assets/content/pack-am.zdpack) is plain JSON, but it is
// shipped as a binary asset, not a JS module. A real pack (thousands of questions
// and the whole book) would otherwise be inlined into the JS bundle and parsed on
// every app start.
config.resolver.assetExts.push("zdpack");

module.exports = withNativeWind(config, { input: "./global.css" });
