/** Tabs whose content follows the licence category; opening one asks for the category first. */
export type LicenceTabName = "Learn" | "Practice" | "Mock";

export interface TabAuthState {
  isAuthenticated: boolean;
  userType: string | null;
}

export type TabGateRoute =
  | { name: "SignInScreen" | "SignUpScreen" }
  | { name: "ChooseLicence"; params: { next: LicenceTabName } };

/** Where a signed-out user goes instead of an auth-only screen. */
export function signInRoute(auth: TabAuthState): TabGateRoute {
  return { name: auth.userType === "guest" ? "SignUpScreen" : "SignInScreen" };
}

/**
 * The screen to show before a licence tab: sign-in for practice and mock tests when signed out
 * (the book is open to everyone), else the licence grid.
 */
export function licenceTabRoute(tab: LicenceTabName, auth: TabAuthState): TabGateRoute {
  if (tab !== "Learn" && !auth.isAuthenticated) return signInRoute(auth);
  return { name: "ChooseLicence", params: { next: tab } };
}
