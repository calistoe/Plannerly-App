import { ThemeView, ThemeText, ThemePressable, ThemeTextInput, ThemeActivityIndicator, ThemeIonicons } from "@/components/ThemedPrimitives";
import CommentButton from "@/components/CommentButton";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const NAVY = "#001B48",
  BLUE = "#02457A",
  SKY = "#018ABE",
  MUTED = "#58788D",
  BORDER = "#C7DCE5";
const START: [number, number] = [16.155, 119.985];
type Props = {
  tripId: string;
  canEdit: boolean;
  onSyncChange?: (live: boolean) => void;
};
type Place = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
};
type SavedPlace = {
  id: string;
  trip_id: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  created_by: string;
  created_at: string;
};
type Selection = {
  name: string;
  address: string;
  position: [number, number];
  savedId?: string;
};
type Dialog = {
  title: string;
  message: string;
  kind: "info" | "confirm";
  confirm?: () => void;
};
const markerIcon = new L.Icon({
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
const savedIcon = new L.Icon({
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
function MapUpdater({
  position,
  expanded,
}: {
  position: [number, number] | null;
  expanded: boolean;
}) {
  const map = useMap();
  useEffect(() => {
    if (position) map.flyTo(position, 13, { duration: 0.7 });
  }, [map, position]);
  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 150);
    return () => clearTimeout(timer);
  }, [map, expanded]);
  return null;
}
// Give each mounted subscription its own topic, including during React Strict Mode remounts.
let realtimeChannelSequence = 0;

export default function TripMaps({ tripId, canEdit, onSyncChange }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [saved, setSaved] = useState<SavedPlace[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const lastSearch = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const requestCounter = useRef(0);
  const loadSaved = useCallback(async () => {
    const request = ++requestCounter.current;
    const { data, error: dbError } = await supabase
      .from("trip_locations")
      .select(
        "id,trip_id,name,address,latitude,longitude,created_by,created_at"
      )
      .eq("trip_id", tripId)
      .order("created_at", { ascending: false });
    if (request !== requestCounter.current) return;
    setLoading(false);
    if (dbError) {
      setError(`Could not load saved places: ${dbError.message}`);
      return;
    }
    setSaved((data ?? []) as SavedPlace[]);
  }, [tripId]);
  useEffect(() => {
    setLoading(true);
    setSaved([]);
    setSelected(null);
    setResults([]);
    setError("");
    void loadSaved();
    let active = true;
    onSyncChange?.(false);
    const channel = supabase
      .channel(`trip-locations-web-${tripId}-${++realtimeChannelSequence}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "trip_locations",
          filter: `trip_id=eq.${tripId}`,
        },
        () => {
          void loadSaved();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "trip_locations",
          filter: `trip_id=eq.${tripId}`,
        },
        () => {
          if (active) void loadSaved();
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "trip_locations" },
        () => {
          if (active) void loadSaved();
        }
      )
      .subscribe((status) => {
        if (!active) return;
        onSyncChange?.(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") void loadSaved();
      });
    return () => {
      active = false;
      onSyncChange?.(false);
      requestCounter.current++;
      controller.current?.abort();
      void supabase.removeChannel(channel);
    };
  }, [tripId, loadSaved, onSyncChange]);
  async function search() {
    const term = query.trim();
    if (term.length < 3) {
      setError("Enter at least 3 characters to search.");
      return;
    }
    if (searching) return;
    if (Date.now() - lastSearch.current < 1100) {
      setError("Please wait a moment before searching again.");
      return;
    }
    lastSearch.current = Date.now();
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setSearching(true);
    setError("");
    setResults([]);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(
          term
        )}`,
        { signal: abort.signal, headers: { Accept: "application/json" } }
      );
      if (!response.ok)
        throw new Error(
          `Search unavailable (${response.status}). Please try again.`
        );
      const data: Place[] = await response.json();
      const valid = data.filter(
        (p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon))
      );
      setResults(valid);
      if (!valid.length)
        setError("No places found. Try a more specific name or add a city.");
    } catch (e: unknown) {
      if (!abort.signal.aborted)
        setError(
          e instanceof Error ? e.message : "Could not search right now."
        );
    } finally {
      if (!abort.signal.aborted) setSearching(false);
    }
  }
  function choose(place: Place) {
    setSelected({
      name: place.display_name.split(",")[0],
      address: place.display_name,
      position: [Number(place.lat), Number(place.lon)],
    });
    setQuery(place.display_name.split(",")[0]);
    setResults([]);
    setError("");
  }
  function focus(place: SavedPlace) {
    setSelected({
      name: place.name,
      address: place.address ?? place.name,
      position: [place.latitude, place.longitude],
      savedId: place.id,
    });
    setResults([]);
    setError("");
  }
  const selectedIsSaved =
    !!selected &&
    (selected.savedId
      ? saved.some((p) => p.id === selected.savedId)
      : saved.some(
          (p) =>
            p.latitude === selected.position[0] &&
            p.longitude === selected.position[1]
        ));
  async function savePlace() {
    if (!selected || !canEdit || selectedIsSaved || busy) return;
    setBusy(true);
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      setDialog({
        kind: "info",
        title: "Sign in required",
        message: "Please sign in again before saving a place.",
      });
      setBusy(false);
      return;
    }
    const { error: dbError } = await supabase.from("trip_locations").insert({
      trip_id: tripId,
      name: selected.name,
      address: selected.address,
      latitude: selected.position[0],
      longitude: selected.position[1],
      created_by: userData.user.id,
    });
    setBusy(false);
    if (dbError) {
      setDialog({
        kind: "info",
        title: "Could not save location",
        message: dbError.message,
      });
      return;
    }
    await loadSaved();
    setDialog({
      kind: "info",
      title: "Location saved!",
      message: `${selected.name} is now shared with your trip members.`,
    });
  }
  function askRemove(place: SavedPlace) {
    if (!canEdit || busy) return;
    setDialog({
      kind: "confirm",
      title: "Remove saved location?",
      message: `Remove ${place.name} from this trip? Other members will no longer see its saved pin.`,
      confirm: () => {
        void removePlace(place);
      },
    });
  }
  async function removePlace(place: SavedPlace) {
    setDialog(null);
    setBusy(true);
    const { error: dbError } = await supabase
      .from("trip_locations")
      .delete()
      .eq("id", place.id)
      .eq("trip_id", tripId);
    setBusy(false);
    if (dbError) {
      setDialog({
        kind: "info",
        title: "Could not remove location",
        message: dbError.message,
      });
      return;
    }
    if (selected?.savedId === place.id) setSelected(null);
    await loadSaved();
    setDialog({
      kind: "info",
      title: "Location removed",
      message: `${place.name} was removed from the trip.`,
    });
  }
  return (
    <ThemeView style={styles.container}>
      <ThemeView
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          backgroundColor: "#E5F2FC",
          padding: 14,
          borderRadius: 16,
        }}
      >
        <ThemeIonicons name="compass-outline" size={30} color={BLUE} />
        <ThemeView style={{ flex: 1 }}>
          <ThemeText style={styles.title}>Explore Your Trip</ThemeText>
          <ThemeText style={styles.subtitle}>
            Discover places worth visiting together.
          </ThemeText>
        </ThemeView>
        <ThemePressable
          accessibilityLabel="Refresh saved places"
          onPress={() => void loadSaved()}
          style={{ padding: 10, backgroundColor: "#FFFFFF", borderRadius: 12 }}
        >
          <ThemeIonicons name="refresh" size={20} color={BLUE} />
        </ThemePressable>
      </ThemeView>
      <ThemeView style={styles.searchRow}>
        <ThemeTextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => void search()}
          placeholder="Search beaches, hotels, restaurants..."
          placeholderTextColor="#8197A5"
          returnKeyType="search"
          accessibilityLabel="Search locations"
        />
        <ThemePressable
          accessibilityLabel="Search locations"
          onPress={() => void search()}
          disabled={searching}
          style={[styles.searchButton, searching && { opacity: 0.6 }]}
        >
          {searching ? (
            <ThemeActivityIndicator color="#FFF" size="small" />
          ) : (
            <ThemeIonicons name="search" size={22} color="#FFFFFF" />
          )}
        </ThemePressable>
      </ThemeView>
      {!!error && <ThemeText style={styles.error}>{error}</ThemeText>}
      {results.length > 0 && (
        <ThemeView style={styles.results}>
          {results.map((place) => (
            <ThemePressable
              key={place.place_id}
              style={styles.result}
              onPress={() => choose(place)}
            >
              <ThemeText style={styles.resultText} numberOfLines={2}>
                📍 {place.display_name}
              </ThemeText>
            </ThemePressable>
          ))}
        </ThemeView>
      )}
      {selected && (
        <ThemeView style={styles.selectionCard}>
          <ThemeView style={{ flex: 1 }}>
            <ThemeText style={styles.selectionTitle}>{selected.name}</ThemeText>
            <ThemeText style={styles.selectionAddress} numberOfLines={2}>
              {selected.address}
            </ThemeText>
          </ThemeView>
          {canEdit && (
            <ThemePressable
              disabled={busy || selectedIsSaved}
              style={[
                styles.saveButton,
                (busy || selectedIsSaved) && styles.disabled,
              ]}
              onPress={() => void savePlace()}
            >
              <ThemeText style={styles.buttonText}>
                {selectedIsSaved
                  ? "✓ Saved"
                  : busy
                  ? "Saving..."
                  : "Save to Trip"}
              </ThemeText>
            </ThemePressable>
          )}
        </ThemeView>
      )}
      <ThemeView style={[styles.mapFrame, expanded && styles.expandedFrame]}>
        <ThemeView style={styles.mapHeader}>
          <ThemeText style={styles.mapHeaderText}>
            {selected ? "Selected Location" : "Trip Map"}
          </ThemeText>
          <ThemePressable
            accessibilityRole="button"
            accessibilityLabel={expanded ? "Collapse map" : "Expand map"}
            style={styles.expandButton}
            onPress={() => setExpanded((x) => !x)}
          >
            <ThemeText style={styles.expandText}>
              {expanded ? "↙ Collapse" : "⛶ Expand"}
            </ThemeText>
          </ThemePressable>
        </ThemeView>
        <ThemeView style={[styles.mapBody, expanded && styles.expandedMapBody]}>
          <MapContainer
            center={START}
            zoom={9}
            scrollWheelZoom
            style={{ width: "100%", height: "100%" }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapUpdater
              position={selected?.position ?? null}
              expanded={expanded}
            />
            {saved.map((place) => (
              <Marker
                key={place.id}
                position={[place.latitude, place.longitude]}
                icon={savedIcon}
              >
                <Popup>
                  <strong>{place.name}</strong>
                  <div>{place.address ?? "Saved trip location"}</div>
                </Popup>
              </Marker>
            ))}
            {selected && !selectedIsSaved && (
              <Marker position={selected.position} icon={markerIcon}>
                <Popup>{selected.name} (not saved)</Popup>
              </Marker>
            )}
          </MapContainer>
        </ThemeView>
      </ThemeView>
      {expanded && (
        <ThemeText style={styles.hint}>
          Expanded map • Use Collapse to return to normal view.
        </ThemeText>
      )}
      <ThemeView style={styles.savedHeader}>
        <ThemeText style={styles.savedTitle}>
          Saved Trip Locations ({saved.length})
        </ThemeText>
        {loading && <ThemeActivityIndicator color={BLUE} size="small" />}
      </ThemeView>
      {!loading && saved.length === 0 && (
        <ThemeText style={styles.empty}>
          No saved places yet. Search for a location and choose Save to Trip.
        </ThemeText>
      )}
      {saved.map((place, index) => (
        <ThemeView
          key={place.id}
          style={[
            styles.savedRow,
            {
              backgroundColor: ["#E0F5ED", "#EEE8FA", "#E5F2FC", "#FFF3DA"][
                index % 4
              ],
            },
          ]}
        >
          <ThemeIonicons
            name="location"
            size={24}
            color={["#168875", "#7354B5", "#367EAF", "#96651C"][index % 4]}
          />
          <ThemePressable style={{ flex: 1 }} onPress={() => focus(place)}>
            <ThemeText style={styles.savedName}>{place.name}</ThemeText>
            <ThemeText style={styles.savedAddress} numberOfLines={2}>
              {place.address ?? "Tap to view on map"}
            </ThemeText>
          </ThemePressable>
          <CommentButton
            subtle
            tripId={tripId}
            targetType="place"
            targetId={place.id}
            title={place.name}
          />
          {canEdit && (
            <ThemePressable
              disabled={busy}
              accessibilityLabel={`Remove ${place.name}`}
              onPress={() => askRemove(place)}
              style={styles.removeButton}
            >
              <ThemeIonicons name="trash-outline" size={20} color="#B42318" />
            </ThemePressable>
          )}
        </ThemeView>
      ))}
      <ThemeText style={styles.footer}>
        Map data © OpenStreetMap contributors · Search by Nominatim
      </ThemeText>
      <Modal
        visible={!!dialog}
        transparent
        animationType="fade"
        onRequestClose={() => setDialog(null)}
      >
        <ThemeView style={styles.overlay}>
          <ThemeView style={styles.dialog}>
            <ThemeText style={styles.dialogTitle}>{dialog?.title}</ThemeText>
            <ThemeText style={styles.dialogMessage}>{dialog?.message}</ThemeText>
            <ThemeView style={styles.dialogActions}>
              {dialog?.kind === "confirm" && (
                <ThemePressable
                  style={styles.cancelButton}
                  onPress={() => setDialog(null)}
                >
                  <ThemeText style={styles.cancelText}>Cancel</ThemeText>
                </ThemePressable>
              )}
              <ThemePressable
                style={styles.confirmButton}
                onPress={() => {
                  const action = dialog?.confirm;
                  setDialog(null);
                  action?.();
                }}
              >
                <ThemeText style={styles.buttonText}>
                  {dialog?.kind === "confirm" ? "Remove" : "OK"}
                </ThemeText>
              </ThemePressable>
            </ThemeView>
          </ThemeView>
        </ThemeView>
      </Modal>
    </ThemeView>
  );
}
const styles = StyleSheet.create({
  container: { width: "100%", gap: 13 },
  title: { fontFamily: "Poppins_600SemiBold", fontSize: 20, color: NAVY },
  subtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: MUTED,
    marginBottom: 5,
  },
  searchRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  input: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    backgroundColor: "#F7FBFD",
    paddingHorizontal: 12,
    height: 44,
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: NAVY,
  },
  searchButton: {
    backgroundColor: BLUE,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: "#FFF",
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
  },
  error: { color: "#B42318", fontFamily: "Poppins_400Regular", fontSize: 12 },
  results: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    overflow: "hidden",
  },
  result: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E6F0F4",
    backgroundColor: "#F8FCFE",
  },
  resultText: { fontFamily: "Poppins_400Regular", color: NAVY, fontSize: 12 },
  selectionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#E0F5ED",
    borderColor: BORDER,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  selectionTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
    color: NAVY,
  },
  selectionAddress: {
    fontFamily: "Poppins_400Regular",
    fontSize: 10,
    color: MUTED,
  },
  saveButton: {
    backgroundColor: "#168875",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  disabled: { opacity: 0.55 },
  mapFrame: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
    backgroundColor: "#FFF",
  },
  expandedFrame: { borderColor: SKY, borderWidth: 2 },
  mapHeader: {
    height: 46,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    backgroundColor: BLUE,
  },
  mapHeaderText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: "#FFFFFF",
    flexShrink: 1,
  },
  expandButton: {
    backgroundColor: BLUE,
    borderRadius: 9,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  expandText: {
    color: "#FFF",
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
  },
  mapBody: { height: 380, width: "100%" },
  expandedMapBody: { height: 680 },
  hint: { fontFamily: "Poppins_400Regular", fontSize: 11, color: SKY },
  savedHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  savedTitle: { fontFamily: "Poppins_600SemiBold", color: NAVY, fontSize: 15 },
  empty: { fontFamily: "Poppins_400Regular", fontSize: 12, color: MUTED },
  savedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    backgroundColor: "#F8FCFE",
  },
  savedName: { fontFamily: "Poppins_600SemiBold", color: NAVY, fontSize: 12 },
  savedAddress: {
    fontFamily: "Poppins_400Regular",
    color: MUTED,
    fontSize: 10,
  },
  removeButton: { padding: 12, borderRadius: 8, backgroundColor: "#FCEAE8" },
  removeText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    color: "#B42318",
  },
  footer: {
    fontFamily: "Poppins_400Regular",
    fontSize: 10,
    color: MUTED,
    marginTop: 3,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,20,45,0.58)",
    justifyContent: "center",
    alignItems: "center",
    padding: 22,
  },
  dialog: {
    width: "100%",
    maxWidth: 390,
    borderRadius: 20,
    backgroundColor: "#FFF",
    padding: 24,
    gap: 14,
  },
  dialogTitle: { fontFamily: "Poppins_600SemiBold", color: NAVY, fontSize: 19 },
  dialogMessage: {
    fontFamily: "Poppins_400Regular",
    color: MUTED,
    fontSize: 13,
  },
  dialogActions: { flexDirection: "row", justifyContent: "flex-end", gap: 10 },
  cancelButton: {
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: "#EDF4F8",
  },
  cancelText: { fontFamily: "Poppins_600SemiBold", color: BLUE, fontSize: 12 },
  confirmButton: {
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: BLUE,
  },
});
