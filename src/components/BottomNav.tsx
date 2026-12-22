import { usePlannerlyTheme } from "@/contexts/ThemeContext";
import { ThemeView, ThemeText, ThemePressable, ThemeAnimatedView, ThemeIonicons, ThemeLinearGradient } from "@/components/ThemedPrimitives";
import { colors, fonts } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const items = [
  {
    name: "trips",
    icon: "briefcase-outline",
    active: "briefcase",
    label: "Trips",
    route: "/(tabs)/trips",
  },
  {
    name: "calendar",
    icon: "calendar-outline",
    active: "calendar",
    label: "Calendar",
    route: "/(tabs)/calendar",
  },
  {
    name: "profile",
    icon: "person-circle-outline",
    active: "person-circle",
    label: "Profile",
    route: "/(tabs)/profile",
  },
] as const;

export default function BottomNav({ state }: { state: any; navigation?: any }) {
  const insets = useSafeAreaInsets();
  const { dark } = usePlannerlyTheme();
  const router = useRouter();
  const active = items.findIndex(
    (item) => item.name === state.routes[state.index]?.name
  );
  const [width, setWidth] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const position = useRef(new Animated.Value(Math.max(0, active))).current;
  const opacity = useRef(new Animated.Value(active < 0 ? 0 : 1)).current;
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (mounted) setReduceMotion(v);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion
    );
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
  useEffect(() => {
    if (reduceMotion) {
      if (active >= 0) position.setValue(active);
      opacity.setValue(active < 0 ? 0 : 1);
      return;
    }
    const animations = [
      Animated.timing(opacity, {
        toValue: active < 0 ? 0 : 1,
        duration: 160,
        useNativeDriver: true,
      }),
    ];
    if (active >= 0)
      animations.push(
        Animated.spring(position, {
          toValue: active,
          damping: 22,
          stiffness: 210,
          mass: 0.8,
          useNativeDriver: true,
        })
      );
    const animation = Animated.parallel(animations);
    animation.start();
    return () => animation.stop();
  }, [active, opacity, position, reduceMotion]);
  const cell = Math.max(0, width - 12) / 3;
  return (
    <ThemeView
      pointerEvents="box-none"
      style={[s.wrap, { bottom: 12 + insets.bottom }]}
    >
      <ThemeView style={s.shadow}>
        <ThemeView
          style={[s.bar, dark && { backgroundColor: "rgba(24,40,57,0.55)", borderColor: "#52687C" }]}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        >
          <ThemeView pointerEvents="none" style={StyleSheet.absoluteFill}>
            <BlurView
              intensity={25}
              tint={dark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
            <ThemeLinearGradient
              colors={dark ? ["rgba(43,65,87,0.55)", "rgba(24,40,57,0.15)"] : ["rgba(255,255,255,0.46)", "rgba(255,255,255,0.12)"]}
              style={StyleSheet.absoluteFill}
            />
          </ThemeView>
          {cell > 0 && (
            <ThemeAnimatedView
              pointerEvents="none"
              style={[
                s.indicator,
                dark && { backgroundColor: "rgba(65,91,115,0.65)", borderColor: "#52687C" },
                {
                  width: cell - 4,
                  opacity,
                  transform: [
                    { translateX: Animated.multiply(position, cell) },
                  ],
                },
              ]}
            />
          )}
          {items.map((item, i) => {
            const focused = active === i;
            return (
              <ThemePressable
                key={item.name}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={item.label}
                onPress={() => {
                  if (!focused) router.replace(item.route as any);
                }}
                style={({ pressed }) => [s.item, pressed && { opacity: 0.7 }]}
              >
                <ThemeIonicons
                  name={focused ? item.active : item.icon}
                  size={25}
                  color={focused ? colors.deep : colors.navy}
                />
                <ThemeText style={[s.label, focused && s.selected]}>
                  {item.label}
                </ThemeText>
              </ThemePressable>
            );
          })}
        </ThemeView>
      </ThemeView>
    </ThemeView>
  );
}
const s = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  shadow: {
    width: "88%",
    maxWidth: 420,
    borderRadius: 40,
    boxShadow: "0px 8px 24px rgba(2,69,122,0.18)",
  },
  bar: {
    flexDirection: "row",
    padding: 6,
    borderRadius: 40,
    overflow: "hidden",
    backgroundColor: "rgba(230,246,252,0.32)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.85)",
  },
  indicator: {
    position: "absolute",
    left: 7,
    top: 5,
    bottom: 5,
    borderRadius: 30,
    backgroundColor: "rgba(255,255,255,0.62)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
  },
  item: {
    flex: 1,
    minWidth: 0,
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 5,
  },
  label: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.navy,
    marginTop: 2,
  },
  selected: { fontFamily: fonts.semi, color: colors.deep },
});
