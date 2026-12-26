import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useTranslation } from "react-i18next";
import { BookOpen, CircleUser, ClipboardCheck, House, ListChecks, type LucideIcon } from "lucide-react-native";
import { HomeScreen } from "@/screens/home/HomeScreen";
import { LibraryScreen } from "@/screens/learn";
import { PracticeHomeScreen } from "@/screens/practice";
import { MockStartScreen } from "@/screens/mock";
import { ProfileScreen } from "@/screens/profile";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useAuthStore } from "@/store/auth";
import { fonts } from "@/config/theme";
import { licenceTabRoute, signInRoute, type LicenceTabName } from "./tabGates";
import type { MainTabParamList } from "./types";

const Tab = createBottomTabNavigator<MainTabParamList>();

function tabIcon(Glyph: LucideIcon) {
  return function TabIcon({ color, focused }: { color: string; focused: boolean; size: number }) {
    return <Glyph size={24} color={color} strokeWidth={focused ? 2.4 : 1.9} />;
  };
}

/** Sends signed-out users to sign-in instead of opening an auth-only tab. */
function authGate({ navigation }: { navigation: { navigate: (name: string) => void } }) {
  return {
    tabPress: (e: { preventDefault: () => void }) => {
      const auth = useAuthStore.getState();
      if (!auth.isAuthenticated) {
        e.preventDefault();
        navigation.navigate(signInRoute(auth).name);
      }
    },
  };
}

/** Shows the licence grid (or sign-in, when the tab needs it) before a tab that follows the licence. */
function licenceGate({
  navigation,
  route,
}: {
  navigation: { navigate: (name: string, params?: object) => void };
  route: { name: string };
}) {
  return {
    tabPress: (e: { preventDefault: () => void }) => {
      e.preventDefault();
      const target = licenceTabRoute(route.name as LicenceTabName, useAuthStore.getState());
      navigation.navigate(target.name, "params" in target ? target.params : undefined);
    },
  };
}

/** Bottom tabs: Home · Learn · Practice · Mock test · Profile (CONTRACT §9). */
export function MainTabs() {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  // Edge-to-edge: the system navigation bar sits over the window bottom, so the bar grows by that inset.
  const { bottom } = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.tabBarBorder,
          height: 64 + bottom,
          paddingTop: 6,
          paddingBottom: bottom + 4,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.medium,
          fontSize: 12,
          lineHeight: 18,
          marginBottom: 2,
        },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: t("tabs.home"), tabBarIcon: tabIcon(House) }} />
      <Tab.Screen
        name="Learn"
        component={LibraryScreen}
        options={{ title: t("tabs.learn"), tabBarIcon: tabIcon(BookOpen) }}
        listeners={licenceGate}
      />
      <Tab.Screen
        name="Practice"
        component={PracticeHomeScreen}
        options={{ title: t("tabs.practice"), tabBarIcon: tabIcon(ListChecks) }}
        listeners={licenceGate}
      />
      <Tab.Screen
        name="Mock"
        component={MockStartScreen}
        options={{ title: t("tabs.mock"), tabBarIcon: tabIcon(ClipboardCheck) }}
        listeners={licenceGate}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: t("tabs.profile"), tabBarIcon: tabIcon(CircleUser) }}
        listeners={authGate}
      />
    </Tab.Navigator>
  );
}
