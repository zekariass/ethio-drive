import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "@/navigation/types";

/**
 * "Already have an account? Sign in": pop back to SignInScreen when it is
 * already in the stack, otherwise open it (e.g. SignUp was opened from Home).
 */
export function goToSignIn(navigation: NativeStackNavigationProp<RootStackParamList>) {
  const routes = navigation.getState()?.routes ?? [];
  if (routes.some((r) => r.name === "SignInScreen")) {
    navigation.popTo("SignInScreen");
  } else {
    navigation.navigate("SignInScreen");
  }
}
