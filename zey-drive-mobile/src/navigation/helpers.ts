import { CommonActions } from "@react-navigation/native";
import type { LicenceTabName } from "./tabGates";
import type { MainTabName } from "./types";

type Navigator = {
  navigate: (...args: never[]) => void;
  dispatch: (action: ReturnType<typeof CommonActions.reset>) => void;
};

/** Switch to a bottom tab from anywhere. */
export function goToTab(navigation: unknown, tab: MainTabName): void {
  (navigation as { navigate: (name: string, params?: object) => void }).navigate("Tabs", { screen: tab });
}

/** Open a tab whose content follows the licence category: the licence grid comes first. */
export function chooseLicenceThen(navigation: unknown, next: LicenceTabName): void {
  (navigation as { navigate: (name: string, params?: object) => void }).navigate("ChooseLicence", { next });
}

/** Action that clears the stack and lands on the Home tab (e.g. after sign-in). */
export function resetToHomeAction() {
  return CommonActions.reset({
    index: 0,
    routes: [{ name: "Tabs", state: { index: 0, routes: [{ name: "Home" }] } }],
  });
}

/** Clears the stack and lands on Home. */
export function resetToHome(navigation: Pick<Navigator, "dispatch">): void {
  navigation.dispatch(resetToHomeAction());
}
