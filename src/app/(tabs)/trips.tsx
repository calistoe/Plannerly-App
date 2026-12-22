import { ThemeView, ThemeText, ThemePressable, ThemeScrollView, ThemeTextInput, ThemeImageBackground, ThemeActivityIndicator, ThemeAnimatedView, ThemeIonicons } from "@/components/ThemedPrimitives";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  ImageBackground,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const NAVY = "#001B48";
const BLUE = "#02457A";
const SKY = "#018ABE";
const MUTED = "#58788D";
const BORDER = "#C7DCE5";
const KNOB = 64;
const TRACK_PADDING = 3;
const THRESHOLD = 0.85;

const CURRENCIES = [
  { code: "PHP", symbol: "₱", country: "Philippines" },
  { code: "USD", symbol: "$", country: "United States" },
  { code: "EUR", symbol: "€", country: "Euro area" },
  { code: "GBP", symbol: "£", country: "United Kingdom" },
  { code: "JPY", symbol: "¥", country: "Japan" },
  { code: "KRW", symbol: "₩", country: "South Korea" },
  { code: "SGD", symbol: "S$", country: "Singapore" },
  { code: "THB", symbol: "฿", country: "Thailand" },
  { code: "VND", symbol: "₫", country: "Vietnam" },
  { code: "IDR", symbol: "Rp", country: "Indonesia" },
  { code: "MYR", symbol: "RM", country: "Malaysia" },
  { code: "TWD", symbol: "NT$", country: "Taiwan" },
  { code: "HKD", symbol: "HK$", country: "Hong Kong" },
  { code: "CNY", symbol: "¥", country: "China" },
  { code: "AUD", symbol: "A$", country: "Australia" },
  { code: "NZD", symbol: "NZ$", country: "New Zealand" },
  { code: "CAD", symbol: "C$", country: "Canada" },
  { code: "CHF", symbol: "CHF", country: "Switzerland" },
  { code: "AED", symbol: "د.إ", country: "United Arab Emirates" },
  { code: "SAR", symbol: "﷼", country: "Saudi Arabia" },
  { code: "INR", symbol: "₹", country: "India" },
];

type PreviewMember = {
  user_id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
};
type SavedTrip = {
  members?: PreviewMember[];
  id: string;
  name: string;
  destination: string | null;
  start_date: string | null;
  end_date: string | null;
  currency: string;
  budget: number | null;
  status: string | null;
  cover_url: string | null;
  header_color: "white" | "blue";
};

type CalendarField = "start" | "end";
type TripDraft = {
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  description: string;
  currency: string;
  budget: string;
  contribution: string;
};

const EMPTY_DRAFT: TripDraft = {
  name: "",
  destination: "",
  startDate: "",
  endDate: "",
  description: "",
  currency: "PHP",
  budget: "",
  contribution: "",
};

function isoDate(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(
    2,
    "0"
  )}`;
}
function parseISO(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  )
    return null;
  return date;
}
function prettyDate(value: string) {
  const date = parseISO(value);
  return date
    ? date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Select date";
}

function cleanAmount(value: string): string {
  // Remove letters, spaces, and special characters.
  // Keep only numbers and decimal points.
  const cleaned = value.replace(/[^\d.]/g, "");

  // Allow only one decimal point.
  const parts = cleaned.split(".");

  if (parts.length > 1) {
    return `${parts[0]}.${parts.slice(1).join("").slice(0, 2)}`;
  }

  // Allow up to two decimal places.
  if (parts.length === 2) {
    return `${parts[0]}.${parts[1].slice(0, 2)}`;
  }

  return cleaned;
}

export default function Trips() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 1024;
  const [displayName, setDisplayName] = useState("Traveler");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [tripModalOpen, setTripModalOpen] = useState(false);
  const [draft, setDraft] = useState<TripDraft>({ ...EMPTY_DRAFT });
  const [error, setError] = useState("");
  const [calendarField, setCalendarField] = useState<CalendarField | null>(
    null
  );
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [currencySearch, setCurrencySearch] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [tripsError, setTripsError] = useState("");
  const [createdMessage, setCreatedMessage] = useState("");
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState("");
  const [joining, setJoining] = useState(false);
  const joiningRef = useRef(false);

  const loadTrips = useCallback(async () => {
    setLoadingTrips(true);
    setTripsError("");
    try {
      const { data: userData, error: authError } =
        await supabase.auth.getUser();
      if (authError || !userData.user)
        throw new Error("Please sign in to view your trips.");
      const user = userData.user;
      const profile = await supabase
        .from("profiles")
        .select("full_name,avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      if (profile.error) throw profile.error;
      setDisplayName(
        profile.data?.full_name?.trim() ||
          user.user_metadata?.full_name ||
          "Traveler"
      );
      setAvatarUrl(
        profile.data
          ? profile.data.avatar_url
          : user.user_metadata?.avatar_url || null
      );
      const memberships = await supabase
        .from("trip_members")
        .select("trip_id")
        .eq("user_id", user.id)
        .eq("status", "confirmed");
      if (memberships.error) throw memberships.error;
      const ids = (memberships.data ?? []).map((m) => m.trip_id);
      if (!ids.length) {
        setTrips([]);
        return;
      }
      const { data, error: queryError } = await supabase
        .from("trips")
        .select(
          "id,name,destination,start_date,end_date,currency,budget,status,cover_url,header_color"
        )
        .in("id", ids)
        .eq("status", "active")
        .order("created_at", { ascending: false });
      if (queryError) throw queryError;
      const active = ((data ?? []) as SavedTrip[]).filter(
        (t) => t.status === "active"
      );
      const previews = active.length
        ? await supabase
            .from("trip_member_profiles")
            .select("trip_id,user_id,full_name,username,avatar_url")
            .in(
              "trip_id",
              active.map((t) => t.id)
            )
            .eq("status", "confirmed")
            .order("user_id")
        : { data: [], error: null };
      if (previews.error)
        console.warn("Member previews:", previews.error.message);
      setTrips(
        active.map((t) => ({
          ...t,
          members: (previews.data ?? []).filter((m) => m.trip_id === t.id),
        }))
      );
    } catch (e) {
      setTrips([]);
      setTripsError(
        (e as { message?: string })?.message || "Unable to load trips."
      );
    } finally {
      setLoadingTrips(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadTrips();
      const channel = supabase
        .channel("trips-dashboard-" + Math.random().toString(36).slice(2))
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "trips" },
          () => void loadTrips()
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "trip_members" },
          () => void loadTrips()
        )
        .subscribe();
      return () => {
        void supabase.removeChannel(channel);
      };
    }, [loadTrips])
  );

  async function openActiveTrip(id: string) {
    const result = await supabase
      .from("trips")
      .select("status")
      .eq("id", id)
      .maybeSingle();
    if (result.error || result.data?.status !== "active") {
      await loadTrips();
      return;
    }
    router.push({ pathname: "/trip/[id]", params: { id } });
  }

  const sliderX = useRef(new Animated.Value(0)).current;
  const sliderWidthRef = useRef(320);
  const sliderPosition = useRef(0);
  const dragStartRef = useRef(0);
  const openingRef = useRef(false);
  const maxSlide = () =>
    Math.max(0, sliderWidthRef.current - KNOB - TRACK_PADDING * 2);

  function resetSlider() {
    openingRef.current = false;
    sliderPosition.current = 0;
    dragStartRef.current = 0;
    sliderX.stopAnimation();
    Animated.spring(sliderX, {
      toValue: 0,
      tension: 80,
      friction: 10,
      useNativeDriver: false,
    }).start();
  }
  function openTripModal() {
    if (openingRef.current) return;
    openingRef.current = true;
    Animated.timing(sliderX, {
      toValue: maxSlide(),
      duration: 150,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) {
        setDraft({ ...EMPTY_DRAFT });
        setError("");
        setTripModalOpen(true);
      } else openingRef.current = false;
    });
  }
  function closeTripModal() {
    setCalendarField(null);
    setCurrencyOpen(false);
    setTripModalOpen(false);
    resetSlider();
  }
  const handlersRef = useRef({
    open: openTripModal,
    reset: resetSlider,
    max: maxSlide,
  });
  handlersRef.current = {
    open: openTripModal,
    reset: resetSlider,
    max: maxSlide,
  };
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
      onPanResponderGrant: () => {
        sliderX.stopAnimation((value) => {
          dragStartRef.current = value;
          sliderPosition.current = value;
        });
      },
      onPanResponderMove: (_, g) => {
        if (openingRef.current) return;
        const next = Math.max(
          0,
          Math.min(dragStartRef.current + g.dx, handlersRef.current.max())
        );
        sliderPosition.current = next;
        sliderX.setValue(next);
      },
      onPanResponderRelease: () => {
        if (openingRef.current) return;
        const maximum = handlersRef.current.max();
        if (maximum > 0 && sliderPosition.current >= maximum * THRESHOLD)
          handlersRef.current.open();
        else handlersRef.current.reset();
      },
      onPanResponderTerminate: () => {
        if (!openingRef.current) handlersRef.current.reset();
      },
    })
  ).current;

  function updateDraft<K extends keyof TripDraft>(key: K, value: TripDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setError("");
  }
  function openCalendar(field: CalendarField) {
    const existing = parseISO(
      field === "start" ? draft.startDate : draft.endDate
    );
    const base =
      existing ||
      (field === "end" ? parseISO(draft.startDate) : null) ||
      new Date();
    setCalendarMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    setCalendarField(field);
  }
  function selectCalendarDay(day: number) {
    if (!calendarField) return;
    const chosen = isoDate(
      calendarMonth.getFullYear(),
      calendarMonth.getMonth(),
      day
    );
    if (calendarField === "start") {
      setDraft((prev) => ({
        ...prev,
        startDate: chosen,
        endDate: prev.endDate && prev.endDate < chosen ? "" : prev.endDate,
      }));
    } else {
      if (draft.startDate && chosen < draft.startDate) {
        setError("End date cannot be earlier than the start date.");
        return;
      }
      updateDraft("endDate", chosen);
    }
    setCalendarField(null);
    setError("");
  }

  function failValidation(message: string): false {
    setError(message);
    return false;
  }

  function validateDraft(): boolean {
    // 1. Validate trip name
    if (!draft.name.trim()) {
      return failValidation("Please enter a trip name.");
    }

    // 2. Validate destination
    if (!draft.destination.trim()) {
      return failValidation("Please enter a destination.");
    }

    // 3. Validate start date
    if (!draft.startDate) {
      return failValidation("Please select a start date.");
    }

    // 4. Validate end date
    if (!draft.endDate) {
      return failValidation("Please select an end date.");
    }

    // 5. Ensure end date is not earlier than start date
    if (draft.endDate < draft.startDate) {
      return failValidation("End date cannot be earlier than start date.");
    }

    // 6. Validate monetary amounts
    // Allows empty values because both fields are optional.
    // Otherwise, accepts non-negative numbers
    // with a maximum of two decimal places.
    const validAmount = (value: string) =>
      value === "" ||
      (/^\d+(\.\d{1,2})?$/.test(value) &&
        Number.isFinite(Number(value)) &&
        Number(value) >= 0);

    // 7. Validate trip budget
    if (!validAmount(draft.budget)) {
      return failValidation("Please enter a valid numeric trip budget.");
    }

    // 8. Validate contribution
    if (!validAmount(draft.contribution)) {
      return failValidation("Please enter a valid numeric contribution.");
    }

    // 9. All fields passed validation
    setError("");
    return true;
  }

  async function saveTrip() {
    if (savingRef.current) return;
    setError("");
    if (!validateDraft()) return;

    savingRef.current = true;
    setSaving(true);
    try {
      const { data: userData, error: authError } =
        await supabase.auth.getUser();
      if (authError || !userData.user) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const payload = {
        name: draft.name.trim(),
        destination: draft.destination.trim(),
        start_date: draft.startDate,
        end_date: draft.endDate,
        description: draft.description.trim() || null,
        currency: draft.currency,
        budget: draft.budget === "" ? 0 : Number(draft.budget),
        contribution:
          draft.contribution === "" ? 0 : Number(draft.contribution),
        created_by: userData.user.id,
      };

      // One insert only. A successful response means the trip was created.
      const { error: insertError } = await supabase
        .from("trips")
        .insert(payload);
      if (insertError) throw insertError;

      setCreatedMessage(`“${payload.name}” was created successfully!`);
      closeTripModal();
      // A failed refresh must never trigger a second insert.
      await loadTrips();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not create the trip. Please try again."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function closeJoinModal() {
    if (joiningRef.current) return;
    setJoinModalOpen(false);
    setJoinCode("");
    setJoinError("");
  }

  async function joinTrip() {
    if (joiningRef.current) return;
    const code = joinCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(code)) {
      setJoinError("Please enter a valid 10-character invitation code.");
      return;
    }

    joiningRef.current = true;
    setJoining(true);
    setJoinError("");
    try {
      const { data: userData, error: authError } =
        await supabase.auth.getUser();
      if (authError || !userData.user) {
        throw new Error("Please sign in before joining a trip.");
      }

      const { data: tripId, error: joinRpcError } = await supabase.rpc(
        "join_trip",
        { code }
      );
      if (joinRpcError) throw joinRpcError;
      if (typeof tripId !== "string" || !tripId) {
        throw new Error("The trip could not be opened. Please try again.");
      }

      setJoinModalOpen(false);
      setJoinCode("");
      setCreatedMessage("Trip joined! Welcome to your shared adventure.");
      await loadTrips();
      router.push({ pathname: "/trip/[id]", params: { id: tripId } });
    } catch (e) {
      setJoinError(
        e instanceof Error
          ? e.message
          : "Could not join the trip. Please try again."
      );
    } finally {
      joiningRef.current = false;
      setJoining(false);
    }
  }

  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const calendarCells = Array.from(
    { length: Math.ceil((firstWeekday + daysInMonth) / 7) * 7 },
    (_, i) => {
      const day = i - firstWeekday + 1;
      return day >= 1 && day <= daysInMonth ? day : null;
    }
  );
  const selectedCurrency =
    CURRENCIES.find((c) => c.code === draft.currency) ?? CURRENCIES[0];
  const filteredCurrencies = CURRENCIES.filter((c) =>
    `${c.code} ${c.country} ${c.symbol}`
      .toLowerCase()
      .includes(currencySearch.toLowerCase())
  );

  return (
    <ThemeView style={styles.root}>
      <ThemeScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          Platform.OS === "ios" && {
            paddingTop: 18,
          },
          isDesktop && styles.desktopScrollContent,
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <ThemeView style={styles.contentContainer}>
          <ThemeView style={[styles.header, isDesktop && styles.desktopHeader]}>
            <ThemeView style={styles.avatarContainer}>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatar} />
              ) : (
                <ThemeIonicons name="person" size={35} color="#FFFFFF" />
              )}
            </ThemeView>
            <ThemeView style={styles.headerText}>
              <ThemeText style={styles.heyThere}>Hey there,</ThemeText>
              <ThemeText
                style={[
                  styles.greetingName,
                  isDesktop && styles.desktopGreetingName,
                ]}
              >
                {displayName}
              </ThemeText>
              <ThemeText style={styles.subtitle}>Where to escape next?</ThemeText>
            </ThemeView>
            <ThemePressable
              onPress={() => {
                setJoinCode("");
                setJoinError("");
                setJoinModalOpen(true);
              }}
              style={({ pressed }) => [
                styles.joinTripPill,
                pressed && styles.joinTripPillPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Join a trip with an invitation code"
            >
              <ThemeIonicons name="link-outline" size={16} color={BLUE} />
              <ThemeText style={styles.joinTripPillText} numberOfLines={1}>
                Join with code
              </ThemeText>
            </ThemePressable>
          </ThemeView>

          <ThemeView style={styles.addTripSection}>
            <ThemeView
              style={styles.slideTrack}
              onLayout={(event) => {
                sliderWidthRef.current = event.nativeEvent.layout.width;
              }}
            >
              <ThemeView style={styles.slideTextContainer} pointerEvents="none">
                <ThemeText style={styles.slideTitle} numberOfLines={1}>
                  Plan your dream trip
                </ThemeText>
                <ThemeView style={styles.slideHintRow}>
                  <ThemeText style={styles.slideInstruction}>Slide to create</ThemeText>
                  <ThemeIonicons name="chevron-forward" size={14} color={SKY} />
                  <ThemeIonicons name="chevron-forward" size={14} color={SKY} />
                </ThemeView>
              </ThemeView>
              <ThemeAnimatedView
                {...panResponder.panHandlers}
                accessibilityRole="button"
                accessibilityLabel="Swipe right to create a trip"
                style={[
                  styles.slideKnob,
                  { transform: [{ translateX: sliderX }] },
                ]}
              >
                <ThemeIonicons name="add" size={32} color="#FFFFFF" />
              </ThemeAnimatedView>
            </ThemeView>
          </ThemeView>

          <ThemeText
            style={[
              styles.sectionTitle,
              isDesktop && styles.desktopSectionTitle,
            ]}
          >
            Excited for your upcoming trips?
          </ThemeText>
          {createdMessage ? (
            <ThemeView style={styles.successBox}>
              <ThemeIonicons name="checkmark-circle" size={21} color="#16804A" />
              <ThemeText style={styles.successText}>{createdMessage}</ThemeText>
              <ThemePressable
                onPress={() => setCreatedMessage("")}
                accessibilityLabel="Dismiss success message"
              >
                <ThemeIonicons name="close" size={18} color={MUTED} />
              </ThemePressable>
            </ThemeView>
          ) : null}
          {loadingTrips ? (
            <ThemeView style={styles.emptyState}>
              <ThemeActivityIndicator size="large" color={SKY} />
              <ThemeText style={styles.emptyDescription}>Loading your trips...</ThemeText>
            </ThemeView>
          ) : tripsError ? (
            <ThemeView style={styles.emptyState}>
              <ThemeText style={styles.errorText}>{tripsError}</ThemeText>
              <ThemePressable
                onPress={() => void loadTrips()}
                style={styles.retryButton}
              >
                <ThemeText style={styles.retryText}>Try again</ThemeText>
              </ThemePressable>
            </ThemeView>
          ) : trips.length > 0 ? (
            <ThemeView style={styles.tripGrid}>
              {trips.map((trip) => (
                <ThemePressable
                  key={trip.id}
                  style={({ pressed }) => [
                    styles.tripCard,
                    !trip.cover_url &&
                      trip.header_color === "blue" &&
                      styles.tripCardSolidBlue,
                    pressed && { opacity: 0.82 },
                  ]}
                  onPress={() => void openActiveTrip(trip.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`View details for ${trip.name}`}
                >
                  {trip.cover_url ? (
                    <ThemeView style={styles.tripCardBanner}>
                      <ThemeImageBackground
                        source={{ uri: trip.cover_url }}
                        resizeMode="cover"
                        style={styles.tripCardBannerImage}
                      >
                        <ThemeView style={styles.tripCardBannerShade} />
                      </ThemeImageBackground>
                    </ThemeView>
                  ) : null}

                  <ThemeView
                    style={[
                      styles.tripCardBody,
                      !trip.cover_url && styles.tripCardBodySolid,
                    ]}
                  >
                    <ThemeView style={styles.tripCardTitleRow}>
                      <ThemeText
                        style={[
                          styles.tripCardName,
                          !trip.cover_url &&
                            trip.header_color === "blue" &&
                            styles.tripCardTextWhite,
                        ]}
                        numberOfLines={2}
                      >
                        {trip.name}
                      </ThemeText>
                      <ThemeIonicons
                        name="chevron-forward"
                        size={20}
                        color={
                          !trip.cover_url && trip.header_color === "blue"
                            ? "#FFFFFF"
                            : SKY
                        }
                      />
                    </ThemeView>
                    <ThemeView style={styles.tripCardInfoRow}>
                      <ThemeView style={styles.tripCardInfo}>
                        <ThemeText
                          style={[
                            styles.tripCardDetail,
                            !trip.cover_url &&
                              trip.header_color === "blue" &&
                              styles.tripCardDetailWhite,
                          ]}
                        >
                          <ThemeIonicons
                            name="location-outline"
                            size={13}
                            color={
                              !trip.cover_url && trip.header_color === "blue"
                                ? "#FFFFFF"
                                : MUTED
                            }
                          />{" "}
                          {trip.destination || "Destination not set"}
                        </ThemeText>
                        <ThemeText
                          style={[
                            styles.tripCardDetail,
                            !trip.cover_url &&
                              trip.header_color === "blue" &&
                              styles.tripCardDetailWhite,
                          ]}
                        >
                          <ThemeIonicons
                            name="calendar-outline"
                            size={13}
                            color={
                              !trip.cover_url && trip.header_color === "blue"
                                ? "#FFFFFF"
                                : MUTED
                            }
                          />{" "}
                          {trip.start_date
                            ? prettyDate(trip.start_date)
                            : "TBD"}{" "}
                          – {trip.end_date ? prettyDate(trip.end_date) : "TBD"}
                        </ThemeText>
                        <ThemeText
                          style={[
                            styles.tripCardDetail,
                            !trip.cover_url &&
                              trip.header_color === "blue" &&
                              styles.tripCardDetailWhite,
                          ]}
                        >
                          Budget: {trip.currency || "PHP"}{" "}
                          {Number(trip.budget ?? 0).toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </ThemeText>
                      </ThemeView>
                      {!!trip.members?.length && (
                        <ThemeView
                          style={styles.tripCardMembers}
                          accessibilityLabel={`${trip.members.length} confirmed members`}
                        >
                          {trip.members.slice(0, 2).map((m, i) => (
                            <ThemeView
                              key={m.user_id}
                              style={{
                                width: 34,
                                height: 34,
                                borderRadius: 17,
                                marginLeft: i ? -8 : 0,
                                borderWidth: 2,
                                borderColor:
                                  !trip.cover_url &&
                                  trip.header_color === "blue"
                                    ? BLUE
                                    : "#FFFFFF",
                                backgroundColor: "#D6E8EE",
                                overflow: "hidden",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              {m.avatar_url ? (
                                <Image
                                  source={{ uri: m.avatar_url }}
                                  style={{ width: 30, height: 30 }}
                                />
                              ) : (
                                <ThemeText
                                  style={{
                                    color: BLUE,
                                    fontSize: 11,
                                    fontWeight: "700",
                                  }}
                                >
                                  {(m.full_name || m.username || "Traveler")
                                    .trim()
                                    .split(/\s+/)
                                    .slice(0, 2)
                                    .map((n) => n[0]?.toUpperCase())
                                    .join("")}
                                </ThemeText>
                              )}
                            </ThemeView>
                          ))}
                          {trip.members.length > 2 && (
                            <ThemeView
                              style={{
                                minWidth: 34,
                                height: 34,
                                borderRadius: 17,
                                marginLeft: -5,
                                paddingHorizontal: 5,
                                backgroundColor: "#B9D9F4",
                                borderWidth: 2,
                                borderColor:
                                  !trip.cover_url &&
                                  trip.header_color === "blue"
                                    ? BLUE
                                    : "#FFFFFF",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <ThemeText
                                style={{
                                  fontSize: 11,
                                  fontWeight: "700",
                                  color: BLUE,
                                }}
                              >
                                +{trip.members.length - 2}
                              </ThemeText>
                            </ThemeView>
                          )}
                        </ThemeView>
                      )}
                    </ThemeView>
                  </ThemeView>
                </ThemePressable>
              ))}
            </ThemeView>
          ) : (
            <ThemeView style={styles.emptyState}>
              <ThemeView style={styles.emptyIconCircle}>
                <ThemeIonicons name="airplane-outline" size={38} color={SKY} />
              </ThemeView>
              <ThemeText style={styles.emptyTitle}>Your next adventure awaits!</ThemeText>
              <ThemeText style={styles.emptyDescription}>
                Start planning your dream getaway by creating your first trip.
              </ThemeText>
              <ThemeText style={styles.emptyHint}>
                Swipe the + button above to get started.
              </ThemeText>
            </ThemeView>
          )}
          <ThemeText style={styles.bottomMessage}>Plan more trips!</ThemeText>
        </ThemeView>
      </ThemeScrollView>

      <Modal
        visible={joinModalOpen}
        transparent
        animationType="fade"
        onRequestClose={closeJoinModal}
      >
        <ThemeView style={styles.modalOverlay}>
          <ThemeView style={styles.modalCard}>
            <ThemeView style={styles.modalHeader}>
              <ThemeView style={styles.modalHeaderIcon}>
                <ThemeIonicons name="people-outline" size={23} color={BLUE} />
              </ThemeView>
              <ThemeView style={{ flex: 1 }}>
                <ThemeText style={styles.modalTitle}>Join a trip</ThemeText>
                <ThemeText style={styles.modalSubtitle}>
                  Adventures are better together.
                </ThemeText>
              </ThemeView>
              <ThemePressable
                onPress={closeJoinModal}
                disabled={joining}
                style={styles.closeIconButton}
                accessibilityLabel="Close join trip"
              >
                <ThemeIonicons name="close" size={22} color={BLUE} />
              </ThemePressable>
            </ThemeView>
            <ThemeView style={styles.joinModalBody}>
              <ThemeText style={styles.joinModalIntro}>
                Ask your trip admin for the invitation code, then enter it
                below.
              </ThemeText>
              <ThemeText style={styles.fieldLabel}>Invitation code</ThemeText>
              <ThemeTextInput
                style={[styles.fieldInput, styles.joinCodeInput]}
                value={joinCode}
                onChangeText={(value) => {
                  setJoinCode(value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase());
                  setJoinError("");
                }}
                placeholder="Enter 10-character code"
                placeholderTextColor="#8AA0AE"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={10}
                editable={!joining}
                returnKeyType="done"
                onSubmitEditing={() => void joinTrip()}
                accessibilityLabel="Invitation code"
              />
              <ThemeText style={styles.joinCodeHelp}>
                {joinCode.length}/10 characters · You will join as an Editor.
              </ThemeText>
              {joinError ? (
                <ThemeText style={styles.errorText}>{joinError}</ThemeText>
              ) : null}
              <ThemePressable
                style={[styles.submitButton, joining && { opacity: 0.65 }]}
                onPress={() => void joinTrip()}
                disabled={joining}
                accessibilityRole="button"
              >
                {joining ? (
                  <ThemeActivityIndicator color="#FFFFFF" />
                ) : (
                  <ThemeIonicons name="log-in-outline" size={21} color="#FFFFFF" />
                )}
                <ThemeText style={styles.submitText}>
                  {joining ? "Joining trip..." : "Join This Trip"}
                </ThemeText>
              </ThemePressable>
            </ThemeView>
          </ThemeView>
        </ThemeView>
      </Modal>

      <Modal
        visible={tripModalOpen}
        transparent
        animationType="fade"
        onRequestClose={closeTripModal}
      >
        <ThemeView style={styles.modalOverlay}>
          <ThemeView style={[styles.modalCard, { maxHeight: "92%" }]}>
            <ThemeView style={styles.modalHeader}>
              <ThemeView style={styles.modalHeaderIcon}>
                <ThemeIonicons name="airplane-outline" size={23} color={BLUE} />
              </ThemeView>
              <ThemeView style={{ flex: 1 }}>
                <ThemeText style={styles.modalTitle}>Create a new trip</ThemeText>
                <ThemeText style={styles.modalSubtitle}>
                  Your next adventure starts here.
                </ThemeText>
              </ThemeView>
              <ThemePressable
                onPress={closeTripModal}
                disabled={saving}
                style={styles.closeIconButton}
                accessibilityLabel="Close create trip"
              >
                <ThemeIonicons name="close" size={22} color={BLUE} />
              </ThemePressable>
            </ThemeView>
            <ThemeScrollView
              style={styles.formScroll}
              contentContainerStyle={styles.formContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <ThemeText style={styles.fieldLabel}>
                Trip name <ThemeText style={styles.required}>*</ThemeText>
              </ThemeText>
              <ThemeTextInput
                style={styles.fieldInput}
                placeholder="e.g. Summer in Japan"
                placeholderTextColor="#8AA0AE"
                value={draft.name}
                onChangeText={(value) => updateDraft("name", value)}
                maxLength={80}
              />
              <ThemeText style={styles.fieldLabel}>
                Destination <ThemeText style={styles.required}>*</ThemeText>
              </ThemeText>
              <ThemeTextInput
                style={styles.fieldInput}
                placeholder="e.g. Tokyo, Japan"
                placeholderTextColor="#8AA0AE"
                value={draft.destination}
                onChangeText={(value) => updateDraft("destination", value)}
                maxLength={120}
              />
              <ThemeView style={styles.dateRow}>
                <ThemeView style={styles.dateColumn}>
                  <ThemeText style={styles.fieldLabel}>
                    Start date <ThemeText style={styles.required}>*</ThemeText>
                  </ThemeText>
                  <ThemePressable
                    style={styles.selector}
                    onPress={() => openCalendar("start")}
                  >
                    <ThemeIonicons name="calendar-outline" size={17} color={SKY} />
                    <ThemeText
                      style={[
                        styles.selectorText,
                        !draft.startDate && styles.placeholder,
                      ]}
                      numberOfLines={1}
                    >
                      {prettyDate(draft.startDate)}
                    </ThemeText>
                  </ThemePressable>
                </ThemeView>
                <ThemeView style={styles.dateColumn}>
                  <ThemeText style={styles.fieldLabel}>
                    End date <ThemeText style={styles.required}>*</ThemeText>
                  </ThemeText>
                  <ThemePressable
                    style={styles.selector}
                    onPress={() => openCalendar("end")}
                  >
                    <ThemeIonicons name="calendar-outline" size={17} color={SKY} />
                    <ThemeText
                      style={[
                        styles.selectorText,
                        !draft.endDate && styles.placeholder,
                      ]}
                      numberOfLines={1}
                    >
                      {prettyDate(draft.endDate)}
                    </ThemeText>
                  </ThemePressable>
                </ThemeView>
              </ThemeView>
              <ThemeText style={styles.fieldLabel}>
                Description <ThemeText style={styles.optional}>(optional)</ThemeText>
              </ThemeText>
              <ThemeTextInput
                style={[styles.fieldInput, styles.multilineInput]}
                placeholder="What are you excited to explore?"
                placeholderTextColor="#8AA0AE"
                value={draft.description}
                onChangeText={(value) => updateDraft("description", value)}
                multiline
                textAlignVertical="top"
                maxLength={500}
              />
              <ThemeText style={styles.fieldLabel}>Currency</ThemeText>
              <ThemePressable
                style={styles.selector}
                onPress={() => {
                  setCurrencySearch("");
                  setCurrencyOpen(true);
                }}
              >
                <ThemeText style={styles.currencySymbol}>
                  {selectedCurrency.symbol}
                </ThemeText>
                <ThemeText style={[styles.selectorText, { flex: 1 }]}>
                  {selectedCurrency.code} · {selectedCurrency.country}
                </ThemeText>
                <ThemeIonicons name="chevron-down" size={18} color={MUTED} />
              </ThemePressable>
              <ThemeView style={styles.moneyRow}>
                <ThemeView style={styles.moneyColumn}>
                  <ThemeText style={styles.fieldLabel}>
                    Trip budget <ThemeText style={styles.optional}>(optional)</ThemeText>
                  </ThemeText>
                  <ThemeView style={styles.moneyInputWrap}>
                    <ThemeText style={styles.moneyPrefix}>
                      {selectedCurrency.symbol}
                    </ThemeText>

                    <ThemeTextInput
                      style={styles.moneyInput}
                      value={draft.budget}
                      onChangeText={(value) => {
                        updateDraft("budget", cleanAmount(value));
                      }}
                      placeholder="0.00"
                      placeholderTextColor="#8AA0AE"
                      keyboardType="decimal-pad"
                      inputMode="decimal"
                      autoCorrect={false}
                    />
                  </ThemeView>
                </ThemeView>
                <ThemeView style={styles.moneyColumn}>
                  <ThemeText style={styles.fieldLabel}>
                    Contribution <ThemeText style={styles.optional}>(optional)</ThemeText>
                  </ThemeText>
                  <ThemeView style={styles.moneyInputWrap}>
                    <ThemeText style={styles.moneyPrefix}>
                      {selectedCurrency.symbol}
                    </ThemeText>
                    <ThemeTextInput
                      style={styles.moneyInput}
                      value={draft.contribution}
                      onChangeText={(value) => {
                        updateDraft("contribution", cleanAmount(value));
                      }}
                      placeholder="0.00"
                      placeholderTextColor="#8AA0AE"
                      keyboardType="decimal-pad"
                      inputMode="decimal"
                      autoCorrect={false}
                    />
                  </ThemeView>
                </ThemeView>
              </ThemeView>
              {error ? <ThemeText style={styles.errorText}>{error}</ThemeText> : null}
              <ThemePressable
                style={[styles.submitButton, saving && { opacity: 0.65 }]}
                onPress={() => void saveTrip()}
                disabled={saving}
              >
                {saving ? (
                  <ThemeActivityIndicator color="#FFFFFF" />
                ) : (
                  <ThemeIonicons
                    name="add-circle-outline"
                    size={21}
                    color="#FFFFFF"
                  />
                )}
                <ThemeText style={styles.submitText}>
                  {saving ? "Saving trip..." : "Add This Trip"}
                </ThemeText>
              </ThemePressable>
            </ThemeScrollView>
          </ThemeView>
          {calendarField !== null && (
            <ThemeView style={styles.inlinePickerOverlay}>
              <ThemeView style={styles.pickerCard}>
                <ThemeView style={styles.pickerHeader}>
                  <ThemeText style={styles.pickerTitle}>
                    {calendarField === "start"
                      ? "Choose start date"
                      : "Choose end date"}
                  </ThemeText>
                  <ThemePressable onPress={() => setCalendarField(null)}>
                    <ThemeIonicons name="close" size={23} color={BLUE} />
                  </ThemePressable>
                </ThemeView>
                <ThemeView style={styles.monthHeader}>
                  <ThemePressable
                    onPress={() =>
                      setCalendarMonth(new Date(year, month - 1, 1))
                    }
                    style={styles.monthArrow}
                  >
                    <ThemeIonicons name="chevron-back" size={20} color={BLUE} />
                  </ThemePressable>
                  <ThemeText style={styles.monthTitle}>
                    {calendarMonth.toLocaleDateString("en-US", {
                      month: "long",
                      year: "numeric",
                    })}
                  </ThemeText>
                  <ThemePressable
                    onPress={() =>
                      setCalendarMonth(new Date(year, month + 1, 1))
                    }
                    style={styles.monthArrow}
                  >
                    <ThemeIonicons name="chevron-forward" size={20} color={BLUE} />
                  </ThemePressable>
                </ThemeView>
                <ThemeView style={styles.calendarGrid}>
                  {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
                    <ThemeView key={`weekday-${index}`} style={styles.calendarCell}>
                      <ThemeText style={styles.weekdayText}>{day}</ThemeText>
                    </ThemeView>
                  ))}
                  {calendarCells.map((day, index) => {
                    const value = day ? isoDate(year, month, day) : "";
                    const selected =
                      !!day &&
                      (value === draft.startDate || value === draft.endDate);
                    const disabled =
                      !!day &&
                      calendarField === "end" &&
                      !!draft.startDate &&
                      value < draft.startDate;
                    return (
                      <ThemeView key={`day-${index}`} style={styles.calendarCell}>
                        {day ? (
                          <ThemePressable
                            disabled={disabled}
                            onPress={() => selectCalendarDay(day)}
                            style={[
                              styles.dayButton,
                              selected && styles.daySelected,
                            ]}
                          >
                            <ThemeText
                              style={[
                                styles.dayText,
                                selected && styles.daySelectedText,
                                disabled && styles.dayDisabledText,
                              ]}
                            >
                              {day}
                            </ThemeText>
                          </ThemePressable>
                        ) : null}
                      </ThemeView>
                    );
                  })}
                </ThemeView>
                <ThemeText style={styles.pickerHelp}>
                  Select a date to continue.
                </ThemeText>
              </ThemeView>
            </ThemeView>
          )}
          {currencyOpen && (
            <ThemeView style={styles.inlinePickerOverlay}>
              <ThemeView style={[styles.pickerCard, { maxHeight: "80%" }]}>
                <ThemeView style={styles.pickerHeader}>
                  <ThemeText style={styles.pickerTitle}>Select currency</ThemeText>
                  <ThemePressable onPress={() => setCurrencyOpen(false)}>
                    <ThemeIonicons name="close" size={23} color={BLUE} />
                  </ThemePressable>
                </ThemeView>
                <ThemeView style={styles.searchWrap}>
                  <ThemeIonicons name="search" size={19} color={MUTED} />
                  <ThemeTextInput
                    style={styles.searchInput}
                    placeholder="Search currency or country"
                    placeholderTextColor="#8AA0AE"
                    value={currencySearch}
                    onChangeText={setCurrencySearch}
                    autoCapitalize="none"
                  />
                </ThemeView>
                <ThemeScrollView
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  {filteredCurrencies.map((currency) => (
                    <ThemePressable
                      key={currency.code}
                      style={styles.currencyOption}
                      onPress={() => {
                        updateDraft("currency", currency.code);
                        setCurrencyOpen(false);
                      }}
                    >
                      <ThemeText style={styles.currencyOptionSymbol}>
                        {currency.symbol}
                      </ThemeText>
                      <ThemeView style={{ flex: 1 }}>
                        <ThemeText style={styles.currencyOptionCode}>
                          {currency.code}
                        </ThemeText>
                        <ThemeText style={styles.currencyOptionCountry}>
                          {currency.country}
                        </ThemeText>
                      </ThemeView>
                      {draft.currency === currency.code ? (
                        <ThemeIonicons
                          name="checkmark-circle"
                          size={21}
                          color={SKY}
                        />
                      ) : null}
                    </ThemePressable>
                  ))}
                  {filteredCurrencies.length === 0 ? (
                    <ThemeText style={styles.noCurrencies}>
                      No matching currency found.
                    </ThemeText>
                  ) : null}
                </ThemeScrollView>
              </ThemeView>
            </ThemeView>
          )}
        </ThemeView>
      </Modal>
    </ThemeView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#D6E8EE" },
  scrollView: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 34,
    paddingBottom: 130,
  },
  desktopScrollContent: {
    paddingHorizontal: 48,
    paddingTop: 48,
    paddingBottom: 70,
  },
  contentContainer: { width: "100%", maxWidth: 1100, alignSelf: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 30,
  },
  desktopHeader: { marginBottom: 42 },
  avatarContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: BLUE,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatar: { width: "100%", height: "100%", borderRadius: 36 },
  headerText: { flex: 1, minWidth: 0 },
  heyThere: { fontFamily: "Poppins_400Regular", fontSize: 13, color: BLUE },
  greetingName: {
    fontFamily: "Poppins_700Bold",
    fontSize: 25,
    color: NAVY,
    lineHeight: 34,
  },
  desktopGreetingName: { fontSize: 36, lineHeight: 45 },
  subtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: MUTED,
    fontStyle: "italic",
  },
  addTripSection: { marginBottom: 32, alignItems: "flex-start", width: "100%" },
  slideTrack: {
    width: "100%",
    maxWidth: 500,
    height: 76,
    borderRadius: 38,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
    shadowColor: NAVY,
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  slideTextContainer: {
    paddingLeft: 90,
    paddingRight: 18,
    justifyContent: "center",
  },
  slideTitle: { fontFamily: "Poppins_600SemiBold", fontSize: 14, color: NAVY },
  slideHintRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    marginTop: 2,
  },
  slideInstruction: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: MUTED,
    marginRight: 5,
  },
  slideKnob: {
    position: "absolute",
    left: TRACK_PADDING,
    top: 5,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: BLUE,
    borderWidth: 2,
    borderColor: SKY,
    alignItems: "center",
    justifyContent: "center",
    elevation: 5,
    shadowColor: NAVY,
    shadowOpacity: 0.18,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
  },
  joinTripPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#EAF4F9",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 40,
    flexShrink: 0,
  },
  joinTripPillPressed: { opacity: 0.75 },
  joinTripPillText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    color: BLUE,
  },
  joinModalBody: { padding: 22, paddingBottom: 26 },
  joinModalIntro: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: MUTED,
    lineHeight: 19,
    marginBottom: 14,
  },
  joinCodeInput: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 17,
    letterSpacing: 2,
    textAlign: "center",
  },
  joinCodeHelp: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: MUTED,
    marginTop: 8,
    textAlign: "center",
  },
  sectionTitle: {
    fontFamily: "Poppins_700Bold",
    fontSize: 19,
    color: NAVY,
    marginBottom: 20,
  },
  desktopSectionTitle: { fontSize: 26 },
  tripGrid: { gap: 14 },
  tripCard: {
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
  },
  tripCardSolidBlue: { backgroundColor: BLUE, borderColor: BLUE },
  tripCardBodySolid: {
    minHeight: 142,
    justifyContent: "center",
    paddingVertical: 24,
  },
  tripCardTextWhite: { color: "#FFFFFF" },
  tripCardDetailWhite: { color: "#E4F3FC" },
  tripCardBanner: { height: 142, width: "100%" },
  tripCardBannerImage: { width: "100%", height: "100%" },
  tripCardBannerShade: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 14,
    backgroundColor: "rgba(0, 18, 45, 0.16)",
  },
  tripCardBannerPlain: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    alignItems: "flex-start",
    justifyContent: "flex-end",
    padding: 14,
  },
  tripCardBannerBlue: { backgroundColor: BLUE },
  tripCardBody: { padding: 18, gap: 5 },
  tripCardTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    marginBottom: 2,
  },
  tripCardName: {
    fontFamily: "Poppins_700Bold",
    fontSize: 17,
    color: NAVY,
    flex: 1,
  },
  tripCardInfoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  tripCardInfo: { flex: 1, minWidth: 0, gap: 5 },
  tripCardMembers: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    flexShrink: 0,
    marginTop: 12,
  },
  tripCardDetail: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: MUTED,
  },
  retryButton: {
    marginTop: 14,
    backgroundColor: BLUE,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
  },
  retryText: { color: "#FFFFFF", fontFamily: "Poppins_600SemiBold" },
  emptyState: {
    minHeight: 260,
    backgroundColor: "rgba(255,255,255,0.80)",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#E6F4FE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 17,
    color: NAVY,
    textAlign: "center",
  },
  emptyDescription: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: MUTED,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 18,
  },
  emptyHint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: SKY,
    textAlign: "center",
    fontStyle: "italic",
  },
  bottomMessage: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: MUTED,
    textAlign: "center",
    fontStyle: "italic",
    marginTop: 28,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,27,72,0.60)",
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
  },
  modalCard: {
    width: "100%",
    maxWidth: 530,
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
    shadowColor: NAVY,
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 12,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#E4EDF2",
    gap: 12,
  },
  modalHeaderIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: "#E6F4FE",
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: { fontFamily: "Poppins_700Bold", fontSize: 18, color: NAVY },
  modalSubtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: MUTED,
  },
  closeIconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F0F6FA",
    alignItems: "center",
    justifyContent: "center",
  },
  formScroll: { flexShrink: 1 },
  formContent: { padding: 20, paddingBottom: 26 },
  fieldLabel: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: NAVY,
    marginBottom: 7,
    marginTop: 10,
  },
  required: { color: "#D7475B" },
  optional: { fontFamily: "Poppins_400Regular", fontSize: 10, color: MUTED },
  fieldInput: {
    minHeight: 47,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 13,
    backgroundColor: "#F8FBFD",
    paddingHorizontal: 13,
    paddingVertical: 10,
    color: NAVY,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
  },
  multilineInput: { height: 95, paddingTop: 12 },
  dateRow: { flexDirection: "row", gap: 10 },
  dateColumn: { flex: 1, minWidth: 0 },
  selector: {
    minHeight: 47,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 13,
    backgroundColor: "#F8FBFD",
    paddingHorizontal: 11,
  },
  selectorText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: NAVY,
    flexShrink: 1,
  },
  placeholder: { color: "#8AA0AE" },
  currencySymbol: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 17,
    color: SKY,
    minWidth: 22,
  },
  moneyRow: { flexDirection: "row", gap: 10 },
  moneyColumn: { flex: 1, minWidth: 0 },
  moneyInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 47,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 13,
    backgroundColor: "#F8FBFD",
    paddingHorizontal: 11,
    gap: 7,
  },
  moneyPrefix: { fontFamily: "Poppins_600SemiBold", fontSize: 14, color: BLUE },
  moneyInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    paddingVertical: 9,
    paddingHorizontal: 0,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: NAVY,
  },
  errorText: {
    marginTop: 14,
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: "#B42336",
  },
  successBox: {
    marginTop: 14,
    padding: 12,
    backgroundColor: "#EDF9F1",
    borderRadius: 12,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  successText: {
    flex: 1,
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: "#166534",
  },
  submitButton: {
    marginTop: 20,
    minHeight: 49,
    borderRadius: 14,
    backgroundColor: BLUE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  submitText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 14,
    color: "#FFFFFF",
  },
  saveNote: {
    fontFamily: "Poppins_400Regular",
    fontSize: 10,
    color: MUTED,
    textAlign: "center",
    marginTop: 9,
  },
  inlinePickerOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0,27,72,0.67)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
    zIndex: 10,
  },
  pickerCard: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 20,
    overflow: "hidden",
  },
  pickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  pickerTitle: { fontFamily: "Poppins_700Bold", fontSize: 17, color: NAVY },
  monthHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  monthArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#E6F4FE",
    alignItems: "center",
    justifyContent: "center",
  },
  monthTitle: { fontFamily: "Poppins_600SemiBold", fontSize: 14, color: NAVY },
  calendarGrid: { flexDirection: "row", flexWrap: "wrap" },
  calendarCell: {
    width: "14.2857%",
    height: 43,
    alignItems: "center",
    justifyContent: "center",
  },
  weekdayText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    color: MUTED,
  },
  dayButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  daySelected: { backgroundColor: BLUE },
  dayText: { fontFamily: "Poppins_400Regular", fontSize: 12, color: NAVY },
  daySelectedText: { color: "#FFFFFF" },
  dayDisabledText: { color: "#BFCBD2" },
  pickerHelp: {
    marginTop: 12,
    textAlign: "center",
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: MUTED,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 13,
    paddingHorizontal: 12,
    marginBottom: 10,
    backgroundColor: "#F8FBFD",
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 9,
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: NAVY,
  },
  currencyOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#EDF3F6",
  },
  currencyOptionSymbol: {
    width: 36,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 16,
    color: SKY,
    textAlign: "center",
  },
  currencyOptionCode: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
    color: NAVY,
  },
  currencyOptionCountry: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: MUTED,
  },
  noCurrencies: {
    textAlign: "center",
    padding: 22,
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: MUTED,
  },
});
