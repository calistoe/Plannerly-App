import { ThemeView, ThemeText, ThemePressable, ThemeScrollView, ThemeTextInput, ThemeKeyboardAvoidingView, ThemeActivityIndicator, ThemeLinearGradient } from "@/components/ThemedPrimitives";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
export function RecoveryFrame({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <ThemeLinearGradient
      colors={["#001B48", "#02457A", "#018ABE"]}
      style={{ flex: 1 }}
    >
      <ThemeKeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ThemeScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.page}
        >
          <Image
            source={require("../../assets/images/plannerly_logo.png")}
            style={{ width: 76, height: 76 }}
            resizeMode="contain"
          />
          <Image
            source={require("../../assets/images/plannerly_wordmark.png")}
            style={{ width: 280, height: 70 }}
            resizeMode="contain"
          />
          <ThemeView style={styles.card}>
            <ThemeText style={styles.title}>{title}</ThemeText>
            {children}
          </ThemeView>
        </ThemeScrollView>
      </ThemeKeyboardAvoidingView>
    </ThemeLinearGradient>
  );
}
export function RecoveryText({
  children,
  error = false,
}: {
  children: React.ReactNode;
  error?: boolean;
}) {
  return (
    <ThemeText
      accessibilityLiveRegion="polite"
      style={[styles.text, error && { color: "#B42318" }]}
    >
      {children}
    </ThemeText>
  );
}
export function RecoveryInput(props: React.ComponentProps<typeof TextInput>) {
  return (
    <ThemeTextInput
      placeholderTextColor="#7893A6"
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      style={styles.input}
    />
  );
}
export function RecoveryButton({
  label,
  onPress,
  busy = false,
  secondary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <ThemePressable
      accessibilityRole="button"
      disabled={busy || disabled}
      onPress={onPress}
      style={[
        styles.button,
        secondary && { backgroundColor: "#EAF4F8" },
        (busy || disabled) && { opacity: 0.6 },
      ]}
    >
      {busy ? (
        <ThemeActivityIndicator color="#FFFFFF" />
      ) : (
        <ThemeText style={[styles.buttonText, secondary && { color: "#02457A" }]}>
          {label}
        </ThemeText>
      )}
    </ThemePressable>
  );
}
const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 12,
  },
  card: {
    width: "100%",
    maxWidth: 460,
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    padding: 26,
    gap: 14,
  },
  title: { fontFamily: "Poppins_700Bold", fontSize: 25, color: "#001B48" },
  text: { fontFamily: "Poppins_400Regular", fontSize: 13, color: "#58788D" },
  input: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    color: "#001B48",
    borderWidth: 1,
    borderColor: "#C7DCE5",
    backgroundColor: "#F5FAFC",
    borderRadius: 14,
    padding: 14,
    minHeight: 52,
  },
  button: {
    backgroundColor: "#02457A",
    borderRadius: 15,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
  },
  buttonText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 14,
    color: "#FFFFFF",
  },
});
