import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
type Trip = {
  id: string;
  name: string;
  destination: string | null;
  start_date: string | null;
  end_date: string | null;
  currency: string | null;
  status: string | null;
  budget: number | null;
  contribution: number | null;
};
type Membership = { trip_id: string; role: string; status: string };
type Value = {
  trips: Trip[];
  trip: Trip | null;
  canEdit: boolean;
  loading: boolean;
  error: string;
  selectTrip: (id: string) => void;
  load: () => Promise<void>;
};
const Context = createContext<Value | null>(null);
export function CurrentTripProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [membership, setMembership] = useState<Record<string, Membership>>({});
  const [tripId, setTripId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const storageKeyRef = useRef<string | null>(null);
  const selectedTripRef = useRef<string | null>(null);
  const loadRevision = useRef(0);
  const pendingWrite = useRef<Promise<void>>(Promise.resolve());

  const rememberTrip = useCallback((key: string, id: string | null) => {
    pendingWrite.current = pendingWrite.current.then(async () => {
      try {
        if (id) await AsyncStorage.setItem(key, id);
        else await AsyncStorage.removeItem(key);
      } catch (e) {
        console.warn("Unable to save selected trip", e);
      }
    });
    return pendingWrite.current;
  }, []);

  const selectTrip = useCallback(
    (id: string) => {
      selectedTripRef.current = id;
      setTripId(id);
      if (storageKeyRef.current) {
        void rememberTrip(storageKeyRef.current, id);
      }
    },
    [rememberTrip]
  );

  const load = useCallback(async () => {
    const revision = ++loadRevision.current;
    setLoading(true);
    setError("");
    try {
      const userId = user?.id;
      if (revision !== loadRevision.current) return;
      if (!userId) {
        storageKeyRef.current = null;
        selectedTripRef.current = null;
        setMembership({});
        setTrips([]);
        setTripId(null);
        return;
      }
      const key = `plannerly:selected-trip:${userId}`;
      if (storageKeyRef.current !== key) {
        storageKeyRef.current = key;
        selectedTripRef.current = null;
        setTripId(null);
        setTrips([]);
        setMembership({});
      }
      const { data: memberRows, error: memberError } = await supabase
        .from("trip_members")
        .select("trip_id,role,status")
        .eq("user_id", userId)
        .eq("status", "confirmed");
      if (revision !== loadRevision.current) return;
      if (memberError) throw memberError;
      const members = (memberRows ?? []) as Membership[];
      const byTrip: Record<string, Membership> = {};
      members.forEach((m) => {
        byTrip[m.trip_id] = m;
      });
      setMembership(byTrip);
      const ids = [...new Set(members.map((m) => m.trip_id))];
      if (!ids.length) {
        selectedTripRef.current = null;
        void rememberTrip(key, null);
        setTrips([]);
        setTripId(null);
        return;
      }
      const { data: tripRows, error: tripError } = await supabase
        .from("trips")
        .select(
          "id,name,destination,start_date,end_date,currency,status,budget,contribution"
        )
        .in("id", ids)
        .order("start_date", { ascending: true });
      if (revision !== loadRevision.current) return;
      if (tripError) throw tripError;
      const available = ((tripRows ?? []) as Trip[]).filter(
        (t) => t.status === "active"
      );
      await pendingWrite.current;
      let savedId: string | null = null;
      try {
        savedId = await AsyncStorage.getItem(key);
      } catch (e) {
        console.warn("Unable to restore selected trip", e);
      }
      if (revision !== loadRevision.current) return;
      const selectedId =
        [selectedTripRef.current, savedId].find((id) =>
          available.some((t) => t.id === id)
        ) ??
        available[0]?.id ??
        null;
      setTrips(available);
      selectedTripRef.current = selectedId;
      setTripId(selectedId);
      void rememberTrip(key, selectedId);
    } catch (e: unknown) {
      if (revision === loadRevision.current) {
        setError(
          e instanceof Error ? e.message : "Unable to load shared trips."
        );
      }
    } finally {
      if (revision === loadRevision.current) setLoading(false);
    }
  }, [rememberTrip, user?.id]);
  useEffect(() => {
    void load();
    return () => {
      loadRevision.current++;
    };
  }, [load]);
  const accountMatches =
    !!user && storageKeyRef.current === `plannerly:selected-trip:${user.id}`;
  const trip = useMemo(
    () => (accountMatches ? trips.find((t) => t.id === tripId) ?? null : null),
    [trips, tripId, accountMatches]
  );
  const canEdit =
    !!trip &&
    ["admin", "editor"].includes(membership[trip.id]?.role ?? "") &&
    membership[trip.id]?.status === "confirmed";
  return (
    <Context.Provider
      value={{
        trips: accountMatches ? trips : [],
        trip,
        canEdit,
        loading: loading || (!!user && !accountMatches),
        error,
        selectTrip,
        load,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useCurrentTrip() {
  const value = useContext(Context);
  if (!value) throw new Error("Missing CurrentTripProvider");
  return value;
}
