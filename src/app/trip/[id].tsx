import { ThemeView, ThemeText, ThemePressable, ThemeScrollView, ThemeTextInput, ThemeKeyboardAvoidingView, ThemeImageBackground, ThemeActivityIndicator, ThemeIonicons } from "@/components/ThemedPrimitives";
import CommentButton from "@/components/CommentButton";
import DesktopSidebar from "@/components/DesktopSidebar";
import { useWindowDimensions } from "react-native";
import PlannerlyHeader from "@/components/PlannerlyHeader";
import TripExtras from "@/components/TripExtras";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { decode } from "base64-arraybuffer";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";

const CURRENCIES = [
  "PHP",
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "KRW",
  "SGD",
  "THB",
  "VND",
  "IDR",
  "MYR",
  "TWD",
  "HKD",
  "CNY",
  "AUD",
  "NZD",
  "CAD",
  "CHF",
  "AED",
  "SAR",
  "INR",
];

type HeaderColor = "white" | "blue";
type HeaderChoice = HeaderColor | "image";
type Trip = {
  id: string;
  name: string;
  destination: string | null;
  start_date: string | null;
  end_date: string | null;
  description: string | null;
  currency: string;
  budget: number | null;
  contribution: number | null;
  status: string | null;
  header_color: HeaderColor;
  cover_url: string | null;
  created_by: string | null;
};

type TripMember = {
  trip_id: string;
  user_id: string;
  role: string;
  status: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
};

const NAVY = "#001B48";
const BLUE = "#02457A";
const SKY = "#018ABE";
const MUTED = "#58788D";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function formatDate(value: string | null) {
  if (!value) return "Not set";
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      });
}

export default function TripDetails() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 1024;
  const [nameVisible, setNameVisible] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [destinationDraft, setDestinationDraft] = useState("");
  const [descriptionDraft, setDescriptionDraft] = useState("");
  const [detailsError, setDetailsError] = useState("");
  const [nameSaving, setNameSaving] = useState(false);
  const [overviewCurrency, setOverviewCurrency] = useState("PHP");
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [currencyAcknowledged, setCurrencyAcknowledged] = useState(false);
  const { id } = useLocalSearchParams<{ id: string }>();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [isConfirmedMember, setIsConfirmedMember] = useState(false);
  const [editorVisible, setEditorVisible] = useState(false);
  const [choice, setChoice] = useState<HeaderChoice>("white");
  const [pickedImage, setPickedImage] =
    useState<ImagePicker.ImagePickerAsset | null>(null);
  const [saving, setSaving] = useState(false);
  const [members, setMembers] = useState<TripMember[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [membersError, setMembersError] = useState("");
  const [inviteVisible, setInviteVisible] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [removingUserId, setRemovingUserId] = useState<string | null>(null);
  const [leavingTrip, setLeavingTrip] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<TripMember | null>(null);
  const [leaveConfirmVisible, setLeaveConfirmVisible] = useState(false);
  const [finishConfirmVisible, setFinishConfirmVisible] = useState(false);
  const [finishingTrip, setFinishingTrip] = useState(false);
  const [overviewVisible, setOverviewVisible] = useState(false);
  const [overviewSaving, setOverviewSaving] = useState(false);
  const [overviewDates, setOverviewDates] = useState({
    start_date: "",
    end_date: "",
  });
  const [overviewBudget, setOverviewBudget] = useState("");
  const [overviewContribution, setOverviewContribution] = useState("");
  const [datePickerFor, setDatePickerFor] = useState<
    "start_date" | "end_date" | null
  >(null);
  const [calendarMonth, setCalendarMonth] = useState(new Date());

  const [notice, setNotice] = useState<{
    title: string;
    message: string;
  } | null>(null);

  function showMessage(title: string, message: string) {
    setNotice({ title, message });
  }

  async function openInvite() {
    if (!isConfirmedMember || !trip) return;
    setInviteVisible(true);
    setInviteLoading(true);
    setInviteCode("");
    setInviteError("");
    try {
      const { data, error: rpcError } = await supabase.rpc(
        "get_trip_invite_code",
        { p_trip_id: trip.id }
      );
      if (rpcError) throw rpcError;
      if (typeof data !== "string" || !data) {
        throw new Error("No active invitation code was found.");
      }
      setInviteCode(data);
    } catch (e: unknown) {
      setInviteError(
        e instanceof Error ? e.message : "Could not load invitation code."
      );
    } finally {
      setInviteLoading(false);
    }
  }

  async function shareInvite() {
    if (!inviteCode || !trip) return;
    const message = `Join my trip "${trip.name}" in Plannerly! Invitation code: ${inviteCode}. Sign in to Plannerly and enter this code in Join Trip.`;
    try {
      if (Platform.OS === "web") {
        if (
          typeof navigator !== "undefined" &&
          navigator.clipboard?.writeText
        ) {
          await navigator.clipboard.writeText(message);
          showMessage("Copied", "Invitation message copied to your clipboard.");
        } else {
          showMessage("Invitation message", message);
        }
      } else {
        await Share.share({ message });
      }
    } catch (e: unknown) {
      showMessage(
        "Sharing unavailable",
        e instanceof Error ? e.message : "Please try again."
      );
    }
  }

  const loadMembers = useCallback(async () => {
    if (typeof id !== "string" || !id) {
      setMembersLoading(false);
      return;
    }
    setMembersLoading(true);
    setMembersError("");
    const { data, error: queryError } = await supabase
      .from("trip_member_profiles")
      .select("trip_id,user_id,role,status,full_name,username,avatar_url")
      .eq("trip_id", id);
    if (queryError) {
      setMembersError(queryError.message);
      setMembers([]);
    } else {
      const rows = (data ?? []) as TripMember[];
      setMembers(
        rows.sort(
          (a, b) => (a.role === "admin" ? 0 : 1) - (b.role === "admin" ? 0 : 1)
        )
      );
    }
    setMembersLoading(false);
  }, [id]);

  const loadTrip = useCallback(async () => {
    if (!id || typeof id !== "string") {
      setError("Invalid trip link.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    setIsAdmin(false);
    setIsConfirmedMember(false);
    try {
      const { data, error: queryError } = await supabase
        .from("trips")
        .select(
          "id,name,destination,start_date,end_date,description,currency,budget,contribution,status,header_color,cover_url,created_by"
        )
        .eq("id", id)
        .maybeSingle();
      if (queryError) throw queryError;
      if (!data) {
        setTrip(null);
        setError("Trip not found or you do not have access to it.");
        return;
      }
      const loadedTrip = data as Trip;
      setTrip(loadedTrip);

      const { data: authData } = await supabase.auth.getUser();
      const userId = authData.user?.id;
      setCurrentUserId(userId ?? null);
      if (userId) {
        const { data: member, error: memberError } = await supabase
          .from("trip_members")
          .select("role,status")
          .eq("trip_id", id)
          .eq("user_id", userId)
          .maybeSingle();
        if (memberError)
          console.warn("Could not check trip admin role:", memberError.message);
        const confirmed =
          loadedTrip.status === "active" &&
          member?.status === "confirmed" &&
          (member.role === "admin" || member.role === "editor");
        const activeAdmin = confirmed && member?.role === "admin";
        setIsConfirmedMember(Boolean(confirmed));
        setIsAdmin(Boolean(activeAdmin));
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not load trip details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void loadTrip();
      void loadMembers();
    }, [loadTrip, loadMembers])
  );

  async function removeMember(member: TripMember) {
    if (!trip || !isAdmin || member.role === "admin" || removingUserId) return;
    setRemovingUserId(member.user_id);
    try {
      const { error: removeError } = await supabase.rpc("remove_trip_member", {
        p_trip_id: trip.id,
        p_user_id: member.user_id,
      });
      if (removeError) throw removeError;
      await loadMembers();
      showMessage(
        "Member removed",
        `${
          member.full_name || member.username || "Traveler"
        } has been removed from this trip.`
      );
    } catch (e: unknown) {
      showMessage(
        "Could not remove member",
        e instanceof Error ? e.message : "Please try again."
      );
    } finally {
      setRemovingUserId(null);
    }
  }

  function confirmRemoveMember(member: TripMember) {
    if (!isAdmin || member.role === "admin" || removingUserId) return;
    setPendingRemoval(member);
  }

  async function leaveTrip() {
    if (!trip || isAdmin || leavingTrip) return;
    setLeavingTrip(true);
    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();
      if (authError) throw authError;
      const userId = authData.user?.id;
      if (!userId) throw new Error("Please log in again.");
      const { error: leaveError } = await supabase.rpc("remove_trip_member", {
        p_trip_id: trip.id,
        p_user_id: userId,
      });
      if (leaveError) throw leaveError;
      router.replace("/(tabs)/trips");
    } catch (e: unknown) {
      showMessage(
        "Could not leave trip",
        e instanceof Error ? e.message : "Please try again."
      );
    } finally {
      setLeavingTrip(false);
    }
  }

  function confirmLeaveTrip() {
    if (!trip || isAdmin || leavingTrip) return;
    setLeaveConfirmVisible(true);
  }

  async function confirmPendingRemoval() {
    if (!pendingRemoval || removingUserId) return;
    const target = pendingRemoval;
    setPendingRemoval(null);
    await removeMember(target);
  }

  async function confirmPendingLeave() {
    if (leavingTrip) return;
    setLeaveConfirmVisible(false);
    await leaveTrip();
  }

  function openEditor() {
    if (!trip || !isConfirmedMember) return;
    setChoice(
      trip.cover_url ? "image" : trip.header_color === "blue" ? "blue" : "white"
    );
    setPickedImage(null);
    setEditorVisible(true);
  }

  async function pickImage() {
    if (saving) return;
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted && Platform.OS !== "web") {
        showMessage(
          "Photo access needed",
          "Allow Plannerly to access your photos to choose a trip header."
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: Platform.OS !== "web",
        aspect: [16, 9],
        quality: 0.8,
        base64: true,
      });
      if (result.canceled || !result.assets.length) return;
      const asset = result.assets[0];
      const mimeType =
        asset.mimeType ||
        (asset.uri.toLowerCase().includes(".png") ? "image/png" : "image/jpeg");
      if (!ALLOWED_TYPES.includes(mimeType)) {
        showMessage("Unsupported image", "Choose a JPEG, PNG, or WebP image.");
        return;
      }
      if (asset.fileSize && asset.fileSize > MAX_IMAGE_BYTES) {
        showMessage("Image too large", "Choose an image smaller than 5 MB.");
        return;
      }
      if (!asset.base64) {
        showMessage(
          "Unable to read image",
          "Please select a different image and try again."
        );
        return;
      }
      setPickedImage(asset);
      setChoice("image");
    } catch (e: unknown) {
      showMessage(
        "Image selection failed",
        e instanceof Error ? e.message : "Please try again."
      );
    }
  }

  async function saveHeader() {
    if (!trip || !isConfirmedMember || saving) return;
    if (choice === "image" && !pickedImage && !trip.cover_url) {
      showMessage(
        "Choose an image",
        "Select a photo before saving the image header."
      );
      return;
    }
    setSaving(true);
    let uploadedPath: string | null = null;
    try {
      let coverUrl: string | null = choice === "image" ? trip.cover_url : null;
      if (choice === "image" && pickedImage) {
        const mimeType =
          pickedImage.mimeType ||
          (pickedImage.uri.toLowerCase().includes(".png")
            ? "image/png"
            : "image/jpeg");
        if (!ALLOWED_TYPES.includes(mimeType) || !pickedImage.base64) {
          throw new Error("Please choose a supported image.");
        }
        const bytes = decode(pickedImage.base64);
        if (bytes.byteLength > MAX_IMAGE_BYTES) {
          throw new Error(
            "Image exceeds the 5 MB upload limit. Choose a smaller photo."
          );
        }
        const extension =
          mimeType === "image/png"
            ? "png"
            : mimeType === "image/webp"
            ? "webp"
            : "jpg";
        const unique = `${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 10)}`;
        uploadedPath = `${trip.id}/header-${unique}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from("trip-headers")
          .upload(uploadedPath, bytes, {
            contentType: mimeType,
            upsert: false,
          });
        if (uploadError) throw uploadError;
        coverUrl = supabase.storage
          .from("trip-headers")
          .getPublicUrl(uploadedPath).data.publicUrl;
      }

      const nextColor: HeaderColor = choice === "blue" ? "blue" : "white";
      // Restricted RPC updates header fields only; confirmed Editors cannot edit other trip fields.
      const { error: updateError } = await supabase.rpc("update_trip_header", {
        p_trip_id: trip.id,
        p_header_color: nextColor,
        p_cover_url: coverUrl,
        p_image_path: uploadedPath,
      });
      if (updateError) throw updateError;
      setTrip((current) =>
        current
          ? { ...current, header_color: nextColor, cover_url: coverUrl }
          : current
      );
      setEditorVisible(false);
      setPickedImage(null);
      showMessage(
        "Header updated",
        "Your trip header has been saved successfully."
      );
    } catch (e: unknown) {
      // If the database update fails after an upload, remove the newly uploaded orphan.
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage
          .from("trip-headers")
          .remove([uploadedPath]);
        if (cleanupError)
          console.warn(
            "Could not clean up unused header image:",
            cleanupError.message
          );
      }
      showMessage(
        "Could not save header",
        e instanceof Error ? e.message : "Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveName() {
    if (!trip || !isConfirmedMember || nameSaving) return;
    const name = nameDraft.trim();
    const destination = destinationDraft.trim();
    const description = descriptionDraft.trim() || null;
    if (!name || !destination) return;
    setDetailsError("");
    setNameSaving(true);
    try {
      const { data, error } = await supabase
        .from("trips")
        .update({ name, destination, description })
        .eq("id", trip.id)
        .select("name,destination,description")
        .single();
      if (error) throw error;
      setTrip((current) =>
        current
          ? {
              ...current,
              name: data.name,
              destination: data.destination,
              description: data.description,
            }
          : current
      );
      setNameVisible(false);
    } catch (e: any) {
      setDetailsError(
        e?.message || "Could not update trip details. Please try again."
      );
    } finally {
      setNameSaving(false);
    }
  }

  function openOverview() {
    if (!trip || !isConfirmedMember) return;
    setOverviewDates({
      start_date: trip.start_date || "",
      end_date: trip.end_date || "",
    });
    setOverviewCurrency(trip.currency || "PHP");
    setCurrencyOpen(false);
    setCurrencyAcknowledged(false);
    setOverviewBudget(trip.budget == null ? "" : String(trip.budget));
    setOverviewContribution(
      trip.contribution == null ? "" : String(trip.contribution)
    );
    setDatePickerFor(null);
    setOverviewVisible(true);
  }

  async function saveOverview() {
    if (!trip || !isConfirmedMember || overviewSaving) return;
    if (overviewCurrency !== (trip.currency || "PHP") && !currencyAcknowledged)
      return;
    const { start_date, end_date } = overviewDates;
    if (start_date && end_date && start_date > end_date) {
      showMessage(
        "Invalid dates",
        "End date cannot be earlier than start date."
      );
      return;
    }
    const parseMoney = (value: string) =>
      value.trim() === "" ? null : Number(value.replace(/,/g, ""));
    const budget = parseMoney(overviewBudget);
    const contribution = parseMoney(overviewContribution);
    if (
      [budget, contribution].some(
        (v) => v !== null && (!Number.isFinite(v) || v < 0)
      )
    ) {
      showMessage(
        "Invalid amount",
        "Enter a valid non-negative budget and contribution."
      );
      return;
    }
    setOverviewSaving(true);
    try {
      const { data, error: updateError } = await supabase
        .from("trips")
        .update({
          start_date: start_date || null,
          end_date: end_date || null,
          budget,
          contribution,
          ...(overviewCurrency !== (trip.currency || "PHP")
            ? { currency: overviewCurrency }
            : {}),
        })
        .eq("id", trip.id)
        .select("start_date,end_date,budget,contribution,currency")
        .single();
      if (updateError) throw updateError;
      setTrip((current) => (current ? { ...current, ...data } : current));
      setOverviewVisible(false);
      showMessage(
        "Trip overview updated",
        "The Calendar will use the updated trip dates when opened or revisited."
      );
    } catch (e: unknown) {
      showMessage(
        "Could not update overview",
        e instanceof Error ? e.message : "Please try again."
      );
    } finally {
      setOverviewSaving(false);
    }
  }

  const hasImage = Boolean(trip?.cover_url);
  const blueHeader = !hasImage && trip?.header_color === "blue";
  const onDark = hasImage || blueHeader;
  const heroContent = trip ? (
    <ThemeView style={styles.heroInner}>
      {isConfirmedMember && (
        <ThemePressable
          onPress={openEditor}
          style={[
            styles.editHeaderButton,
            onDark && styles.editHeaderButtonDark,
          ]}
          accessibilityRole="button"
        >
          <ThemeIonicons
            name="create-outline"
            size={17}
            color={onDark ? "#FFFFFF" : BLUE}
          />
          <ThemeText style={[styles.editHeaderText, onDark && styles.textWhite]}>
            Edit Header
          </ThemeText>
        </ThemePressable>
      )}
      <ThemeView style={styles.heroTextGroup}>
        <ThemeView style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <ThemeText
            numberOfLines={2}
            adjustsFontSizeToFit
            style={[
              styles.title,
              onDark && styles.textWhite,
              { flexShrink: 1 },
            ]}
          >
            {trip.name}
          </ThemeText>
          {isConfirmedMember && (
            <ThemePressable
              accessibilityRole="button"
              accessibilityLabel="Edit trip details"
              onPress={() => {
                setNameDraft(trip.name);
                setDestinationDraft(trip.destination || "");
                setDescriptionDraft(trip.description || "");
                setDetailsError("");
                setNameVisible(true);
              }}
              style={{
                width: 44,
                height: 44,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 12,
                backgroundColor: onDark ? "rgba(255,255,255,0.2)" : "#E5F2FC",
              }}
            >
              <ThemeIonicons
                name="pencil-outline"
                size={19}
                color={onDark ? "#FFFFFF" : BLUE}
              />
            </ThemePressable>
          )}
        </ThemeView>
        <ThemeText style={[styles.destination, onDark && styles.textWhite]}>
          <ThemeIonicons
            name="location-outline"
            size={16}
            color={onDark ? "#FFFFFF" : MUTED}
          />{" "}
          {trip.destination || "Destination not set"}
        </ThemeText>
        <ThemeText style={[styles.status, onDark && styles.textWhite]}>
          {trip.status === "done"
            ? "Completed · Read-only archive"
            : "Status: Active"}
        </ThemeText>
      </ThemeView>
    </ThemeView>
  ) : null;

  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
      {isDesktop && <DesktopSidebar activeRoute="trip" />}
      <ThemeView style={styles.root}>
      {!isDesktop && <PlannerlyHeader />}
      <ThemeScrollView
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: 22,
            paddingBottom: 70 + insets.bottom,
          },
        ]}
      >
        <ThemePressable
          onPress={() =>
            router.replace(
              trip?.status === "done" ? "/(tabs)/profile" : "/(tabs)/trips"
            )
          }
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel={
            trip?.status === "done" ? "Back to Profile" : "Back to Trips"
          }
        >
          <ThemeIonicons name="arrow-back" size={20} color={BLUE} />
          <ThemeText style={styles.backText}>
            {trip?.status === "done" ? "Back to Profile" : "Back to Trips"}
          </ThemeText>
        </ThemePressable>

        {loading ? (
          <ThemeView style={styles.card}>
            <ThemeActivityIndicator color={SKY} size="large" />
            <ThemeText style={styles.muted}>Loading trip details...</ThemeText>
          </ThemeView>
        ) : error ? (
          <ThemeView style={styles.card}>
            <ThemeText style={styles.error}>{error}</ThemeText>
            <ThemePressable onPress={() => void loadTrip()} style={styles.retry}>
              <ThemeText style={styles.retryText}>Try again</ThemeText>
            </ThemePressable>
          </ThemeView>
        ) : trip ? (
          <>
            {hasImage ? (
              <ThemeImageBackground
                source={{ uri: trip.cover_url! }}
                resizeMode="cover"
                imageStyle={styles.heroImage}
                style={styles.heroImageWrapper}
              >
                <ThemeView style={styles.heroImageOverlay}>{heroContent}</ThemeView>
              </ThemeImageBackground>
            ) : (
              <ThemeView
                style={[
                  styles.hero,
                  blueHeader && styles.heroBlue,
                  styles.heroNoBorder,
                ]}
              >
                {heroContent}
              </ThemeView>
            )}
            <ThemeView style={styles.overviewHeadingRow}>
              <ThemeText style={[styles.heading, { marginBottom: 0 }]}>
                Trip overview
              </ThemeText>
              {isConfirmedMember && (
                <ThemePressable
                  onPress={openOverview}
                  style={styles.overviewEditButton}
                  accessibilityRole="button"
                  accessibilityLabel="Edit trip overview"
                >
                  <ThemeIonicons name="create-outline" size={17} color={BLUE} />
                  <ThemeText style={styles.overviewEditText}>Edit</ThemeText>
                </ThemePressable>
              )}
            </ThemeView>
            <ThemeView style={styles.card}>
              <ThemeView style={styles.infoRow}>
                <ThemeIonicons name="calendar-outline" size={22} color={SKY} />
                <ThemeView style={styles.infoText}>
                  <ThemeText style={styles.label}>Start date</ThemeText>
                  <ThemeText style={styles.value}>
                    {formatDate(trip.start_date)}
                  </ThemeText>
                </ThemeView>
              </ThemeView>
              <ThemeView style={styles.line} />
              <ThemeView style={styles.infoRow}>
                <ThemeIonicons name="calendar-outline" size={22} color={SKY} />
                <ThemeView style={styles.infoText}>
                  <ThemeText style={styles.label}>End date</ThemeText>
                  <ThemeText style={styles.value}>{formatDate(trip.end_date)}</ThemeText>
                </ThemeView>
              </ThemeView>
              <ThemeView style={styles.line} />
              <ThemeView style={styles.infoRow}>
                <ThemeIonicons name="wallet-outline" size={22} color={SKY} />
                <ThemeView style={styles.infoText}>
                  <ThemeText style={styles.label}>Trip budget</ThemeText>
                  <ThemeText style={styles.value}>
                    {trip.currency || "PHP"}{" "}
                    {Number(trip.budget ?? 0).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </ThemeText>
                </ThemeView>
              </ThemeView>
              <ThemeView style={styles.line} />
              <ThemeView style={styles.infoRow}>
                <ThemeIonicons name="cash-outline" size={22} color={SKY} />
                <ThemeView style={styles.infoText}>
                  <ThemeText style={styles.label}>Contribution</ThemeText>
                  <ThemeText style={styles.value}>
                    {trip.currency || "PHP"}{" "}
                    {Number(trip.contribution ?? 0).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </ThemeText>
                </ThemeView>
              </ThemeView>
            </ThemeView>
            {Boolean(trip.description?.trim()) && (
              <>
                <ThemeText style={styles.heading}>Description</ThemeText>
                <ThemeView style={styles.card}>
                  <ThemeText style={styles.description}>{trip.description}</ThemeText>
                </ThemeView>
              </>
            )}
            <TripExtras
              tripId={trip.id}
              currency={trip.currency}
              canEdit={isConfirmedMember}
            />
            <ThemeView style={styles.membersHeadingRow}>
              <ThemeView style={{ flex: 1, minWidth: 0 }}>
                <ThemeText style={[styles.heading, { marginBottom: 3 }]}>
                  Trip members
                </ThemeText>
                <ThemeText style={styles.muted}>
                  {membersLoading
                    ? "Loading travel group..."
                    : `${
                        members.filter((m) => m.status === "confirmed").length
                      } confirmed member(s)`}
                </ThemeText>
              </ThemeView>
              <CommentButton
                aligned
                tripId={trip.id}
                targetType="trip"
                targetId={trip.id}
                title={trip.name}
              />
              <ThemePressable
                onPress={() => void loadMembers()}
                accessibilityRole="button"
                accessibilityLabel="Refresh trip members"
                style={styles.refreshMembers}
                disabled={membersLoading}
              >
                <ThemeIonicons name="refresh" size={18} color={BLUE} />
              </ThemePressable>
            </ThemeView>
            <ThemeView style={styles.card}>
              {membersLoading ? (
                <ThemeActivityIndicator color={SKY} />
              ) : membersError ? (
                <>
                  <ThemeText style={styles.error}>
                    Could not load members: {membersError}
                  </ThemeText>
                  <ThemePressable
                    onPress={() => void loadMembers()}
                    style={styles.retry}
                  >
                    <ThemeText style={styles.retryText}>Try again</ThemeText>
                  </ThemePressable>
                </>
              ) : members.length === 0 ? (
                <ThemeText style={styles.muted}>
                  No members are visible for this trip yet.
                </ThemeText>
              ) : (
                members.map((member, index) => (
                  <ThemeView key={member.user_id}>
                    {index > 0 && <ThemeView style={styles.line} />}
                    <ThemeView style={styles.memberRow}>
                      {member.avatar_url ? (
                        <Image
                          source={{ uri: member.avatar_url }}
                          style={styles.memberAvatar}
                        />
                      ) : (
                        <ThemeView style={styles.memberAvatarFallback}>
                          <ThemeIonicons name="person" size={23} color="#FFFFFF" />
                        </ThemeView>
                      )}
                      <ThemeView style={styles.memberDetails}>
                        <ThemeText style={styles.memberName} numberOfLines={1}>
                          {member.full_name || member.username || "Traveler"}
                        </ThemeText>
                        <ThemeText style={styles.memberSubtext}>
                          {member.status === "confirmed"
                            ? "Confirmed member"
                            : member.status === "pending"
                            ? "Pending invitation"
                            : member.status}
                        </ThemeText>
                      </ThemeView>
                      <ThemeView style={styles.memberBadge}>
                        <ThemeText style={styles.memberBadgeText}>
                          {member.role === "admin"
                            ? "Admin"
                            : member.role === "editor"
                            ? "Editor"
                            : member.role}
                        </ThemeText>
                      </ThemeView>
                      {isAdmin && member.role !== "admin" && (
                        <ThemePressable
                          onPress={() => confirmRemoveMember(member)}
                          disabled={removingUserId !== null}
                          style={styles.removeMemberButton}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${
                            member.full_name || member.username || "member"
                          }`}
                        >
                          {removingUserId === member.user_id ? (
                            <ThemeActivityIndicator size="small" color="#B42336" />
                          ) : (
                            <ThemeIonicons
                              name="person-remove-outline"
                              size={18}
                              color="#B42336"
                            />
                          )}
                        </ThemePressable>
                      )}
                    </ThemeView>
                  </ThemeView>
                ))
              )}
              {trip.status === "active" &&
                !isAdmin &&
                currentUserId &&
                !membersLoading &&
                !membersError &&
                members.some(
                  (m) => m.user_id === currentUserId && m.status === "confirmed"
                ) && (
                  <ThemePressable
                    onPress={confirmLeaveTrip}
                    disabled={leavingTrip}
                    style={styles.leaveTripButton}
                    accessibilityRole="button"
                    accessibilityLabel="Leave trip"
                  >
                    {leavingTrip ? (
                      <ThemeActivityIndicator size="small" color="#B42336" />
                    ) : (
                      <ThemeIonicons name="exit-outline" size={18} color="#B42336" />
                    )}
                    <ThemeText style={styles.leaveTripText}>
                      {leavingTrip ? "Leaving trip..." : "Leave Trip"}
                    </ThemeText>
                  </ThemePressable>
                )}
              {isConfirmedMember && !membersLoading && !membersError && (
                <ThemePressable
                  style={styles.inviteInfo}
                  onPress={() => void openInvite()}
                  accessibilityRole="button"
                  accessibilityLabel="Invite travel buddies"
                >
                  <ThemeIonicons name="people-outline" size={19} color={BLUE} />
                  <ThemeView style={{ flex: 1 }}>
                    <ThemeText style={styles.inviteTitle}>
                      Invite travel buddies
                    </ThemeText>
                    <ThemeText style={styles.memberSubtext}>
                      View and share your trip invitation code.
                    </ThemeText>
                  </ThemeView>
                  <ThemeIonicons name="chevron-forward" size={18} color={BLUE} />
                </ThemePressable>
              )}
            </ThemeView>

            {isConfirmedMember && trip.status === "active" && (
              <ThemePressable
                style={{
                  backgroundColor: BLUE,
                  padding: 17,
                  borderRadius: 16,
                  alignItems: "center",
                  marginTop: 22,
                }}
                onPress={() => setFinishConfirmVisible(true)}
              >
                <ThemeText
                  style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 16 }}
                >
                  This Trip is Done
                </ThemeText>
              </ThemePressable>
            )}
          </>
        ) : null}
      </ThemeScrollView>

      <Modal
        visible={nameVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!nameSaving) setNameVisible(false);
        }}
      >
        <ThemeKeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.modalBackdrop}
        >
          <ThemeView
            style={[
              styles.modalPanel,
              { padding: 0, maxHeight: "90%", overflow: "hidden" },
            ]}
          >
            <ThemeScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 22, gap: 16 }}
            >
              <ThemeText style={styles.modalTitle}>Edit Trip Details</ThemeText>
              <ThemeText style={styles.modalSubtitle}>
                Update your trip name, destination and optional description.
              </ThemeText>
              <ThemeText style={styles.overviewLabel}>Trip name</ThemeText>
              <ThemeTextInput
                style={styles.overviewInput}
                value={nameDraft}
                onChangeText={setNameDraft}
                maxLength={100}
                editable={!nameSaving}
                placeholder="Trip name"
                placeholderTextColor={MUTED}
              />
              <ThemeText style={styles.overviewLabel}>Destination</ThemeText>
              <ThemeTextInput
                style={styles.overviewInput}
                value={destinationDraft}
                onChangeText={setDestinationDraft}
                maxLength={200}
                editable={!nameSaving}
                placeholder="City, country"
                placeholderTextColor={MUTED}
              />
              <ThemeText style={styles.overviewLabel}>Description (optional)</ThemeText>
              <ThemeTextInput
                style={[
                  styles.overviewInput,
                  {
                    minHeight: 100,
                    textAlignVertical: "top",
                    fontFamily: "Poppins_400Regular",
                  },
                ]}
                value={descriptionDraft}
                onChangeText={setDescriptionDraft}
                editable={!nameSaving}
                multiline
                placeholder="Add a description about your trip..."
                placeholderTextColor={MUTED}
              />
              {detailsError ? (
                <ThemeText style={styles.error}>{detailsError}</ThemeText>
              ) : null}
              <ThemeView style={{ flexDirection: "row", gap: 10 }}>
                <ThemePressable
                  style={styles.cancelButton}
                  disabled={nameSaving}
                  onPress={() => setNameVisible(false)}
                >
                  <ThemeText style={styles.cancelText}>Cancel</ThemeText>
                </ThemePressable>
                <ThemePressable
                  style={[
                    styles.saveButton,
                    (!nameDraft.trim() ||
                      !destinationDraft.trim() ||
                      nameSaving) && { opacity: 0.5 },
                  ]}
                  disabled={
                    !nameDraft.trim() || !destinationDraft.trim() || nameSaving
                  }
                  onPress={() => void saveName()}
                >
                  <ThemeText style={styles.saveText}>
                    {nameSaving ? "Saving..." : "Save changes"}
                  </ThemeText>
                </ThemePressable>
              </ThemeView>
            </ThemeScrollView>
          </ThemeView>
        </ThemeKeyboardAvoidingView>
      </Modal>
      <Modal
        visible={overviewVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setOverviewVisible(false)}
      >
        <ThemeKeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.modalBackdrop}
        >
          <ThemeView
            style={[
              styles.modalPanel,
              {
                maxWidth: 520,
                maxHeight: "90%",
                padding: 0,
                overflow: "hidden",
              },
            ]}
          >
            <ThemeView style={styles.overviewModalHeader}>
              <ThemeText style={styles.modalTitle}>Edit trip overview</ThemeText>
              <ThemePressable
                onPress={() => setOverviewVisible(false)}
                accessibilityLabel="Close overview editor"
              >
                <ThemeIonicons name="close" size={23} color={NAVY} />
              </ThemePressable>
            </ThemeView>
            <ThemeScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.overviewForm}
            >
              {(["start_date", "end_date"] as const).map((field) => {
                const value = overviewDates[field];
                const [year, month] = [
                  calendarMonth.getFullYear(),
                  calendarMonth.getMonth(),
                ];
                const firstWeekday = new Date(year, month, 1).getDay();
                const totalDays = new Date(year, month + 1, 0).getDate();
                return (
                  <ThemeView key={field} style={{ gap: 8 }}>
                    <ThemeText style={styles.overviewLabel}>
                      {field === "start_date" ? "Start date" : "End date"}
                    </ThemeText>
                    <ThemePressable
                      style={styles.overviewDateButton}
                      onPress={() => {
                        if (datePickerFor === field) {
                          setDatePickerFor(null);
                          return;
                        }
                        const d = value
                          ? new Date(value + "T12:00:00")
                          : new Date();
                        setCalendarMonth(
                          new Date(d.getFullYear(), d.getMonth(), 1)
                        );
                        setDatePickerFor(field);
                      }}
                    >
                      <ThemeIonicons name="calendar-outline" size={19} color={SKY} />
                      <ThemeText style={{ flex: 1, color: value ? NAVY : MUTED }}>
                        {value ? formatDate(value) : "Choose date (optional)"}
                      </ThemeText>
                      <ThemeIonicons name="chevron-down" size={18} color={BLUE} />
                    </ThemePressable>
                    {datePickerFor === field && (
                      <ThemeView style={styles.overviewCalendar}>
                        <ThemeView style={styles.overviewCalendarHeader}>
                          <ThemePressable
                            onPress={() =>
                              setCalendarMonth(new Date(year, month - 1, 1))
                            }
                          >
                            <ThemeIonicons
                              name="chevron-back"
                              size={21}
                              color={BLUE}
                            />
                          </ThemePressable>
                          <ThemeText style={{ color: NAVY, fontWeight: "700" }}>
                            {calendarMonth.toLocaleDateString("en-US", {
                              month: "long",
                              year: "numeric",
                            })}
                          </ThemeText>
                          <ThemePressable
                            onPress={() =>
                              setCalendarMonth(new Date(year, month + 1, 1))
                            }
                          >
                            <ThemeIonicons
                              name="chevron-forward"
                              size={21}
                              color={BLUE}
                            />
                          </ThemePressable>
                        </ThemeView>
                        <ThemeView style={styles.overviewCalendarGrid}>
                          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                            <ThemeView key={"w" + i} style={styles.overviewDay}>
                              <ThemeText style={{ color: MUTED, fontSize: 12 }}>
                                {d}
                              </ThemeText>
                            </ThemeView>
                          ))}
                          {Array.from({ length: firstWeekday }, (_, i) => (
                            <ThemeView
                              key={"blank" + i}
                              style={styles.overviewDay}
                            />
                          ))}
                          {Array.from({ length: totalDays }, (_, i) => {
                            const day = i + 1;
                            const iso = `${year}-${String(month + 1).padStart(
                              2,
                              "0"
                            )}-${String(day).padStart(2, "0")}`;
                            const selected = value === iso;
                            return (
                              <ThemePressable
                                key={day}
                                style={[
                                  styles.overviewDay,
                                  selected && styles.overviewSelectedDay,
                                ]}
                                onPress={() => {
                                  setOverviewDates((prev) => ({
                                    ...prev,
                                    [field]: iso,
                                  }));
                                  setDatePickerFor(null);
                                }}
                              >
                                <ThemeText
                                  style={{
                                    color: selected ? "#FFFFFF" : NAVY,
                                    fontWeight: selected ? "700" : "400",
                                  }}
                                >
                                  {day}
                                </ThemeText>
                              </ThemePressable>
                            );
                          })}
                        </ThemeView>
                        <ThemePressable
                          onPress={() => {
                            setOverviewDates((prev) => ({
                              ...prev,
                              [field]: "",
                            }));
                            setDatePickerFor(null);
                          }}
                        >
                          <ThemeText
                            style={{
                              color: BLUE,
                              textAlign: "right",
                              marginTop: 6,
                            }}
                          >
                            Clear date
                          </ThemeText>
                        </ThemePressable>
                      </ThemeView>
                    )}
                  </ThemeView>
                );
              })}
              <ThemeText style={styles.overviewLabel}>Trip currency</ThemeText>
              <ThemePressable
                style={styles.overviewDateButton}
                onPress={() => setCurrencyOpen((v) => !v)}
              >
                <ThemeIonicons name="cash-outline" size={19} color={SKY} />
                <ThemeText style={{ flex: 1, color: NAVY }}>{overviewCurrency}</ThemeText>
                <ThemeIonicons name="chevron-down" size={18} color={BLUE} />
              </ThemePressable>
              {currencyOpen && (
                <ThemeView
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                >
                  {Array.from(
                    new Set([...CURRENCIES, trip?.currency || "PHP"])
                  ).map((code) => (
                    <ThemePressable
                      key={code}
                      onPress={() => {
                        setOverviewCurrency(code);
                        setCurrencyOpen(false);
                        setCurrencyAcknowledged(false);
                      }}
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        backgroundColor:
                          code === overviewCurrency ? BLUE : "#E5F2FC",
                      }}
                    >
                      <ThemeText
                        style={{
                          color: code === overviewCurrency ? "#FFFFFF" : NAVY,
                        }}
                      >
                        {code}
                      </ThemeText>
                    </ThemePressable>
                  ))}
                </ThemeView>
              )}
              {overviewCurrency !== (trip?.currency || "PHP") && (
                <ThemeView
                  style={{
                    backgroundColor: "#FFF3DA",
                    padding: 12,
                    borderRadius: 12,
                    gap: 8,
                  }}
                >
                  <ThemeText style={{ color: "#79521B" }}>
                    Currency changes do not convert amounts. Existing financial
                    records may be displayed in the new currency. Only continue
                    if the amounts are already intended to be in that currency.
                  </ThemeText>
                  <ThemePressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: currencyAcknowledged }}
                    onPress={() => setCurrencyAcknowledged((v) => !v)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <ThemeIonicons
                      name={
                        currencyAcknowledged ? "checkbox" : "square-outline"
                      }
                      size={23}
                      color={BLUE}
                    />
                    <ThemeText style={{ flex: 1, color: NAVY }}>
                      I understand and confirm the currency change.
                    </ThemeText>
                  </ThemePressable>
                </ThemeView>
              )}
              <ThemeText style={styles.overviewLabel}>
                Trip budget ({overviewCurrency})
              </ThemeText>
              <ThemeTextInput
                style={styles.overviewInput}
                value={overviewBudget}
                onChangeText={setOverviewBudget}
                keyboardType="decimal-pad"
                placeholder="Optional trip budget"
                placeholderTextColor={MUTED}
              />
              <ThemeText style={styles.overviewLabel}>
                Contribution ({overviewCurrency})
              </ThemeText>
              <ThemeTextInput
                style={styles.overviewInput}
                value={overviewContribution}
                onChangeText={setOverviewContribution}
                keyboardType="decimal-pad"
                placeholder="Optional contribution"
                placeholderTextColor={MUTED}
              />
              <ThemeText style={{ color: MUTED, fontSize: 12, lineHeight: 18 }}>
                Changing dates updates the available days in the Calendar tab.
                Existing activities outside the new range are retained in the
                database but will not appear in the selected date range.
              </ThemeText>
              <ThemePressable
                disabled={
                  overviewSaving ||
                  (overviewCurrency !== (trip?.currency || "PHP") &&
                    !currencyAcknowledged)
                }
                onPress={() => void saveOverview()}
                style={styles.saveButton}
              >
                {overviewSaving ? (
                  <ThemeActivityIndicator color="#FFFFFF" />
                ) : (
                  <ThemeText style={styles.saveText}>Save changes</ThemeText>
                )}
              </ThemePressable>
            </ThemeScrollView>
          </ThemeView>
        </ThemeKeyboardAvoidingView>
      </Modal>
      <Modal
        visible={finishConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFinishConfirmVisible(false)}
      >
        <ThemeView style={styles.modalBackdrop}>
          <ThemeView style={[styles.modalPanel, { padding: 22, gap: 16 }]}>
            <ThemeText style={{ color: NAVY, fontSize: 22, fontWeight: "800" }}>
              Finish this trip?
            </ThemeText>
            <ThemeText style={{ color: MUTED, lineHeight: 21 }}>
              This will archive the trip for all confirmed members. It can be
              restored or permanently deleted later by a confirmed Admin or
              Editor.
            </ThemeText>
            <ThemeView style={{ flexDirection: "row", gap: 12 }}>
              <ThemePressable
                style={{
                  flex: 1,
                  borderWidth: 1,
                  borderColor: "#C7DCE5",
                  padding: 14,
                  borderRadius: 12,
                  alignItems: "center",
                }}
                onPress={() => setFinishConfirmVisible(false)}
              >
                <ThemeText style={{ color: BLUE, fontWeight: "700" }}>
                  No, cancel
                </ThemeText>
              </ThemePressable>
              <ThemePressable
                disabled={finishingTrip}
                style={{
                  flex: 1,
                  backgroundColor: BLUE,
                  padding: 14,
                  borderRadius: 12,
                  alignItems: "center",
                }}
                onPress={async () => {
                  if (!trip || finishingTrip) return;
                  setFinishingTrip(true);
                  try {
                    const { error: statusError } = await supabase.rpc(
                      "set_trip_status",
                      { t: trip.id, new_status: "done" }
                    );
                    if (statusError) throw statusError;
                    setFinishConfirmVisible(false);
                    router.replace("/(tabs)/profile");
                  } catch (e: any) {
                    setFinishConfirmVisible(false);
                    showMessage(
                      "Could not finish trip",
                      e?.message || "Please try again."
                    );
                  } finally {
                    setFinishingTrip(false);
                  }
                }}
              >
                <ThemeText style={{ color: "#FFFFFF", fontWeight: "800" }}>
                  {finishingTrip ? "Finishing..." : "Yes, finish"}
                </ThemeText>
              </ThemePressable>
            </ThemeView>
          </ThemeView>
        </ThemeView>
      </Modal>
      {/* Result dialog uses the same backdrop and panel as Invite Travel Buddies. */}
      <Modal
        visible={notice !== null}
        transparent
        animationType={Platform.OS === "web" ? "none" : "fade"}
        onRequestClose={() => setNotice(null)}
      >
        <ThemeView style={styles.modalBackdrop}>
          <ThemePressable
            style={styles.confirmOverlayPressable}
            onPress={() => setNotice(null)}
            accessibilityLabel="Dismiss notification"
          />
          <ThemeView style={styles.modalPanel}>
            <ThemeView style={styles.modalTopRow}>
              <ThemeView style={styles.modalHeadingGroup}>
                <ThemeText style={styles.modalTitle}>{notice?.title}</ThemeText>
                <ThemeText style={styles.modalSubtitle}>{notice?.message}</ThemeText>
              </ThemeView>
              <ThemePressable
                onPress={() => setNotice(null)}
                style={styles.closeButton}
                accessibilityLabel="Close notification"
              >
                <ThemeIonicons name="close" size={22} color={NAVY} />
              </ThemePressable>
            </ThemeView>
            <ThemeView style={{ padding: 22, alignItems: "center" }}>
              <ThemeView style={styles.confirmIconCircle}>
                <ThemeIonicons
                  name={
                    notice &&
                    /could not|unavailable|failed|too large|unsupported|error/i.test(
                      notice.title
                    )
                      ? "alert-circle-outline"
                      : "checkmark-circle-outline"
                  }
                  size={32}
                  color={BLUE}
                />
              </ThemeView>
              <ThemePressable
                style={[
                  styles.saveButton,
                  {
                    alignSelf: "stretch",
                    justifyContent: "center",
                    minHeight: 48,
                  },
                ]}
                onPress={() => setNotice(null)}
                accessibilityRole="button"
              >
                <ThemeText style={styles.saveText}>Done</ThemeText>
              </ThemePressable>
            </ThemeView>
          </ThemeView>
        </ThemeView>
      </Modal>

      {/* Branded confirmation dialog — blur on web, dimmed backdrop on native */}
      <Modal
        visible={Boolean(pendingRemoval) || leaveConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!removingUserId && !leavingTrip) {
            setPendingRemoval(null);
            setLeaveConfirmVisible(false);
          }
        }}
      >
        <ThemeView style={styles.confirmBackdrop}>
          <ThemePressable
            style={styles.confirmOverlayPressable}
            onPress={() => {
              setPendingRemoval(null);
              setLeaveConfirmVisible(false);
            }}
            accessibilityLabel="Cancel confirmation"
          />
          <ThemeView style={styles.confirmCard}>
            <ThemeView style={styles.confirmIconCircle}>
              <ThemeIonicons
                name={pendingRemoval ? "person-remove-outline" : "exit-outline"}
                size={30}
                color={BLUE}
              />
            </ThemeView>
            <ThemeText style={styles.confirmTitle}>
              {pendingRemoval ? "Remove trip member?" : "Leave this trip?"}
            </ThemeText>
            <ThemeText style={styles.confirmDescription}>
              {pendingRemoval
                ? `Remove ${
                    pendingRemoval.full_name ||
                    pendingRemoval.username ||
                    "this traveler"
                  } from ${
                    trip?.name || "this trip"
                  }? They will lose access to the shared trip.`
                : `Leave ${
                    trip?.name || "this trip"
                  }? You will lose access to the trip, but you can rejoin with a valid invitation code.`}
            </ThemeText>
            <ThemeView style={styles.confirmActions}>
              <ThemePressable
                style={styles.confirmCancel}
                onPress={() => {
                  setPendingRemoval(null);
                  setLeaveConfirmVisible(false);
                }}
                accessibilityRole="button"
              >
                <ThemeText style={styles.confirmCancelText}>Cancel</ThemeText>
              </ThemePressable>
              <ThemePressable
                style={styles.confirmDanger}
                onPress={() => {
                  if (pendingRemoval) void confirmPendingRemoval();
                  else void confirmPendingLeave();
                }}
                accessibilityRole="button"
              >
                <ThemeIonicons
                  name={
                    pendingRemoval ? "person-remove-outline" : "exit-outline"
                  }
                  size={17}
                  color="#FFFFFF"
                />
                <ThemeText style={styles.confirmDangerText}>
                  {pendingRemoval ? "Remove Member" : "Leave Trip"}
                </ThemeText>
              </ThemePressable>
            </ThemeView>
          </ThemeView>
        </ThemeView>
      </Modal>

      <Modal
        visible={inviteVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setInviteVisible(false)}
      >
        <ThemeView style={styles.modalBackdrop}>
          <ThemeView style={styles.modalPanel}>
            <ThemeView style={styles.modalTopRow}>
              <ThemeView style={styles.modalHeadingGroup}>
                <ThemeText style={styles.modalTitle}>Invite Travel Buddies</ThemeText>
                <ThemeText style={styles.modalSubtitle}>
                  View or share this trip’s invitation code with trusted
                  friends.
                </ThemeText>
              </ThemeView>
              <ThemePressable
                onPress={() => setInviteVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Close invitation"
                style={styles.closeButton}
              >
                <ThemeIonicons name="close" size={22} color={NAVY} />
              </ThemePressable>
            </ThemeView>
            <ThemeView style={styles.inviteCodePanel}>
              <ThemeText style={styles.inviteCodeLabel}>TRIP INVITATION CODE</ThemeText>
              {inviteLoading ? (
                <ThemeActivityIndicator color={SKY} />
              ) : inviteError ? (
                <ThemeText style={styles.error}>{inviteError}</ThemeText>
              ) : (
                <ThemeText selectable style={styles.inviteCodeText}>
                  {inviteCode}
                </ThemeText>
              )}
            </ThemeView>
            <ThemeText style={styles.inviteHelp}>
              Anyone with this code and a Plannerly account can join as a
              confirmed Editor while invitations are enabled. Share privately.
            </ThemeText>
            <ThemeView style={styles.modalActions}>
              <ThemePressable
                style={styles.cancelButton}
                onPress={() => setInviteVisible(false)}
              >
                <ThemeText style={styles.cancelText}>Close</ThemeText>
              </ThemePressable>
              <ThemePressable
                style={[
                  styles.saveButton,
                  (!inviteCode || inviteLoading) && { opacity: 0.5 },
                ]}
                disabled={!inviteCode || inviteLoading}
                onPress={() => void shareInvite()}
              >
                <ThemeIonicons
                  name={
                    Platform.OS === "web" ? "copy-outline" : "share-outline"
                  }
                  size={18}
                  color="#FFFFFF"
                />
                <ThemeText style={styles.saveText}>
                  {Platform.OS === "web"
                    ? "Copy Invitation"
                    : "Share Invitation"}
                </ThemeText>
              </ThemePressable>
            </ThemeView>
          </ThemeView>
        </ThemeView>
      </Modal>

      <Modal
        visible={editorVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!saving) setEditorVisible(false);
        }}
      >
        <ThemeView style={styles.modalBackdrop}>
          <ThemeView style={styles.modalPanel}>
            <ThemeView style={styles.modalTopRow}>
              <ThemeView style={styles.modalHeadingGroup}>
                <ThemeText style={styles.modalTitle}>Edit Trip Header</ThemeText>
                <ThemeText style={styles.modalSubtitle}>
                  Choose a background for your trip.
                </ThemeText>
              </ThemeView>
              <ThemePressable
                onPress={() => setEditorVisible(false)}
                disabled={saving}
                accessibilityLabel="Close editor"
                style={styles.closeButton}
              >
                <ThemeIonicons name="close" size={22} color={NAVY} />
              </ThemePressable>
            </ThemeView>

            <ThemeView style={styles.optionsRow}>
              <ThemePressable
                onPress={() => setChoice("white")}
                disabled={saving}
                style={styles.optionColumn}
                accessibilityRole="button"
              >
                <ThemeView
                  style={[
                    styles.swatch,
                    styles.whiteSwatch,
                    choice === "white" && styles.selectedSwatch,
                  ]}
                >
                  {choice === "white" && (
                    <ThemeIonicons name="checkmark-circle" size={24} color={SKY} />
                  )}
                </ThemeView>
                <ThemeText style={styles.optionLabel}>White</ThemeText>
              </ThemePressable>
              <ThemePressable
                onPress={() => setChoice("blue")}
                disabled={saving}
                style={styles.optionColumn}
                accessibilityRole="button"
              >
                <ThemeView
                  style={[
                    styles.swatch,
                    styles.blueSwatch,
                    choice === "blue" && styles.selectedSwatch,
                  ]}
                >
                  {choice === "blue" && (
                    <ThemeIonicons
                      name="checkmark-circle"
                      size={24}
                      color="#FFFFFF"
                    />
                  )}
                </ThemeView>
                <ThemeText style={styles.optionLabel}>Plannerly Blue</ThemeText>
              </ThemePressable>
              <ThemePressable
                onPress={() => void pickImage()}
                disabled={saving}
                style={styles.optionColumn}
                accessibilityRole="button"
              >
                <ThemeView
                  style={[
                    styles.swatch,
                    styles.imageSwatch,
                    choice === "image" && styles.selectedSwatch,
                  ]}
                >
                  <ThemeIonicons name="image-outline" size={26} color={BLUE} />
                  {choice === "image" && (
                    <ThemeView style={styles.imageCheck}>
                      <ThemeIonicons name="checkmark-circle" size={19} color={SKY} />
                    </ThemeView>
                  )}
                </ThemeView>
                <ThemeText style={styles.optionLabel}>Upload Image</ThemeText>
              </ThemePressable>
            </ThemeView>

            {choice === "image" && (pickedImage?.uri || trip?.cover_url) ? (
              <ThemeImageBackground
                source={{ uri: pickedImage?.uri || trip?.cover_url || "" }}
                resizeMode="cover"
                style={styles.preview}
                imageStyle={styles.previewImage}
              >
                <ThemeView style={styles.previewOverlay}>
                  <ThemeText style={styles.previewText}>Header preview</ThemeText>
                </ThemeView>
              </ThemeImageBackground>
            ) : (
              <ThemeView
                style={[
                  styles.preview,
                  choice === "blue" ? styles.previewBlue : styles.previewWhite,
                ]}
              >
                <ThemeText
                  style={[
                    styles.previewText,
                    choice === "blue"
                      ? styles.textWhite
                      : styles.previewDarkText,
                  ]}
                >
                  {trip?.name || "Your trip"}
                </ThemeText>
              </ThemeView>
            )}
            <ThemeText style={styles.uploadHint}>
              JPEG, PNG, or WebP · Maximum 5 MB
            </ThemeText>
            <ThemeView style={styles.modalActions}>
              <ThemePressable
                onPress={() => setEditorVisible(false)}
                disabled={saving}
                style={styles.cancelButton}
              >
                <ThemeText style={styles.cancelText}>Cancel</ThemeText>
              </ThemePressable>
              <ThemePressable
                onPress={() => void saveHeader()}
                disabled={saving}
                style={[styles.saveButton, saving && { opacity: 0.65 }]}
              >
                {saving ? (
                  <ThemeActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <ThemeIonicons name="checkmark" size={18} color="#FFFFFF" />
                )}
                <ThemeText style={styles.saveText}>
                  {saving ? "Saving..." : "Save Changes"}
                </ThemeText>
              </ThemePressable>
            </ThemeView>
          </ThemeView>
        </ThemeView>
      </Modal>
    </ThemeView>
    </View>
  );
}

const styles = StyleSheet.create({
  confirmOverlayPressable: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 27, 72, 0.52)",
    alignItems: "center",
    justifyContent: "center",
    padding: 22,
    ...(Platform.OS === "web"
      ? ({
          backdropFilter: "blur(9px)",
          WebkitBackdropFilter: "blur(9px)",
        } as any)
      : {}),
  },
  confirmCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    paddingHorizontal: 26,
    paddingTop: 30,
    paddingBottom: 25,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#C7DCE5",
    shadowColor: NAVY,
    shadowOpacity: 0.22,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 14,
  },
  confirmIconCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#E6F4FE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  confirmTitle: {
    color: NAVY,
    fontFamily: "Poppins_700Bold",
    fontSize: 21,
    textAlign: "center",
  },
  confirmDescription: {
    color: MUTED,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 10,
    marginBottom: 25,
  },
  confirmActions: {
    flexDirection: "row",
    width: "100%",
    gap: 10,
  },
  confirmCancel: {
    flex: 1,
    backgroundColor: "#F1F8FC",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#C7DCE5",
  },
  confirmCancelText: {
    color: BLUE,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
  },
  confirmDanger: {
    flex: 1.3,
    flexDirection: "row",
    gap: 6,
    backgroundColor: BLUE,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmDangerText: {
    color: "#FFFFFF",
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
  },
  root: { flex: 1, backgroundColor: "#D6E8EE" },
  container: {
    padding: 22,
    paddingBottom: 70,
    width: "100%",
    maxWidth: 900,
    alignSelf: "center",
  },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 22,
    alignSelf: "flex-start",
    paddingVertical: 8,
  },
  backText: { color: BLUE, fontFamily: "Poppins_600SemiBold", fontSize: 13 },
  hero: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    marginBottom: 25,
    borderWidth: 1,
    borderColor: "#C7DCE5",
    overflow: "hidden",
  },
  heroBlue: { backgroundColor: BLUE, borderColor: BLUE },
  heroNoBorder: { borderWidth: 0, borderColor: "transparent" },
  heroImageWrapper: {
    borderRadius: 22,
    overflow: "hidden",
    marginBottom: 25,
    minHeight: 190,
  },
  heroImage: { borderRadius: 22 },
  heroImageOverlay: { flex: 1, backgroundColor: "rgba(0, 18, 45, 0.43)" },
  heroInner: {
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 18,
    minHeight: 190,
    justifyContent: "flex-end",
  },
  heroTextGroup: { maxWidth: "100%", paddingRight: 4 },
  editHeaderButton: {
    position: "absolute",
    top: 14,
    right: 16,
    zIndex: 2,
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: "#C7DCE5",
    backgroundColor: "#F5FBFF",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  editHeaderButtonDark: {
    backgroundColor: "rgba(0,0,0,0.25)",
    borderColor: "rgba(255,255,255,0.6)",
  },
  editHeaderText: {
    color: BLUE,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
  },
  textWhite: { color: "#FFFFFF" },
  title: {
    color: NAVY,
    fontFamily: "Poppins_700Bold",
    fontSize: 26,
    lineHeight: 34,
  },
  destination: {
    color: MUTED,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    marginTop: 5,
  },
  status: {
    color: BLUE,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    marginTop: 6,
  },
  heading: {
    color: NAVY,
    fontFamily: "Poppins_700Bold",
    fontSize: 19,
    marginBottom: 12,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 22,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#C7DCE5",
    gap: 12,
  },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  infoText: { flex: 1, gap: 4 },
  label: { color: MUTED, fontFamily: "Poppins_400Regular", fontSize: 12 },
  value: { color: NAVY, fontFamily: "Poppins_600SemiBold", fontSize: 15 },
  line: { height: 1, backgroundColor: "#E8F0F4", marginVertical: 5 },
  membersHeadingRow: {
    gap: 12,
    marginTop: 26,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  refreshMembers: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#C7DCE5",
  },
  memberRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  removeMemberButton: {
    padding: 9,
    borderRadius: 10,
    backgroundColor: "#FFF1F2",
    marginLeft: 4,
  },
  leaveTripButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    marginTop: 12,
    padding: 13,
    borderRadius: 12,
    backgroundColor: "#FFF1F2",
    borderWidth: 1,
    borderColor: "#F9CED3",
  },
  leaveTripText: {
    color: "#B42336",
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
  },
  memberAvatar: { width: 46, height: 46, borderRadius: 23 },
  memberAvatarFallback: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: BLUE,
    alignItems: "center",
    justifyContent: "center",
  },
  memberDetails: { flex: 1, gap: 3 },
  memberName: { color: NAVY, fontFamily: "Poppins_600SemiBold", fontSize: 14 },
  memberSubtext: {
    color: MUTED,
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
  },
  memberBadge: {
    borderRadius: 20,
    backgroundColor: "#E6F4FE",
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  memberBadgeText: {
    color: BLUE,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
  },
  inviteInfo: {
    marginTop: 8,
    padding: 13,
    borderRadius: 12,
    backgroundColor: "#F1F8FC",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  inviteTitle: { color: NAVY, fontFamily: "Poppins_600SemiBold", fontSize: 12 },
  description: {
    color: NAVY,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 22,
  },
  muted: { color: MUTED, fontFamily: "Poppins_400Regular", fontSize: 13 },
  error: { color: "#B42336", fontFamily: "Poppins_400Regular", fontSize: 13 },
  retry: {
    backgroundColor: BLUE,
    padding: 12,
    borderRadius: 12,
    alignSelf: "flex-start",
  },
  retryText: { color: "#FFFFFF", fontFamily: "Poppins_600SemiBold" },
  inviteCodePanel: {
    backgroundColor: "#F0F7FB",
    borderRadius: 14,
    padding: 20,
    marginTop: 22,
    alignItems: "center",
    gap: 12,
  },
  inviteCodeLabel: {
    color: MUTED,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    letterSpacing: 1,
  },
  inviteCodeText: {
    color: BLUE,
    fontFamily: "Poppins_700Bold",
    fontSize: 25,
    letterSpacing: 3,
    textAlign: "center",
  },
  inviteHelp: {
    color: MUTED,
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,20,45,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
  },
  overviewHeadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  overviewEditButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#C7DCE5",
    backgroundColor: "#FFFFFF",
  },
  overviewEditText: {
    color: BLUE,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
  },
  overviewModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#C7DCE5",
  },
  overviewForm: { padding: 20, paddingBottom: 36, gap: 13 },
  overviewLabel: {
    color: NAVY,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
  },
  overviewDateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderColor: "#C7DCE5",
    borderRadius: 12,
    padding: 13,
    backgroundColor: "#F7FAFC",
  },
  overviewInput: {
    borderWidth: 1,
    borderColor: "#C7DCE5",
    borderRadius: 12,
    padding: 13,
    minHeight: 48,
    color: NAVY,
    backgroundColor: "#F7FAFC",
    fontSize: 15,
  },
  overviewCalendar: {
    borderWidth: 1,
    borderColor: "#C7DCE5",
    borderRadius: 12,
    backgroundColor: "#F7FAFC",
    padding: 12,
  },
  overviewCalendarHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 7,
  },
  overviewCalendarGrid: { flexDirection: "row", flexWrap: "wrap" },
  overviewDay: {
    width: "14.2857%",
    height: 39,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
  },
  overviewSelectedDay: { backgroundColor: BLUE },
  modalPanel: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    width: "100%",
    maxWidth: 530,
    padding: 22,
  },
  modalTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  modalHeadingGroup: { flex: 1 },
  modalTitle: { fontFamily: "Poppins_700Bold", fontSize: 21, color: NAVY },
  modalSubtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: MUTED,
    marginTop: 3,
  },
  closeButton: { padding: 5 },
  optionsRow: { flexDirection: "row", gap: 10, marginTop: 23 },
  optionColumn: { flex: 1, alignItems: "center", gap: 8 },
  swatch: {
    width: "100%",
    height: 80,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  whiteSwatch: { backgroundColor: "#FFFFFF", borderColor: "#C7DCE5" },
  blueSwatch: { backgroundColor: BLUE, borderColor: BLUE },
  imageSwatch: { backgroundColor: "#E8F4FB", borderColor: "#C7DCE5" },
  selectedSwatch: { borderWidth: 3, borderColor: SKY },
  imageCheck: { position: "absolute", top: 3, right: 3 },
  optionLabel: {
    fontFamily: "Poppins_600SemiBold",
    color: NAVY,
    fontSize: 10,
    textAlign: "center",
  },
  preview: {
    height: 125,
    borderRadius: 14,
    overflow: "hidden",
    marginTop: 20,
    justifyContent: "center",
  },
  previewImage: { borderRadius: 14 },
  previewOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 14,
    backgroundColor: "rgba(0,18,45,0.32)",
  },
  previewText: {
    fontFamily: "Poppins_700Bold",
    fontSize: 16,
    color: "#FFFFFF",
  },
  previewDarkText: { color: NAVY },
  previewBlue: { backgroundColor: BLUE, padding: 14 },
  previewWhite: {
    backgroundColor: "#F8FBFD",
    borderWidth: 1,
    borderColor: "#D6E8EE",
    padding: 14,
  },
  uploadHint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: MUTED,
    marginTop: 10,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 22,
  },
  cancelButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#C7DCE5",
    paddingHorizontal: 17,
    paddingVertical: 12,
    justifyContent: "center",
  },
  cancelText: { fontFamily: "Poppins_600SemiBold", color: BLUE, fontSize: 12 },
  saveButton: {
    borderRadius: 12,
    backgroundColor: BLUE,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  saveText: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 12,
  },
});
