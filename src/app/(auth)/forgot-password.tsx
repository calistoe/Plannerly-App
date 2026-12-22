import {
  RecoveryButton,
  RecoveryFrame,
  RecoveryInput,
  RecoveryText,
} from "@/components/RecoveryForm";
import { supabase } from "@/lib/supabase";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
export default function ForgotPassword() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(
    typeof params.email === "string" ? params.email : ""
  );
  const [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false);
  async function send() {
    if (lock.current) return;
    setError("");
    const value = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Please enter a valid email address.");
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(value, {
        redirectTo: "https://plannerly-eight.vercel.app/auth/reset-password",
      });
      if (error) {
        setError(
          error.status === 429
            ? "Too many requests. Please wait before trying again."
            : "Unable to send a recovery request right now. Please try again later."
        );
        return;
      }
      setSent(true);
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <RecoveryFrame title={sent ? "Check your email" : "Forgot password?"}>
      {sent ? (
        <RecoveryText>
          If an account exists, a reset link will be sent. Check your spam
          folder too.
        </RecoveryText>
      ) : (
        <>
          <RecoveryText>
            Enter the email associated with your Plannerly account.
          </RecoveryText>
          <RecoveryInput
            accessibilityLabel="Email address"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
            editable={!busy}
          />
          {!!error && <RecoveryText error>{error}</RecoveryText>}
          <RecoveryButton label="Send reset link" busy={busy} onPress={send} />
        </>
      )}
      <RecoveryText>
        Used Google? Continue with Google on the login screen. Resetting a
        Plannerly password does not change your Google password.
      </RecoveryText>
      <RecoveryButton
        secondary
        label="Back to Login"
        disabled={busy}
        onPress={() => router.replace("/login")}
      />
    </RecoveryFrame>
  );
}
