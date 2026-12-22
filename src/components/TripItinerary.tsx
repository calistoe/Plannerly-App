import { ThemeView, ThemeText, ThemePressable, ThemeScrollView, ThemeTextInput, ThemeKeyboardAvoidingView, ThemeActivityIndicator, ThemeAnimatedView, ThemeIonicons } from "@/components/ThemedPrimitives";
import CommentButton from "@/components/CommentButton";
import TripMonthCalendar from "@/components/TripMonthCalendar";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Keyboard,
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
  useWindowDimensions,
} from "react-native";

const NAVY = "#001B48",
  BLUE = "#02457A",
  SKY = "#018ABE",
  MUTED = "#58788D",
  BORDER = "#C7DCE5";
type Activity = {
  id: string;
  trip_id: string;
  activity_date: string;
  title: string;
  location: string | null;
  description: string | null;
  start_time: string | null;
  end_time: string | null;
  estimated_cost: number | null;
  created_by: string;
};
type Draft = {
  title: string;
  location: string;
  description: string;
  start_time: string;
  end_time: string;
  estimated_cost: string;
};
const EMPTY: Draft = {
  title: "",
  location: "",
  description: "",
  start_time: "",
  end_time: "",
  estimated_cost: "",
};
function dateList(start: string | null, end: string | null) {
  if (
    !start ||
    !end ||
    !/^\d{4}-\d{2}-\d{2}$/.test(start) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(end) ||
    end < start
  )
    return [];
  const result: string[] = [];
  const cursor = new Date(`${start}T12:00:00Z`);
  const finish = new Date(`${end}T12:00:00Z`);
  while (cursor <= finish && result.length < 366) {
    result.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return result;
}
function dayLabel(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
function timeLabel(value: string | null) {
  if (!value) return "Any time";
  const match = value.match(/^(\d{2}):(\d{2})/);
  if (!match) return value;
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour >= 12 ? "PM" : "AM"}`;
}
function validTime(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
const PALETTE = [
  { ink: "#367EAF", tint: "#E5F2FC" },
  { ink: "#7354B5", tint: "#EEE8FA" },
  { ink: "#168875", tint: "#E0F5ED" },
  { ink: "#96651C", tint: "#FFF3DA" },
];
let syncSequence = 0;
export default function TripItinerary({
  tripId,
  startDate,
  endDate,
  currency,
  canEdit,
  onSyncChange,
}: {
  tripId: string;
  startDate: string | null;
  endDate: string | null;
  currency: string;
  canEdit: boolean;
  onSyncChange?: (live: boolean) => void;
}) {
  const { height: windowHeight } = useWindowDimensions();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [timeField, setTimeField] = useState<"start_time" | "end_time" | null>(
    null
  );
  const [pickerHour, setPickerHour] = useState(9);
  const [pickerMinute, setPickerMinute] = useState(0);
  const slideX = useRef(new Animated.Value(0)).current;
  const slideComplete = useRef(false);
  const slideAction = useRef<() => void>(() => {});
  const slider = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        slideComplete.current = false;
      },
      onPanResponderMove: (_, gesture) =>
        slideX.setValue(Math.max(0, Math.min(103, gesture.dx))),
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx >= 77 && !slideComplete.current) {
          slideComplete.current = true;
          slideAction.current();
        }
        Animated.spring(slideX, {
          toValue: 0,
          useNativeDriver: true,
          friction: 8,
        }).start();
      },
      onPanResponderTerminate: () =>
        Animated.spring(slideX, { toValue: 0, useNativeDriver: true }).start(),
    })
  ).current;
  slideAction.current = () => openNew();
  function openTime(field: "start_time" | "end_time") {
    const match = draft[field].match(/^(\d{2}):(\d{2})$/);
    setPickerHour(match ? Number(match[1]) : field === "start_time" ? 9 : 11);
    setPickerMinute(match ? Number(match[2]) : 0);
    setTimeField(field);
  }
  function commitTime() {
    if (timeField)
      update(
        timeField,
        `${String(pickerHour).padStart(2, "0")}:${String(pickerMinute).padStart(
          2,
          "0"
        )}`
      );
    setTimeField(null);
  }
  useEffect(() => {
    if (Platform.OS === "web") return;
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      (e) => setKeyboardHeight(e.endCoordinates.height)
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardHeight(0)
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const days = useMemo(
    () => dateList(startDate, endDate),
    [startDate, endDate]
  );
  const [selectedDay, setSelectedDay] = useState(startDate ?? "");
  const [items, setItems] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{
    title: string;
    message: string;
  } | null>(null);
  useEffect(() => {
    if (days.length && !days.includes(selectedDay)) setSelectedDay(days[0]);
  }, [days, selectedDay]);
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("trip_activities")
      .select(
        "id,trip_id,activity_date,title,location,description,start_time,end_time,estimated_cost,created_by"
      )
      .eq("trip_id", tripId)
      .order("activity_date", { ascending: true })
      .order("start_time", { ascending: true });
    if (queryError) {
      setError(queryError.message);
      setItems([]);
    } else setItems((data ?? []) as Activity[]);
    setLoading(false);
  }, [tripId]);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    onSyncChange?.(false);
    const refresh = () => {
      if (!active) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (active) void load();
      }, 120);
    };
    const channel = supabase.channel(
      `TripItinerary-${tripId}-${Date.now()}-${++syncSequence}`
    );
    for (const table of ["trip_activities"]) {
      channel.on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table,
          filter: `trip_id=eq.${tripId}`,
        },
        refresh
      );
      channel.on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table,
          filter: `trip_id=eq.${tripId}`,
        },
        refresh
      );
      channel.on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table },
        refresh
      );
    }
    channel.subscribe((status) => {
      if (!active) return;
      onSyncChange?.(status === "SUBSCRIBED");
      if (status === "SUBSCRIBED") refresh();
    });
    void load();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      onSyncChange?.(false);
      void supabase.removeChannel(channel);
    };
  }, [load, tripId, onSyncChange]);
  const dayItems = items
    .filter((item) => item.activity_date === selectedDay)
    .sort((a, b) =>
      (a.start_time ?? "99:99").localeCompare(b.start_time ?? "99:99")
    );
  function openNew() {
    if (!canEdit || !days.includes(selectedDay)) return;
    setEditing(null);
    setDraft({ ...EMPTY });
    setFormError("");
    setEditor(true);
  }
  function openEdit(item: Activity) {
    if (!canEdit) return;
    setEditing(item);
    setSelectedDay(item.activity_date);
    setDraft({
      title: item.title,
      location: item.location ?? "",
      description: item.description ?? "",
      start_time: item.start_time?.slice(0, 5) ?? "",
      end_time: item.end_time?.slice(0, 5) ?? "",
      estimated_cost:
        item.estimated_cost == null ? "" : String(item.estimated_cost),
    });
    setFormError("");
    setEditor(true);
  }
  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((old) => ({ ...old, [key]: value }));
    setFormError("");
  }
  async function save() {
    if (saving || !canEdit) return;
    const title = draft.title.trim();
    if (!title || title.length > 120)
      return setFormError("Enter an activity title (up to 120 characters).");
    if (
      draft.location.trim().length > 200 ||
      draft.description.trim().length > 2000
    )
      return setFormError("Location or notes are too long.");
    if (
      (draft.start_time && !validTime(draft.start_time)) ||
      (draft.end_time && !validTime(draft.end_time))
    )
      return setFormError("Use 24-hour time, e.g. 09:30 or 18:00.");
    if (draft.start_time && draft.end_time && draft.end_time < draft.start_time)
      return setFormError("End time cannot be earlier than start time.");
    const costText = draft.estimated_cost.trim();
    const cost = costText === "" ? null : Number(costText);
    if (
      cost !== null &&
      (!/^\d+(\.\d{1,2})?$/.test(costText) ||
        !Number.isFinite(cost) ||
        cost < 0 ||
        cost > 9999999999.99)
    )
      return setFormError(
        "Enter a valid nonnegative cost with up to two decimals."
      );
    setSaving(true);
    setFormError("");
    const payload = {
      title,
      activity_date: selectedDay,
      location: draft.location.trim() || null,
      description: draft.description.trim() || null,
      start_time: draft.start_time || null,
      end_time: draft.end_time || null,
      estimated_cost: cost,
    };
    try {
      if (editing) {
        const { error: updateError } = await supabase
          .from("trip_activities")
          .update(payload)
          .eq("id", editing.id)
          .eq("trip_id", tripId);
        if (updateError) throw updateError;
      } else {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError || !auth.user) throw new Error("Please sign in again.");
        const { error: insertError } = await supabase
          .from("trip_activities")
          .insert({ ...payload, trip_id: tripId, created_by: auth.user.id });
        if (insertError) throw insertError;
      }
      setEditor(false);
      setEditing(null);
      await load();
      setNotice({
        title: "Activity saved",
        message: "Your shared itinerary has been updated.",
      });
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not save activity.");
    } finally {
      setSaving(false);
    }
  }
  async function remove() {
    if (!toDelete || deleting || !canEdit) return;
    setDeleting(true);
    try {
      const { error: deleteError } = await supabase
        .from("trip_activities")
        .delete()
        .eq("id", toDelete.id)
        .eq("trip_id", tripId);
      if (deleteError) throw deleteError;
      setToDelete(null);
      await load();
      setNotice({
        title: "Activity removed",
        message: "The activity was removed from the shared itinerary.",
      });
    } catch (e) {
      setToDelete(null);
      setNotice({
        title: "Could not remove activity",
        message: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setDeleting(false);
    }
  }
  return (
    <>
      {days.length > 0 && (
        <TripMonthCalendar
          startDate={startDate}
          endDate={endDate}
          selectedDate={selectedDay}
          onSelectDate={setSelectedDay}
          activityDates={items.map((item) => item.activity_date)}
        />
      )}
      <ThemeView style={s.section}>
        <ThemeView style={s.headingRow}>
          <ThemeView style={{ flex: 1, minWidth: 0 }}>
            <ThemeText style={s.heading} numberOfLines={1} adjustsFontSizeToFit>
              Trip itinerary
            </ThemeText>
            <ThemeText style={s.subheading}>Plan each day together</ThemeText>
          </ThemeView>
          {canEdit && days.length > 0 && (
            <ThemeView
              style={s.slideTrack}
              accessibilityLabel="Slide right to add activity"
            >
              <ThemeText style={s.slideHint}>Add Activity</ThemeText>
              <ThemeIonicons
                name="chevron-forward"
                size={17}
                color={SKY}
                style={{ marginRight: 6 }}
              />
              <ThemeAnimatedView
                style={[s.slideThumb, { transform: [{ translateX: slideX }] }]}
                {...slider.panHandlers}
              >
                <ThemeIonicons name="add" size={23} color="#FFFFFF" />
              </ThemeAnimatedView>
              <ThemePressable
                onPress={openNew}
                accessibilityRole="button"
                accessibilityLabel="Add activity using keyboard"
                style={s.slideAccessible}
              />
            </ThemeView>
          )}
        </ThemeView>
        {days.length === 0 ? (
          <ThemeView style={s.card}>
            <ThemeText style={s.muted}>
              Add valid trip start and end dates to plan your itinerary.
            </ThemeText>
          </ThemeView>
        ) : (
          <>
            <ThemeView
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "flex-end",
                marginBottom: 5,
                gap: 5,
              }}
            >
              <ThemeText
                style={{
                  color: MUTED,
                  fontSize: 11,
                  fontFamily: "Poppins_400Regular",
                }}
              >
                Swipe to explore days
              </ThemeText>
              <ThemeIonicons name="arrow-forward" size={15} color={SKY} />
            </ThemeView>
            <ThemeScrollView
              horizontal
              showsHorizontalScrollIndicator={true}
              persistentScrollbar={false}
              indicatorStyle="default"
              style={{ marginBottom: 14 }}
              contentContainerStyle={{
                gap: 9,
                paddingTop: 2,
                paddingBottom: 16,
              }}
            >
              {days.map((day, index) => (
                <ThemePressable
                  key={day}
                  onPress={() => setSelectedDay(day)}
                  style={[
                    s.dayChip,
                    {
                      backgroundColor: PALETTE[index % 4].tint,
                      borderColor: PALETTE[index % 4].tint,
                    },
                    selectedDay === day && s.dayChipActive,
                  ]}
                >
                  <ThemeText
                    style={[s.dayTop, selectedDay === day && s.dayActiveText]}
                  >
                    Day {index + 1}
                  </ThemeText>
                  <ThemeText
                    style={[
                      s.dayBottom,
                      selectedDay === day && s.dayActiveText,
                    ]}
                  >
                    {dayLabel(day)}
                  </ThemeText>
                </ThemePressable>
              ))}
            </ThemeScrollView>
            <ThemeView
              style={{
                backgroundColor: "#EEE8FA",
                borderRadius: 14,
                padding: 14,
                marginBottom: 12,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
              }}
            >
              <ThemeIonicons name="calendar-outline" size={26} color="#7354B5" />
              <ThemeView style={{ flex: 1 }}>
                <ThemeText style={[s.activityTitle, { color: "#7354B5" }]}>
                  Day {days.indexOf(selectedDay) + 1} · {dayLabel(selectedDay)}
                </ThemeText>
                <ThemeText style={s.meta}>{dayItems.length} planned activities</ThemeText>
              </ThemeView>
              <ThemePressable
                accessibilityLabel="Refresh itinerary"
                onPress={() => void load()}
                style={{ padding: 10 }}
              >
                <ThemeIonicons name="refresh" size={21} color={BLUE} />
              </ThemePressable>
            </ThemeView>
            {loading ? (
              <ThemeView style={s.card}>
                <ThemeActivityIndicator color={SKY} />
                <ThemeText style={s.muted}>Loading activities...</ThemeText>
              </ThemeView>
            ) : error ? (
              <ThemeView style={s.card}>
                <ThemeText style={s.error}>{error}</ThemeText>
                <ThemePressable onPress={() => void load()} style={s.addButton}>
                  <ThemeText style={s.addText}>Retry</ThemeText>
                </ThemePressable>
              </ThemeView>
            ) : dayItems.length === 0 ? (
              <ThemeView style={s.card}>
                <ThemeIonicons name="calendar-outline" size={30} color={SKY} />
                <ThemeText style={s.emptyTitle}>No activities for this day yet</ThemeText>
                <ThemeText style={s.muted}>
                  Start planning your adventures for {dayLabel(selectedDay)}.
                </ThemeText>
                {canEdit && (
                  <ThemePressable onPress={openNew} style={s.outline}>
                    <ThemeText style={s.outlineText}>+ Add your first activity</ThemeText>
                  </ThemePressable>
                )}
              </ThemeView>
            ) : (
              dayItems.map((item, index) => (
                <ThemeView
                  key={item.id}
                  style={[
                    s.activityCard,
                    {
                      backgroundColor: PALETTE[index % 4].tint,
                      borderColor: PALETTE[index % 4].tint,
                    },
                  ]}
                >
                  <ThemeView
                    style={[s.activityIcon, { backgroundColor: "#FFFFFF" }]}
                  >
                    <ThemeIonicons
                      name="location-outline"
                      size={21}
                      color={PALETTE[index % 4].ink}
                    />
                  </ThemeView>
                  <ThemeView style={{ flex: 1 }}>
                    <ThemeText style={s.activityTitle}>{item.title}</ThemeText>
                    <ThemeText style={s.meta}>
                      {timeLabel(item.start_time)}
                      {item.end_time ? ` – ${timeLabel(item.end_time)}` : ""}
                    </ThemeText>
                    {item.location ? (
                      <ThemeText style={s.meta}>📍 {item.location}</ThemeText>
                    ) : null}
                    {item.description ? (
                      <ThemeText style={s.description}>{item.description}</ThemeText>
                    ) : null}
                    {item.estimated_cost != null ? (
                      <ThemeText style={s.cost}>
                        Estimated: {currency}{" "}
                        {Number(item.estimated_cost).toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </ThemeText>
                    ) : null}
                  </ThemeView>
                  <ThemeView style={{ gap: 8 }}>
                    <CommentButton
                      tripId={tripId}
                      targetType="activity"
                      targetId={item.id}
                      title={item.title}
                    />
                    {canEdit && (
                      <ThemeView style={{ gap: 8 }}>
                        <ThemePressable
                          style={{
                            padding: 10,
                            borderRadius: 10,
                            backgroundColor: "#FFFFFF",
                          }}
                          accessibilityLabel={`Edit ${item.title}`}
                          onPress={() => openEdit(item)}
                        >
                          <ThemeIonicons
                            name="create-outline"
                            size={20}
                            color={BLUE}
                          />
                        </ThemePressable>
                        <ThemePressable
                          style={{
                            padding: 10,
                            borderRadius: 10,
                            backgroundColor: "#FCEBEC",
                          }}
                          accessibilityLabel={`Delete ${item.title}`}
                          onPress={() => setToDelete(item)}
                        >
                          <ThemeIonicons
                            name="trash-outline"
                            size={20}
                            color="#B42336"
                          />
                        </ThemePressable>
                      </ThemeView>
                    )}
                  </ThemeView>
                </ThemeView>
              ))
            )}
          </>
        )}
        <Modal
          visible={editor}
          transparent
          animationType="fade"
          onRequestClose={() => {
            if (!saving) setEditor(false);
          }}
        >
          <ThemeKeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={s.overlay}
            keyboardVerticalOffset={0}
          >
            <ThemeView
              style={[
                s.modal,
                {
                  maxHeight: Math.max(
                    220,
                    windowHeight -
                      (keyboardHeight > 0 && Platform.OS === "android"
                        ? keyboardHeight
                        : 0) -
                      36
                  ),
                },
              ]}
            >
              <ThemeView style={s.modalHeader}>
                <ThemeView style={{ flex: 1 }}>
                  <ThemeText style={s.modalTitle}>
                    {editing ? "Edit activity" : "Add activity"}
                  </ThemeText>
                  <ThemeText style={s.subheading}>
                    {dayLabel(selectedDay)} · Shared trip itinerary
                  </ThemeText>
                </ThemeView>
                <ThemePressable disabled={saving} onPress={() => setEditor(false)}>
                  <ThemeIonicons name="close" size={24} color={NAVY} />
                </ThemePressable>
              </ThemeView>
              <ThemeScrollView
                keyboardShouldPersistTaps="always"
                keyboardDismissMode="interactive"
                automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
                style={{ flexShrink: 1 }}
                contentContainerStyle={{ padding: 20, paddingBottom: 35 }}
              >
                <ThemeText style={s.fieldLabel}>Activity title *</ThemeText>
                <ThemeTextInput
                  style={s.input}
                  placeholderTextColor={MUTED}
                  placeholder="e.g. Explore Shibuya"
                  value={draft.title}
                  onChangeText={(v) => update("title", v)}
                  maxLength={120}
                />
                <ThemeText style={s.fieldLabel}>Location</ThemeText>
                <ThemeTextInput
                  style={s.input}
                  placeholderTextColor={MUTED}
                  placeholder="e.g. Shibuya, Tokyo"
                  value={draft.location}
                  onChangeText={(v) => update("location", v)}
                  maxLength={200}
                />
                <ThemeView style={{ flexDirection: "row", gap: 10 }}>
                  {(["start_time", "end_time"] as const).map((field) => (
                    <ThemeView key={field} style={{ flex: 1 }}>
                      <ThemeText style={s.fieldLabel}>
                        {field === "start_time" ? "Start time" : "End time"}
                      </ThemeText>
                      <ThemePressable
                        onPress={() => openTime(field)}
                        style={[s.input, s.timeButton]}
                        accessibilityRole="button"
                      >
                        <ThemeText
                          style={{
                            color: draft[field] ? NAVY : MUTED,
                            fontFamily: "Poppins_400Regular",
                            fontSize: 13,
                          }}
                        >
                          {draft[field] || "Select time"}
                        </ThemeText>
                        <ThemeIonicons name="time-outline" size={19} color={BLUE} />
                      </ThemePressable>
                    </ThemeView>
                  ))}
                </ThemeView>
                <ThemeText style={s.fieldLabel}>Estimated cost ({currency})</ThemeText>
                <ThemeTextInput
                  style={s.input}
                  placeholderTextColor={MUTED}
                  placeholder="0.00 (optional)"
                  keyboardType="decimal-pad"
                  value={draft.estimated_cost}
                  onChangeText={(v) => update("estimated_cost", v)}
                />
                <ThemeText style={s.fieldLabel}>Notes</ThemeText>
                <ThemeTextInput
                  style={[s.input, { minHeight: 85, textAlignVertical: "top" }]}
                  multiline
                  placeholderTextColor={MUTED}
                  placeholder="Any details to remember?"
                  value={draft.description}
                  onChangeText={(v) => update("description", v)}
                  maxLength={2000}
                />
                {formError ? <ThemeText style={s.error}>{formError}</ThemeText> : null}
                <ThemeView style={s.actions}>
                  <ThemePressable
                    disabled={saving}
                    onPress={() => setEditor(false)}
                    style={s.cancel}
                  >
                    <ThemeText style={s.cancelText}>Cancel</ThemeText>
                  </ThemePressable>
                  <ThemePressable
                    disabled={saving}
                    onPress={() => void save()}
                    style={[s.save, saving && { opacity: 0.6 }]}
                  >
                    {saving ? (
                      <ThemeActivityIndicator color="#FFF" />
                    ) : (
                      <ThemeText style={s.saveText}>Save Activity</ThemeText>
                    )}
                  </ThemePressable>
                </ThemeView>
              </ThemeScrollView>
            </ThemeView>
          </ThemeKeyboardAvoidingView>
        </Modal>
        <Modal
          visible={timeField !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setTimeField(null)}
        >
          <ThemeView style={s.overlay}>
            <ThemeView style={[s.modal, { maxWidth: 370, padding: 20 }]}>
              <ThemeText style={s.modalTitle}>
                Select {timeField === "start_time" ? "start" : "end"} time
              </ThemeText>
              <ThemeText style={[s.subheading, { marginBottom: 14 }]}>
                Choose hour and minute (24-hour format)
              </ThemeText>
              <ThemeView style={{ flexDirection: "row", gap: 12 }}>
                <ThemeView style={{ flex: 1 }}>
                  <ThemeText style={s.fieldLabel}>Hour</ThemeText>
                  <ThemeScrollView style={s.timeOptions} nestedScrollEnabled>
                    {Array.from({ length: 24 }, (_, i) => (
                      <ThemePressable
                        key={i}
                        onPress={() => setPickerHour(i)}
                        style={[
                          s.timeOption,
                          pickerHour === i && s.timeSelected,
                        ]}
                      >
                        <ThemeText
                          style={{
                            color: pickerHour === i ? "#FFF" : NAVY,
                            textAlign: "center",
                          }}
                        >
                          {String(i).padStart(2, "0")}
                        </ThemeText>
                      </ThemePressable>
                    ))}
                  </ThemeScrollView>
                </ThemeView>
                <ThemeView style={{ flex: 1 }}>
                  <ThemeText style={s.fieldLabel}>Minute</ThemeText>
                  <ThemeScrollView style={s.timeOptions} nestedScrollEnabled>
                    {Array.from({ length: 60 }, (_, i) => (
                      <ThemePressable
                        key={i}
                        onPress={() => setPickerMinute(i)}
                        style={[
                          s.timeOption,
                          pickerMinute === i && s.timeSelected,
                        ]}
                      >
                        <ThemeText
                          style={{
                            color: pickerMinute === i ? "#FFF" : NAVY,
                            textAlign: "center",
                          }}
                        >
                          {String(i).padStart(2, "0")}
                        </ThemeText>
                      </ThemePressable>
                    ))}
                  </ThemeScrollView>
                </ThemeView>
              </ThemeView>
              <ThemeText style={[s.heading, { textAlign: "center", marginTop: 12 }]}>
                {String(pickerHour).padStart(2, "0")}:
                {String(pickerMinute).padStart(2, "0")}
              </ThemeText>
              <ThemeView style={s.actions}>
                <ThemePressable
                  style={s.cancel}
                  onPress={() => {
                    if (timeField) update(timeField, "");
                    setTimeField(null);
                  }}
                >
                  <ThemeText style={s.cancelText}>Clear</ThemeText>
                </ThemePressable>
                <ThemePressable style={s.save} onPress={commitTime}>
                  <ThemeText style={s.saveText}>Set time</ThemeText>
                </ThemePressable>
              </ThemeView>
            </ThemeView>
          </ThemeView>
        </Modal>
        <Modal
          visible={toDelete !== null}
          transparent
          animationType="fade"
          onRequestClose={() => {
            if (!deleting) setToDelete(null);
          }}
        >
          <ThemeView style={s.overlay}>
            <ThemeView style={s.modal}>
              <ThemeView style={{ padding: 24, alignItems: "center" }}>
                <ThemeView style={s.activityIcon}>
                  <ThemeIonicons name="trash-outline" size={28} color={BLUE} />
                </ThemeView>
                <ThemeText style={s.modalTitle}>Delete activity?</ThemeText>
                <ThemeText style={[s.muted, { textAlign: "center", marginTop: 10 }]}>
                  Remove “{toDelete?.title}” from the shared itinerary?
                </ThemeText>
                <ThemeView style={s.actions}>
                  <ThemePressable
                    disabled={deleting}
                    onPress={() => setToDelete(null)}
                    style={s.cancel}
                  >
                    <ThemeText style={s.cancelText}>Cancel</ThemeText>
                  </ThemePressable>
                  <ThemePressable
                    disabled={deleting}
                    onPress={() => void remove()}
                    style={s.save}
                  >
                    {deleting ? (
                      <ThemeActivityIndicator color="#FFF" />
                    ) : (
                      <ThemeText style={s.saveText}>Delete Activity</ThemeText>
                    )}
                  </ThemePressable>
                </ThemeView>
              </ThemeView>
            </ThemeView>
          </ThemeView>
        </Modal>
        <Modal
          visible={notice !== null}
          transparent
          animationType={Platform.OS === "web" ? "none" : "fade"}
          onRequestClose={() => setNotice(null)}
        >
          <ThemeView style={s.overlay}>
            <ThemeView style={s.modal}>
              <ThemeView style={s.modalHeader}>
                <ThemeView style={{ flex: 1 }}>
                  <ThemeText style={s.modalTitle}>{notice?.title}</ThemeText>
                  <ThemeText style={s.subheading}>{notice?.message}</ThemeText>
                </ThemeView>
                <ThemePressable onPress={() => setNotice(null)}>
                  <ThemeIonicons name="close" size={22} color={NAVY} />
                </ThemePressable>
              </ThemeView>
              <ThemeView style={{ padding: 20, alignItems: "center" }}>
                <ThemeIonicons
                  name={
                    notice?.title.startsWith("Could not")
                      ? "alert-circle-outline"
                      : "checkmark-circle-outline"
                  }
                  size={52}
                  color={BLUE}
                />
                <ThemePressable
                  onPress={() => setNotice(null)}
                  style={[s.save, { alignSelf: "stretch", marginTop: 18 }]}
                >
                  <ThemeText style={s.saveText}>Done</ThemeText>
                </ThemePressable>
              </ThemeView>
            </ThemeView>
          </ThemeView>
        </Modal>
      </ThemeView>
    </>
  );
}
const s = StyleSheet.create({
  section: { marginBottom: 24 },
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 14,
  },
  heading: { fontFamily: "Poppins_700Bold", fontSize: 18, color: NAVY },
  subheading: { fontFamily: "Poppins_400Regular", fontSize: 12, color: MUTED },
  slideTrack: {
    width: 151,
    height: 44,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: "#F8FCFE",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  slideHint: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    color: BLUE,
    marginRight: 5,
  },
  slideThumb: {
    position: "absolute",
    left: 3,
    top: 3,
    width: 37,
    height: 36,
    borderRadius: 20,
    backgroundColor: BLUE,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  slideAccessible: {
    position: "absolute",
    right: 0,
    top: 0,
    height: 44,
    width: 28,
  },
  timeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  timeOptions: {
    maxHeight: 192,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
  },
  timeOption: { paddingVertical: 10, borderRadius: 7 },
  timeSelected: { backgroundColor: BLUE },
  addButton: {
    backgroundColor: BLUE,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
  },
  addText: { color: "#FFF", fontFamily: "Poppins_600SemiBold", fontSize: 12 },
  dayChip: {
    minWidth: 86,
    padding: 11,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: "#FFF",
    alignItems: "center",
  },
  dayChipActive: { backgroundColor: BLUE, borderColor: BLUE },
  dayTop: { color: NAVY, fontFamily: "Poppins_600SemiBold", fontSize: 12 },
  dayBottom: { color: MUTED, fontFamily: "Poppins_400Regular", fontSize: 11 },
  dayActiveText: { color: "#FFF" },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 18,
    padding: 22,
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderColor: BORDER,
  },
  muted: { color: MUTED, fontFamily: "Poppins_400Regular", fontSize: 12 },
  error: {
    color: "#B42336",
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    marginTop: 10,
  },
  emptyTitle: { color: NAVY, fontFamily: "Poppins_600SemiBold", fontSize: 15 },
  outline: {
    borderColor: BORDER,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginTop: 6,
  },
  outlineText: { color: BLUE, fontFamily: "Poppins_600SemiBold", fontSize: 12 },
  activityCard: {
    backgroundColor: "#FFF",
    borderRadius: 17,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: BORDER,
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  activityIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#E6F4FE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  activityTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: NAVY,
  },
  meta: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: MUTED,
    marginTop: 3,
  },
  description: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: NAVY,
    marginTop: 8,
  },
  cost: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: BLUE,
    marginTop: 8,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,20,45,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  modal: {
    backgroundColor: "#FFF",
    borderRadius: 22,
    width: "100%",
    maxWidth: 530,
    overflow: "hidden",
  },
  modalHeader: {
    padding: 20,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#E4EDF2",
  },
  modalTitle: { fontFamily: "Poppins_700Bold", fontSize: 20, color: NAVY },
  fieldLabel: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: NAVY,
    marginBottom: 6,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: "#F8FBFD",
    borderRadius: 12,
    padding: 12,
    color: NAVY,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
  },
  actions: { flexDirection: "row", gap: 10, marginTop: 20, width: "100%" },
  cancel: {
    flex: 1,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  cancelText: { fontFamily: "Poppins_600SemiBold", fontSize: 12, color: BLUE },
  save: {
    flex: 1,
    backgroundColor: BLUE,
    padding: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: { color: "#FFF", fontFamily: "Poppins_600SemiBold", fontSize: 12 },
});
