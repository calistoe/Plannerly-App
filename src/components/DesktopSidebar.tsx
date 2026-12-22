import { fonts } from "@/constants/theme";
import { usePlannerlyTheme } from "@/contexts/ThemeContext";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

const KEY = "plannerly:desktop-sidebar:v1";
const groups = [
  {
    label: "WORKSPACE",
    items: [
      {
        name: "trips",
        label: "Trips",
        icon: "briefcase-outline",
        route: "/(tabs)/trips",
      },
      {
        name: "calendar",
        label: "Calendar",
        icon: "calendar-outline",
        route: "/(tabs)/calendar",
      },
      {
        name: "profile",
        label: "Profile",
        icon: "person-circle-outline",
        route: "/(tabs)/profile",
      },
    ],
  },
  {
    label: "TRIP TOOLS",
    items: [
      {
        name: "budget",
        label: "Budget",
        icon: "wallet-outline",
        route: "/(tabs)/budget",
      },
      {
        name: "maps",
        label: "Maps",
        icon: "map-outline",
        route: "/(tabs)/maps",
      },
      {
        name: "checklist",
        label: "Checklist",
        icon: "checkbox-outline",
        route: "/(tabs)/checklist",
      },
      {
        name: "polls",
        label: "Polls",
        icon: "stats-chart-outline",
        route: "/(tabs)/polls",
      },
    ],
  },
] as const;

export default function DesktopSidebar({
  activeRoute,
}: {
  activeRoute: string;
}) {
  const router = useRouter();
  const { dark, setDark } = usePlannerlyTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const width = useRef(new Animated.Value(264)).current;
  const touched = useRef(false);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (alive && !touched.current) setCollapsed(v === "collapsed");
      })
      .catch(() => {});
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (alive) setReduceMotion(v);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion
    );
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  useEffect(() => {
    const animation = Animated.timing(width, {
      toValue: collapsed ? 76 : 264,
      duration: reduceMotion ? 0 : 220,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [collapsed, reduceMotion, width]);
  const toggle = () => {
    touched.current = true;
    const next = !collapsed;
    setCollapsed(next);
    AsyncStorage.setItem(KEY, next ? "collapsed" : "expanded").catch(() => {});
  };
  const fg = "#E6F0F8";
  const muted = "#A1C5DB";
  const border = dark ? "#34495E" : "#FFFFFF26";
  return (
    <Animated.View
      style={[
        s.sidebar,
        {
          width,
          backgroundColor: dark ? "#142235" : "#001B48",
          borderRightColor: border,
        },
      ]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.scroll}
      >
        <View style={s.brand}>
          <Image
            source={require("../../assets/images/plannerly_logo.png")}
            style={s.logo}
            resizeMode="contain"
          />
          {!collapsed && (
            <View style={s.brandText}>
              <Image
                source={require("../../assets/images/plannerly_wordmark.png")}
                style={s.wordmark}
                resizeMode="contain"
              />
              <Text numberOfLines={1} style={s.tagline}>
                Plan together, travel better.
              </Text>
            </View>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          accessibilityState={{ expanded: !collapsed }}
          onPress={toggle}
          style={({ pressed }) => [
            s.item,
            collapsed && s.center,
            pressed && s.hover,
          ]}
        >
          <Ionicons
            name={
              collapsed ? "chevron-forward-outline" : "chevron-back-outline"
            }
            size={22}
            color={muted}
          />
          {!collapsed && <Text style={s.label}>Collapse sidebar</Text>}
        </Pressable>
        {groups.map((group, index) => (
          <View key={group.label} style={s.group}>
            {index > 0 && (
              <View style={[s.divider, { backgroundColor: border }]} />
            )}
            {!collapsed && <Text style={s.section}>{group.label}</Text>}
            {group.items.map((item) => {
              const selected = activeRoute === item.name;
              return (
                <Pressable
                  key={item.name}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    if (!selected || String(activeRoute) === "trip") {
                      router.replace(item.route);
                    }
                  }}
                  style={({ pressed }) => [
                    s.item,
                    collapsed && s.center,
                    pressed && s.hover,
                    selected && {
                      backgroundColor: dark ? "#175475" : "#018ABE",
                    },
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={22}
                    color={selected ? "#FFFFFF" : fg}
                  />
                  {!collapsed && (
                    <Text
                      numberOfLines={1}
                      style={[
                        s.label,
                        selected && {
                          fontFamily: fonts.semi,
                          color: "#FFFFFF",
                        },
                      ]}
                    >
                      {item.label}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
        <View style={s.footer}>
          <View style={[s.divider, { backgroundColor: border }]} />
          {collapsed ? (
            <Pressable
              accessibilityRole="switch"
              accessibilityLabel="Dark Mode"
              accessibilityState={{ checked: dark }}
              onPress={() => setDark(!dark)}
              style={[s.item, s.center]}
            >
              <Ionicons
                name={dark ? "sunny-outline" : "moon-outline"}
                size={22}
                color={fg}
              />
            </Pressable>
          ) : (
            <View style={s.item}>
              <Ionicons name="moon-outline" size={22} color={fg} />
              <Text style={[s.label, { flex: 1 }]}>Dark Mode</Text>
              <Switch
                accessibilityLabel="Dark Mode"
                value={dark}
                onValueChange={setDark}
                trackColor={{ false: "#58788D", true: "#018ABE" }}
                thumbColor="#FFFFFF"
              />
            </View>
          )}
          {!collapsed && <Text style={s.tagline}>Plannerly v1.0</Text>}
        </View>
      </ScrollView>
    </Animated.View>
  );
}
const s = StyleSheet.create({
  sidebar: {
    height: "100%",
    flexShrink: 0,
    overflow: "hidden",
    borderRightWidth: 1,
  },
  scroll: { flexGrow: 1, paddingHorizontal: 12, paddingVertical: 20 },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
    minHeight: 48,
  },
  logo: { width: 48, height: 48 },
  brandText: { flex: 1, minWidth: 0 },
  wordmark: { width: "100%", height: 34 },
  tagline: {
    fontFamily: fonts.regular,
    fontSize: 10,
    color: "#A1C5DB",
    textAlign: "center",
  },
  group: { gap: 4, marginTop: 12 },
  section: {
    fontFamily: fonts.semi,
    fontSize: 10,
    letterSpacing: 1.6,
    color: "#A1C5DB",
    marginHorizontal: 10,
    marginBottom: 5,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 46,
    paddingHorizontal: 12,
    gap: 12,
    borderRadius: 12,
  },
  center: { justifyContent: "center", paddingHorizontal: 0 },
  hover: { backgroundColor: "#FFFFFF16" },
  label: { fontFamily: fonts.medium, fontSize: 13, color: "#E6F0F8" },
  divider: { height: 1, marginVertical: 8 },
  footer: { marginTop: "auto", paddingTop: 16, gap: 5 },
});
