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
  useWindowDimensions,
  View,
} from "react-native";

import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Link } from "expo-router";

export default function SignUpScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 1024;

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSignUp() {
    if (submitting) return;

    setMessage("");

    const name = fullName.trim();
    const handle = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    if (!name || !handle || !normalizedEmail || !password) {
      setMessage("Please complete all required fields.");
      return;
    }

    if (!/^[a-z0-9_]{3,20}$/.test(handle)) {
      setMessage(
        "Username must contain 3–20 lowercase letters, numbers, or underscores."
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setMessage("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setMessage("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    try {
      setSubmitting(true);

      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            full_name: name,
            username: handle,
          },
        },
      });

      if (error) {
        if (
          error.message.toLowerCase().includes("database") ||
          error.message.toLowerCase().includes("duplicate")
        ) {
          setMessage(
            "Registration could not be completed. The username may already be taken. Please try another username."
          );
        } else {
          setMessage(error.message);
        }
        return;
      }

      if (data.session) {
        // AuthProvider detects the session and opens Trips.
        return;
      }

      setMessage(
        "Registration submitted. Check your email if confirmation is required, then log in."
      );
    } catch {
      setMessage("Unable to create your account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const brand = (
    <ThemeView style={styles.brand}>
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

      <Image
        source={require("../../../assets/images/plannerly_wordmark.png")}
        style={{
          width: isDesktop ? 380 : 285,
          height: isDesktop ? 95 : 72,
        }}
        resizeMode="contain"
      />

      <ThemeText style={[styles.tagline, { fontSize: isDesktop ? 16 : 13 }]}>
        "Plan together, travel better."
      </ThemeText>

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

  const form = (
    <ThemeView style={styles.card}>
      <ThemeText style={styles.heading}>Create an account</ThemeText>

      <ThemeText style={styles.subtitle}>
        Your next unforgettable trip starts here.
      </ThemeText>

      <ThemeText style={styles.label}>Full name</ThemeText>
      <ThemeView style={styles.inputWrapper}>
        <ThemeIonicons name="person-outline" size={19} color="#02457A" />
        <ThemeTextInput
          style={styles.input}
          placeholder="Your full name"
          placeholderTextColor="#7893A6"
          autoComplete="name"
          value={fullName}
          onChangeText={setFullName}
        />
      </ThemeView>

      <ThemeText style={styles.label}>Username</ThemeText>
      <ThemeView style={styles.inputWrapper}>
        <ThemeIonicons name="at-outline" size={19} color="#02457A" />
        <ThemeTextInput
          style={styles.input}
          placeholder="your_username"
          placeholderTextColor="#7893A6"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={20}
          value={username}
          onChangeText={setUsername}
        />
      </ThemeView>

      <ThemeText style={styles.helper}>
        3–20 characters. Letters, numbers and underscores only.
      </ThemeText>

      <ThemeText style={styles.label}>Email address</ThemeText>
      <ThemeView style={styles.inputWrapper}>
        <ThemeIonicons name="mail-outline" size={19} color="#02457A" />
        <ThemeTextInput
          style={styles.input}
          placeholder="you@example.com"
          placeholderTextColor="#7893A6"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
        />
      </ThemeView>

      <ThemeText style={styles.label}>Password</ThemeText>
      <ThemeView style={styles.inputWrapper}>
        <ThemeIonicons name="lock-closed-outline" size={19} color="#02457A" />
        <ThemeTextInput
          style={styles.input}
          placeholder="At least 8 characters"
          placeholderTextColor="#7893A6"
          secureTextEntry={!showPassword}
          autoComplete="new-password"
          value={password}
          onChangeText={setPassword}
        />
        <ThemePressable
          onPress={() => setShowPassword(!showPassword)}
          accessibilityLabel={showPassword ? "Hide password" : "Show password"}
        >
          <ThemeIonicons
            name={showPassword ? "eye-off-outline" : "eye-outline"}
            size={20}
            color="#02457A"
          />
        </ThemePressable>
      </ThemeView>

      <ThemeText style={styles.label}>Confirm password</ThemeText>
      <ThemeView style={styles.inputWrapper}>
        <ThemeIonicons name="shield-checkmark-outline" size={19} color="#02457A" />
        <ThemeTextInput
          style={styles.input}
          placeholder="Repeat your password"
          placeholderTextColor="#7893A6"
          secureTextEntry={!showPassword}
          autoComplete="new-password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
        />
      </ThemeView>

      {!!message && (
        <ThemeText
          style={[
            styles.message,
            message.startsWith("Registration submitted") &&
              styles.successMessage,
          ]}
        >
          {message}
        </ThemeText>
      )}

      <ThemePressable
        style={[styles.primaryButton, submitting && styles.disabledButton]}
        onPress={handleSignUp}
        disabled={submitting}
      >
        {submitting ? (
          <ThemeActivityIndicator color="#FFFFFF" />
        ) : (
          <ThemeText style={styles.primaryButtonText}>Create Account</ThemeText>
        )}
      </ThemePressable>

      <ThemeView style={styles.footer}>
        <ThemeText style={styles.footerText}>Already have an account? </ThemeText>
        <Link href="/login" asChild>
          <ThemePressable>
            <ThemeText style={styles.footerLink}>Log In</ThemeText>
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
              <ThemeView style={styles.desktopBrandColumn}>{brand}</ThemeView>
              <ThemeView style={styles.desktopFormColumn}>{form}</ThemeView>
            </ThemeView>
          ) : (
            <ThemeView style={styles.mobileContainer}>
              {brand}
              {form}
            </ThemeView>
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
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 40,
  },
  desktopScrollContent: {
    paddingHorizontal: 40,
    paddingVertical: 50,
  },
  desktopContainer: {
    width: "100%",
    maxWidth: 1200,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 60,
  },
  desktopBrandColumn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  desktopFormColumn: {
    width: 460,
  },
  mobileContainer: {
    width: "100%",
    maxWidth: 460,
    alignItems: "center",
  },
  brand: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  tagline: {
    fontFamily: "Poppins_400Regular",
    fontStyle: "italic",
    color: "#D6E8EE",
    textAlign: "center",
    marginTop: 2,
  },
  desktopFeatureList: {
    marginTop: 42,
    gap: 22,
    alignSelf: "center",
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
  card: {
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.97)",
    borderRadius: 28,
    padding: 25,
  },
  heading: {
    fontFamily: "Poppins_700Bold",
    fontSize: 23,
    color: "#001B48",
  },
  subtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: "#58788D",
    marginBottom: 21,
  },
  label: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: "#001B48",
    marginBottom: 7,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#C7DCE5",
    backgroundColor: "#F5FAFC",
    borderRadius: 13,
    paddingHorizontal: 13,
    marginBottom: 14,
    minHeight: 49,
  },
  input: {
    flex: 1,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: "#001B48",
    paddingHorizontal: 10,
    paddingVertical: 10,
    minWidth: 0,
  },
  helper: {
    fontFamily: "Poppins_400Regular",
    fontSize: 10,
    color: "#58788D",
    marginTop: -9,
    marginBottom: 15,
  },
  message: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: "#B42318",
    marginBottom: 15,
  },
  successMessage: {
    color: "#18794E",
  },
  primaryButton: {
    backgroundColor: "#02457A",
    height: 52,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 5,
  },
  disabledButton: {
    opacity: 0.6,
  },
  primaryButtonText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 14,
    color: "#FFFFFF",
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: 21,
  },
  footerText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: "#58788D",
  },
  footerLink: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: "#018ABE",
  },
});
