import { ThemeView, ThemeText, ThemePressable, ThemeScrollView, ThemeTextInput, ThemeKeyboardAvoidingView, ThemeActivityIndicator, ThemeIonicons } from "@/components/ThemedPrimitives";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MemberAvatar from "./MemberAvatar";
export type Target = {
  tripId: string;
  targetType:
    | "trip"
    | "activity"
    | "expense"
    | "place"
    | "checklist_item"
    | "poll";
  targetId: string;
  title: string;
};
export type Comment = {
  id: string;
  user_id: string;
  body: string;
  created_at: string | null;
  updated_at: string | null;
};
const blue = "#02457A",
  navy = "#001B48",
  muted = "#58788D";
export default function CommentsSheet({
  target,
  rows,
  loading,
  error,
  reload,
  onClose,
}: {
  target: Target;
  rows: Comment[];
  loading: boolean;
  error: string;
  reload: () => void;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === "web" && width >= 800;
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(""),
    [editing, setEditing] = useState<string | null>(null),
    [deleting, setDeleting] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [uid, setUid] = useState(""),
    [active, setActive] = useState(false),
    [people, setPeople] = useState<
      Record<string, { full_name: string; avatar_url?: string }>
    >({});
  useEffect(() => {
    let alive = true;
    async function load() {
      const { data: a } = await supabase.auth.getUser();
      const [t, p, m] = await Promise.all([
        supabase
          .from("trips")
          .select("status")
          .eq("id", target.tripId)
          .single(),
        supabase
          .from("trip_member_profiles")
          .select("user_id,full_name,avatar_url")
          .eq("trip_id", target.tripId),
        supabase
          .from("trip_members")
          .select("role,status")
          .eq("trip_id", target.tripId)
          .eq("user_id", a.user?.id || "")
          .maybeSingle(),
      ]);
      if (!alive) return;
      setUid(a.user?.id || "");
      setActive(t.data?.status === "active" && m.data?.status === "confirmed");
      setPeople(Object.fromEntries((p.data || []).map((x) => [x.user_id, x])));
    }
    void load();
    const timer = setInterval(load, 10000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [target.tripId]);
  async function save() {
    if (busy || !active || !draft.trim()) return;
    setBusy(true);
    setMessage("");
    try {
      const q = editing
        ? supabase
            .from("comments")
            .update({ body: draft.trim() })
            .eq("id", editing)
        : supabase
            .from("comments")
            .insert({
              trip_id: target.tripId,
              target_type: target.targetType,
              target_id: target.targetId,
              body: draft.trim(),
            });
      const { error: e } = await q.select("id").single();
      if (e) throw e;
      setDraft("");
      setEditing(null);
      reload();
    } catch (e: any) {
      setMessage(e.message || "Unable to save comment.");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (
      !deleting ||
      busy ||
      !active ||
      !rows.some((c) => c.id === deleting && c.user_id === uid)
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      const { error: e } = await supabase
        .from("comments")
        .delete()
        .eq("id", deleting)
        .eq("user_id", uid)
        .select("id")
        .single();
      if (e) throw e;
      if (editing === deleting) {
        setEditing(null);
        setDraft("");
      }
      setDeleting(null);
      reload();
    } catch (e: any) {
      setMessage(e.message || "Unable to delete comment.");
    } finally {
      setBusy(false);
    }
  }
  const text = {
    fontFamily: "Poppins_400Regular",
    color: navy,
    fontSize: 13,
  } as const;
  const small = { ...text, color: muted, fontSize: 11 };
  const bold = { ...text, fontFamily: "Poppins_600SemiBold" };
  const button = { padding: 10, borderRadius: 10, backgroundColor: "#D6E8EE" };
  return (
    <Modal
      visible
      transparent
      animationType={desktop ? "fade" : "slide"}
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <ThemeKeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          backgroundColor: "rgba(0,27,72,0.28)",
          justifyContent: desktop ? "center" : "flex-end",
          alignItems: desktop ? "flex-end" : "stretch",
        }}
      >
        <ThemePressable
          accessibilityLabel="Close comments"
          onPress={() => {
            if (!busy) onClose();
          }}
          style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }}
        />
        <ThemeView
          style={{
            backgroundColor: "#EAF4F8",
            width: desktop ? 420 : "100%",
            height: desktop ? "100%" : "85%",
            borderTopLeftRadius: 24,
            borderTopRightRadius: desktop ? 0 : 24,
            padding: 18,
            paddingTop: Math.max(18, insets.top),
            paddingBottom: Math.max(18, insets.bottom),
            gap: 12,
          }}
        >
          <ThemeView
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <ThemeText style={{ ...bold, fontSize: 21 }}>Comments</ThemeText>
            <ThemePressable
              accessibilityLabel="Close comments"
              onPress={onClose}
              disabled={busy}
              style={button}
            >
              <ThemeIonicons name="close" size={22} color={blue} />
            </ThemePressable>
          </ThemeView>
          <ThemeView
            style={{
              backgroundColor: "#D6E8EE",
              padding: 12,
              borderRadius: 12,
            }}
          >
            <ThemeText style={small}>
              {target.targetType.replace("_", " ").toUpperCase()} DISCUSSION
            </ThemeText>
            <ThemeText style={bold}>{target.title}</ThemeText>
            <ThemeText style={small}>{rows.length} comments</ThemeText>
          </ThemeView>
          <ThemeScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 12, paddingBottom: 12 }}
          >
            {loading ? (
              <ThemeActivityIndicator color={blue} />
            ) : error ? (
              <ThemeText style={text}>{error}</ThemeText>
            ) : !rows.length ? (
              <ThemeText style={small}>No comments yet. Start the discussion!</ThemeText>
            ) : (
              rows.map((c) => {
                const p = people[c.user_id];
                return (
                  <ThemeView
                    key={c.id}
                    style={{
                      flexDirection: "row",
                      gap: 10,
                      backgroundColor: "#FFFFFF",
                      padding: 12,
                      borderRadius: 14,
                    }}
                  >
                    <MemberAvatar
                      name={p?.full_name || "Trip member"}
                      uri={p?.avatar_url}
                    />
                    <ThemeView style={{ flex: 1, gap: 4 }}>
                      <ThemeText style={bold}>{p?.full_name || "Trip member"}</ThemeText>
                      <ThemeText style={small}>
                        {c.created_at
                          ? new Date(c.created_at).toLocaleString()
                          : ""}
                        {c.updated_at ? " · Edited" : ""}
                      </ThemeText>
                      <ThemeText style={text}>{c.body}</ThemeText>
                      {active && uid === c.user_id && (
                        <ThemeView style={{ flexDirection: "row", gap: 12 }}>
                          {uid === c.user_id && (
                            <ThemePressable
                              disabled={busy}
                              onPress={() => {
                                setEditing(c.id);
                                setDraft(c.body);
                              }}
                            >
                              <ThemeText style={{ ...small, color: blue }}>
                                Edit
                              </ThemeText>
                            </ThemePressable>
                          )}
                          <ThemePressable
                            disabled={busy}
                            onPress={() => setDeleting(c.id)}
                          >
                            <ThemeText style={{ ...small, color: "#B42318" }}>
                              Delete
                            </ThemeText>
                          </ThemePressable>
                        </ThemeView>
                      )}
                    </ThemeView>
                  </ThemeView>
                );
              })
            )}
          </ThemeScrollView>
          {!!message && (
            <ThemeText style={{ ...small, color: "#B42318" }}>{message}</ThemeText>
          )}
          {deleting ? (
            <ThemeView style={{ gap: 8 }}>
              <ThemeText style={bold}>Delete this comment permanently?</ThemeText>
              <ThemeView style={{ flexDirection: "row", gap: 12 }}>
                <ThemePressable
                  style={button}
                  disabled={busy}
                  onPress={() => setDeleting(null)}
                >
                  <ThemeText style={text}>Cancel</ThemeText>
                </ThemePressable>
                <ThemePressable style={button} disabled={busy} onPress={remove}>
                  <ThemeText style={{ ...text, color: "#B42318" }}>Delete</ThemeText>
                </ThemePressable>
              </ThemeView>
            </ThemeView>
          ) : active ? (
            <>
              <ThemeView
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <ThemeTextInput
                  multiline
                  maxLength={2000}
                  editable={!busy}
                  value={draft}
                  onChangeText={setDraft}
                  placeholder={editing ? "Edit comment…" : "Write a comment…"}
                  placeholderTextColor={muted}
                  style={{
                    ...text,
                    flex: 1,
                    minHeight: 48,
                    maxHeight: 110,
                    backgroundColor: "white",
                    borderRadius: 12,
                    padding: 12,
                  }}
                />
                <ThemePressable
                  accessibilityLabel={editing ? "Save comment" : "Post comment"}
                  disabled={busy || !draft.trim()}
                  onPress={save}
                  style={{
                    ...button,
                    backgroundColor: blue,
                    opacity: busy || !draft.trim()?.length ? 0.5 : 1,
                  }}
                >
                  <ThemeIonicons
                    name={editing ? "checkmark" : "send"}
                    size={22}
                    color="white"
                  />
                </ThemePressable>
              </ThemeView>
              {editing && (
                <ThemePressable
                  onPress={() => {
                    setEditing(null);
                    setDraft("");
                  }}
                >
                  <ThemeText style={small}>Cancel editing</ThemeText>
                </ThemePressable>
              )}
            </>
          ) : (
            <ThemeText style={small}>Read-only discussion</ThemeText>
          )}
        </ThemeView>
      </ThemeKeyboardAvoidingView>
    </Modal>
  );
}
