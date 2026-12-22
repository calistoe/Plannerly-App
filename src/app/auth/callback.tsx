import { ThemeView, ThemeText, ThemeActivityIndicator } from "@/components/ThemedPrimitives";
import { supabase } from "@/lib/supabase";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Text, View } from "react-native";

type CallbackStatus = "loading" | "success" | "error";

export default function AuthCallback() {
  const [status, setStatus] = useState<CallbackStatus>("loading");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function completeLogin() {
      try {
        // Native OAuth is handled by googleAuth.ts.
        // Do not exchange the same code twice.
        if (Platform.OS !== "web") {
          const {
            data: { session },
          } = await supabase.auth.getSession();

          if (session) {
            if (active) setStatus("success");
            return;
          }

          const {
            data: { subscription },
          } = supabase.auth.onAuthStateChange((_event, newSession) => {
            if (newSession && active) {
              setStatus("success");
            }
          });

          // Keep listening until googleAuth.ts completes
          // the native code exchange.
          return () => subscription.unsubscribe();
        }

        // Web OAuth callback
        const params = new URLSearchParams(window.location.search);

        const oauthError =
          params.get("error_description") || params.get("error");

        if (oauthError) {
          throw new Error(oauthError);
        }

        const code = params.get("code");

        if (!code) {
          const {
            data: { session },
          } = await supabase.auth.getSession();

          if (session) {
            if (active) setStatus("success");
            return;
          }

          throw new Error("Missing Google authorization code.");
        }

        const { error } = await supabase.auth.exchangeCodeForSession(code);

        if (error) throw error;

        if (active) setStatus("success");
      } catch (error) {
        if (!active) return;

        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Unable to complete Google login."
        );

        setStatus("error");
      }
    }

    completeLogin();

    return () => {
      active = false;
    };
  }, []);

  if (status === "success") {
    return <Redirect href="/trips" />;
  }

  return (
    <ThemeView
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 24,
        backgroundColor: "#D6E8EE",
      }}
    >
      {status === "loading" ? (
        <>
          <ThemeActivityIndicator size="large" color="#02457A" />

          <ThemeText
            style={{
              marginTop: 16,
              color: "#001B48",
              textAlign: "center",
              fontFamily: "Poppins_500Medium",
            }}
          >
            Completing Google Sign-In...
          </ThemeText>
        </>
      ) : (
        <ThemeText
          style={{
            color: "#B42318",
            textAlign: "center",
          }}
        >
          {errorMessage}
        </ThemeText>
      )}
    </ThemeView>
  );
}
