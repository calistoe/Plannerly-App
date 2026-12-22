import { ThemeView, ThemeText, ThemePressable, ThemeScrollView, ThemeTextInput, ThemeKeyboardAvoidingView, ThemeActivityIndicator, ThemeIonicons } from "@/components/ThemedPrimitives";
import { Screen, Title } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import Slider from "@react-native-community/slider";
import { createClient } from "@supabase/supabase-js";
import { decode } from "base64-arraybuffer";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const NAVY = "#001B48",
  BLUE = "#02457A",
  MUTED = "#58788D",
  SKY = "#018ABE";
type Profile = {
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
};
type Trip = {
  id: string;
  name: string;
  destination: string | null;
  start_date: string | null;
  end_date: string | null;
  cover_url: string | null;
  header_color: string;
  role: string;
};
type Icon = keyof typeof Ionicons.glyphMap;
function message(e: unknown) {
  return (e as { message?: string })?.message || "Please try again.";
}
function date(v: string | null) {
  return v
    ? new Date(v + "T12:00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Not set";
}
function Action({
  label,
  icon,
  onPress,
  disabled = false,
  tint = "#E5F2FC",
  color = BLUE,
  compact = false,
}: {
  label: string;
  icon: Icon;
  onPress: () => void;
  disabled?: boolean;
  tint?: string;
  color?: string;
  compact?: boolean;
}) {
  return (
    <ThemePressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        s.action,
        compact && s.compactAction,
        { backgroundColor: tint },
        disabled && { opacity: 0.5 },
      ]}
    >
      <ThemeIonicons name={icon} size={compact ? 14 : 19} color={color} />
      <ThemeText style={[s.actionText, { color }]}>{label}</ThemeText>
    </ThemePressable>
  );
}
export default function ProfileTab() {
  const { user } = useAuth();
  const uid = user?.id;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<Profile | null>(null),
    [trips, setTrips] = useState<Trip[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [tab, setTab] = useState<"archive" | "settings">("archive");
  const [edit, setEdit] = useState(false),
    [name, setName] = useState(""),
    [username, setUsername] = useState(""),
    [formError, setFormError] = useState("");
  const [deleting, setDeleting] = useState<Trip | null>(null);
  const [busy, setBusy] = useState(false),
    [avatarMenu, setAvatarMenu] = useState(false),
    [logout, setLogout] = useState(false),
    [restore, setRestore] = useState<Trip | null>(null);
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(
    null
  );
  const [security, setSecurity] = useState<
    "email" | "password" | "methods" | "about" | null
  >(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [securityError, setSecurityError] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const providers = Array.from(
    new Set([
      ...(user?.identities ?? []).map((i) => i.provider),
      ...(Array.isArray(user?.app_metadata?.providers)
        ? user.app_metadata.providers.filter(
            (p: unknown): p is string => typeof p === "string"
          )
        : []),
      ...(typeof user?.app_metadata?.provider === "string"
        ? [user.app_metadata.provider]
        : []),
    ])
  );
  const hasEmail = providers.includes("email");
  const hasGoogle = providers.includes("google");
  function openSecurity(kind: typeof security) {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setNewEmail("");
    setSecurityError("");
    setShowPasswords(false);
    setSecurity(kind);
  }
  async function saveSecurity() {
    if (
      !uid ||
      !user?.email ||
      !hasEmail ||
      (security !== "email" && security !== "password")
    )
      return;
    setSecurityError("");
    const email = newEmail.trim().toLowerCase();
    if (!currentPassword) {
      setSecurityError("Enter your current Plannerly password.");
      return;
    }
    if (security === "password") {
      if (newPassword.length < 8) {
        setSecurityError("Use at least 8 characters.");
        return;
      }
      if (newPassword === currentPassword) {
        setSecurityError("Choose a different password.");
        return;
      }
      if (newPassword !== confirmPassword) {
        setSecurityError("Passwords do not match.");
        return;
      }
    } else {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setSecurityError("Enter a valid email address.");
        return;
      }
      if (email === user.email.toLowerCase()) {
        setSecurityError("Enter a different email address.");
        return;
      }
    }
    if (!begin()) return;
    try {
      const verifier = createClient(
        process.env.EXPO_PUBLIC_SUPABASE_URL!,
        process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
        {
          auth: {
            storageKey: "plannerly-settings-verification",
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          },
        }
      );
      const checked = await verifier.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (checked.error || checked.data.user?.id !== uid) {
        if (checked.data.session)
          await verifier.auth.signOut({ scope: "local" });
        setSecurityError(
          "Unable to verify your current password. Check it and try again."
        );
        return;
      }
      await verifier.auth.signOut({ scope: "local" });
      const active = await supabase.auth.getUser();
      if (active.error || active.data.user?.id !== uid)
        throw new Error("Your session changed. Sign in again.");
      const result =
        security === "password"
          ? await supabase.auth.updateUser({ password: newPassword })
          : await supabase.auth.updateUser(
              { email },
              {
                emailRedirectTo:
                  "https://plannerly-eight.vercel.app/auth/callback",
              }
            );
      if (result.error) throw result.error;
      const changedPassword = security === "password";
      openSecurity(null);
      setNotice({
        title: changedPassword ? "Password updated" : "Check your email",
        body: changedPassword
          ? "Your Plannerly password has changed. Use the new password next time you sign in."
          : "Follow the confirmation instructions sent to your email addresses. Your registered email changes only after the required confirmations.",
      });
    } catch (e) {
      setSecurityError(message(e));
    } finally {
      end();
    }
  }
  const lock = useRef(false);
  const generation = useRef(0);
  const load = useCallback(async () => {
    const g = ++generation.current;
    if (!uid) {
      setProfile(null);
      setTrips([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const p = await supabase
        .from("profiles")
        .select("full_name,username,avatar_url")
        .eq("id", uid)
        .maybeSingle();
      if (p.error) throw p.error;
      const m = await supabase
        .from("trip_members")
        .select("trip_id,role")
        .eq("user_id", uid)
        .eq("status", "confirmed");
      if (m.error) throw m.error;
      const roles = new Map((m.data ?? []).map((x) => [x.trip_id, x.role]));
      let rows: Trip[] = [];
      if (roles.size) {
        const t = await supabase
          .from("trips")
          .select(
            "id,name,destination,start_date,end_date,cover_url,header_color"
          )
          .in("id", Array.from(roles.keys()))
          .eq("status", "done")
          .order("done_at", { ascending: false });
        if (t.error) throw t.error;
        rows = (t.data ?? []).map((x) => ({
          ...x,
          role: roles.get(x.id) ?? "",
        }));
      }
      if (g === generation.current) {
        setProfile(p.data);
        setTrips(rows);
      }
    } catch (e) {
      if (g === generation.current) setError(message(e));
    } finally {
      if (g === generation.current) setLoading(false);
    }
  }, [uid]);
  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        generation.current++;
      };
    }, [load])
  );
  const display =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "Plannerly Traveler";
  const initials = String(display)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase())
    .join("");
  const destinations = new Set(
    trips
      .map((t) => t.destination?.trim().toLowerCase().replace(/\s+/g, " "))
      .filter(Boolean)
  ).size;
  function begin() {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    return true;
  }
  function end() {
    lock.current = false;
    setBusy(false);
  }
  function openEdit() {
    setName(profile?.full_name || display);
    setUsername(profile?.username || "");
    setFormError("");
    setEdit(true);
  }
  async function save() {
    if (!uid) return;
    const n = name.trim(),
      u = username.trim().toLowerCase();
    if (!n || n.length > 100) {
      setFormError("Enter a full name of 1–100 characters.");
      return;
    }
    if (u && !/^[a-z0-9_]{3,30}$/.test(u)) {
      setFormError(
        "Use 3–30 letters, numbers or underscores for your username."
      );
      return;
    }
    if (!begin()) return;
    try {
      const r = await supabase
        .from("profiles")
        .update({ full_name: n, username: u || null })
        .eq("id", uid)
        .select("full_name,username,avatar_url")
        .single();
      if (r.error) throw r.error;
      setProfile(r.data);
      setEdit(false);
    } catch (e) {
      setFormError(
        (e as { code?: string })?.code === "23505"
          ? message(e).includes("profiles_full_name_unique")
            ? "That full name is already taken."
            : "That username is already taken."
          : message(e)
      );
    } finally {
      end();
    }
  }
  const [crop, setCrop] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [zoom, setZoom] = useState(1),
    [offset, setOffset] = useState({ x: 0, y: 0 });
  const cropSize = 220;
  const scale = crop
    ? (cropSize / Math.min(crop.width, crop.height)) * zoom
    : 1;
  const clamp = (x: number, y: number, z = zoom) => {
    if (!crop) return { x: 0, y: 0 };
    const k = (cropSize / Math.min(crop.width, crop.height)) * z;
    const mx = Math.max(0, (crop.width * k - cropSize) / 2),
      my = Math.max(0, (crop.height * k - cropSize) / 2);
    return {
      x: Math.max(-mx, Math.min(mx, x)),
      y: Math.max(-my, Math.min(my, y)),
    };
  };
  const dragStart = useRef({ x: 0, y: 0 });
  const latest = useRef({ offset, clamp });
  latest.current = { offset, clamp };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          dragStart.current = latest.current.offset;
        },
        onPanResponderMove: (_, g) =>
          setOffset(
            latest.current.clamp(
              dragStart.current.x + g.dx,
              dragStart.current.y + g.dy
            )
          ),
        onPanResponderTerminationRequest: () => false,
      }),
    []
  );
  const webStart = useRef<{
    x: number;
    y: number;
    ox: number;
    oy: number;
  } | null>(null);
  const webHandlers =
    Platform.OS === "web"
      ? {
          onPointerDown: (e: any) => {
            e.preventDefault?.();
            const n = e.nativeEvent;
            webStart.current = {
              x: n.clientX,
              y: n.clientY,
              ox: offset.x,
              oy: offset.y,
            };
            e.currentTarget?.setPointerCapture?.(n.pointerId);
          },
          onPointerMove: (e: any) => {
            const d = webStart.current;
            if (d) {
              const n = e.nativeEvent;
              setOffset(clamp(d.ox + n.clientX - d.x, d.oy + n.clientY - d.y));
            }
          },
          onPointerUp: () => {
            webStart.current = null;
          },
          onPointerCancel: () => {
            webStart.current = null;
          },
        }
      : pan.panHandlers;
  function changeZoom(delta: number) {
    const z = Math.max(1, Math.min(3, zoom + delta));
    setZoom(z);
    setOffset(clamp(offset.x, offset.y, z));
  }
  async function choosePhoto() {
    if (!uid || !begin()) return;
    setAvatarMenu(false);
    try {
      if (Platform.OS !== "web") {
        const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!p.granted)
          throw new Error("Allow photo access to choose a profile picture.");
      }
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 1,
      });
      if (!r.canceled) {
        const a = r.assets[0];
        if (!a.width || !a.height)
          throw new Error("Unable to read image dimensions.");
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        setCrop(a);
      }
    } catch (e) {
      setNotice({ title: "Unable to choose picture", body: message(e) });
    } finally {
      end();
    }
  }
  async function avatar(remove = false) {
    if (!uid || (!remove && !crop) || !begin()) return;
    setAvatarMenu(false);
    let path: string | null = null;
    let committed = false;
    try {
      let url: string | null = null;
      if (!remove && crop) {
        const side = Math.max(
          1,
          Math.min(crop.width, crop.height, Math.floor(cropSize / scale))
        );
        const originX = Math.max(
          0,
          Math.min(
            crop.width - side,
            Math.round((crop.width - side) / 2 - offset.x / scale)
          )
        );
        const originY = Math.max(
          0,
          Math.min(
            crop.height - side,
            Math.round((crop.height - side) / 2 - offset.y / scale)
          )
        );
        const result = await ImageManipulator.manipulateAsync(
          crop.uri,
          [
            { crop: { originX, originY, width: side, height: side } },
            { resize: { width: 512, height: 512 } },
          ],
          {
            compress: 0.85,
            format: ImageManipulator.SaveFormat.JPEG,
            base64: true,
          }
        );
        if (!result.base64) throw new Error("Unable to process picture.");
        const bytes = decode(result.base64);
        path = `${uid}/avatar-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.jpg`;
        const upload = await supabase.storage
          .from("avatars")
          .upload(path, bytes, { contentType: "image/jpeg", upsert: false });
        if (upload.error) {
          path = null;
          throw upload.error;
        }
        url = supabase.storage.from("avatars").getPublicUrl(path)
          .data.publicUrl;
      }
      const old = profile?.avatar_url;
      const result = await supabase
        .from("profiles")
        .update({ avatar_url: url })
        .eq("id", uid)
        .select("full_name,username,avatar_url")
        .single();
      if (result.error) throw result.error;
      committed = true;
      setProfile(result.data);
      setCrop(null);
      if (old && old !== url) {
        const prefix = supabase.storage.from("avatars").getPublicUrl(`${uid}/`)
          .data.publicUrl;
        if (old.startsWith(prefix)) {
          const oldPath = old.slice(old.indexOf("/avatars/") + 9).split("?")[0];
          if (oldPath.startsWith(uid + "/"))
            await supabase.storage.from("avatars").remove([oldPath]);
        }
      }
      setNotice({
        title: "Profile picture updated",
        body: remove
          ? "Your profile picture was removed."
          : "Your new picture has been saved.",
      });
    } catch (e) {
      setCrop(null);
      if (path && !committed)
        await supabase.storage.from("avatars").remove([path]);
      setNotice({ title: "Unable to update picture", body: message(e) });
    } finally {
      end();
    }
  }
  async function deleteTrip() {
    if (!deleting || !begin()) return;
    try {
      const r = await supabase.rpc("delete_archived_trip", {
        p_trip_id: deleting.id,
      });
      if (r.error) throw r.error;
      setTrips((old) => old.filter((t) => t.id !== deleting.id));
      setDeleting(null);
      setNotice({
        title: "Trip deleted",
        body: "The archived trip and its related database records have been removed.",
      });
    } catch (e) {
      setDeleting(null);
      setNotice({ title: "Delete failed", body: message(e) });
    } finally {
      end();
    }
  }
  async function restoreTrip() {
    if (!restore || !begin()) return;
    try {
      const r = await supabase.rpc("set_trip_status", {
        t: restore.id,
        new_status: "active",
      });
      if (r.error) throw r.error;
      setTrips((old) => old.filter((t) => t.id !== restore.id));
      setRestore(null);
      setNotice({
        title: "Trip restored",
        body: "This trip is now active for all its members.",
      });
    } catch (e) {
      setRestore(null);
      setNotice({ title: "Restore failed", body: message(e) });
    } finally {
      end();
    }
  }
  async function signOut() {
    if (!begin()) return;
    try {
      const r = await supabase.auth.signOut();
      if (r.error) throw r.error;
      setLogout(false);
    } catch (e) {
      setLogout(false);
      setNotice({ title: "Logout failed", body: message(e) });
    } finally {
      end();
    }
  }
  const dialog = (
    visible: boolean,
    title: string,
    body: React.ReactNode,
    close: () => void
  ) => (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) close();
      }}
    >
      <ThemeKeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={s.backdrop}
      >
        <ThemeView style={s.dialog}>
          <ThemeScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 14, padding: 22 }}
          >
            <ThemeView style={s.row}>
              <ThemeText style={[s.heading, { flex: 1 }]}>{title}</ThemeText>
              <ThemePressable
                disabled={busy}
                onPress={close}
                accessibilityLabel="Close dialog"
              >
                <ThemeIonicons name="close" size={24} color={NAVY} />
              </ThemePressable>
            </ThemeView>
            {body}
          </ThemeScrollView>
        </ThemeView>
      </ThemeKeyboardAvoidingView>
    </Modal>
  );
  return (
    <Screen>
      <ThemeView
        style={{
          height: Platform.OS === "ios" ? Math.max(insets.top + 14 - 24, 0) : 0,
        }}
      />
      <Title light>Profile</Title>
      <ThemeScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <ThemeText style={[s.muted, { color: "#FFFFFF" }]}>
          Your adventures, your memories.
        </ThemeText>
        <ThemeView style={[s.card, s.profileCard]}>
          <ThemeView style={{ alignItems: "center", gap: 4 }}>
            <ThemePressable
              disabled={busy || loading || !!error}
              onPress={() => setAvatarMenu(true)}
              accessibilityLabel="Change profile picture"
              style={s.avatarWrap}
            >
              {profile?.avatar_url ? (
                <Image source={{ uri: profile.avatar_url }} style={s.avatar} />
              ) : (
                <ThemeView
                  style={[
                    s.avatar,
                    { alignItems: "center", justifyContent: "center" },
                  ]}
                >
                  <ThemeText style={s.initials}>{initials}</ThemeText>
                </ThemeView>
              )}
              <ThemeView style={s.camera}>
                <ThemeIonicons name="camera" color="white" size={18} />
              </ThemeView>
            </ThemePressable>
            <ThemeText style={s.name}>{display}</ThemeText>
            <ThemeText style={s.muted}>
              {profile?.username ? "@" + profile.username : "No username yet"}
            </ThemeText>
            <Action
              label="Edit Profile"
              compact
              icon="create-outline"
              disabled={busy || loading || !!error}
              onPress={openEdit}
            />
          </ThemeView>
          <ThemeView style={s.travelSummary}>
            <ThemeView style={[s.stat, { backgroundColor: "#B9D9F4" }]}>
              <ThemeView style={s.statTop}>
                <ThemeIonicons name="airplane-outline" size={19} color="#02457A" />
                <ThemeText style={[s.count, { color: "#02457A" }]}>
                  {loading || error ? "—" : trips.length}
                </ThemeText>
              </ThemeView>
              <ThemeText style={[s.statLabel, { color: "#02457A" }]}>
                Completed Trips
              </ThemeText>
            </ThemeView>
            <ThemeView style={[s.stat, { backgroundColor: "#BCE8D8" }]}>
              <ThemeView style={s.statTop}>
                <ThemeIonicons name="location-outline" size={19} color="#087F70" />
                <ThemeText style={[s.count, { color: "#087F70" }]}>
                  {loading || error ? "—" : destinations}
                </ThemeText>
              </ThemeView>
              <ThemeText style={[s.statLabel, { color: "#087F70" }]}>
                Unique Destinations
              </ThemeText>
            </ThemeView>
          </ThemeView>
        </ThemeView>
        <ThemeView style={s.tabs}>
          {(["archive", "settings"] as const).map((x) => (
            <ThemePressable
              key={x}
              onPress={() => setTab(x)}
              style={[s.tab, tab === x && { backgroundColor: BLUE }]}
            >
              <ThemeText
                style={[s.actionText, { color: tab === x ? "white" : BLUE }]}
              >
                {x === "archive" ? "Trip Archive" : "Settings"}
              </ThemeText>
            </ThemePressable>
          ))}
        </ThemeView>
        {loading ? (
          <ThemeActivityIndicator color={SKY} />
        ) : error ? (
          <ThemeView style={s.card}>
            <ThemeText style={s.error}>{error}</ThemeText>
            <Action
              label="Try again"
              icon="refresh"
              onPress={() => void load()}
            />
          </ThemeView>
        ) : null}
        {tab === "archive" ? (
          <>
            <ThemeView style={s.row}>
              <ThemeView style={[s.tile, { backgroundColor: "#EEE8FA" }]}>
                <ThemeIonicons name="archive-outline" size={24} color="#7354B5" />
              </ThemeView>
              <ThemeView style={{ flex: 1 }}>
                <ThemeText style={[s.heading, { color: "white" }]}>
                  Travel Memories
                </ThemeText>
                <ThemeText style={[s.muted, { color: "white" }]}>
                  Revisit your completed adventures.
                </ThemeText>
              </ThemeView>
              <ThemePressable
                accessibilityLabel="Refresh archive"
                onPress={() => void load()}
              >
                <ThemeIonicons name="refresh" size={23} color="white" />
              </ThemePressable>
            </ThemeView>
            {!loading && !error && trips.length === 0 ? (
              <ThemeView style={s.card}>
                <ThemeIonicons name="airplane-outline" size={32} color={SKY} />
                <ThemeText style={s.heading}>No completed trips yet</ThemeText>
                <ThemeText style={s.muted}>
                  Trips marked as done will appear here.
                </ThemeText>
              </ThemeView>
            ) : (
              !error &&
              trips.map((t, i) => (
                <ThemeView
                  key={t.id}
                  style={[
                    s.card,
                    {
                      padding: 0,
                      overflow: "hidden",
                      backgroundColor: [
                        "#DCEAF6",
                        "#D9EDE6",
                        "#E9E0F7",
                        "#F7E8CE",
                      ][i % 4],
                    },
                  ]}
                >
                  {t.cover_url ? (
                    <Image source={{ uri: t.cover_url }} style={s.cover} />
                  ) : null}
                  <ThemeView style={{ padding: 16, gap: 9 }}>
                    <ThemeView
                      style={{
                        backgroundColor:
                          t.header_color === "blue" && !t.cover_url
                            ? BLUE
                            : "transparent",
                        borderRadius: 12,
                        padding:
                          t.header_color === "blue" && !t.cover_url ? 12 : 0,
                        gap: 5,
                      }}
                    >
                      <ThemeText
                        style={{
                          color:
                            t.header_color === "blue" && !t.cover_url
                              ? "#BCE8D8"
                              : "#168875",
                          fontFamily: "Poppins_600SemiBold",
                          fontSize: 12,
                        }}
                      >
                        ✓ Completed
                      </ThemeText>
                      <ThemeText
                        style={[
                          s.heading,
                          t.header_color === "blue" &&
                            !t.cover_url && { color: "white" },
                        ]}
                      >
                        {t.name}
                      </ThemeText>
                      <ThemeText
                        style={[
                          s.muted,
                          t.header_color === "blue" &&
                            !t.cover_url && { color: "#D6E8EE" },
                        ]}
                      >
                        {t.destination || "Destination not set"}
                      </ThemeText>
                    </ThemeView>
                    <ThemeText style={s.muted}>
                      {date(t.start_date)} – {date(t.end_date)}
                    </ThemeText>
                    <ThemeView
                      style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                    >
                      <ThemeView style={{ flexGrow: 1 }}>
                        <Action
                          label="View"
                          icon="eye-outline"
                          onPress={() =>
                            router.push({
                              pathname: "/trip/[id]",
                              params: { id: t.id },
                            })
                          }
                        />
                      </ThemeView>
                      {(t.role === "admin" || t.role === "editor") && (
                        <>
                          <ThemeView style={{ flexGrow: 1 }}>
                            <Action
                              label="Restore"
                              icon="arrow-undo-outline"
                              tint="#DDD0F4"
                              color="#65449F"
                              disabled={busy}
                              onPress={() => setRestore(t)}
                            />
                          </ThemeView>
                          <ThemeView style={{ flexGrow: 1 }}>
                            <Action
                              label="Delete"
                              icon="trash-outline"
                              tint="#F6D4D9"
                              color="#B42318"
                              disabled={busy}
                              onPress={() => setDeleting(t)}
                            />
                          </ThemeView>
                        </>
                      )}
                    </ThemeView>
                  </ThemeView>
                </ThemeView>
              ))
            )}
          </>
        ) : (
          <ThemeView style={s.card}>
            <ThemeText style={s.heading}>Account Settings</ThemeText>
            <ThemeText style={s.muted}>Registered email</ThemeText>
            <ThemeText selectable style={s.actionText}>
              {user?.email || "No email available"}
            </ThemeText>
            <Action
              label="Personal Information"
              icon="person-outline"
              disabled={busy || loading || !!error}
              onPress={openEdit}
            />
            <Action
              label="Profile Picture"
              icon="camera-outline"
              disabled={busy || loading || !!error}
              tint="#EEE8FA"
              color="#7354B5"
              onPress={() => setAvatarMenu(true)}
            />
            <ThemeText style={s.heading}>Account &amp; Security</ThemeText>
            <Action
              label="Change Email"
              icon="mail-outline"
              disabled={busy}
              onPress={() => openSecurity("email")}
            />
            <Action
              label="Change Password"
              icon="lock-closed-outline"
              disabled={busy}
              onPress={() => openSecurity("password")}
            />
            <Action
              label="Account Security"
              icon="shield-checkmark-outline"
              disabled={busy}
              onPress={() => openSecurity("methods")}
            />
            <Action
              label="About Plannerly"
              icon="information-circle-outline"
              disabled={busy}
              onPress={() => openSecurity("about")}
            />
            <Action
              label="Log Out"
              icon="log-out-outline"
              tint="#FDEBEC"
              color="#B42318"
              disabled={busy}
              onPress={() => setLogout(true)}
            />
          </ThemeView>
        )}
      </ThemeScrollView>
      {dialog(
        !!security,
        security === "email"
          ? "Change Email"
          : security === "password"
          ? "Change Password"
          : security === "methods"
          ? "Account Security"
          : "About Plannerly",
        <>
          {security === "about" ? (
            <>
              <ThemeText style={s.heading}>Plannerly v1.0.0</ThemeText>
              <ThemeText style={s.muted}>Plan together, travel better.</ThemeText>
            </>
          ) : security === "methods" ? (
            <>
              <ThemeText style={s.actionText}>
                {user?.email || "No email available"}
              </ThemeText>
              <ThemeText style={s.muted}>
                Linked sign-in methods:{" "}
                {providers
                  .map((p) =>
                    p === "email"
                      ? "Email and password"
                      : p === "google"
                      ? "Google"
                      : p
                  )
                  .join(", ") || "Unavailable"}
              </ThemeText>
              {hasGoogle && (
                <ThemeText style={s.muted}>
                  Manage your Google password through your Google Account.
                  Plannerly password changes do not change it.
                </ThemeText>
              )}
            </>
          ) : !hasEmail ? (
            <>
              <ThemeText style={s.muted}>
                {hasGoogle
                  ? "This account uses Google Sign-In. Manage your Google credentials through your Google Account. Changing your Google email does not automatically change your Plannerly account email."
                  : "Email and password sign-in is not available for this account."}
              </ThemeText>
            </>
          ) : (
            <>
              <ThemeText style={s.muted}>
                {security === "email"
                  ? "Enter an email address you can access. Confirmation is required before the change takes effect."
                  : "Choose a new Plannerly password with at least 8 characters."}
              </ThemeText>
              <ThemeTextInput
                style={s.input}
                accessibilityLabel="Current password"
                placeholder="Current password"
                secureTextEntry={!showPasswords}
                autoCapitalize="none"
                autoCorrect={false}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                editable={!busy}
              />
              {security === "email" ? (
                <ThemeTextInput
                  style={s.input}
                  accessibilityLabel="New email"
                  placeholder="New email address"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={newEmail}
                  onChangeText={setNewEmail}
                  editable={!busy}
                />
              ) : (
                <>
                  <ThemeTextInput
                    style={s.input}
                    accessibilityLabel="New password"
                    placeholder="New password"
                    secureTextEntry={!showPasswords}
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    editable={!busy}
                  />
                  <ThemeTextInput
                    style={s.input}
                    accessibilityLabel="Confirm password"
                    placeholder="Confirm password"
                    secureTextEntry={!showPasswords}
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    editable={!busy}
                  />
                </>
              )}
              <Action
                label={showPasswords ? "Hide passwords" : "Show passwords"}
                icon={showPasswords ? "eye-off-outline" : "eye-outline"}
                disabled={busy}
                onPress={() => setShowPasswords((v) => !v)}
              />
              {!!securityError && <ThemeText style={s.error}>{securityError}</ThemeText>}
              <Action
                label={
                  busy
                    ? "Saving…"
                    : security === "email"
                    ? "Send confirmation"
                    : "Update password"
                }
                icon="checkmark"
                tint={BLUE}
                color="white"
                disabled={busy}
                onPress={() => void saveSecurity()}
              />
            </>
          )}
          <Action
            label="Close"
            icon="close"
            disabled={busy}
            onPress={() => openSecurity(null)}
          />
        </>,
        () => openSecurity(null)
      )}
      {dialog(
        edit,
        "Edit Profile",
        <>
          <ThemeText style={s.actionText}>Full name (required)</ThemeText>
          <ThemeTextInput
            editable={!busy}
            value={name}
            onChangeText={setName}
            style={s.input}
            maxLength={100}
          />
          <ThemeText style={s.actionText}>Username (optional)</ThemeText>
          <ThemeTextInput
            editable={!busy}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            style={s.input}
            maxLength={30}
          />
          <ThemeText style={s.muted}>
            Leave blank or enter 3–30 letters, numbers or underscores.
          </ThemeText>
          {!!formError && <ThemeText style={s.error}>{formError}</ThemeText>}
          <Action
            label={busy ? "Saving…" : "Save changes"}
            icon="checkmark"
            disabled={busy}
            tint={BLUE}
            color="white"
            onPress={() => void save()}
          />
        </>,
        () => setEdit(false)
      )}
      {dialog(
        avatarMenu,
        "Profile Picture",
        <>
          <ThemeText style={s.muted}>
            Choose a JPEG, PNG or WebP image up to 5 MB. Your avatar is visible
            through its public URL.
          </ThemeText>
          <Action
            label="Choose photo"
            icon="image-outline"
            disabled={busy}
            onPress={() => void choosePhoto()}
          />
          {!!profile?.avatar_url && (
            <Action
              label="Remove photo"
              icon="trash-outline"
              tint="#FDEBEC"
              color="#B42318"
              disabled={busy}
              onPress={() => void avatar(true)}
            />
          )}
        </>,
        () => setAvatarMenu(false)
      )}
      {dialog(
        !!crop,
        "Adjust profile photo",
        <>
          <ThemeText style={s.muted}>
            Drag the photo to center your face. Use the zoom slider or arrow
            buttons for precise positioning.
          </ThemeText>
          {crop && (
            <ThemeView
              style={{
                alignSelf: "center",
                width: cropSize,
                height: cropSize,
                borderRadius: cropSize / 2,
                overflow: "hidden",
                backgroundColor: NAVY,
                ...(Platform.OS === "web"
                  ? ({
                      touchAction: "none",
                      cursor: "grab",
                      userSelect: "none",
                    } as any)
                  : {}),
              }}
              {...webHandlers}
            >
              <Image
                pointerEvents="none"
                source={{ uri: crop.uri }}
                resizeMode="stretch"
                style={{
                  position: "absolute",
                  width: crop.width * scale,
                  height: crop.height * scale,
                  left: (cropSize - crop.width * scale) / 2 + offset.x,
                  top: (cropSize - crop.height * scale) / 2 + offset.y,
                }}
              />
            </ThemeView>
          )}
          <ThemeView style={[s.row, { justifyContent: "center" }]}>
            <Action
              label="−"
              icon="remove"
              disabled={busy || zoom <= 1}
              onPress={() => changeZoom(-0.25)}
            />
            <ThemeText style={s.actionText}>{zoom.toFixed(2)}×</ThemeText>
            <Action
              label="+"
              icon="add"
              disabled={busy || zoom >= 3}
              onPress={() => changeZoom(0.25)}
            />
          </ThemeView>
          <Slider
            minimumValue={1}
            maximumValue={3}
            step={0.01}
            value={zoom}
            onValueChange={(z) => {
              setZoom(z);
              setOffset((old) => clamp(old.x, old.y, z));
            }}
            minimumTrackTintColor={BLUE}
            maximumTrackTintColor="#B9D9F4"
            thumbTintColor={BLUE}
          />
          <ThemeView style={[s.row, { justifyContent: "center" }]}>
            {(
              [
                ["arrow-back", -8, 0],
                ["arrow-up", 0, -8],
                ["arrow-down", 0, 8],
                ["arrow-forward", 8, 0],
              ] as [Icon, number, number][]
            ).map(([icon, x, y]) => (
              <ThemePressable
                key={icon}
                accessibilityLabel={icon}
                onPress={() => setOffset((old) => clamp(old.x + x, old.y + y))}
                style={{
                  padding: 12,
                  backgroundColor: "#D6E8EE",
                  borderRadius: 10,
                }}
              >
                <ThemeIonicons name={icon} size={22} color={BLUE} />
              </ThemePressable>
            ))}
          </ThemeView>
          <Action
            label="Reset position"
            icon="refresh"
            disabled={busy}
            onPress={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
          />
          <Action
            label={busy ? "Saving…" : "Confirm photo"}
            icon="checkmark"
            disabled={busy}
            tint={BLUE}
            color="white"
            onPress={() => void avatar()}
          />
          <Action
            label="Cancel"
            icon="close"
            disabled={busy}
            onPress={() => setCrop(null)}
          />
        </>,
        () => setCrop(null)
      )}
      {dialog(
        !!restore,
        "Restore trip?",
        <>
          <ThemeText style={s.muted}>
            Restore {restore?.name} to the active Trips dashboard for all
            members?
          </ThemeText>
          <Action
            label={busy ? "Restoring…" : "Restore Trip"}
            icon="arrow-undo-outline"
            disabled={busy}
            onPress={() => void restoreTrip()}
          />
          <Action
            label="Cancel"
            icon="close"
            disabled={busy}
            onPress={() => setRestore(null)}
          />
        </>,
        () => setRestore(null)
      )}
      {dialog(
        !!deleting,
        "Permanently delete trip?",
        <>
          <ThemeText style={s.muted}>
            Delete {deleting?.name} and its related records for all members?
            This cannot be undone.
          </ThemeText>
          <Action
            label={busy ? "Deleting…" : "Delete permanently"}
            icon="trash-outline"
            tint="#F6D4D9"
            color="#B42318"
            disabled={busy}
            onPress={() => void deleteTrip()}
          />
          <Action
            label="Cancel"
            icon="close"
            disabled={busy}
            onPress={() => setDeleting(null)}
          />
        </>,
        () => setDeleting(null)
      )}
      {dialog(
        logout,
        "Log out?",
        <>
          <ThemeText style={s.muted}>You can sign in again anytime.</ThemeText>
          <Action
            label={busy ? "Logging out…" : "Log Out"}
            icon="log-out-outline"
            disabled={busy}
            tint="#FDEBEC"
            color="#B42318"
            onPress={() => void signOut()}
          />
          <Action
            label="Cancel"
            icon="close"
            disabled={busy}
            onPress={() => setLogout(false)}
          />
        </>,
        () => setLogout(false)
      )}
      {dialog(
        !!notice,
        notice?.title || "",
        <>
          <ThemeText style={s.muted}>{notice?.body}</ThemeText>
          <Action
            label="Done"
            icon="checkmark"
            onPress={() => setNotice(null)}
          />
        </>,
        () => setNotice(null)
      )}
    </Screen>
  );
}
const s = StyleSheet.create({
  content: {
    gap: 16,
    paddingTop: 8,
    paddingBottom: 110,
    width: "100%",
    maxWidth: 850,
    alignSelf: "center",
  },
  card: { backgroundColor: "#D6E8EE", borderRadius: 22, padding: 18, gap: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatarWrap: { width: 100, height: 100, marginBottom: 4 },
  avatar: {
    width: 94,
    height: 94,
    borderRadius: 47,
    backgroundColor: "#E5F2FC",
  },
  camera: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: BLUE,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "white",
  },
  initials: { fontFamily: "Poppins_700Bold", fontSize: 32, color: BLUE },
  name: {
    fontFamily: "Poppins_700Bold",
    fontSize: 22,
    color: NAVY,
    textAlign: "center",
  },
  heading: { fontFamily: "Poppins_700Bold", fontSize: 17, color: NAVY },
  muted: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: MUTED,
    lineHeight: 20,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    padding: 12,
    borderRadius: 12,
    minHeight: 46,
  },
  actionText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: NAVY,
    flexShrink: 1,
  },
  profileCard: { paddingHorizontal: 12, paddingVertical: 12, gap: 10 },
  compactAction: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    minHeight: 36,
    gap: 5,
  },
  travelSummary: {
    flexDirection: "row",
    alignItems: "stretch",
    borderRadius: 12,
    overflow: "hidden",
  },
  stat: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 4,
    paddingVertical: 10,
  },
  statTop: { flexDirection: "row", alignItems: "center", gap: 6 },
  statLabel: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 10,
    lineHeight: 15,
    color: "#FFFFFF",
    textAlign: "center",
  },
  count: {
    fontFamily: "Poppins_700Bold",
    fontSize: 21,
    lineHeight: 27,
    color: "#FFFFFF",
  },
  tabs: {
    flexDirection: "row",
    backgroundColor: "#C4DDED",
    padding: 5,
    borderRadius: 14,
    gap: 5,
  },
  tab: { flex: 1, padding: 12, alignItems: "center", borderRadius: 10 },
  tile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cover: { width: "100%", height: 150 },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,27,72,.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  dialog: {
    backgroundColor: "#E5F2FC",
    borderRadius: 22,
    width: "100%",
    maxWidth: 460,
    maxHeight: "85%",
  },
  input: {
    borderWidth: 1,
    borderColor: "#C7DCE5",
    borderRadius: 12,
    padding: 12,
    color: NAVY,
    fontFamily: "Poppins_400Regular",
  },
  error: { color: "#B42318", fontFamily: "Poppins_400Regular", fontSize: 13 },
});
