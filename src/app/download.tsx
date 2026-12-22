import { ThemeView, ThemeText, ThemePressable, ThemeScrollView, ThemeIonicons } from "@/components/ThemedPrimitives";
import { Ionicons } from "@expo/vector-icons";
import {
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const WEB = "https://plannerly-eight.vercel.app";
const NAVY = "#001B48",
  BLUE = "#02457A",
  SKY = "#018ABE",
  MUTED = "#58788D";

function openPlannerly() {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    window.location.assign(WEB);
    return;
  }
  void Linking.openURL(WEB);
}

export default function Download() {
  const { width } = useWindowDimensions();
  const wide = width >= 960;
  const insets = useSafeAreaInsets();
  return (
    <ThemeScrollView
      style={s.screen}
      contentContainerStyle={[
        s.content,
        {
          paddingTop: Math.max(insets.top + 16, 28),
          paddingBottom: Math.max(insets.bottom + 16, 28),
        },
      ]}
    >
      <ThemeView style={[s.shell, wide && s.desktop]}>
        <ThemeView style={[s.brandPanel, wide && s.desktopBrand]}>
          <ThemeView style={s.orbitOne} pointerEvents="none" />
          <ThemeView style={s.orbitTwo} pointerEvents="none" />
          <ThemeView style={s.brand}>
            <Image
              source={require("../../assets/images/plannerly_logo.png")}
              resizeMode="contain"
              style={s.logo}
              accessibilityLabel="Plannerly logo"
            />
            <Image
              source={require("../../assets/images/plannerly_wordmark.png")}
              resizeMode="contain"
              style={[s.wordmark, wide && { height: 95 }]}
              accessibilityLabel="Plannerly"
            />
            <ThemeText style={s.tagline}>“Plan together, travel better.”</ThemeText>
          </ThemeView>
          <ThemeView style={s.brandCopy}>
            <ThemeText style={s.eyebrow}>YOUR TRAVEL COMPANION</ThemeText>
            <ThemeText
              style={[s.heroTitle, wide && { fontSize: 34, lineHeight: 45 }]}
            >
              Every adventure starts with a plan.
            </ThemeText>
            <ThemeText style={s.heroBody}>
              One shared space for your itineraries, budgets, favorite places
              and travel decisions.
            </ThemeText>
          </ThemeView>
          {wide && (
            <ThemeView style={s.features}>
              <Feature
                icon="map-outline"
                text="Plan unforgettable trips together."
              />
              <Feature
                icon="calendar-outline"
                text="Keep your itineraries organized."
              />
              <Feature
                icon="wallet-outline"
                text="Manage travel budgets with ease."
              />
            </ThemeView>
          )}
          <ThemeView style={s.brandFooter}>
            <ThemeIonicons name="people-outline" size={18} color="#A8E3FF" />
            <ThemeText style={s.brandFooterText}>
              One account. Shared trips. Wherever you go.
            </ThemeText>
          </ThemeView>
        </ThemeView>
        <ThemeView style={[s.main, wide && s.desktopMain]}>
          <ThemeText style={s.kicker}>GET PLANNERLY</ThemeText>
          <ThemeText style={s.heading}>Ready for takeoff?</ThemeText>
          <ThemeText style={s.intro}>
            Choose your device and start planning your next adventure.
          </ThemeText>
          <ThemeView style={s.card}>
            <ThemeView style={s.cardHeader}>
              <ThemeView style={[s.iconBox, { backgroundColor: "#E5F2FC" }]}>
                <ThemeIonicons name="globe-outline" size={27} color={BLUE} />
              </ThemeView>
              <ThemeView style={s.cardCopy}>
                <ThemeText style={s.title}>Plannerly Web</ThemeText>
                <ThemeText style={s.meta}>ANY DEVICE · NO INSTALLATION</ThemeText>
              </ThemeView>
            </ThemeView>
            <ThemeText style={s.body}>
              Open your trips directly in your browser and pick up where you
              left off.
            </ThemeText>
            <Action
              label="Launch Web App"
              icon="arrow-forward"
              onPress={openPlannerly}
            />
          </ThemeView>
          <ThemeView style={s.card}>
            <ThemeView style={s.cardHeader}>
              <ThemeView style={[s.iconBox, { backgroundColor: "#E0F5ED" }]}>
                <ThemeIonicons name="logo-android" size={27} color="#168875" />
              </ThemeView>
              <ThemeView style={s.cardCopy}>
                <ThemeText style={s.title}>Install on Android</ThemeText>
                <ThemeText style={s.meta}>CHROME · HOME SCREEN WEB APP</ThemeText>
              </ThemeView>
            </ThemeView>
            <ThemeText style={s.body}>
              Keep Plannerly on your Home Screen for quick access. No APK or
              Play Store installation required.
            </ThemeText>
            <ThemeView style={s.instructions}>
              <ThemeText style={s.instructionTitle}>HOW TO INSTALL</ThemeText>
              <Step n="1" text="Open Plannerly in Chrome." />
              <Step
                n="2"
                text="Tap the three-dot menu, then Add to Home screen or Install app."
              />
              <Step
                n="3"
                text="Follow the prompts to install or add the shortcut, then open Plannerly from your Home Screen."
              />
            </ThemeView>
            <Action
              label="Open Plannerly"
              icon="arrow-forward"
              onPress={openPlannerly}
            />
          </ThemeView>
          <ThemeView style={s.card}>
            <ThemeView style={s.cardHeader}>
              <ThemeView style={[s.iconBox, { backgroundColor: "#EAF0F8" }]}>
                <ThemeIonicons name="logo-apple" size={27} color={NAVY} />
              </ThemeView>
              <ThemeView style={s.cardCopy}>
                <ThemeText style={s.title}>Install on iPhone</ThemeText>
                <ThemeText style={s.meta}>SAFARI · HOME SCREEN WEB APP</ThemeText>
              </ThemeView>
            </ThemeView>
            <ThemeText style={s.body}>
              Keep Plannerly on your Home Screen for quick access. No App Store
              installation required.
            </ThemeText>
            <ThemeView style={s.instructions}>
              <ThemeText style={s.instructionTitle}>HOW TO INSTALL</ThemeText>
              <Step n="1" text="Open Plannerly in Safari." />
              <Step n="2" text="Tap Share, then Add to Home Screen." />
              <Step
                n="3"
                text="Enable Open as Web App if offered, then tap Add."
              />
            </ThemeView>
            <Action
              label="Open Plannerly"
              icon="arrow-forward"
              onPress={openPlannerly}
            />
          </ThemeView>
          <ThemeText style={s.footer}>
            Internet connection required. Your plans, your people, your next
            destination.
          </ThemeText>
        </ThemeView>
      </ThemeView>
    </ThemeScrollView>
  );
}
function Feature({
  icon,
  text,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
}) {
  return (
    <ThemeView style={s.feature}>
      <ThemeIonicons name={icon} size={22} color="#A8E3FF" />
      <ThemeText style={s.featureText}>{text}</ThemeText>
    </ThemeView>
  );
}
function Step({ n, text }: { n: string; text: string }) {
  return (
    <ThemeView style={s.step}>
      <ThemeView style={s.stepNumber}>
        <ThemeText style={s.stepNumberText}>{n}</ThemeText>
      </ThemeView>
      <ThemeText style={s.stepText}>{text}</ThemeText>
    </ThemeView>
  );
}
function Action({
  label,
  icon,
  onPress,
  disabled = false,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <ThemePressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        disabled && s.disabled,
        pressed && !disabled && { opacity: 0.82 },
      ]}
    >
      <ThemeText style={[s.buttonText, disabled && { color: MUTED }]}>{label}</ThemeText>
      <ThemeIonicons name={icon} size={19} color={disabled ? MUTED : "#FFFFFF"} />
    </ThemePressable>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#EAF4F8" },
  content: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  shell: { width: "100%", maxWidth: 1180, gap: 16 },
  desktop: { flexDirection: "row", alignItems: "stretch", gap: 24 },
  brandPanel: {
    backgroundColor: NAVY,
    borderRadius: 28,
    padding: 26,
    overflow: "hidden",
    gap: 24,
  },
  desktopBrand: { flex: 0.85, padding: 38, justifyContent: "center" },
  orbitOne: {
    position: "absolute",
    width: 320,
    height: 320,
    borderRadius: 160,
    borderWidth: 1,
    borderColor: "#214C76",
    top: -155,
    right: -130,
  },
  orbitTwo: {
    position: "absolute",
    width: 440,
    height: 440,
    borderRadius: 220,
    borderWidth: 1,
    borderColor: "#214C76",
    bottom: -260,
    left: -170,
  },
  brand: { alignItems: "center", gap: 8 },
  logo: { width: 84, height: 84, borderRadius: 18 },
  wordmark: { width: "100%", maxWidth: 380, height: 76 },
  tagline: {
    fontFamily: "Poppins_400Regular",
    fontStyle: "italic",
    fontSize: 13,
    color: "#D6E8EE",
    textAlign: "center",
  },
  brandCopy: { gap: 10 },
  eyebrow: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 10,
    letterSpacing: 2,
    color: "#A8E3FF",
  },
  heroTitle: {
    fontFamily: "Poppins_700Bold",
    fontSize: 27,
    lineHeight: 36,
    color: "#FFFFFF",
  },
  heroBody: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 23,
    color: "#D6E8EE",
  },
  features: { gap: 20, marginVertical: 12 },
  feature: { flexDirection: "row", alignItems: "center", gap: 12 },
  featureText: {
    flex: 1,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: "#E5F4FA",
  },
  brandFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "#214C76",
    paddingTop: 16,
  },
  brandFooterText: {
    flex: 1,
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: "#D6E8EE",
  },
  main: { gap: 12, paddingHorizontal: 2 },
  desktopMain: { flex: 1.15, paddingVertical: 12 },
  kicker: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    letterSpacing: 2,
    color: SKY,
  },
  heading: {
    fontFamily: "Poppins_700Bold",
    fontSize: 30,
    lineHeight: 40,
    color: NAVY,
  },
  intro: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 22,
    color: MUTED,
    marginBottom: 5,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#C7DCE5",
    padding: 18,
    gap: 12,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  cardCopy: { flex: 1, gap: 3 },
  title: { fontFamily: "Poppins_600SemiBold", fontSize: 17, color: NAVY },
  meta: {
    fontFamily: "Poppins_500Medium",
    fontSize: 9,
    letterSpacing: 0.6,
    color: MUTED,
  },
  body: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 21,
    color: MUTED,
  },
  button: {
    minHeight: 48,
    backgroundColor: BLUE,
    borderRadius: 15,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  buttonText: {
    flex: 1,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
    color: "#FFFFFF",
  },
  disabled: { backgroundColor: "#EAF0F4" },
  instructions: {
    backgroundColor: "#F1F7FA",
    borderRadius: 14,
    padding: 12,
    gap: 9,
  },
  instructionTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 10,
    letterSpacing: 1,
    color: BLUE,
  },
  step: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#D6E8EE",
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumberText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    color: BLUE,
  },
  stepText: {
    flex: 1,
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    lineHeight: 19,
    color: MUTED,
  },
  footer: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: MUTED,
    textAlign: "center",
    paddingVertical: 8,
  },
});
