import { ThemeText, ThemePressable, ThemeIonicons } from "@/components/ThemedPrimitives";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import CommentsSheet, { Comment, Target } from "./CommentsSheet";
type Store = {
  rows: Comment[] & any[];
  error: string;
  loading: boolean;
  listeners: Set<() => void>;
  reload: () => void;
  dispose: () => void;
};
const stores = new Map<string, Store>();
let serial = 0;
function acquire(tripId: string) {
  let store = stores.get(tripId);
  if (store) return store;
  let alive = true,
    rev = 0;
  const s: Store = {
    rows: [],
    error: "",
    loading: true,
    listeners: new Set(),
    reload: () => {},
    dispose: () => {},
  };
  const notify = () => s.listeners.forEach((fn) => fn());
  s.reload = () => {
    const r = ++rev;
    void (async () => {
      const { data, error } = await supabase
        .from("comments")
        .select("id,user_id,body,created_at,updated_at,target_type,target_id")
        .eq("trip_id", tripId)
        .is("deleted_at", null)
        .order("created_at");
      if (!alive || r !== rev) return;
      s.loading = false;
      s.error = error?.message || "";
      if (!error) s.rows = data || [];
      notify();
    })();
  };
  const channel = supabase
    .channel(`comments:${tripId}:${++serial}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "comments",
        filter: `trip_id=eq.${tripId}`,
      },
      s.reload
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "comments",
        filter: `trip_id=eq.${tripId}`,
      },
      s.reload
    )
    .on(
      "postgres_changes",
      { event: "DELETE", schema: "public", table: "comments" },
      s.reload
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") s.reload();
    });
  const timer = setInterval(s.reload, 15000);
  s.dispose = () => {
    alive = false;
    clearInterval(timer);
    void supabase.removeChannel(channel);
    stores.delete(tripId);
  };
  stores.set(tripId, s);
  s.reload();
  return s;
}
export default function CommentButton(
  target: Target & { subtle?: boolean; aligned?: boolean }
) {
  const [open, setOpen] = useState(false),
    [store, setStore] = useState<Store | null>(null),
    [, render] = useState(0);
  useEffect(() => {
    const s = acquire(target.tripId);
    const listener = () => render((x) => x + 1);
    s.listeners.add(listener);
    setStore(s);
    return () => {
      s.listeners.delete(listener);
      if (!s.listeners.size) s.dispose();
    };
  }, [target.tripId]);
  const rows = (store?.rows || []).filter(
    (r: any) =>
      r.target_type === target.targetType && r.target_id === target.targetId
  );
  return (
    <>
      <ThemePressable
        accessibilityRole="button"
        accessibilityLabel={`Comments on ${target.title}, ${rows.length} comments`}
        onPress={() => {
          store?.reload();
          setOpen(true);
        }}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          alignSelf: target.subtle || target.aligned ? "center" : "flex-end",
          flexShrink: 0,
          gap: target.subtle ? 4 : 5,
          height: target.aligned ? 38 : undefined,
          minHeight: target.aligned ? 38 : target.subtle ? 36 : 40,
          minWidth: 44,
          paddingHorizontal: target.subtle ? 4 : 9,
          borderRadius: 10,
          backgroundColor: target.subtle ? "transparent" : "#E5F2FC",
        }}
      >
        <ThemeIonicons
          name="chatbubble-outline"
          size={target.subtle ? 15 : 18}
          color={target.subtle ? "#58788D" : "#02457A"}
        />
        <ThemeText
          style={{
            fontFamily: "Poppins_600SemiBold",
            fontSize: target.subtle ? 11 : 12,
            color: target.subtle ? "#58788D" : "#02457A",
          }}
        >
          {store?.error ? "!" : store?.loading ? "…" : rows.length}
        </ThemeText>
      </ThemePressable>
      {open && (
        <CommentsSheet
          target={target}
          rows={rows}
          loading={store?.loading ?? true}
          error={store?.error || ""}
          reload={() => store?.reload()}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
