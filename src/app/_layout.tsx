import { ThemeProvider, usePlannerlyTheme } from "@/contexts/ThemeContext";
import { StatusBar } from "expo-status-bar";
import { ThemeView, ThemeActivityIndicator } from "@/components/ThemedPrimitives";
import { CurrentTripProvider } from "@/contexts/CurrentTripContext";
import { Stack } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Platform, View } from "react-native";

import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  useFonts,
} from "@expo-google-fonts/poppins";

import { AuthProvider, useAuth } from "@/contexts/AuthContext";

function AppNavigator() {
  const { session, loading } = useAuth();
  const { dark } = usePlannerlyTheme();
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const root = document.documentElement;
    const body = document.body;
    const oldRoot = root.style.overscrollBehaviorX;
    const oldBody = body.style.overscrollBehaviorX;
    root.style.overscrollBehaviorX = "none";
    body.style.overscrollBehaviorX = "none";
    return () => {
      root.style.overscrollBehaviorX = oldRoot;
      body.style.overscrollBehaviorX = oldBody;
    };
  }, []);

  if (loading) {
    return (
      <ThemeView
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#D6E8EE",
        }}
      >
        <ThemeActivityIndicator size="large" color="#02457A" />
      </ThemeView>
    );
  }

  return (
    <><StatusBar style={dark ? "light" : "dark"} /><Stack screenOptions={{ headerShown: false, gestureEnabled: false, contentStyle: { backgroundColor: dark ? "#0B1423" : "#D6E8EE" } }}>
      <Stack.Screen name="index" />

      {/* Public OAuth callback: accessible before authentication */}
      <Stack.Screen name="auth/callback" />
      <Stack.Screen name="auth/reset-password" />

      {/* Login and signup: only for signed-out users */}
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>

      {/* Trips, Calendar, Profile: only for signed-in users */}
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="trip/[id]" />
      </Stack.Protected>
    </Stack></>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <ThemeProvider><AuthProvider>
      <TripScope />
    </AuthProvider></ThemeProvider>
  );
}

function TripScope() {
  return (
    <CurrentTripProvider>
      <AppNavigator />
    </CurrentTripProvider>
  );
}
