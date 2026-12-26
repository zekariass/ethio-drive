import { licenceTabRoute, type LicenceTabName } from "@/navigation/tabGates";

const signedIn = { isAuthenticated: true, userType: "registered" };
const guest = { isAuthenticated: false, userType: "guest" };
const signedOut = { isAuthenticated: false, userType: null };

describe("licenceTabRoute", () => {
  it.each<LicenceTabName>(["Learn", "Practice", "Mock"])("asks a signed-in learner for the licence before %s", (tab) => {
    expect(licenceTabRoute(tab, signedIn)).toEqual({ name: "ChooseLicence", params: { next: tab } });
  });

  it("lets a signed-out learner choose a licence for the book", () => {
    expect(licenceTabRoute("Learn", guest)).toEqual({ name: "ChooseLicence", params: { next: "Learn" } });
  });

  it.each<LicenceTabName>(["Practice", "Mock"])("asks for sign-in, not the licence, before %s when signed out", (tab) => {
    expect(licenceTabRoute(tab, guest)).toEqual({ name: "SignUpScreen" });
    expect(licenceTabRoute(tab, signedOut)).toEqual({ name: "SignInScreen" });
  });
});
