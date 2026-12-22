import { ThemeView, ThemeText, ThemePressable, ThemeScrollView, ThemeTextInput, ThemeKeyboardAvoidingView, ThemeActivityIndicator, ThemeIonicons } from "@/components/ThemedPrimitives";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type Kind = "trip_codes" | "accommodations" | "transportation";
type Item = Record<string, any> & { id: string };
type Field = {
  key: string;
  label: string;
  hint?: string;
  numeric?: boolean;
  multiline?: boolean;
  dateMode?: "date" | "datetime";
};
const NAVY = "#001B48",
  BLUE = "#02457A",
  SKY = "#018ABE",
  MUTED = "#58788D",
  BORDER = "#C7DCE5";
const sections: Record<
  Kind,
  { title: string; subtitle: string; fields: Field[] }
> = {
  trip_codes: {
    title: "Travel Deals & Promos",
    subtitle:
      "Save offers from Klook, Agoda, Airbnb and other providers. Verify expiry and eligibility before using.",
    fields: [
      { key: "provider", label: "Provider", hint: "Klook, Agoda, Airbnb..." },
      { key: "code", label: "Promo code", hint: "Enter a real code you have" },
      {
        key: "note",
        label: "Terms, expiry or link",
        hint: "Where the offer came from and when it expires",
        multiline: true,
      },
    ],
  },
  accommodations: {
    title: "Accommodations",
    subtitle: "Keep lodging, check-in details and reservations together.",
    fields: [
      {
        key: "name",
        label: "Accommodation name",
        hint: "Hotel or homestay name",
      },
      { key: "address", label: "Address", hint: "Street, city, country" },
      { key: "check_in", label: "Check-in date", dateMode: "date" },
      { key: "check_out", label: "Check-out date", dateMode: "date" },
      {
        key: "price_per_night",
        label: "Price per night",
        hint: "0.00",
        numeric: true,
      },
      { key: "rating", label: "Rating (0–5)", hint: "4", numeric: true },
      {
        key: "confirmation_no",
        label: "Booking reference",
        hint: "Reservation confirmation number",
      },
      { key: "booking_url", label: "Booking link", hint: "https://..." },
      {
        key: "notes",
        label: "Notes",
        hint: "Check-in instructions or contact information",
        multiline: true,
      },
    ],
  },
  transportation: {
    title: "Transportation",
    subtitle: "Organize flights, transfers, trains, buses and local transport.",
    fields: [
      {
        key: "name",
        label: "Transportation name",
        hint: "Flight PR123 or airport transfer",
      },
      {
        key: "type",
        label: "Type",
        hint: "flight, bus, train, ferry, car, van, taxi, other",
      },
      { key: "from_label", label: "From", hint: "Departure location" },
      { key: "to_label", label: "To", hint: "Arrival location" },
      {
        key: "departure_at",
        label: "Departure date & time",
        dateMode: "datetime",
      },
      { key: "arrival_at", label: "Arrival date & time", dateMode: "datetime" },
      { key: "cost", label: "Cost", hint: "0.00", numeric: true },
      {
        key: "booking_ref",
        label: "Booking reference",
        hint: "Ticket or reservation number",
      },
      {
        key: "details",
        label: "Route details",
        hint: "Terminal, vehicle or duration",
      },
      {
        key: "notes",
        label: "Notes",
        hint: "Luggage allowance or meeting point",
        multiline: true,
      },
    ],
  },
};
const pad = (n: number) => String(n).padStart(2, "0");
const datePart = (value: string) => value?.slice(0, 10) || "";
const displayDateTime = (value: string) => {
  if (!value) return "Select date and time";
  const match = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);
  if (!match) return value;
  return `${match[1]}  •  ${match[2]}:${match[3]}`;
};
const localOffsetIso = (date: string, time: string) => {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  const dt = new Date(y, m - 1, d, h, min, 0);
  const offset = -dt.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  return `${date}T${time}:00${sign}${pad(
    Math.floor(Math.abs(offset) / 60)
  )}:${pad(Math.abs(offset) % 60)}`;
};
function DateCalendar({
  value,
  onChange,
  mode,
}: {
  value: string;
  onChange: (v: string) => void;
  mode: "date" | "datetime";
}) {
  const initial = datePart(value);
  const now = new Date();
  const [month, setMonth] = useState(() => {
    const d = initial ? new Date(`${initial}T12:00:00`) : now;
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [time, setTime] = useState(() => {
    const match = value.match(/T(\d{2}:\d{2})/);
    return match ? match[1] : "09:00";
  });
  const year = month.getFullYear(),
    m = month.getMonth();
  const days = new Date(year, m + 1, 0).getDate();
  const offset = new Date(year, m, 1).getDay();
  const pick = (day: number) => {
    const date = `${year}-${pad(m + 1)}-${pad(day)}`;
    onChange(mode === "datetime" ? localOffsetIso(date, time) : date);
  };
  const changeTime = (part: "hour" | "minute", delta: number) => {
    const [h, minute] = time.split(":").map(Number);
    const next =
      part === "hour"
        ? `${pad((h + delta + 24) % 24)}:${pad(minute)}`
        : `${pad(h)}:${pad((minute + delta + 60) % 60)}`;
    setTime(next);
    if (initial) onChange(localOffsetIso(initial, next));
  };
  return (
    <ThemeView style={s.calendarBox}>
      <ThemeView style={s.calendarHeader}>
        <ThemePressable
          onPress={() => setMonth(new Date(year, m - 1, 1))}
          style={s.monthButton}
        >
          <ThemeIonicons name="chevron-back" size={18} color={BLUE} />
        </ThemePressable>
        <ThemeText style={s.monthTitle}>
          {month.toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
          })}
        </ThemeText>
        <ThemePressable
          onPress={() => setMonth(new Date(year, m + 1, 1))}
          style={s.monthButton}
        >
          <ThemeIonicons name="chevron-forward" size={18} color={BLUE} />
        </ThemePressable>
      </ThemeView>
      <ThemeView style={s.calendarGrid}>
        {["S", "M", "T", "W", "T", "F", "S"].map((label, i) => (
          <ThemeView key={`head-${i}`} style={s.dayCell}>
            <ThemeText style={s.weekday}>{label}</ThemeText>
          </ThemeView>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <ThemeView key={`blank-${i}`} style={s.dayCell} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const day = i + 1;
          const selected = initial === `${year}-${pad(m + 1)}-${pad(day)}`;
          return (
            <ThemePressable
              key={day}
              onPress={() => pick(day)}
              style={[s.dayCell, s.dayTap, selected && s.daySelected]}
            >
              <ThemeText style={[s.dayText, selected && s.daySelectedText]}>
                {day}
              </ThemeText>
            </ThemePressable>
          );
        })}
      </ThemeView>
      {mode === "datetime" && (
        <ThemeView style={s.timeArea}>
          <ThemeText style={s.label}>Time (24-hour)</ThemeText>
          <ThemeView style={s.timeRow}>
            <ThemeView style={s.timeControl}>
              <ThemePressable
                onPress={() => changeTime("hour", -1)}
                style={s.timeAdjust}
              >
                <ThemeIonicons name="remove" color={BLUE} size={18} />
              </ThemePressable>
              <ThemeText style={s.timeValue}>{time.slice(0, 2)}</ThemeText>
              <ThemePressable
                onPress={() => changeTime("hour", 1)}
                style={s.timeAdjust}
              >
                <ThemeIonicons name="add" color={BLUE} size={18} />
              </ThemePressable>
            </ThemeView>
            <ThemeText style={s.timeValue}>:</ThemeText>
            <ThemeView style={s.timeControl}>
              <ThemePressable
                onPress={() => changeTime("minute", -5)}
                style={s.timeAdjust}
              >
                <ThemeIonicons name="remove" color={BLUE} size={18} />
              </ThemePressable>
              <ThemeText style={s.timeValue}>{time.slice(3, 5)}</ThemeText>
              <ThemePressable
                onPress={() => changeTime("minute", 5)}
                style={s.timeAdjust}
              >
                <ThemeIonicons name="add" color={BLUE} size={18} />
              </ThemePressable>
            </ThemeView>
          </ThemeView>
          <ThemeText style={s.timeNote}>
            Time uses your device's timezone. For trips abroad, confirm the
            timezone before saving.
          </ThemeText>
        </ThemeView>
      )}
    </ThemeView>
  );
}
const validDate = (v: string) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v);
const validDateTime = (v: string) =>
  !v || (!Number.isNaN(Date.parse(v)) && /(?:Z|[+-]\d\d:\d\d)$/.test(v));

export default function TripExtras({
  tripId,
  currency = "PHP",
  canEdit = false,
}: {
  tripId: string;
  currency?: string;
  canEdit?: boolean;
}) {
  const [rows, setRows] = useState<Record<Kind, Item[]>>({
    trip_codes: [],
    accommodations: [],
    transportation: [],
  });
  const [busy, setBusy] = useState(false),
    [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [kind, setKind] = useState<Kind | null>(null),
    [editing, setEditing] = useState<Item | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<{ kind: Kind; item: Item } | null>(
    null
  );
  const [notice, setNotice] = useState("");
  const [activeDate, setActiveDate] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!tripId) return;
    setBusy(true);
    setError("");
    try {
      const result = await Promise.all(
        (Object.keys(sections) as Kind[]).map(async (table) => {
          const { data, error } = await supabase
            .from(table)
            .select("*")
            .eq("trip_id", tripId)
            .order("created_at", { ascending: false });
          if (error) throw error;
          return [table, data || []] as const;
        })
      );
      setRows(Object.fromEntries(result) as Record<Kind, Item[]>);
    } catch (e: any) {
      setError(e?.message || "Unable to load trip details.");
    } finally {
      setBusy(false);
    }
  }, [tripId]);
  useEffect(() => {
    void load();
  }, [load]);
  const open = (k: Kind, item: Item | null = null) => {
    setKind(k);
    setEditing(item);
    setError("");
    setActiveDate(null);
    setValues(
      Object.fromEntries(
        sections[k].fields.map((f) => [
          f.key,
          item?.[f.key] == null ? "" : String(item[f.key]),
        ])
      )
    );
  };
  const save = async () => {
    if (!kind || saving) return;
    const fields = sections[kind].fields;
    if (
      kind === "accommodations" &&
      (!validDate(values.check_in) || !validDate(values.check_out))
    ) {
      setError("Dates must use YYYY-MM-DD.");
      return;
    }
    if (
      kind === "transportation" &&
      (!validDateTime(values.departure_at) || !validDateTime(values.arrival_at))
    ) {
      setError(
        "Use a date and time with timezone, e.g. 2027-03-15T09:00:00+09:00."
      );
      return;
    }
    if (
      kind === "transportation" &&
      values.departure_at &&
      values.arrival_at &&
      Date.parse(values.arrival_at) < Date.parse(values.departure_at)
    ) {
      setError("Arrival must be after departure.");
      return;
    }
    if (
      kind === "transportation" &&
      values.type &&
      ![
        "flight",
        "bus",
        "train",
        "ferry",
        "car",
        "van",
        "taxi",
        "other",
      ].includes(values.type.toLowerCase().trim())
    ) {
      setError(
        "Transportation type must be flight, bus, train, ferry, car, van, taxi or other."
      );
      return;
    }
    const payload: Record<string, any> = { trip_id: tripId };
    for (const f of fields) {
      const value = (values[f.key] || "").trim();
      payload[f.key] = value
        ? f.numeric
          ? Number(value)
          : f.key === "type"
          ? value.toLowerCase()
          : value
        : null;
      if (
        f.numeric &&
        value &&
        (!Number.isFinite(payload[f.key]) || Number(value) < 0)
      ) {
        setError(`${f.label} must be a valid nonnegative number.`);
        return;
      }
    }
    if (
      kind === "accommodations" &&
      payload.rating != null &&
      (!Number.isInteger(payload.rating) || payload.rating > 5)
    ) {
      setError("Rating must be a whole number from 0 to 5.");
      return;
    }
    if (
      kind === "accommodations" &&
      payload.check_in &&
      payload.check_out &&
      payload.check_out < payload.check_in
    ) {
      setError("Check-out must be after check-in.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const query = editing
        ? supabase
            .from(kind)
            .update(payload)
            .eq("id", editing.id)
            .eq("trip_id", tripId)
        : supabase.from(kind).insert(payload);
      const { error } = await query;
      if (error) throw error;
      setKind(null);
      setEditing(null);
      setNotice(
        editing ? "Changes saved successfully." : "Added to the shared trip."
      );
      await load();
    } catch (e: any) {
      setError(e?.message || "Could not save.");
    } finally {
      setSaving(false);
    }
  };
  const remove = async () => {
    if (!confirm || saving) return;
    setSaving(true);
    setError("");
    try {
      const { error } = await supabase
        .from(confirm.kind)
        .delete()
        .eq("id", confirm.item.id)
        .eq("trip_id", tripId);
      if (error) throw error;
      setConfirm(null);
      setNotice("Item removed.");
      await load();
    } catch (e: any) {
      setConfirm(null);
      setNotice(e?.message || "Could not delete item.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <ThemeView style={s.root}>
      {busy && <ThemeActivityIndicator color={SKY} />}
      {!!error && !kind && <ThemeText style={s.error}>{error}</ThemeText>}
      <ThemePressable onPress={() => void load()} style={s.refresh}>
        <ThemeIonicons name="refresh" size={16} color={BLUE} />
        <ThemeText style={s.link}>Refresh shared details</ThemeText>
      </ThemePressable>
      {(Object.keys(sections) as Kind[]).map((k) => (
        <ThemeView key={k} style={s.section}>
          <ThemeView style={s.sectionHeader}>
            <ThemeText style={s.heading}>{sections[k].title}</ThemeText>
            {canEdit && (
              <ThemePressable
                style={s.addCompact}
                onPress={() => open(k)}
                accessibilityRole="button"
                accessibilityLabel={`Add ${
                  k === "trip_codes"
                    ? "travel deal"
                    : k === "accommodations"
                    ? "accommodation"
                    : "transportation"
                }`}
              >
                <ThemeIonicons name="add" color={BLUE} size={18} />
                <ThemeText style={s.addCompactText}>Add</ThemeText>
              </ThemePressable>
            )}
          </ThemeView>
          <ThemeText style={s.muted}>{sections[k].subtitle}</ThemeText>
          {rows[k].length === 0 ? (
            <ThemeText style={s.empty}>No entries added yet.</ThemeText>
          ) : (
            rows[k].map((item) => {
              const detailRows: {
                icon: string;
                label: string;
                value: string;
              }[] = [];
              const addDetail = (icon: string, label: string, value: any) => {
                if (
                  value !== null &&
                  value !== undefined &&
                  String(value).trim() !== ""
                )
                  detailRows.push({ icon, label, value: String(value) });
              };
              const readableDate = (value: any) => {
                if (!value) return "";
                const raw = String(value);
                const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
                if (!match) return raw;
                const dt = new Date(
                  Number(match[1]),
                  Number(match[2]) - 1,
                  Number(match[3])
                );
                const date = dt.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                });
                const time = raw.match(/T(\d{2}):(\d{2})/);
                if (!time) return date;
                const hour = Number(time[1]);
                return `${date} · ${hour % 12 || 12}:${time[2]} ${
                  hour >= 12 ? "PM" : "AM"
                }`;
              };
              if (k === "trip_codes") {
                addDetail("pricetag-outline", "Provider", item.provider);
                addDetail("ticket-outline", "Promo code", item.code);
                addDetail(
                  "information-circle-outline",
                  "Terms / expiry / link",
                  item.note
                );
              } else if (k === "accommodations") {
                addDetail("location-outline", "Address", item.address);
                addDetail(
                  "calendar-outline",
                  "Check-in",
                  readableDate(item.check_in)
                );
                addDetail(
                  "calendar-outline",
                  "Check-out",
                  readableDate(item.check_out)
                );
                addDetail(
                  "cash-outline",
                  "Price per night",
                  item.price_per_night != null
                    ? `${currency} ${item.price_per_night}`
                    : ""
                );
                addDetail(
                  "star-outline",
                  "Rating",
                  item.rating != null ? `${item.rating} / 5` : ""
                );
                addDetail(
                  "document-text-outline",
                  "Booking reference",
                  item.confirmation_no
                );
                addDetail("link-outline", "Booking link", item.booking_url);
                addDetail("reader-outline", "Notes", item.notes);
              } else {
                addDetail("options-outline", "Type", item.type);
                addDetail("navigate-outline", "From", item.from_label);
                addDetail("location-outline", "To", item.to_label);
                addDetail(
                  "calendar-outline",
                  "Departure",
                  readableDate(item.departure_at)
                );
                addDetail(
                  "calendar-outline",
                  "Arrival",
                  readableDate(item.arrival_at)
                );
                addDetail(
                  "cash-outline",
                  "Cost",
                  item.cost != null ? `${currency} ${item.cost}` : ""
                );
                addDetail(
                  "document-text-outline",
                  "Booking reference",
                  item.booking_ref
                );
                addDetail("map-outline", "Route details", item.details);
                addDetail("reader-outline", "Notes", item.notes);
              }
              return (
                <ThemeView key={item.id} style={s.item}>
                  <ThemeView style={s.itemBody}>
                    <ThemeView style={s.itemHeader}>
                      <ThemeText style={s.itemTitle}>
                        {k === "trip_codes"
                          ? item.code || item.provider || "Travel deal"
                          : item.name ||
                            (k === "accommodations"
                              ? "Accommodation"
                              : "Transportation")}
                      </ThemeText>
                      {canEdit && (
                        <ThemeView style={s.actions}>
                          <ThemePressable
                            style={s.actionButton}
                            onPress={() => open(k, item)}
                            accessibilityRole="button"
                            accessibilityLabel="Edit item"
                          >
                            <ThemeIonicons
                              name="create-outline"
                              size={20}
                              color={BLUE}
                            />
                          </ThemePressable>
                          <ThemePressable
                            style={s.actionButton}
                            onPress={() => setConfirm({ kind: k, item })}
                            accessibilityRole="button"
                            accessibilityLabel="Delete item"
                          >
                            <ThemeIonicons
                              name="trash-outline"
                              size={19}
                              color="#B42336"
                            />
                          </ThemePressable>
                        </ThemeView>
                      )}
                    </ThemeView>
                    {detailRows.length > 0 ? (
                      <ThemeView style={s.detailList}>
                        {detailRows.map((detail, index) => (
                          <ThemeView
                            key={`${detail.label}-${index}`}
                            style={s.detailRow}
                          >
                            <ThemeIonicons
                              name={detail.icon as any}
                              size={16}
                              color={SKY}
                              style={s.detailIcon}
                            />
                            <ThemeView style={s.detailContent}>
                              <ThemeText style={s.detailLabel}>{detail.label}</ThemeText>
                              <ThemeText style={s.detailValue} selectable>
                                {detail.value}
                              </ThemeText>
                            </ThemeView>
                          </ThemeView>
                        ))}
                      </ThemeView>
                    ) : (
                      <ThemeText style={s.muted}>
                        No additional details provided.
                      </ThemeText>
                    )}
                  </ThemeView>
                </ThemeView>
              );
            })
          )}
        </ThemeView>
      ))}
      <Modal
        visible={!!kind}
        transparent
        animationType="fade"
        onRequestClose={() => setKind(null)}
      >
        <ThemeKeyboardAvoidingView
          style={s.overlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ThemeView style={s.modal}>
            <ThemeView style={s.modalHeader}>
              <ThemeText style={s.modalTitle}>
                {editing ? "Edit" : "Add"} {kind ? sections[kind].title : ""}
              </ThemeText>
              <ThemePressable onPress={() => setKind(null)}>
                <ThemeIonicons name="close" color={NAVY} size={26} />
              </ThemePressable>
            </ThemeView>
            <ThemeScrollView
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              contentContainerStyle={s.form}
              showsVerticalScrollIndicator
            >
              {kind &&
                sections[kind].fields.map((f) => (
                  <ThemeView key={f.key} style={s.field}>
                    <ThemeText style={s.label}>
                      {f.label} <ThemeText style={s.optional}>(optional)</ThemeText>
                    </ThemeText>
                    {f.dateMode ? (
                      <>
                        <ThemePressable
                          accessibilityRole="button"
                          accessibilityLabel={`Choose ${f.label}`}
                          style={s.dateButton}
                          onPress={() =>
                            setActiveDate(activeDate === f.key ? null : f.key)
                          }
                        >
                          <ThemeIonicons
                            name="calendar-outline"
                            size={20}
                            color={SKY}
                          />
                          <ThemeText
                            style={[
                              s.dateText,
                              !values[f.key] && { color: MUTED },
                            ]}
                          >
                            {f.dateMode === "datetime"
                              ? displayDateTime(values[f.key])
                              : values[f.key] || "Select date"}
                          </ThemeText>
                          <ThemeIonicons
                            name={
                              activeDate === f.key
                                ? "chevron-up"
                                : "chevron-down"
                            }
                            size={18}
                            color={BLUE}
                          />
                        </ThemePressable>
                        {activeDate === f.key && (
                          <DateCalendar
                            key={`${kind}-${f.key}-${editing?.id || "new"}`}
                            mode={f.dateMode}
                            value={values[f.key] || ""}
                            onChange={(v) =>
                              setValues((old) => ({ ...old, [f.key]: v }))
                            }
                          />
                        )}
                      </>
                    ) : (
                      <ThemeTextInput
                        style={[s.input, f.multiline && s.multi]}
                        placeholder={f.hint || f.label}
                        placeholderTextColor={MUTED}
                        value={values[f.key] || ""}
                        onChangeText={(v) =>
                          setValues((old) => ({ ...old, [f.key]: v }))
                        }
                        multiline={f.multiline}
                        textAlignVertical={f.multiline ? "top" : "center"}
                        keyboardType={f.numeric ? "decimal-pad" : "default"}
                        autoCapitalize={
                          f.key === "code" ? "characters" : "sentences"
                        }
                      />
                    )}
                  </ThemeView>
                ))}
              {!!error && <ThemeText style={s.error}>{error}</ThemeText>}
              <ThemePressable
                style={s.primary}
                disabled={saving}
                onPress={() => void save()}
              >
                <ThemeText style={s.primaryText}>
                  {saving ? "Saving..." : "Save details"}
                </ThemeText>
              </ThemePressable>
            </ThemeScrollView>
          </ThemeView>
        </ThemeKeyboardAvoidingView>
      </Modal>
      <Modal
        visible={!!confirm}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirm(null)}
      >
        <ThemeView style={s.overlay}>
          <ThemeView style={s.confirm}>
            <ThemeText style={s.modalTitle}>Remove this item?</ThemeText>
            <ThemeText style={s.muted}>
              This will remove the entry from the shared trip for all confirmed
              members.
            </ThemeText>
            <ThemeView style={s.buttons}>
              <ThemePressable style={s.secondary} onPress={() => setConfirm(null)}>
                <ThemeText style={s.link}>Cancel</ThemeText>
              </ThemePressable>
              <ThemePressable
                style={s.danger}
                onPress={() => void remove()}
                disabled={saving}
              >
                <ThemeText style={s.primaryText}>
                  {saving ? "Removing..." : "Remove"}
                </ThemeText>
              </ThemePressable>
            </ThemeView>
          </ThemeView>
        </ThemeView>
      </Modal>
      <Modal
        visible={!!notice}
        transparent
        animationType="fade"
        onRequestClose={() => setNotice("")}
      >
        <ThemeView style={s.overlay}>
          <ThemeView style={s.confirm}>
            <ThemeText style={s.modalTitle}>Plannerly</ThemeText>
            <ThemeText style={s.muted}>{notice}</ThemeText>
            <ThemePressable style={s.primary} onPress={() => setNotice("")}>
              <ThemeText style={s.primaryText}>Done</ThemeText>
            </ThemePressable>
          </ThemeView>
        </ThemeView>
      </Modal>
    </ThemeView>
  );
}
const s = StyleSheet.create({
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  addCompact: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    minHeight: 36,
    borderRadius: 11,
  },
  addCompactText: { color: BLUE, fontSize: 13, fontWeight: "700" },
  itemBody: { flex: 1, minWidth: 0 },
  itemHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 6,
  },
  actionButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
  },
  detailList: { gap: 10, marginTop: 8 },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    paddingVertical: 5,
    borderTopWidth: 1,
    borderTopColor: "#EAF1F5",
  },
  detailIcon: { marginTop: 3 },
  detailContent: { flex: 1, minWidth: 0, gap: 2 },
  detailLabel: { fontSize: 11, fontWeight: "700", color: MUTED },
  detailValue: { fontSize: 13, lineHeight: 19, color: NAVY, flexShrink: 1 },
  calendarBox: {
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: "#F7FAFC",
    borderRadius: 14,
    padding: 10,
    gap: 10,
  },
  calendarHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  monthButton: { padding: 9 },
  monthTitle: { color: NAVY, fontWeight: "700", fontSize: 15 },
  calendarGrid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: {
    width: "14.2857%",
    height: 39,
    justifyContent: "center",
    alignItems: "center",
  },
  dayTap: { borderRadius: 9 },
  daySelected: { backgroundColor: BLUE },
  dayText: { color: NAVY, fontSize: 14 },
  daySelectedText: { color: "#FFFFFF", fontWeight: "700" },
  weekday: { color: MUTED, fontSize: 12, fontWeight: "700" },
  dateButton: {
    minHeight: 49,
    backgroundColor: "#F7FAFC",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 13,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dateText: { flex: 1, color: NAVY, fontSize: 15 },
  timeArea: {
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: BORDER,
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  timeControl: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
  },
  timeAdjust: { padding: 10 },
  timeValue: { fontSize: 20, fontWeight: "700", color: NAVY },
  timeNote: { color: MUTED, fontSize: 11, lineHeight: 16 },
  root: { gap: 15 },
  section: { gap: 10 },
  heading: { fontSize: 20, fontWeight: "800", color: NAVY },
  muted: { color: MUTED, fontSize: 13, lineHeight: 19 },
  empty: {
    padding: 15,
    backgroundColor: "#F3F8FA",
    borderRadius: 13,
    color: MUTED,
  },
  item: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    gap: 12,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: NAVY,
    flex: 1,
    minWidth: 0,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  add: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    padding: 13,
    flexDirection: "row",
    gap: 7,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  addText: { color: BLUE, fontWeight: "700" },
  refresh: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    alignSelf: "flex-end",
  },
  link: { color: BLUE, fontWeight: "700" },
  overlay: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "rgba(0,27,72,0.55)",
    padding: 18,
  },
  modal: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    maxHeight: "88%",
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    overflow: "hidden",
  },
  modalHeader: {
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  modalTitle: { fontSize: 21, fontWeight: "800", color: NAVY, flexShrink: 1 },
  form: { padding: 20, paddingBottom: 38, gap: 15 },
  field: { gap: 7 },
  label: { color: NAVY, fontWeight: "700" },
  optional: { color: MUTED, fontWeight: "400", fontSize: 12 },
  input: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 13,
    padding: 13,
    fontSize: 15,
    color: NAVY,
    backgroundColor: "#F7FAFC",
    minHeight: 49,
  },
  multi: { minHeight: 94 },
  primary: {
    backgroundColor: BLUE,
    padding: 15,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 8,
  },
  primaryText: { color: "#FFFFFF", fontWeight: "800" },
  error: { color: "#B42336", fontSize: 13 },
  confirm: {
    padding: 22,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    gap: 16,
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
  },
  buttons: { flexDirection: "row", gap: 12 },
  secondary: {
    flex: 1,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  danger: {
    flex: 1,
    backgroundColor: "#B42336",
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
  },
});
