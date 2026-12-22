import { usePlannerlyTheme } from "@/contexts/ThemeContext";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import * as RN from "react-native";
const surface: Record<string, string> = {
  "#ffffff": "#192A3D",
  "#fff": "#192A3D",
  white: "#192A3D",
  "#d6e8ee": "#0B1423",
  "#f5fafc": "#0B1423",
  "#eaf4f8": "#0B1423",
  "#b9d9f4": "#203F59",
  "#bce8d8": "#19443E",
  "#e5f2fc": "#20364B",
  "#c4dded": "#263D52",
};
export function darkColor(
  value: any,
  kind: "surface" | "text" | "border" = "text"
): any {
  if (typeof value !== "string") return value;
  const v = value.toLowerCase().trim();
  if (v === "transparent") return value;
  const rgba =
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/.exec(
      v
    );
  if (
    rgba &&
    kind === "surface" &&
    +rgba[1] > 220 &&
    +rgba[2] > 220 &&
    +rgba[3] > 220
  )
    return `rgba(32,49,68,${rgba[4] ?? 1})`;
  if (kind === "surface" && surface[v]) return surface[v];
  if (kind === "text" && (v === "white" || v === "#fff" || v === "#ffffff"))
    return "#F1F6FC";
  const hex = /^#([0-9a-f]{6}|[0-9a-f]{3})$/.exec(v);
  if (!hex) return value;
  const h =
    hex[1].length === 3
      ? hex[1]
          .split("")
          .map((x) => x + x)
          .join("")
      : hex[1];
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (kind === "border") return l > 130 ? "#34495E" : value;
  const saturation = Math.max(r, g, b) - Math.min(r, g, b);
  const red = r > g + 12 && r > b + 5;
  const amber = r > b + 15 && g > b + 8 && g > r * 0.58;
  const green = g > r + 8 && g > b - 12;
  const purple = b > g + 8 && r > g + 3;
  if (kind === "surface") {
    if (l < 155) return value;
    if (saturation < 12) return "#192A3D";
    if (amber) return "#40341F";
    if (red) return "#40242D";
    if (green) return "#143B32";
    if (purple) return "#322D48";
    return "#20364B";
  }
  if (v === "#001b48") return "#E6F0F8";
  if (v === "#58788d") return "#AFC3D5";
  if (v === "#02457a" || v === "#018abe") return "#8CD5FF";
  if (l > 175) return value;
  if (amber) return "#F3D18A";
  if (red) return "#FFADB8";
  if (green) return "#83E1B8";
  if (purple) return "#D1BEFF";
  return l < 65 ? "#E6F0F8" : "#B4D8FF";
}
function styleFor(style: any): any {
  if (!style) return style;
  if (typeof style === "function")
    return (state: any) => styleFor(style(state));
  const flat = RN.StyleSheet.flatten(style) as any;
  if (!flat) return style;
  const out = { ...flat };
  for (const key of Object.keys(out)) {
    if (key === "backgroundColor") out[key] = darkColor(out[key], "surface");
    else if (key.startsWith("border") && key.endsWith("Color"))
      out[key] = darkColor(out[key], "border");
    else if (
      key === "color" ||
      key === "tintColor" ||
      key === "textDecorationColor"
    )
      out[key] = darkColor(out[key]);
  }
  return out;
}
function themed<T>(
  Component: T,
  mode: "normal" | "gradient" | "icon" = "normal"
): T {
  const Wrapped = React.forwardRef<any, any>((props, ref) => {
    const { dark } = usePlannerlyTheme();
    if (!dark) return React.createElement(Component as any, { ...props, ref });
    const next: Record<string, any> = {
      ...props,
      ref,
      style: styleFor(props.style),
    };
    if (props.contentContainerStyle)
      next.contentContainerStyle = styleFor(props.contentContainerStyle);
    if (props.placeholderTextColor)
      next.placeholderTextColor = darkColor(props.placeholderTextColor);
    if (props.color) next.color = darkColor(props.color);
    if (mode === "gradient" && Array.isArray(props.colors))
      next.colors = props.colors.map((c: any) => darkColor(c, "surface"));
    if (Component === RN.TextInput) {
      next.style = [{ color: "#E6F0F8" }, next.style];
      next.placeholderTextColor = next.placeholderTextColor ?? "#91A8BC";
      next.keyboardAppearance = "dark";
    }
    if (Component === RN.Text) next.style = [{ color: "#E6F0F8" }, next.style];
    return React.createElement(Component as any, next);
  });
  return Wrapped as unknown as T;
}
export const ThemeView = themed(RN.View),
  ThemeText = themed(RN.Text),
  ThemePressable = themed(RN.Pressable),
  ThemeScrollView = themed(RN.ScrollView),
  ThemeTextInput = themed(RN.TextInput),
  ThemeKeyboardAvoidingView = themed(RN.KeyboardAvoidingView),
  ThemeImageBackground = themed(RN.ImageBackground),
  ThemeActivityIndicator = themed(RN.ActivityIndicator),
  ThemeAnimatedView = themed(RN.Animated.View),
  ThemeAnimatedText = themed(RN.Animated.Text),
  ThemeIonicons = themed(Ionicons, "icon"),
  ThemeLinearGradient = themed(LinearGradient, "gradient");
