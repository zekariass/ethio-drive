/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["**/__tests__/**/*.test.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    // Node-environment unit tests: stand-ins for native modules pulled in by shared config.
    "^react-native$": "<rootDir>/src/__tests__/__stubs__/react-native.ts",
    "^(@sentry/react-native|expo-secure-store|@react-native-async-storage/async-storage|expo-crypto|expo-constants|expo-sqlite|expo-file-system|expo-file-system/legacy|@react-native-community/netinfo|@noble/ed25519|@noble/hashes/sha2\\.js)$":
      "<rootDir>/src/__tests__/__stubs__/empty-module.ts",
  },
  transform: {
    "^.+\\.tsx?$": ["ts-jest", {
      tsconfig: {
        jsx: "react",
        esModuleInterop: true,
        types: ["jest", "node"],
      },
    }],
  },
  transformIgnorePatterns: [
    "node_modules/(?!(@react-native|react-native|expo|@expo|@testing-library)/)",
  ],
  setupFiles: [],
};
