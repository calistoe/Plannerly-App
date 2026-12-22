import {
  RecoveryButton,
  RecoveryFrame,
  RecoveryInput,
  RecoveryText,
} from "@/components/RecoveryForm";
import { supabase } from "@/lib/supabase";
import { createClient } from "@supabase/supabase-js";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Platform } from "react-native";
export default function ResetPassword() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token_hash?: string; code?: string }>();
  const [token] = useState(() =>
    Platform.OS === "web"
      ? new URLSearchParams(window.location.hash.slice(1)).get("token_hash") ||
        new URLSearchParams(window.location.search).get("token_hash") ||
        ""
      : typeof params.token_hash === "string"
      ? params.token_hash
      : ""
  );
  const [code] = useState(() =>
    Platform.OS === "web"
      ? new URLSearchParams(window.location.search).get("code") || ""
      : typeof params.code === "string"
      ? params.code
      : ""
  );
  const [isolatedClient] = useState(() =>
    createClient(
      process.env.EXPO_PUBLIC_SUPABASE_URL!,
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: {
          storageKey: "plannerly-recovery-isolated",
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }
    )
  );
  const client = token ? isolatedClient : supabase;
  const [verified, setVerified] = useState(false),
    [invalid, setInvalid] = useState(!token && !code),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [show, setShow] = useState(false);
  const lock = useRef(false);
  const verifiedUser = useRef<string | null>(null);
  async function verify() {
    if (lock.current || (!token && !code)) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const { data, error } = token
        ? await client.auth.verifyOtp({ token_hash: token, type: "recovery" })
        : await supabase.auth.exchangeCodeForSession(code);
      if (error || !data.session) {
        if (error?.status === 429 || (error?.status && error.status >= 500)) {
          setError("Unable to verify right now. Please retry.");
        } else {
          setInvalid(true);
        }
        return;
      }
      if (Platform.OS === "web")
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname
        );
      verifiedUser.current = data.session.user.id;
      setVerified(true);
    } catch {
      setError("Unable to connect. Please retry.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function save() {
    if (lock.current || !verified) return;
    setError("");
    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      const { data: current } = await client.auth.getSession();
      if (
        !current.session ||
        current.session.user.id !== verifiedUser.current
      ) {
        setInvalid(true);
        setVerified(false);
        return;
      }
      const { error } = await client.auth.updateUser({ password });
      if (error) {
        setError(error.message);
        return;
      }
      setPassword("");
      setConfirm("");
      setDone(true);
      const { error: logoutError } = await client.auth.signOut({
        scope: "global",
      });
      if (logoutError) {
        await client.auth.signOut({ scope: "local" });
      }
      if (token) await supabase.auth.signOut({ scope: "local" });
    } catch {
      setError("Unable to complete the request. Please try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function back() {
    if (Platform.OS === "web") {
      window.location.replace("/login");
    } else {
      router.replace("/login");
    }
  }
  return (
    <RecoveryFrame
      title={
        done
          ? "Password updated"
          : invalid
          ? "Invalid recovery link"
          : verified
          ? "Create new password"
          : "Verify recovery link"
      }
    >
      {done ? (
        <>
          <RecoveryText>
            Your Plannerly password has been updated. Log in with your existing
            email and new password. You do not need to sign up again.
          </RecoveryText>
          <RecoveryButton
            label="Back to Login"
            disabled={busy}
            onPress={back}
          />
        </>
      ) : invalid ? (
        <>
          <RecoveryText>
            This link is missing, expired, already used, or opened in a
            different browser. Request a new reset from Login and open it in the
            same browser.
          </RecoveryText>
          <RecoveryButton label="Back to Login" onPress={back} />
        </>
      ) : verified ? (
        <>
          <RecoveryText>
            Use at least 8 characters. Choose a password different from your old
            one.
          </RecoveryText>
          <RecoveryInput
            accessibilityLabel="New password"
            placeholder="New password"
            secureTextEntry={!show}
            autoComplete="new-password"
            value={password}
            onChangeText={setPassword}
            editable={!busy}
          />
          <RecoveryInput
            accessibilityLabel="Confirm password"
            placeholder="Confirm password"
            secureTextEntry={!show}
            autoComplete="new-password"
            value={confirm}
            onChangeText={setConfirm}
            editable={!busy}
          />
          <RecoveryButton
            secondary
            label={show ? "Hide passwords" : "Show passwords"}
            onPress={() => setShow(!show)}
            disabled={busy}
          />
          <RecoveryButton label="Reset password" busy={busy} onPress={save} />
        </>
      ) : (
        <>
          <RecoveryText>
            Confirm that you want to use this secure recovery link to reset your
            Plannerly password.
          </RecoveryText>
          <RecoveryButton label="Continue" busy={busy} onPress={verify} />
        </>
      )}
      {!!error && !done && <RecoveryText error>{error}</RecoveryText>}
    </RecoveryFrame>
  );
}
