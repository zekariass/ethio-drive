/* eslint-disable @typescript-eslint/no-var-requires */
// Guards the Play Store release settings that plugins/withAndroidReleaseOptimizations.js
// patches into the generated android/app/build.gradle.
const {
  applyDebugSymbolLevel,
  gateSentryProguardMapping,
} = require("../../plugins/withAndroidReleaseOptimizations");

const TEMPLATE_RELEASE_BLOCK = `
    buildTypes {
        release {
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
            proguardFiles getDefaultProguardFile("proguard-android.txt"), "proguard-rules.pro"
            crunchPngs enablePngCrunchInRelease.toBoolean()
        }
    }
`;

describe("withAndroidReleaseOptimizations", () => {
  it("adds native debug symbols to the release build type once", () => {
    const once = applyDebugSymbolLevel(TEMPLATE_RELEASE_BLOCK, "SYMBOL_TABLE");
    expect(once).toMatch(
      /proguardFiles getDefaultProguardFile\("proguard-android\.txt"\), "proguard-rules\.pro"\n\s+ndk \{ debugSymbolLevel 'SYMBOL_TABLE' \}\n/,
    );
    // Re-running prebuild must not duplicate the setting.
    expect(applyDebugSymbolLevel(once, "SYMBOL_TABLE")).toBe(once);
  });

  it("keeps the non-optimising R8 rules (optimisation breaks Expo records / expo-sqlite)", () => {
    expect(applyDebugSymbolLevel(TEMPLATE_RELEASE_BLOCK, "SYMBOL_TABLE")).not.toContain(
      "proguard-android-optimize.txt",
    );
  });

  it("only includes the Sentry R8 mapping when Sentry uploads are enabled", () => {
    const sentryBlock = "  sentry {\n      autoUploadProguardMapping = shouldSentryAutoUpload()\n      includeProguardMapping = true\n  }";
    expect(gateSentryProguardMapping(sentryBlock)).toContain(
      "includeProguardMapping = shouldSentryAutoUploadGeneral()",
    );
    expect(gateSentryProguardMapping("android { }")).toBe("android { }");
  });

  it("fails loudly if the Expo template no longer has the release proguard line", () => {
    expect(() => applyDebugSymbolLevel("android { }", "SYMBOL_TABLE")).toThrow(/template changed/);
  });
});
