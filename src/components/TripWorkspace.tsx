import {
  ThemeActivityIndicator,
  ThemeIonicons,
  ThemePressable,
  ThemeScrollView,
  ThemeText,
  ThemeView,
} from "@/components/ThemedPrimitives";
import TripBudget from "@/components/TripBudget";
import TripChecklist from "@/components/TripChecklist";
import TripItinerary from "@/components/TripItinerary";
import TripMaps from "@/components/TripMaps";
import TripPolls from "@/components/TripPolls";

import { useCurrentTrip } from "@/contexts/CurrentTripContext";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet } from "react-native";

const NAVY = "#001B48";
const BLUE = "#02457A";
const SKY = "#018ABE";
const MUTED = "#58788D";
const BORDER = "#C7DCE5";
const TABS = ["Calendar", "Budget", "Maps", "Checklist", "Polls"] as const;
type Subtab = (typeof TABS)[number];
function niceDate(value: string | null) {
  if (!value) return "Dates to be confirmed";
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
export default function TripWorkspace({ subtab }: { subtab: Subtab }) {
  const router = useRouter();
  const { trips, trip, canEdit, loading, error, selectTrip, load } =
    useCurrentTrip();
  const [liveSync, setLiveSync] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      setLiveSync(false);
      void load();
      return () => {
        setFocused(false);
        setPickerOpen(false);
      };
    }, [load])
  );
  return (
    <ThemeView style={s.screen}>
      <ThemeScrollView
        style={s.scroll}
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <ThemeActivityIndicator
            size="large"
            color={BLUE}
            style={{ marginTop: 36 }}
          />
        ) : error ? (
          <ThemeView style={s.card}>
            <ThemeText style={s.error}>{error}</ThemeText>
            <ThemePressable style={s.action} onPress={() => void load()}>
              <ThemeText style={s.actionText}>Try again</ThemeText>
            </ThemePressable>
          </ThemeView>
        ) : !trip ? (
          <ThemeView style={s.card}>
            <ThemeIonicons name="calendar-outline" size={38} color={SKY} />
            <ThemeText style={s.cardTitle}>No active shared trips</ThemeText>
            <ThemeText style={s.body}>
              Create or join a trip in Trips to start collaborating on its
              calendar, budget, map, checklist, and polls.
            </ThemeText>
            <ThemePressable
              style={s.action}
              onPress={() => router.push("/(tabs)/trips" as any)}
            >
              <ThemeText style={s.actionText}>Go to Trips</ThemeText>
            </ThemePressable>
          </ThemeView>
        ) : (
          <>
            <ThemeView style={s.tripCard}>
              <ThemeView style={{ flex: 1, minWidth: 0 }}>
                <ThemeText style={s.tripLabel}>CURRENT TRIP</ThemeText>
                <ThemeText style={s.tripName} numberOfLines={2}>
                  {trip.name}
                </ThemeText>
                <ThemeText style={s.tripMeta} numberOfLines={1}>
                  {trip.destination || "Destination to be confirmed"}
                </ThemeText>
                <ThemeText style={s.tripMeta}>
                  {niceDate(trip.start_date)} – {niceDate(trip.end_date)}
                </ThemeText>
              </ThemeView>
              <ThemeView style={{ alignItems: "center", gap: 6 }}>
                <ThemePressable
                  accessibilityRole="button"
                  accessibilityLabel="Switch current trip"
                  accessibilityState={{ expanded: pickerOpen }}
                  style={s.changeButton}
                  onPress={() => setPickerOpen((x) => !x)}
                >
                  <ThemeIonicons
                    name="swap-horizontal"
                    size={16}
                    color={BLUE}
                  />
                  <ThemeText style={s.changeText}>Switch</ThemeText>
                </ThemePressable>
                {
                  <ThemeText
                    style={{
                      fontSize: 10,
                      color: liveSync ? "#168875" : MUTED,
                    }}
                  >
                    {liveSync ? "● Live sync" : "○ Sync unavailable"}
                  </ThemeText>
                }
              </ThemeView>
            </ThemeView>
            {pickerOpen && (
              <ThemeView style={s.picker}>
                {trips.map((t) => (
                  <ThemePressable
                    key={t.id}
                    onPress={() => {
                      selectTrip(t.id);
                      setPickerOpen(false);
                    }}
                    style={[s.pickerRow, t.id === trip.id && s.selectedRow]}
                  >
                    <ThemeText style={s.pickerText} numberOfLines={1}>
                      {t.name}
                    </ThemeText>
                    {t.id === trip.id && (
                      <ThemeIonicons
                        name="checkmark-circle"
                        size={20}
                        color={SKY}
                      />
                    )}
                  </ThemePressable>
                ))}
              </ThemeView>
            )}
            <ThemeView style={s.top}>
              <ThemeText style={s.eyebrow}>
                PLANNERLY · SHARED WORKSPACE
              </ThemeText>
              <ThemeText style={s.heading}>
                {subtab === "Calendar" ? "Trip Calendar" : subtab}
              </ThemeText>
              <ThemeText style={s.subtitle}>
                Plan together, explore together.
              </ThemeText>
            </ThemeView>
            <ThemeView style={s.folderShell}>
              <ThemeView style={s.folderContent}>
                {!focused ? null : subtab === "Calendar" ? (
                  <TripItinerary
                    onSyncChange={setLiveSync}
                    key={`${trip.id}:${trip.start_date ?? ""}:${
                      trip.end_date ?? ""
                    }`}
                    tripId={trip.id}
                    startDate={trip.start_date}
                    endDate={trip.end_date}
                    currency={trip.currency || "PHP"}
                    canEdit={canEdit}
                  />
                ) : subtab === "Budget" ? (
                  <TripBudget
                    onSyncChange={setLiveSync}
                    key={trip.id}
                    tripId={trip.id}
                    currency={trip.currency || "PHP"}
                    budget={Number(trip.budget || 0)}
                    contributionTarget={Number(trip.contribution || 0)}
                    canEdit={canEdit}
                  />
                ) : subtab === "Maps" ? (
                  <TripMaps
                    onSyncChange={setLiveSync}
                    key={trip.id}
                    tripId={trip.id}
                    canEdit={canEdit}
                  />
                ) : subtab === "Checklist" ? (
                  <TripChecklist
                    onSyncChange={setLiveSync}
                    key={trip.id}
                    tripId={trip.id}
                    canEdit={canEdit}
                  />
                ) : (
                  <TripPolls
                    onSyncChange={setLiveSync}
                    key={trip.id}
                    tripId={trip.id}
                    canEdit={canEdit}
                    currency={trip.currency || "PHP"}
                  />
                )}
              </ThemeView>
            </ThemeView>
            <ThemePressable
              onPress={() =>
                router.push({
                  pathname: "/trip/[id]",
                  params: { id: trip.id },
                } as any)
              }
              style={s.detailsLink}
            >
              <ThemeIonicons name="settings-outline" size={20} color={BLUE} />
              <ThemeView style={s.detailsCopy}>
                <ThemeText style={s.detailsText}>Manage Trip</ThemeText>
                <ThemeText style={s.detailsSubtitle}>
                  Trip details, members &amp; invitations
                </ThemeText>
              </ThemeView>
              <ThemeIonicons name="chevron-forward" size={17} color={BLUE} />
            </ThemePressable>
          </>
        )}
      </ThemeScrollView>
    </ThemeView>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#EAF4F8" },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 120,
    width: "100%",
    maxWidth: 900,
    alignSelf: "center",
  },
  top: { marginBottom: 12, marginTop: 12 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 2, color: SKY },
  heading: { fontSize: 29, fontWeight: "800", color: NAVY, marginTop: 5 },
  subtitle: { fontSize: 13, color: MUTED, marginTop: 3 },
  tripCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BORDER,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  tripLabel: {
    color: SKY,
    fontWeight: "800",
    fontSize: 10,
    letterSpacing: 1.4,
  },
  tripName: { color: NAVY, fontSize: 17, fontWeight: "800", marginVertical: 2 },
  tripMeta: { color: MUTED, fontSize: 11, marginTop: 1 },
  changeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: BORDER,
    paddingVertical: 8,
    paddingHorizontal: 10,
    minHeight: 44,
    borderRadius: 12,
  },
  changeText: { fontSize: 12, fontWeight: "700", color: BLUE },
  picker: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    marginTop: 7,
    overflow: "hidden",
  },
  pickerRow: {
    padding: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomColor: "#EDF4F7",
    borderBottomWidth: 1,
  },
  selectedRow: { backgroundColor: "#EDF8FD" },
  pickerText: { flex: 1, color: NAVY, fontWeight: "600" },
  folderShell: { marginTop: 5 },
  folderContent: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 15,

    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 12,
  },
  tabScroller: { flexGrow: 0, marginTop: 5, marginBottom: -1, zIndex: 2 },
  tabs: { flexDirection: "row", gap: 5, paddingTop: 3, paddingBottom: 1 },
  tab: {
    backgroundColor: "#DCEBF3",
    paddingHorizontal: 19,
    paddingVertical: 12,
    borderTopLeftRadius: 13,
    borderTopRightRadius: 13,
    borderWidth: 1,
    borderColor: BORDER,
    borderBottomColor: BORDER,
  },
  activeTab: {
    backgroundColor: "#FFFFFF",
    borderBottomColor: "#FFFFFF",
    paddingTop: 15,
  },
  tabText: { fontFamily: "Poppins_600SemiBold", fontSize: 12, color: MUTED },
  activeTabText: { color: BLUE },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 25,
    alignItems: "center",
    gap: 13,
    borderWidth: 1,
    borderColor: BORDER,
    marginTop: 7,
  },
  cardTitle: {
    color: NAVY,
    fontWeight: "800",
    fontSize: 20,
    textAlign: "center",
  },
  body: { color: MUTED, fontSize: 13, textAlign: "center", lineHeight: 20 },
  soon: {
    color: SKY,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginTop: 6,
  },
  action: {
    backgroundColor: BLUE,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 6,
  },
  actionText: { color: "#FFFFFF", fontWeight: "700" },
  error: { color: "#B42318", textAlign: "center" },
  detailsLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 19,
    marginBottom: 20,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
  },
  detailsCopy: { flex: 1, minWidth: 0, gap: 2 },
  detailsText: { color: BLUE, fontSize: 14, fontWeight: "700" },
  detailsSubtitle: { color: MUTED, fontSize: 11, lineHeight: 16 },
});
