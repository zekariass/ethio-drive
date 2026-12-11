/** Minimal react-native stand-in for node-environment unit tests (jest moduleNameMapper). */
export const Platform = { OS: "android", select: (o: Record<string, unknown>) => o.android ?? o.default };
export const Dimensions = { get: () => ({ width: 390, height: 844, scale: 2, fontScale: 1 }), addEventListener: () => ({ remove() {} }) };
export const StyleSheet = { create: <T,>(s: T) => s, hairlineWidth: 1 };
export const AppState = { currentState: "active", addEventListener: () => ({ remove() {} }) };
export const Linking = { openURL: async () => {} };
export const PixelRatio = { get: () => 2, getFontScale: () => 1 };
export const AccessibilityInfo = { isReduceMotionEnabled: async () => false, addEventListener: () => ({ remove() {} }) };
export const View = "View";
export const Text = "Text";
export const TextInput = "TextInput";
export const Image = "Image";
export const Pressable = "Pressable";
export const ScrollView = "ScrollView";
export default { Platform, Dimensions, StyleSheet, AppState, Linking, PixelRatio, AccessibilityInfo };
