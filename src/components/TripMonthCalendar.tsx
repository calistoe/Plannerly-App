import {
  ThemeIonicons,
  ThemePressable,
  ThemeScrollView,
  ThemeText,
  ThemeView,
} from "@/components/ThemedPrimitives";
import { usePlannerlyTheme } from "@/contexts/ThemeContext";
import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

const NAVY = "#001B48",
  BLUE = "#02457A",
  SKY = "#018ABE",
  MUTED = "#58788D",
  BORDER = "#C7DCE5";
const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const fmt = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
const parse = (s: string) => new Date(`${s}T12:00:00`);
const monthTitle = (d: Date) =>
  d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
function shift(d: Date, delta: number) {
  return new Date(d.getFullYear(), d.getMonth() + delta, 1, 12);
}
function monthGrid(d: Date) {
  const first = new Date(d.getFullYear(), d.getMonth(), 1, 12);
  const offset = first.getDay();
  const count =
    Math.ceil(
      (offset + new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) / 7
    ) * 7;
  return Array.from(
    { length: count },
    (_, i) => new Date(d.getFullYear(), d.getMonth(), i - offset + 1, 12)
  );
}
export default function TripMonthCalendar({
  startDate,
  endDate,
  selectedDate,
  onSelectDate,
  activityDates = [],
}: {
  startDate: string | null;
  endDate: string | null;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  activityDates?: string[];
}) {
  const { dark } = usePlannerlyTheme();
  const initial = selectedDate || startDate || fmt(new Date());
  const [month, setMonth] = useState(
    () =>
      new Date(parse(initial).getFullYear(), parse(initial).getMonth(), 1, 12)
  );
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (selectedDate) {
      const d = parse(selectedDate);
      setMonth(new Date(d.getFullYear(), d.getMonth(), 1, 12));
    }
  }, [selectedDate]);
  const cells = useMemo(() => monthGrid(month), [month]);
  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    activityDates.forEach((d) => {
      result[d] = (result[d] || 0) + 1;
    });
    return result;
  }, [activityDates]);
  const today = fmt(new Date());
  const select = (date: string) => {
    if (!startDate || !endDate || date < startDate || date > endDate) return;
    onSelectDate(date);
    setExpanded(false);
  };
  const calendar = (large: boolean) => (
    <ThemeView style={large ? styles.largeGrid : styles.grid}>
      <ThemeView style={styles.weekRow}>
        {WEEK.map((w) => (
          <ThemeText key={w} style={styles.week}>
            {w}
          </ThemeText>
        ))}
      </ThemeView>
      <ThemeView style={styles.days}>
        {cells.map((d, i) => {
          const date = fmt(d);
          const within =
            !!startDate && !!endDate && date >= startDate && date <= endDate;
          const current = d.getMonth() === month.getMonth();
          const active = date === selectedDate;
          const marked = !!counts[date];
          return (
            <Pressable
              key={`${date}-${i}`}
              onPress={() => select(date)}
              disabled={!within}
              accessibilityRole="button"
              accessibilityLabel={`${d.toDateString()}${
                marked ? `, ${counts[date]} activities` : ""
              }${within ? "" : ", outside trip"}`}
              style={[
                styles.cell,
                large && styles.largeCell,
                within && styles.tripCell,
                active && styles.activeCell,
                dark && within && { backgroundColor: "#E6F0F8" },
                dark &&
                  active && {
                    backgroundColor: "#02457A",
                    borderWidth: 2,
                    borderColor: "#8CD5FF",
                  },
              ]}
            >
              <Text
                style={[
                  styles.dayText,
                  !current && styles.faded,
                  !within && styles.disabled,
                  active && styles.activeText,
                  date === today && !active && styles.today,
                  dark && {
                    color: active ? "#FFFFFF" : within ? "#001B48" : "#91A8BC",
                  },
                  dark && within && { opacity: 1 },
                ]}
              >
                {d.getDate()}
              </Text>
              {marked && (
                <View
                  style={[
                    styles.dot,
                    active && styles.activeDot,
                    dark && {
                      backgroundColor: active
                        ? "#FFFFFF"
                        : within
                        ? "#02457A"
                        : "#8CD5FF",
                    },
                  ]}
                />
              )}
            </Pressable>
          );
        })}
      </ThemeView>
    </ThemeView>
  );
  const header = (large: boolean) => (
    <ThemeView style={styles.monthHeader}>
      <ThemeView style={styles.monthHeading}>
        <ThemeIonicons
          name="calendar-clear-outline"
          size={large ? 24 : 20}
          color={SKY}
        />
        <ThemeText style={[styles.monthTitle, large && styles.largeTitle]}>
          {monthTitle(month)}
        </ThemeText>
      </ThemeView>
      <ThemeView style={styles.monthActions}>
        <ThemePressable
          accessibilityLabel="Previous month"
          onPress={() => setMonth((m) => shift(m, -1))}
          style={styles.iconButton}
        >
          <ThemeIonicons name="chevron-back" size={19} color={BLUE} />
        </ThemePressable>
        <ThemePressable
          accessibilityLabel="Next month"
          onPress={() => setMonth((m) => shift(m, 1))}
          style={styles.iconButton}
        >
          <ThemeIonicons name="chevron-forward" size={19} color={BLUE} />
        </ThemePressable>
      </ThemeView>
    </ThemeView>
  );
  return (
    <>
      <ThemeView style={styles.shell}>
        <ThemeView style={styles.top}>
          <ThemeView style={{ flex: 1 }}>
            <ThemeText style={styles.eyebrow}>YOUR TRAVEL DATES</ThemeText>
            <ThemeText style={styles.title}>Trip calendar</ThemeText>
            <ThemeText style={styles.description}>
              Choose a day to view its itinerary
            </ThemeText>
          </ThemeView>
          <ThemePressable
            onPress={() => setExpanded(true)}
            style={styles.expand}
            accessibilityRole="button"
            accessibilityLabel="Expand trip calendar"
          >
            <ThemeIonicons name="expand-outline" size={17} color={BLUE} />
            <ThemeText style={styles.expandText}>Expand</ThemeText>
          </ThemePressable>
        </ThemeView>
        {header(false)}
        {calendar(false)}
        <ThemeView style={styles.legend}>
          <ThemeView style={styles.legendItem}>
            <ThemeView style={styles.legendDot} />
            <ThemeText style={styles.legendText}>Activities</ThemeText>
          </ThemeView>
          <ThemeText style={styles.legendText}>
            Highlighted dates are within your trip.
          </ThemeText>
        </ThemeView>
      </ThemeView>
      <Modal
        visible={expanded}
        transparent
        animationType="fade"
        onRequestClose={() => setExpanded(false)}
      >
        <ThemeView style={styles.overlay}>
          <ThemePressable
            style={StyleSheet.absoluteFill}
            onPress={() => setExpanded(false)}
          />
          <ThemeView style={styles.modal}>
            <ThemeView style={styles.modalTop}>
              <ThemeView>
                <ThemeText style={styles.eyebrow}>
                  PLANNERLY · TRIP CALENDAR
                </ThemeText>
                <ThemeText style={styles.modalTitle}>
                  Explore your trip
                </ThemeText>
              </ThemeView>
              <ThemePressable
                onPress={() => setExpanded(false)}
                style={styles.close}
                accessibilityLabel="Close expanded calendar"
              >
                <ThemeIonicons name="close" size={23} color={NAVY} />
              </ThemePressable>
            </ThemeView>
            <ThemeScrollView contentContainerStyle={{ paddingBottom: 12 }}>
              {header(true)}
              {calendar(true)}
              <ThemeText style={styles.modalHint}>
                Select a highlighted date to open that day's itinerary. Dots
                indicate scheduled activities.
              </ThemeText>
            </ThemeScrollView>
          </ThemeView>
        </ThemeView>
      </Modal>
    </>
  );
}
const styles = StyleSheet.create({
  shell: {
    backgroundColor: "#F1F8FC",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 20,
    padding: 16,
    marginBottom: 22,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 17,
  },
  eyebrow: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 10,
    letterSpacing: 1.7,
    color: SKY,
  },
  title: { fontFamily: "Poppins_700Bold", fontSize: 20, color: NAVY },
  description: { fontFamily: "Poppins_400Regular", fontSize: 11, color: MUTED },
  expand: {
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: BORDER,
  },
  expandText: { fontFamily: "Poppins_600SemiBold", fontSize: 11, color: BLUE },
  monthHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  monthHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    flexShrink: 1,
  },
  monthTitle: { fontFamily: "Poppins_700Bold", fontSize: 16, color: NAVY },
  largeTitle: { fontSize: 20 },
  monthActions: { flexDirection: "row", gap: 8 },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: "center",
    justifyContent: "center",
  },
  grid: { backgroundColor: "#FFFFFF", borderRadius: 15, padding: 7 },
  largeGrid: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 7 },
  weekRow: { flexDirection: "row", marginBottom: 6 },
  week: {
    flex: 1,
    textAlign: "center",
    fontFamily: "Poppins_600SemiBold",
    fontSize: 10,
    color: MUTED,
  },
  days: { flexDirection: "row", flexWrap: "wrap" },
  cell: {
    width: "14.2857%",
    minHeight: 39,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    paddingTop: 4,
  },
  largeCell: { minHeight: 55 },
  tripCell: { backgroundColor: "#EAF5FB" },
  activeCell: { backgroundColor: BLUE },
  dayText: { fontFamily: "Poppins_600SemiBold", fontSize: 12, color: NAVY },
  faded: { opacity: 0.45 },
  disabled: { color: "#A6B6C1" },
  activeText: { color: "#FFFFFF" },
  today: { color: SKY, textDecorationLine: "underline" },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: SKY,
    marginTop: 2,
  },
  activeDot: { backgroundColor: "#FFFFFF" },
  legend: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: SKY },
  legendText: { fontFamily: "Poppins_400Regular", fontSize: 10, color: MUTED },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,27,72,0.62)",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
  },
  modal: {
    width: "100%",
    maxWidth: 560,
    maxHeight: "88%",
    backgroundColor: "#F1F8FC",
    borderRadius: 25,
    padding: 20,
  },
  modalTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 23,
  },
  modalTitle: { fontFamily: "Poppins_700Bold", fontSize: 22, color: NAVY },
  close: { backgroundColor: "#FFFFFF", borderRadius: 12, padding: 8 },
  modalHint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: MUTED,
    textAlign: "center",
    marginTop: 16,
  },
});
