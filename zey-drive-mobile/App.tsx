import "./global.css";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import * as ExpoSplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
// Deep imports: the package index require()s all 9 weights (~3.3 MB); we ship only 4.
import { NotoSansEthiopic_400Regular } from "@expo-google-fonts/noto-sans-ethiopic/400Regular";
import { NotoSansEthiopic_500Medium } from "@expo-google-fonts/noto-sans-ethiopic/500Medium";
import { NotoSansEthiopic_600SemiBold } from "@expo-google-fonts/noto-sans-ethiopic/600SemiBold";
import { NotoSansEthiopic_700Bold } from "@expo-google-fonts/noto-sans-ethiopic/700Bold";
import { AppProviders } from "@/providers";
import { RootNavigator } from "@/navigation";
import { initSentry, Sentry } from "@/config";

initSentry();

// Keep the native splash up until the Ethiopic font is ready, so text never
// flashes in the fallback font.
ExpoSplashScreen.preventAutoHideAsync().catch(() => {});

function App() {
  const [fontsLoaded, fontError] = useFonts({
    NotoSansEthiopic_400Regular,
    NotoSansEthiopic_500Medium,
    NotoSansEthiopic_600SemiBold,
    NotoSansEthiopic_700Bold,
  });
  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready) ExpoSplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <AppProviders>
      <RootNavigator />
      <StatusBar style="auto" />
    </AppProviders>
  );
}

export default Sentry.wrap(App);
