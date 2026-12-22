import { supabase } from "@/lib/supabase";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

WebBrowser.maybeCompleteAuthSession();

export async function signInWithGoogle() {
  if (Platform.OS === "web") {
    const redirectTo = `${window.location.origin}/auth/callback`;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
      },
    });

    if (error) throw error;
    return;
  }

  const redirectTo = AuthSession.makeRedirectUri({
    scheme: "plannerly",
    path: "auth/callback",
  });

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error) throw error;
  if (!data.url) throw new Error("Google login URL was not returned.");

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

  if (result.type !== "success") {
    if (result.type === "cancel" || result.type === "dismiss") {
      return;
    }
    throw new Error("Google authentication was not completed.");
  }

  const callbackUrl = new URL(result.url);

  const queryCode = callbackUrl.searchParams.get("code");

  const hashParams = new URLSearchParams(callbackUrl.hash.replace(/^#/, ""));

  const hashCode = hashParams.get("code");

  const code = queryCode ?? hashCode;

  console.log("Google OAuth callback:", {
    scheme: callbackUrl.protocol,
    host: callbackUrl.host,
    pathname: callbackUrl.pathname,
    hasQueryCode: Boolean(queryCode),
    hasHashCode: Boolean(hashCode),
    hasOAuthError: Boolean(
      callbackUrl.searchParams.get("error") || hashParams.get("error")
    ),
  });
  const oauthError =
    callbackUrl.searchParams.get("error_description") ||
    callbackUrl.searchParams.get("error");

  if (oauthError) throw new Error(oauthError);

  if (!code) {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session) {
      return;
    }

    throw new Error(
      "Google authentication returned without an authorization code."
    );
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(
    code
  );

  if (exchangeError) throw exchangeError;
}
