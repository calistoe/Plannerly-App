import { ThemeView, ThemeText, ThemePressable, ThemeScrollView, ThemeTextInput, ThemeActivityIndicator, ThemeIonicons } from "@/components/ThemedPrimitives";
import CommentButton from "@/components/CommentButton";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import MemberAvatar from "./MemberAvatar";

const NAVY = "#001B48",
  BLUE = "#02457A",
  SKY = "#018ABE",
  MUTED = "#58788D",
  BORDER = "#C7DCE5",
  PALE = "#EAF4F8",
  GREEN = "#16865C";
const PHASES = [
  {
    value: "pre_trip",
    label: "Pre-Trip Preparation",
    icon: "calendar-outline",
    color: "#7354B5",
    tint: "#EEE8FA",
  },
  {
    value: "group_gear",
    label: "Group Gear & Essentials",
    icon: "people-outline",
    color: "#168875",
    tint: "#E0F5ED",
  },
  {
    value: "personal",
    label: "Personal Packing",
    icon: "bag-outline",
    color: "#95651D",
    tint: "#FFF3DA",
  },
  {
    value: "departure",
    label: "Departure Checklist",
    icon: "airplane-outline",
    color: "#367EAF",
    tint: "#E5F2FC",
  },
] as const;
const PACKING = [
  {
    value: "not_started",
    label: "Not Started",
    icon: "time-outline",
    color: "#95651D",
    tint: "#FFF3DA",
  },
  {
    value: "in_progress",
    label: "In Progress",
    icon: "hourglass-outline",
    color: "#367EAF",
    tint: "#E5F2FC",
  },
  {
    value: "packed_ready",
    label: "Packed & Ready",
    icon: "checkmark-circle-outline",
    color: "#168875",
    tint: "#E0F5ED",
  },
] as const;
type Phase = (typeof PHASES)[number]["value"];
type Packing = (typeof PACKING)[number]["value"];
type Item = {
  id: string;
  trip_id: string;
  phase: Phase;
  title: string;
  status: "open" | "claimed" | "ready";
  claimed_by: string | null;
  created_by: string | null;
  created_at: string | null;
};
type PackingRow = { trip_id: string; user_id: string; status: Packing };
type Props = {
  tripId: string;
  canEdit: boolean;
  onSyncChange?: (live: boolean) => void;
};
type Dialog = {
  title: string;
  message: string;
  action?: () => Promise<void>;
  danger?: boolean;
};
let channelSequence = 0;
function messageOf(e: unknown) {
  return typeof e === "object" && e !== null && "message" in e
    ? String(e.message)
    : "Please try again.";
}
function Button({
  label,
  onPress,
  disabled = false,
  outline = false,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  outline?: boolean;
  danger?: boolean;
}) {
  return (
    <ThemePressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        s.button,
        outline && s.outline,
        danger && s.danger,
        disabled && s.disabled,
      ]}
    >
      <ThemeText
        style={[
          s.buttonText,
          outline && { color: BLUE },
          danger && { color: "#FFFFFF" },
        ]}
      >
        {label}
      </ThemeText>
    </ThemePressable>
  );
}
function Action({
  label,
  icon,
  color,
  tint,
  disabled,
  onPress,
}: {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  color: string;
  tint: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <ThemePressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[s.actionTile, { backgroundColor: tint }, disabled && s.disabled]}
    >
      <ThemeIonicons name={icon} size={18} color={color} />
      <ThemeText
        style={[
          s.small,
          { color, textAlign: "center", fontFamily: "Poppins_600SemiBold" },
        ]}
      >
        {label}
      </ThemeText>
    </ThemePressable>
  );
}
export default function TripChecklist({
  tripId,
  canEdit,
  onSyncChange,
}: Props) {
  const { width } = useWindowDimensions();
  const compact = width < 600;
  const [items, setItems] = useState<Item[]>([]);
  const [packing, setPacking] = useState<PackingRow[]>([]);
  const [userId, setUserId] = useState("");
  const [avatars, setAvatars] = useState<Record<string, string>>({});
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [form, setForm] = useState<{
    id?: string;
    title: string;
    phase: Phase;
  } | null>(null);
  const [formError, setFormError] = useState("");
  const [retry, setRetry] = useState(0);
  const refreshRef = useRef<() => Promise<void>>(async () => {});
  const busyRef = useRef(false);
  useEffect(() => {
    let active = true;
    let revision = 0;
    setLoading(true);
    setError("");
    onSyncChange?.(false);
    setItems([]);
    setPacking([]);
    setUserId("");
    setNames({});
    setForm(null);
    setDialog(null);
    const refresh = async () => {
      const request = ++revision;
      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!auth.user) throw new Error("Please sign in again.");
        const [a, b, profiles, members] = await Promise.all([
          supabase
            .from("checklist_items")
            .select("*")
            .eq("trip_id", tripId)
            .order("created_at", { ascending: true })
            .order("id"),
          supabase
            .from("packing_status")
            .select("trip_id,user_id,status")
            .eq("trip_id", tripId),
          supabase
            .from("trip_member_profiles")
            .select("user_id,full_name,username,avatar_url")
            .eq("trip_id", tripId),
          supabase
            .from("trip_members")
            .select("user_id")
            .eq("trip_id", tripId)
            .eq("status", "confirmed"),
        ]);
        if (a.error) throw a.error;
        if (b.error) throw b.error;
        if (members.error) throw members.error;
        if (profiles.error) throw profiles.error;
        const display: Record<string, string> = {};
        if (!profiles.error) {
          for (const profile of profiles.data ?? []) {
            display[profile.user_id] =
              profile.full_name?.trim() || profile.username?.trim() || "";
          }
        }
        if (active && request === revision) {
          setMemberIds((members.data ?? []).map((m) => m.user_id));
          setAvatars(
            Object.fromEntries(
              (profiles.data ?? []).map((p) => [p.user_id, p.avatar_url || ""])
            )
          );
          setNames(display);
          setItems((a.data ?? []) as Item[]);
          setPacking((b.data ?? []) as PackingRow[]);
          setUserId(auth.user.id);
          setError("");
        }
      } catch (e) {
        if (active && request === revision) setError(messageOf(e));
      } finally {
        if (active && request === revision) setLoading(false);
      }
    };
    refreshRef.current = refresh;
    // DELETE events cannot reliably be filtered by trip_id under Realtime RLS.
    // Reload only the selected trip; RLS remains responsible for access control.
    const channel = supabase.channel(
      `checklist-${tripId}-${Date.now()}-${++channelSequence}`
    );
    for (const table of ["checklist_items", "packing_status", "trip_members"]) {
      channel.on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table,
          filter: `trip_id=eq.${tripId}`,
        },
        () => {
          void refresh();
        }
      );
      channel.on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table,
          filter: `trip_id=eq.${tripId}`,
        },
        () => {
          void refresh();
        }
      );
      channel.on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table },
        () => {
          void refresh();
        }
      );
    }
    channel.subscribe((status) => {
      if (!active) return;
      onSyncChange?.(status === "SUBSCRIBED");
      if (status === "SUBSCRIBED") void refresh();
    });
    void refresh();
    return () => {
      active = false;
      revision++;
      onSyncChange?.(false);
      void supabase.removeChannel(channel);
    };
  }, [tripId, retry, onSyncChange]);
  async function mutate(action: () => Promise<void>, success?: string) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await action();
      await refreshRef.current();
      if (success) setDialog({ title: "Success", message: success });
    } catch (e) {
      setDialog({ title: "Unable to complete action", message: messageOf(e) });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  function openForm(item?: Item) {
    setFormError("");
    setForm(
      item
        ? { id: item.id, title: item.title, phase: item.phase }
        : { title: "", phase: "pre_trip" }
    );
  }
  function save() {
    if (!form || !canEdit || busyRef.current) return;
    const title = form.title.trim();
    if (!title) {
      setFormError("Please enter an item name.");
      return;
    }
    const draft = form;
    void mutate(
      async () => {
        const result = draft.id
          ? await supabase
              .from("checklist_items")
              .update({ title, phase: draft.phase })
              .eq("id", draft.id)
              .eq("trip_id", tripId)
              .select("id")
              .single()
          : await supabase
              .from("checklist_items")
              .insert({
                trip_id: tripId,
                title,
                phase: draft.phase,
                status: "open",
                created_by: userId,
              })
              .select("id")
              .single();
        if (result.error) throw result.error;
        setForm(null);
      },
      draft.id ? "Checklist item updated." : "Checklist item added."
    );
  }
  function remove(item: Item) {
    setDialog({
      title: "Delete item?",
      message: `Remove “${item.title}” from the shared checklist?`,
      danger: true,
      action: async () => {
        const { error } = await supabase
          .from("checklist_items")
          .delete()
          .eq("id", item.id)
          .eq("trip_id", tripId)
          .select("id")
          .single();
        if (error) throw error;
      },
    });
  }
  function claim(item: Item, action: "claim" | "unclaim") {
    void mutate(async () => {
      const { error } = await supabase.rpc("claim_checklist_item", {
        p_item_id: item.id,
        p_action: action,
      });
      if (error) throw error;
    });
  }
  function ready(item: Item) {
    if (
      !userId ||
      (item.claimed_by !== userId && !(canEdit && item.status === "ready"))
    )
      return;
    void mutate(async () => {
      const { error } = await supabase.rpc("set_checklist_item_ready", {
        p_item_id: item.id,
        p_ready: item.status !== "ready",
      });
      if (error) throw error;
    });
  }
  function updatePacking(status: Packing) {
    void mutate(async () => {
      const { error } = await supabase
        .from("packing_status")
        .upsert(
          { trip_id: tripId, user_id: userId, status },
          { onConflict: "trip_id,user_id" }
        );
      if (error) throw error;
    });
  }
  const completed = items.filter((i) => i.status === "ready").length;
  const progress = items.length
    ? Math.round((completed / items.length) * 100)
    : 0;
  const currentPacking = packing.filter((p) => memberIds.includes(p.user_id));
  const myPacking = packing.find((p) => p.user_id === userId)?.status ?? null;
  return (
    <ThemeView style={s.root}>
      <ThemeView style={s.header}>
        <ThemeView style={s.flex}>
          <ThemeText style={s.heading}>Trip Checklist</ThemeText>
          <ThemeText style={s.muted}>Pack smart. Plan together.</ThemeText>
        </ThemeView>
        <ThemePressable
          accessibilityRole="button"
          accessibilityLabel="Refresh checklist"
          disabled={busy || loading}
          onPress={() => setRetry((x) => x + 1)}
          style={[s.headerIcon, { backgroundColor: PALE }]}
        >
          <ThemeIonicons name="refresh-outline" size={20} color={BLUE} />
        </ThemePressable>
        {canEdit && (
          <ThemePressable
            accessibilityRole="button"
            accessibilityLabel="Add checklist item"
            disabled={busy || loading || !!error}
            onPress={() => openForm()}
            style={[s.headerIcon, { backgroundColor: BLUE }]}
          >
            <ThemeIonicons name="add" size={24} color="#FFFFFF" />
          </ThemePressable>
        )}
      </ThemeView>
      {loading ? (
        <ThemeActivityIndicator color={BLUE} size="large" />
      ) : error ? (
        <ThemeView style={[s.card, compact && s.compactCard]}>
          <ThemeText style={s.error}>{error}</ThemeText>
          <Button label="Try again" onPress={() => setRetry((x) => x + 1)} />
        </ThemeView>
      ) : (
        <>
          <ThemeView style={[s.card, compact && s.compactCard]}>
            <ThemeText style={s.eyebrow}>OVERALL TRIP READINESS</ThemeText>
            <ThemeView style={s.row}>
              <ThemeText style={s.percent}>{progress}%</ThemeText>
              <ThemeText style={s.muted}>
                {completed} of {items.length} items ready
              </ThemeText>
            </ThemeView>
            <ThemeView style={s.track}>
              <ThemeView style={[s.fill, { width: `${progress}%` }]} />
            </ThemeView>
            <ThemeView style={s.row}>
              {(["open", "claimed", "ready"] as const).map((status) => (
                <ThemeView key={status} style={s.stat}>
                  <ThemeText style={s.statNumber}>
                    {items.filter((i) => i.status === status).length}
                  </ThemeText>
                  <ThemeText style={s.small}>
                    {status[0].toUpperCase() + status.slice(1)}
                  </ThemeText>
                </ThemeView>
              ))}
            </ThemeView>
          </ThemeView>
          {PHASES.map((phase) => {
            const group = items.filter((i) => i.phase === phase.value);
            return (
              <ThemeView
                key={phase.value}
                style={[s.card, compact && s.compactCard]}
              >
                <ThemeView
                  style={[
                    s.row,
                    {
                      backgroundColor: phase.tint,
                      borderRadius: 10,
                      padding: 10,
                    },
                  ]}
                >
                  <ThemeIonicons name={phase.icon} size={21} color={phase.color} />
                  <ThemeText
                    style={[s.sectionTitle, s.flex, { color: phase.color }]}
                  >
                    {phase.label}
                  </ThemeText>
                  <ThemeText style={[s.small, { color: phase.color }]}>
                    {group.filter((i) => i.status === "ready").length}/
                    {group.length}
                  </ThemeText>
                </ThemeView>
                {!group.length && <ThemeText style={s.muted}>No items yet.</ThemeText>}
                {group.map((item) => {
                  const mine = !!userId && item.claimed_by === userId;
                  return (
                    <ThemeView key={item.id} style={s.item}>
                      <ThemeView style={s.row}>
                        <ThemeIonicons
                          name={
                            item.status === "ready"
                              ? "checkmark-circle"
                              : item.status === "claimed"
                              ? "hand-left-outline"
                              : "ellipse-outline"
                          }
                          size={23}
                          color={item.status === "ready" ? GREEN : SKY}
                        />
                        <ThemeView style={s.flex}>
                          <ThemeText
                            style={[
                              s.itemTitle,
                              item.status === "ready" && {
                                textDecorationLine: "line-through",
                              },
                            ]}
                          >
                            {item.title}
                          </ThemeText>
                          <ThemeText style={s.small}>
                            {item.status === "open"
                              ? "Available to claim"
                              : `${
                                  item.status === "ready" ? "Ready" : "Claimed"
                                } · ${
                                  item.claimed_by
                                    ? names[item.claimed_by] || "Trip member"
                                    : "Unassigned"
                                }`}
                          </ThemeText>
                        </ThemeView>
                        <CommentButton
                          subtle
                          tripId={tripId}
                          targetType="checklist_item"
                          targetId={item.id}
                          title={item.title}
                        />
                      </ThemeView>
                      <ThemeView style={s.actions}>
                        {item.status === "open" && !item.claimed_by && (
                          <Action
                            label="Claim"
                            icon="hand-left-outline"
                            color={BLUE}
                            tint={PALE}
                            disabled={busy}
                            onPress={() => claim(item, "claim")}
                          />
                        )}
                        {mine && item.status === "claimed" && (
                          <>
                            <Action
                              label="Mark Ready"
                              icon="checkmark-circle-outline"
                              color={GREEN}
                              tint="#E0F5ED"
                              disabled={busy}
                              onPress={() => ready(item)}
                            />
                            <Action
                              label="Release"
                              icon="return-up-back-outline"
                              color={MUTED}
                              tint={PALE}
                              disabled={busy}
                              onPress={() => claim(item, "unclaim")}
                            />
                          </>
                        )}
                        {(mine || canEdit) && item.status === "ready" && (
                          <Action
                            label="Undo Ready"
                            icon="return-up-back-outline"
                            color={MUTED}
                            tint="#EDF4F8"
                            disabled={busy}
                            onPress={() => ready(item)}
                          />
                        )}
                        {canEdit && (
                          <>
                            <Action
                              label="Edit"
                              icon="pencil-outline"
                              color={BLUE}
                              tint="#E5F2FC"
                              disabled={busy}
                              onPress={() => openForm(item)}
                            />
                            <Action
                              label="Delete"
                              icon="trash-outline"
                              color="#A74450"
                              tint="#FCEBEC"
                              disabled={busy}
                              onPress={() => remove(item)}
                            />
                          </>
                        )}
                      </ThemeView>
                    </ThemeView>
                  );
                })}
              </ThemeView>
            );
          })}
          <ThemeView style={[s.card, compact && s.compactCard]}>
            <ThemeText style={s.sectionTitle}>My Packing Status</ThemeText>
            <ThemeText style={s.muted}>
              {myPacking
                ? "Your saved status"
                : "Select your packing status to get started."}
            </ThemeText>
            <ThemeView style={{ gap: 8 }}>
              {PACKING.map((p) => (
                <ThemePressable
                  key={p.value}
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: myPacking === p.value,
                    disabled: busy,
                  }}
                  disabled={busy}
                  onPress={() => updatePacking(p.value)}
                  style={[
                    s.packingChoice,
                    {
                      backgroundColor: p.tint,
                      borderColor: myPacking === p.value ? p.color : p.tint,
                    },
                    busy && s.disabled,
                  ]}
                >
                  <ThemeIonicons name={p.icon} size={22} color={p.color} />
                  <ThemeText
                    style={[
                      s.itemTitle,
                      s.flex,
                      { color: p.color, fontFamily: "Poppins_600SemiBold" },
                    ]}
                  >
                    {p.label}
                  </ThemeText>
                  <ThemeIonicons
                    name={
                      myPacking === p.value
                        ? "checkmark-circle"
                        : "radio-button-off"
                    }
                    size={21}
                    color={p.color}
                  />
                </ThemePressable>
              ))}
            </ThemeView>
          </ThemeView>
          <ThemeView style={[s.card, compact && s.compactCard]}>
            <ThemeText style={s.sectionTitle}>Group Packing Overview</ThemeText>
            <ThemeText style={s.muted}>
              {currentPacking.length} member(s) have reported their packing
              status.
            </ThemeText>
            {PACKING.map((p) => (
              <ThemeView key={p.value} style={s.row}>
                <ThemeText style={[s.itemTitle, s.flex]}>{p.label}</ThemeText>
                <ThemeText style={s.statNumber}>
                  {currentPacking.filter((r) => r.status === p.value).length}
                </ThemeText>
              </ThemeView>
            ))}
            <ThemeText style={s.small}>
              Members who have not submitted a status are not included in these
              counts.
            </ThemeText>
          </ThemeView>
          <ThemeView style={[s.card, compact && s.compactCard]}>
            <ThemeText style={s.sectionTitle}>Member Packing Status</ThemeText>
            {[
              ...PACKING,
              {
                value: "unreported",
                label: "Not Yet Reported",
                icon: "ellipse-outline" as const,
                color: MUTED,
                tint: PALE,
              },
            ].map((group) => {
              const ids = memberIds.filter(
                (id) =>
                  (currentPacking.find((p) => p.user_id === id)?.status ??
                    "unreported") === group.value
              );
              return (
                <ThemeView
                  key={group.value}
                  style={{
                    backgroundColor: group.tint,
                    borderRadius: 12,
                    padding: 12,
                    gap: 10,
                  }}
                >
                  <ThemeView style={s.row}>
                    <ThemeIonicons name={group.icon} size={20} color={group.color} />
                    <ThemeText style={[s.itemTitle, s.flex, { color: group.color }]}>
                      {group.label}
                    </ThemeText>
                    <ThemeText style={[s.small, { color: group.color }]}>
                      {ids.length}
                    </ThemeText>
                  </ThemeView>
                  {ids.length === 0 ? (
                    <ThemeText style={s.small}>No members</ThemeText>
                  ) : (
                    ids.map((id) => (
                      <ThemeView key={id} style={s.row}>
                        <MemberAvatar
                          name={names[id] || "Trip member"}
                          uri={avatars[id]}
                        />
                        <ThemeText style={[s.itemTitle, s.flex]}>
                          {names[id] || "Trip member"}
                        </ThemeText>
                      </ThemeView>
                    ))
                  )}
                </ThemeView>
              );
            })}
          </ThemeView>
        </>
      )}
      <Modal
        visible={!!form && !dialog}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!busy) setForm(null);
        }}
      >
        <ThemeView style={s.overlay}>
          <ThemeView style={s.modal}>
            <ThemeScrollView keyboardShouldPersistTaps="handled">
              <ThemeText style={s.heading}>
                {form?.id ? "Edit Item" : "Add Checklist Item"}
              </ThemeText>
              <ThemeText style={s.label}>Item name</ThemeText>
              <ThemeTextInput
                style={s.input}
                placeholder="e.g. Bring first-aid kit"
                placeholderTextColor={MUTED}
                value={form?.title ?? ""}
                maxLength={200}
                editable={!busy}
                onChangeText={(title) => {
                  setForm((f) => (f ? { ...f, title } : f));
                  setFormError("");
                }}
              />
              <ThemeText style={s.label}>Category</ThemeText>
              {PHASES.map((p) => (
                <ThemePressable
                  key={p.value}
                  disabled={busy}
                  onPress={() =>
                    setForm((f) => (f ? { ...f, phase: p.value } : f))
                  }
                  style={[s.option, form?.phase === p.value && s.selected]}
                >
                  <ThemeIonicons
                    name={
                      form?.phase === p.value
                        ? "radio-button-on"
                        : "radio-button-off"
                    }
                    size={19}
                    color={BLUE}
                  />
                  <ThemeText style={[s.itemTitle, s.flex]}>{p.label}</ThemeText>
                </ThemePressable>
              ))}
              {!!formError && <ThemeText style={s.error}>{formError}</ThemeText>}
              <ThemeView style={s.actions}>
                <Button
                  label="Cancel"
                  outline
                  disabled={busy}
                  onPress={() => setForm(null)}
                />
                <Button
                  label={busy ? "Saving…" : "Save Item"}
                  disabled={busy}
                  onPress={save}
                />
              </ThemeView>
            </ThemeScrollView>
          </ThemeView>
        </ThemeView>
      </Modal>
      <Modal
        visible={!!dialog}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!busy) setDialog(null);
        }}
      >
        <ThemeView style={s.overlay}>
          <ThemeView style={s.modal}>
            <ThemeIonicons
              name={
                dialog?.danger
                  ? "alert-circle-outline"
                  : "information-circle-outline"
              }
              size={36}
              color={dialog?.danger ? "#B42318" : SKY}
            />
            <ThemeText style={s.heading}>{dialog?.title}</ThemeText>
            <ThemeText style={s.muted}>{dialog?.message}</ThemeText>
            <ThemeView style={s.actions}>
              {dialog?.action ? (
                <>
                  <Button
                    label="Cancel"
                    outline
                    disabled={busy}
                    onPress={() => setDialog(null)}
                  />
                  <Button
                    label="Delete"
                    danger
                    disabled={busy}
                    onPress={() => {
                      const action = dialog.action;
                      setDialog(null);
                      if (action)
                        void mutate(action, "Checklist item deleted.");
                    }}
                  />
                </>
              ) : (
                <Button label="OK" onPress={() => setDialog(null)} />
              )}
            </ThemeView>
          </ThemeView>
        </ThemeView>
      </Modal>
    </ThemeView>
  );
}
const s = StyleSheet.create({
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  actionTile: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 64,
    minHeight: 48,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    padding: 5,
    gap: 3,
  },
  packingChoice: {
    width: "100%",
    minHeight: 54,
    borderWidth: 2,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  root: { gap: 14, paddingBottom: 10 },
  flex: { flex: 1, minWidth: 0 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  eyebrow: {
    color: SKY,
    fontSize: 10,
    letterSpacing: 1,
    fontFamily: "Poppins_600SemiBold",
  },
  heading: { color: NAVY, fontSize: 22, fontFamily: "Poppins_600SemiBold" },
  muted: {
    color: MUTED,
    fontSize: 12,
    lineHeight: 19,
    fontFamily: "Poppins_400Regular",
  },
  small: { color: MUTED, fontSize: 11, fontFamily: "Poppins_400Regular" },
  card: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    padding: 14,
    gap: 10,
  },
  percent: { color: NAVY, fontSize: 30, fontFamily: "Poppins_600SemiBold" },
  track: {
    height: 9,
    borderRadius: 9,
    backgroundColor: PALE,
    overflow: "hidden",
  },
  fill: { height: 9, backgroundColor: SKY, borderRadius: 9 },
  stat: {
    flex: 1,
    alignItems: "center",
    backgroundColor: PALE,
    borderRadius: 10,
    padding: 8,
  },
  statNumber: { color: NAVY, fontSize: 18, fontFamily: "Poppins_600SemiBold" },
  sectionTitle: {
    color: NAVY,
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
  },
  item: { borderTopWidth: 1, borderTopColor: PALE, paddingTop: 10 },
  itemTitle: { color: NAVY, fontSize: 13, fontFamily: "Poppins_400Regular" },
  iconButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  compactCard: { padding: 10 },
  compactHeader: { alignItems: "stretch", flexDirection: "column" },
  stackedActions: { flexDirection: "column", alignItems: "stretch" },
  button: {
    minHeight: 44,
    backgroundColor: BLUE,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: BLUE,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontFamily: "Poppins_600SemiBold",
  },
  outline: { backgroundColor: "#FFFFFF", borderColor: BORDER },
  danger: { backgroundColor: "#B42318", borderColor: "#B42318" },
  disabled: { opacity: 0.5 },
  error: { color: "#B42318", fontSize: 12, fontFamily: "Poppins_400Regular" },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,27,72,0.48)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  modal: {
    width: "100%",
    maxWidth: 440,
    maxHeight: "85%",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    gap: 12,
  },
  label: {
    color: NAVY,
    fontSize: 12,
    fontFamily: "Poppins_600SemiBold",
    marginTop: 14,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    padding: 12,
    color: NAVY,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    padding: 10,
    marginBottom: 6,
  },
  selected: { backgroundColor: PALE, borderColor: SKY },
});
