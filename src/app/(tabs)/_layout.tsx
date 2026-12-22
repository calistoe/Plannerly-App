import { usePlannerlyTheme } from "@/contexts/ThemeContext";
import { ThemeView } from "@/components/ThemedPrimitives";
import { Tabs, useSegments } from "expo-router";
import { Platform, StyleSheet, View, useWindowDimensions } from "react-native";

import BottomNav from "@/components/BottomNav";
import DesktopSidebar from "@/components/DesktopSidebar";
import PlannerlyHeader from "@/components/PlannerlyHeader";

// Match the light-blue background used by the mobile Trips/Calendar pages.
const MOBILE_BACKGROUND = "#D6E8EE";
const WEB_BACKGROUND = "#F5FAFC";

export default function TabsLayout() {
  const { width } = useWindowDimensions();
  const { dark } = usePlannerlyTheme();
  const isDesktop = Platform.OS === "web" && width >= 1024;
  const backgroundColor =
    dark ? "#0B1423" : Platform.OS === "ios" ? MOBILE_BACKGROUND : WEB_BACKGROUND;

  return (
    <ThemeView style={[styles.container, { backgroundColor }]}>
      {isDesktop && <DesktopSidebarWrapper />}
      <ThemeView style={styles.content}>
        {!isDesktop && <PlannerlyHeader />}
        <Tabs
          backBehavior="none"
          tabBar={(props) => (isDesktop ? null : <BottomNav {...props} />)}
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor },
          }}
        >
          <Tabs.Screen name="trips" />
          <Tabs.Screen name="calendar" />
          <Tabs.Screen name="profile" />
          <Tabs.Screen name="budget" />
          <Tabs.Screen name="maps" />
          <Tabs.Screen name="checklist" />
          <Tabs.Screen name="polls" />
        </Tabs>
      </ThemeView>
    </ThemeView>
  );
}

function DesktopSidebarWrapper() {
  const segments = useSegments();
  const activeRoute =
    segments.length > 0 ? segments[segments.length - 1] : "trips";
  return <DesktopSidebar activeRoute={activeRoute} />;
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: "row" },
  content: { flex: 1, minWidth: 0 },
});
