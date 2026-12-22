import { ThemeView, ThemeText, ThemePressable, ThemeScrollView, ThemeTextInput, ThemeKeyboardAvoidingView, ThemeActivityIndicator, ThemeIonicons, ThemeLinearGradient } from "@/components/ThemedPrimitives";
import { useState } from "react";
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
  useWindowDimensions,
} from "react-native";

import { signInWithGoogle } from "@/lib/googleAuth";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Link, useRouter } from "expo-router";

export default function LoginScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 1024;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  async function handleLogin() {
    if (submitting) return;
    setMessage("");

    if (!email.trim() || !password) {
      setMessage("Please enter your email and password.");
      return;
    }

    try {
      setSubmitting(true);

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error)
        setMessage(
          error.code === "invalid_credentials"
            ? "Incorrect email or password. Try Forgot password, or Continue with Google if you registered using Google."
            : error.message
        );
    } catch {
      setMessage("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleForgotPassword() {
    if (!submitting)
      router.push({
        pathname: "/forgot-password",
        params: { email: email.trim() },
      });
  }

  async function handleGoogleLogin() {
    if (submitting) return;
    setMessage("");

    try {
      setSubmitting(true);
      await signInWithGoogle();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to sign in with Google."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const brand = (
    <ThemeView style={[styles.brand, isDesktop && styles.desktopBrand]}>
      {/* Smaller, centered Plannerly logo */}
      <Image
        source={require("../../../assets/images/plannerly_logo.png")}
        style={{
          width: isDesktop ? 88 : 76,
          height: isDesktop ? 88 : 76,
          borderRadius: 18,
          marginBottom: 10,
        }}
        resizeMode="contain"
      />

      {/* Original Plannerly wordmark — no Welcome to */}
      <Image
        source={require("../../../assets/images/plannerly_wordmark.png")}
        style={{
          width: isDesktop ? 380 : 285,
          height: isDesktop ? 95 : 72,
        }}
        resizeMode="contain"
      />

      {/* Official tagline */}
      <ThemeText
        style={{
          fontFamily: "Poppins_400Regular",
          fontSize: isDesktop ? 16 : 13,
          fontStyle: "italic",
          color: "#D6E8EE",
          textAlign: "center",
          marginTop: 2,
        }}
      >
        "Plan together, travel better."
      </ThemeText>

      {/* Original feature descriptions with exact icons */}
      {isDesktop && (
        <ThemeView style={styles.desktopFeatureList}>
          <ThemeView style={styles.featureRow}>
            <ThemeIonicons name="map-outline" size={21} color="#D6E8EE" />
            <ThemeText style={styles.featureText}>
              Plan unforgettable trips together.
            </ThemeText>
          </ThemeView>

          <ThemeView style={styles.featureRow}>
            <ThemeIonicons name="calendar-outline" size={21} color="#D6E8EE" />
            <ThemeText style={styles.featureText}>
              Keep your itineraries organized.
            </ThemeText>
          </ThemeView>

          <ThemeView style={styles.featureRow}>
            <ThemeIonicons name="wallet-outline" size={21} color="#D6E8EE" />
            <ThemeText style={styles.featureText}>
              Manage travel budgets with ease.
            </ThemeText>
          </ThemeView>
        </ThemeView>
      )}
    </ThemeView>
  );

  const loginForm = (
    <ThemeView style={[styles.card, isDesktop && styles.desktopCard]}>
      <ThemeText style={styles.heading}>Welcome back!</ThemeText>

      <ThemeText style={styles.subtitle}>
        Sign in to continue planning your adventures.
      </ThemeText>

      <ThemeText style={styles.label}>Email address</ThemeText>

      <ThemeView style={styles.inputWrapper}>
        <ThemeIonicons name="mail-outline" size={20} color="#02457A" />

        <ThemeTextInput
          style={styles.input}
          placeholder="you@example.com"
          placeholderTextColor="#7893A6"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
        />
      </ThemeView>

      <ThemeText style={styles.label}>Password</ThemeText>

      <ThemeView style={styles.inputWrapper}>
        <ThemeIonicons name="lock-closed-outline" size={20} color="#02457A" />

        <ThemeTextInput
          style={styles.input}
          placeholder="Enter your password"
          placeholderTextColor="#7893A6"
          secureTextEntry={!showPassword}
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={handleLogin}
        />

        <ThemePressable
          style={styles.passwordToggle}
          onPress={() => setShowPassword((prev) => !prev)}
          accessibilityRole="button"
          accessibilityLabel={showPassword ? "Hide password" : "Show password"}
        >
          <ThemeIonicons
            name={showPassword ? "eye-off-outline" : "eye-outline"}
            size={21}
            color="#02457A"
          />
        </ThemePressable>
      </ThemeView>

      <ThemePressable style={styles.forgotButton} onPress={handleForgotPassword}>
        <ThemeText style={styles.forgotText}>Forgot password?</ThemeText>
      </ThemePressable>

      {!!message && <ThemeText style={styles.message}>{message}</ThemeText>}

      <ThemePressable
        style={[styles.primaryButton, submitting && styles.disabledButton]}
        onPress={handleLogin}
        disabled={submitting}
      >
        {submitting ? (
          <ThemeActivityIndicator color="#FFFFFF" />
        ) : (
          <ThemeText style={styles.primaryButtonText}>Log In</ThemeText>
        )}
      </ThemePressable>

      <ThemePressable
        onPress={handleGoogleLogin}
        disabled={submitting}
        style={[styles.googleButton, submitting && styles.disabledButton]}
      >
        <ThemeIonicons name="logo-google" size={20} color="#4285F4" />

        <ThemeText style={styles.googleButtonText}>Continue with Google</ThemeText>
      </ThemePressable>

      <ThemeView style={styles.footer}>
        <ThemeText style={styles.footerText}>Don't have an account? </ThemeText>

        <Link href="/signup" asChild>
          <ThemePressable>
            <ThemeText style={styles.footerLink}>Sign Up</ThemeText>
          </ThemePressable>
        </Link>
      </ThemeView>
    </ThemeView>
  );

  return (
    <ThemeLinearGradient
      colors={["#001B48", "#02457A", "#018ABE"]}
      style={styles.background}
    >
      <ThemeKeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ThemeScrollView
          contentContainerStyle={[
            styles.scrollContent,
            isDesktop && styles.desktopScrollContent,
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {isDesktop ? (
            <ThemeView style={styles.desktopContainer}>
              <ThemeView style={styles.desktopLeft}>{brand}</ThemeView>

              <ThemeView style={styles.desktopRight}>{loginForm}</ThemeView>
            </ThemeView>
          ) : (
            <>
              {brand}
              {loginForm}
            </>
          )}
        </ThemeScrollView>
      </ThemeKeyboardAvoidingView>
    </ThemeLinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  background: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 22,
    paddingVertical: 48,
  },
  brand: {
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    marginBottom: 24,
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: "#D6E8EE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  brandName: {
    fontFamily: "Poppins_700Bold",
    fontSize: 36,
    color: "#FFFFFF",
  },
  tagline: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: "#D6E8EE",
    textAlign: "center",
  },
  card: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 28,
    padding: 26,
  },
  heading: {
    fontFamily: "Poppins_700Bold",
    fontSize: 25,
    color: "#001B48",
  },
  subtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: "#58788D",
    marginBottom: 25,
  },
  label: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: "#001B48",
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#C7DCE5",
    borderRadius: 14,
    backgroundColor: "#F5FAFC",
    paddingHorizontal: 14,
    marginBottom: 17,
    minHeight: 52,
  },
  input: {
    flex: 1,
    minWidth: 0,
    width: 0,
    flexShrink: 1,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: "#001B48",
    paddingVertical: 12,
    paddingHorizontal: 10,
    ...Platform.select({
      web: { outlineStyle: "none" as any },
      default: {},
    }),
  },
  passwordToggle: {
    width: 44,
    height: 44,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  forgotButton: {
    alignSelf: "flex-end",
    marginBottom: 19,
  },
  forgotText: {
    fontFamily: "Poppins_500Medium",
    color: "#018ABE",
    fontSize: 12,
  },
  message: {
    fontFamily: "Poppins_400Regular",
    color: "#B42318",
    fontSize: 12,
    marginBottom: 14,
  },
  primaryButton: {
    backgroundColor: "#02457A",
    borderRadius: 15,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  disabledButton: {
    opacity: 0.6,
  },
  primaryButtonText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 14,
    color: "#FFFFFF",
  },
  googleButton: {
    marginTop: 14,
    height: 52,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#C7DCE5",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  googleButtonText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
    color: "#001B48",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
    flexWrap: "wrap",
  },
  footerText: {
    fontFamily: "Poppins_400Regular",
    color: "#58788D",
    fontSize: 12,
  },
  footerLink: {
    fontFamily: "Poppins_600SemiBold",
    color: "#018ABE",
    fontSize: 12,
  },

  // DESKTOP WEB STYLES
  desktopScrollContent: {
    paddingHorizontal: 48,
    paddingVertical: 40,
  },
  desktopContainer: {
    width: "100%",
    maxWidth: 1200,
    minHeight: 620,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  desktopLeft: {
    flex: 1,
    paddingRight: 60,
    alignItems: "center",
    justifyContent: "center",
  },
  desktopRight: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  desktopBrand: {
    marginBottom: 0,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  desktopLogoCircle: {
    width: 80,
    height: 80,
    borderRadius: 26,
  },
  desktopBrandName: {
    fontSize: 58,
  },
  desktopTagline: {
    fontSize: 17,
    textAlign: "left",
  },
  desktopFeatureList: {
    marginTop: 42,
    gap: 22,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  featureText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    color: "#E5F4FA",
  },
  desktopCard: {
    maxWidth: 480,
    padding: 36,
    borderRadius: 30,
  },
});
