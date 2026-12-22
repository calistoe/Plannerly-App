import { usePlannerlyTheme } from "@/contexts/ThemeContext";
import { Switch } from "react-native";
import { ThemeView, ThemeText, ThemePressable, ThemeScrollView, ThemeIonicons } from "@/components/ThemedPrimitives";
import { useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { usePathname, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const tools = [
  {
    name: "Budget",
    icon: "wallet-outline",
    route: "/(tabs)/budget",
    pathname: "/budget",
  },
  {
    name: "Maps",
    icon: "map-outline",
    route: "/(tabs)/maps",
    pathname: "/maps",
  },
  {
    name: "Checklist",
    icon: "checkbox-outline",
    route: "/(tabs)/checklist",
    pathname: "/checklist",
  },
  {
    name: "Polls",
    icon: "stats-chart-outline",
    route: "/(tabs)/polls",
    pathname: "/polls",
  },
] as const;

export default function PlannerlyHeader() {
  const [open, setOpen] = useState(false);
  const { dark, setDark } = usePlannerlyTheme();

  const router = useRouter();
  const path = usePathname();
  const insets = useSafeAreaInsets();

  const handleNavigation = (
    route: (typeof tools)[number]["route"],
    pathname: string
  ) => {
    setOpen(false);

    if (path === pathname) return;

    router.push(route as any);
  };

  return (
    <>
      {/* Main Header */}
      <ThemeView style={[s.header, { paddingTop: insets.top }]}>
        <ThemePressable
          accessibilityRole="button"
          accessibilityLabel="Open navigation menu"
          onPress={() => setOpen(true)}
          style={s.button}
        >
          <ThemeIonicons name="menu" size={28} color="#001B48" />
        </ThemePressable>

        <Image
          source={require("../../assets/images/plannerly_wordmark.png")}
          resizeMode="contain"
          style={s.wordmark}
        />

        <ThemeView style={s.button} />
      </ThemeView>

      {/* Hamburger Menu */}
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <ThemeView style={s.overlay}>
          <ThemePressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Close navigation menu"
            onPress={() => setOpen(false)}
          />

          <ThemeView
            style={[
              s.drawer,
              {
                paddingTop: insets.top + 12,
                paddingBottom: insets.bottom + 12,
              },
            ]}
          >
            {/* Drawer Branding */}
            <ThemeView style={s.brand}>
              <Image
                source={require("../../assets/images/plannerly_logo.png")}
                style={{
                  width: 42,
                  height: 42,
                }}
                resizeMode="contain"
              />

              <Image
                source={require("../../assets/images/plannerly_wordmark.png")}
                style={{
                  flex: 1,
                  height: 40,
                }}
                resizeMode="contain"
              />

              <ThemePressable
                accessibilityLabel="Close menu"
                onPress={() => setOpen(false)}
                style={s.button}
              >
                <ThemeIonicons name="close" size={25} color="#001B48" />
              </ThemePressable>
            </ThemeView>

            {/* Trip Tools */}
            <ThemeScrollView>
              <ThemeText style={s.label}>TRIP TOOLS</ThemeText>

              {tools.map((tool) => {
                const selected = path === tool.pathname;

                return (
                  <ThemePressable
                    key={tool.name}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected,
                    }}
                    style={[
                      s.item,
                      selected && {
                        backgroundColor: "#D6E8EE",
                      },
                    ]}
                    onPress={() => handleNavigation(tool.route, tool.pathname)}
                  >
                    <ThemeIonicons name={tool.icon} size={24} color="#02457A" />

                    <ThemeText style={s.text}>{tool.name}</ThemeText>
                  </ThemePressable>
                );
              })}
            <ThemeView style={{ height: 1, backgroundColor: dark ? "#34495E" : "#DCE8EE", marginVertical: 10 }} />
              <ThemeView style={s.item}>
                <ThemeIonicons name={dark ? "moon" : "moon-outline"} size={24} color="#02457A" />
                <ThemeText style={[s.text, { flex: 1 }]}>Dark Mode</ThemeText>
                <Switch accessibilityLabel="Dark Mode" value={dark} onValueChange={setDark} trackColor={{ false: "#C7DCE5", true: "#018ABE" }} thumbColor="#FFFFFF" />
              </ThemeView>
            </ThemeScrollView>
          </ThemeView>
        </ThemeView>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#C7DCE5",
    paddingHorizontal: 12,
  },

  button: {
    width: 44,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },

  wordmark: {
    width: 150,
    height: 42,
  },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,27,72,0.45)",
  },

  drawer: {
    width: "80%",
    maxWidth: 320,
    backgroundColor: "#FFFFFF",
    height: "100%",
    paddingHorizontal: 16,
  },

  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
  },

  label: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    color: "#58788D",
    marginBottom: 12,
  },

  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 12,
    marginBottom: 6,
  },

  text: {
    fontFamily: "Poppins_500Medium",
    fontSize: 15,
    color: "#001B48",
  },
});
