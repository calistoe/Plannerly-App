import { ThemeView, ThemeText, ThemePressable, ThemeScrollView, ThemeTextInput, ThemeActivityIndicator, ThemeAnimatedView, ThemeAnimatedText, ThemeIonicons } from "@/components/ThemedPrimitives";
import CommentButton from "@/components/CommentButton";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import Slider from "@react-native-community/slider";
import { useAudioPlayer } from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import MemberAvatar from "./MemberAvatar";

type Kind = "ranked" | "budget" | "swipe";
type Poll = {
  id: string;
  question: string;
  poll_type: Kind;
  status: string;
  closes_at: string | null;
  winner_option_id: string | null;
};
type Option = {
  id: string;
  poll_id: string;
  label: string;
  est_cost: number | null;
  image_url: string | null;
};
type Vote = {
  poll_id: string;
  option_id: string;
  user_id: string;
  rank: number | null;
  approve: boolean | null;
  max_budget: number | null;
};
type Draft = {
  label: string;
  est_cost: string;
  image_url: string;
  asset?: ImagePicker.ImagePickerAsset;
};
type Form = {
  id?: string;
  kind: Kind;
  question: string;
  deadline: string;
  options: Draft[];
};
type Ballot = {
  poll: Poll;
  options: Option[];
  budget: string;
  approvals: Record<string, boolean>;
  ranks: Record<string, number>;
};
type Dialog = {
  title: string;
  message: string;
  action?: () => Promise<void>;
  choices?: Option[];
  pollId?: string;
};
const names: Record<Kind, string> = {
  ranked: "Ranked voting",
  budget: "Budget voting",
  swipe: "Swipe voting",
};
const blank = (): Draft => ({ label: "", est_cost: "", image_url: "" });
const message = (e: unknown) =>
  (e as { message?: string })?.message ||
  "Something went wrong. Please try again.";
const expired = (p: Poll, now: number) =>
  !!p.closes_at && Date.parse(p.closes_at) <= now;
const kinds: Kind[] = ["ranked", "budget", "swipe"];
const palette = {
  ranked: { ink: "#7354B5", light: "#EEE8FA" },
  budget: { ink: "#168875", light: "#E0F5ED" },
  swipe: { ink: "#C65C80", light: "#FCE7EF" },
};
const ordinal = (n: number) =>
  `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
function PollImage({ path, style }: { path: string; style: any }) {
  const [uri, setUri] = useState("");
  useEffect(() => {
    let active = true;
    setUri("");
    const load = async () => {
      if (/^https:\/\//i.test(path)) {
        if (active) setUri(path);
        return;
      }
      if (!path) return;
      const { data, error } = await supabase.storage
        .from("poll-images")
        .createSignedUrl(path, 3600);
      if (active && !error) setUri(data?.signedUrl || "");
    };
    void load();
    const timer = setInterval(() => void load(), 3000000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [path]);
  return uri ? (
    <Image source={{ uri }} style={style} resizeMode="cover" />
  ) : (
    <ThemeView
      style={[
        style,
        {
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FCE7EF",
        },
      ]}
    >
      <ThemeIonicons name="image-outline" size={36} color="#C65C80" />
    </ThemeView>
  );
}
function IconButton({
  icon,
  label,
  onPress,
  disabled = false,
  color = "#02457A",
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
}) {
  return (
    <ThemePressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={{
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: "#EAF4F8",
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <ThemeIonicons name={icon} size={22} color={color} />
    </ThemePressable>
  );
}
function PollAction({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme: Record<
    string,
    {
      icon: React.ComponentProps<typeof Ionicons>["name"];
      ink: string;
      tint: string;
    }
  > = {
    "Change vote": { icon: "create-outline", ink: "#02457A", tint: "#E5F2FC" },
    "Vote now": {
      icon: "checkmark-circle-outline",
      ink: "#FFFFFF",
      tint: "#02457A",
    },
    Withdraw: { icon: "arrow-undo-outline", ink: "#58788D", tint: "#EAF4F8" },
    Edit: { icon: "pencil-outline", ink: "#7354B5", tint: "#EEE8FA" },
    "Close poll": {
      icon: "lock-closed-outline",
      ink: "#95651D",
      tint: "#FFF3DA",
    },
    Delete: { icon: "trash-outline", ink: "#B85C63", tint: "#FBE9E9" },
  };
  const t = theme[label];
  return (
    <ThemePressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={{
        flex: 1,
        minWidth: 0,
        minHeight: 58,
        borderRadius: 10,
        backgroundColor: t.tint,
        alignItems: "center",
        justifyContent: "center",
        padding: 5,
        gap: 4,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <ThemeIonicons name={t.icon} size={19} color={t.ink} />
      <ThemeText
        style={{
          fontFamily: "Poppins_600SemiBold",
          fontSize: 11,
          textAlign: "center",
          color: t.ink,
        }}
      >
        {label}
      </ThemeText>
    </ThemePressable>
  );
}
function MemberVotes({
  poll,
  options,
  votes,
  profiles,
  avatars,
  money,
}: {
  poll: Poll;
  options: Option[];
  votes: Vote[];
  profiles: Record<string, string>;
  avatars: Record<string, string>;
  money: (n: number) => string;
}) {
  const [expanded, setExpanded] = useState(false);
  const ids = Array.from(new Set(votes.map((v) => v.user_id)));
  return (
    <ThemeView
      style={{
        borderTopWidth: 1,
        borderColor: "#DDEAF0",
        paddingTop: 12,
        gap: 10,
      }}
    >
      <ThemePressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((x) => !x)}
        style={[
          s.row,
          {
            minHeight: 48,
            backgroundColor: "#EAF4F8",
            borderRadius: 12,
            padding: 12,
          },
        ]}
      >
        <ThemeIonicons name="people-outline" size={22} color="#02457A" />
        <ThemeText style={[s.title, { flex: 1 }]}>Member votes ({ids.length})</ThemeText>
        <ThemeIonicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={20}
          color="#02457A"
        />
      </ThemePressable>
      {expanded && (
        <>
          {ids.length === 0 && (
            <ThemeText style={s.muted}>No ballots submitted yet.</ThemeText>
          )}
          {ids.map((id) => {
            const name = profiles[id] || "Trip member";
            const rows = votes
              .filter((v) => v.user_id === id)
              .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
            return (
              <ThemeView key={id} style={s.result}>
                <ThemeView style={s.row}>
                  <MemberAvatar name={name} uri={avatars[id]} />
                  <ThemeText style={[s.title, { flex: 1 }]}>{name}</ThemeText>
                  <ThemeIonicons name="checkmark-circle" size={20} color="#168875" />
                </ThemeView>
                {poll.poll_type === "budget" && (
                  <ThemeText style={[s.title, { color: "#168875" }]}>
                    Maximum: {money(Number(rows[0]?.max_budget))}
                  </ThemeText>
                )}
                {rows.map((v) => {
                  const o = options.find((o) => o.id === v.option_id);
                  if (!o) return null;
                  const yes =
                    poll.poll_type === "budget"
                      ? Number(v.max_budget) >= Number(o.est_cost)
                      : v.approve === true;
                  return (
                    <ThemeView key={v.option_id} style={s.row}>
                      <ThemeIonicons
                        name={
                          poll.poll_type === "ranked"
                            ? "trophy-outline"
                            : yes
                            ? "checkmark-circle-outline"
                            : "close-circle-outline"
                        }
                        size={18}
                        color={
                          poll.poll_type === "ranked"
                            ? "#7354B5"
                            : yes
                            ? "#168875"
                            : "#B85C63"
                        }
                      />
                      <ThemeText style={[s.body, { flex: 1 }]}>{o.label}</ThemeText>
                      <ThemeText style={s.muted}>
                        {poll.poll_type === "ranked"
                          ? ordinal(Number(v.rank))
                          : poll.poll_type === "budget"
                          ? yes
                            ? "Affordable"
                            : "Over budget"
                          : yes
                          ? "Approved"
                          : "Passed"}
                      </ThemeText>
                    </ThemeView>
                  );
                })}
              </ThemeView>
            );
          })}
        </>
      )}
    </ThemeView>
  );
}
function Deadline({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const d = value ? new Date(value) : new Date(Date.now() + 86400000);
  const [month, setMonth] = useState(
    new Date(d.getFullYear(), d.getMonth(), 1)
  );
  const change = (day: Date, h = d.getHours(), m = d.getMinutes()) => {
    day.setHours(h, m, 0, 0);
    onChange(day.toISOString());
  };
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return (
    <ThemeView style={s.result}>
      <Button
        label={value ? "Remove deadline" : "+ Set deadline"}
        secondary
        onPress={() => (value ? onChange("") : change(d))}
      />
      {!!value && (
        <>
          <ThemeView style={s.row}>
            <Button
              label="‹"
              secondary
              onPress={() =>
                setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
              }
            />
            <ThemeText style={[s.title, { flex: 1, textAlign: "center" }]}>
              {month.toLocaleDateString(undefined, {
                month: "long",
                year: "numeric",
              })}
            </ThemeText>
            <Button
              label="›"
              secondary
              onPress={() =>
                setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
              }
            />
          </ThemeView>
          <ThemeView style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {["S", "M", "T", "W", "T", "F", "S"].map((x, i) => (
              <ThemeText
                key={"w" + i}
                style={[s.muted, { width: "14.285%", textAlign: "center" }]}
              >
                {x}
              </ThemeText>
            ))}
            {Array.from({ length: month.getDay() }, (_, i) => (
              <ThemeView key={"blank" + i} style={{ width: "14.285%" }} />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const day = new Date(
                month.getFullYear(),
                month.getMonth(),
                i + 1
              );
              const selected = day.toDateString() === d.toDateString();
              return (
                <ThemePressable
                  key={i}
                  onPress={() => change(day)}
                  style={{
                    width: "14.285%",
                    minHeight: 40,
                    justifyContent: "center",
                    backgroundColor: selected ? "#02457A" : "transparent",
                    borderRadius: 8,
                  }}
                >
                  <ThemeText
                    style={[
                      s.body,
                      {
                        textAlign: "center",
                        color: selected ? "white" : "#001B48",
                      },
                    ]}
                  >
                    {i + 1}
                  </ThemeText>
                </ThemePressable>
              );
            })}
          </ThemeView>
          <ThemeText style={s.title}>Closing time · local time</ThemeText>
          <ThemeView style={s.row}>
            <Button
              label="− hour"
              secondary
              onPress={() => change(new Date(d), (d.getHours() + 23) % 24)}
            />
            <ThemeText style={s.title}>
              {d.toLocaleTimeString(undefined, {
                hour: "numeric",
                minute: "2-digit",
              })}
            </ThemeText>
            <Button
              label="+ hour"
              secondary
              onPress={() => change(new Date(d), (d.getHours() + 1) % 24)}
            />
          </ThemeView>
          <ThemeView style={s.row}>
            <Button
              label="− minute"
              secondary
              onPress={() =>
                change(new Date(d), d.getHours(), (d.getMinutes() + 59) % 60)
              }
            />
            <Button
              label="+ minute"
              secondary
              onPress={() =>
                change(new Date(d), d.getHours(), (d.getMinutes() + 1) % 60)
              }
            />
          </ThemeView>
          <ThemeText style={s.muted}>{d.toLocaleString()}</ThemeText>
        </>
      )}
    </ThemeView>
  );
}
function SwipeDeck({
  options,
  approvals,
  onChange,
  disabled,
}: {
  options: Option[];
  approvals: Record<string, boolean>;
  onChange: (v: Record<string, boolean>) => void;
  disabled: boolean;
}) {
  const [sound, setSound] = useState(true),
    [animating, setAnimating] = useState(false);
  const position = useRef(new Animated.ValueXY()).current;
  const x = position.x;
  const locked = useRef(false);
  const dragging = useRef(false);
  const origin = useRef({ x: 0, y: 0 });
  const last = useRef({ x: 0, y: 0 });
  const width = useRef(320);
  const player = useAudioPlayer(require("../../assets/sounds/poll-swipe.wav"));
  const current = options.find((o) => typeof approvals[o.id] !== "boolean");
  const native = Platform.OS !== "web";
  const reset = () => {
    dragging.current = false;
    Animated.spring(position, {
      toValue: { x: 0, y: 0 },
      speed: 22,
      bounciness: 5,
      useNativeDriver: native,
    }).start();
  };
  const choose = (yes: boolean, dy = 0) => {
    if (!current || disabled || locked.current) return;
    dragging.current = false;
    locked.current = true;
    setAnimating(true);
    position.stopAnimation();
    if (sound) {
      try {
        player
          .seekTo(0)
          .then(() => player.play())
          .catch(() => {});
      } catch {}
    }
    const distance = Math.max(650, width.current * 1.5);
    Animated.timing(position, {
      toValue: {
        x: yes ? distance : -distance,
        y: Math.max(-350, Math.min(350, dy * 2)),
      },
      duration: 220,
      useNativeDriver: native,
    }).start(({ finished }) => {
      if (finished) onChange({ ...approvals, [current.id]: yes });
      position.setValue({ x: 0, y: 0 });
      locked.current = false;
      setAnimating(false);
    });
  };
  const begin = (px: number, py: number) => {
    if (disabled || locked.current) return;
    position.stopAnimation();
    position.setValue({ x: 0, y: 0 });
    origin.current = { x: px, y: py };
    last.current = { x: 0, y: 0 };
    dragging.current = true;
  };
  const move = (px: number, py: number) => {
    if (!dragging.current || locked.current) return;
    const dx = px - origin.current.x;
    const dy = py - origin.current.y;
    last.current = { x: dx, y: dy };
    position.setValue({ x: dx, y: dy });
  };
  const release = () => {
    if (!dragging.current) return;
    const { x: dx, y: dy } = last.current;
    const threshold = Math.max(42, Math.min(70, width.current * 0.16));
    if (!disabled && Math.abs(dx) >= threshold) choose(dx > 0, dy);
    else reset();
  };
  const latest = useRef({ begin, move, release, reset, disabled });
  latest.current = { begin, move, release, reset, disabled };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: () =>
        !latest.current.disabled && !locked.current,
      onPanResponderGrant: (e) =>
        latest.current.begin(e.nativeEvent.pageX, e.nativeEvent.pageY),
      onPanResponderMove: (_, g) =>
        latest.current.move(origin.current.x + g.dx, origin.current.y + g.dy),
      onPanResponderRelease: () => latest.current.release(),
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: () => latest.current.reset(),
      onShouldBlockNativeResponder: () => true,
    })
  ).current;
  // Browser pointer capture keeps mouse and touch drags active beyond the card.
  const webHandlers = {
    onPointerDown: (e: any) => {
      if (disabled || locked.current || e.button !== 0 || e.isPrimary === false)
        return;
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      begin(e.clientX, e.clientY);
    },
    onPointerMove: (e: any) => {
      if (e.isPrimary !== false) move(e.clientX, e.clientY);
    },
    onPointerUp: (e: any) => {
      if (e.isPrimary === false) return;
      move(e.clientX, e.clientY);
      release();
    },
    onPointerCancel: () => {
      if (dragging.current) reset();
    },
    onLostPointerCapture: () => {
      if (dragging.current) reset();
    },
  };
  return (
    <ThemeView style={{ gap: 12 }}>
      <ThemeView style={s.row}>
        <ThemeText style={s.muted}>
          {Object.keys(approvals).length}/{options.length} reviewed
        </ThemeText>
        <IconButton
          icon={sound ? "volume-high-outline" : "volume-mute-outline"}
          label={sound ? "Mute swipe sound" : "Enable swipe sound"}
          color="#C65C80"
          onPress={() => setSound(!sound)}
        />
      </ThemeView>
      {current ? (
        <>
          <ThemeView
            onLayout={(e) => {
              width.current = e.nativeEvent.layout.width;
            }}
            style={{ height: 260, overflow: "hidden", padding: 8 }}
          >
            <ThemeView
              style={{
                position: "absolute",
                top: 18,
                bottom: 5,
                left: 18,
                right: 18,
                backgroundColor: "#E9D9ED",
                borderRadius: 22,
              }}
            />
            <ThemeAnimatedView
              {...(Platform.OS === "web" ? {} : pan.panHandlers)}
              style={{
                flex: 1,
                backgroundColor: "#FCE7EF",
                borderRadius: 22,
                padding: 18,
                justifyContent: "center",
                alignItems: "center",
                gap: 12,
                ...(Platform.OS === "web"
                  ? ({
                      touchAction: "none",
                      userSelect: "none",
                      cursor: disabled ? "default" : "grab",
                    } as any)
                  : {}),
                transform: [
                  { translateX: x },
                  { translateY: position.y },
                  {
                    rotate: x.interpolate({
                      inputRange: [-300, 0, 300],
                      outputRange: ["-18deg", "0deg", "18deg"],
                      extrapolate: "clamp",
                    }),
                  },
                ],
              }}
            >
              <ThemeView
                pointerEvents="none"
                style={{ width: "100%", alignItems: "center", gap: 12 }}
              >
                {current.image_url ? (
                  <PollImage
                    path={current.image_url}
                    style={{ width: "100%", height: 120, borderRadius: 14 }}
                  />
                ) : (
                  <ThemeText style={{ fontSize: 52, color: "#C65C80" }}>♡</ThemeText>
                )}
                <ThemeText style={[s.title, { textAlign: "center", fontSize: 22 }]}>
                  {current.label}
                </ThemeText>
                <ThemeText style={s.muted}>← Pass · Approve →</ThemeText>
                <ThemeAnimatedText
                  style={{
                    position: "absolute",
                    top: 12,
                    left: 12,
                    color: "#168875",
                    fontWeight: "bold",
                    opacity: x.interpolate({
                      inputRange: [0, 80],
                      outputRange: [0, 1],
                      extrapolate: "clamp",
                    }),
                  }}
                >
                  APPROVE
                </ThemeAnimatedText>
                <ThemeAnimatedText
                  style={{
                    position: "absolute",
                    top: 12,
                    right: 12,
                    color: "#C65C80",
                    fontWeight: "bold",
                    opacity: x.interpolate({
                      inputRange: [-80, 0],
                      outputRange: [1, 0],
                      extrapolate: "clamp",
                    }),
                  }}
                >
                  PASS
                </ThemeAnimatedText>
              </ThemeView>
              {Platform.OS === "web" &&
                React.createElement("div", {
                  ...webHandlers,
                  style: {
                    position: "absolute",
                    inset: 0,
                    touchAction: "none",
                    userSelect: "none",
                    cursor: disabled ? "default" : "grab",
                    borderRadius: 22,
                  },
                  onDragStart: (e: any) => e.preventDefault(),
                })}
            </ThemeAnimatedView>
          </ThemeView>
          <ThemeView style={[s.row, { justifyContent: "center" }]}>
            <Button
              label="✕ Pass"
              secondary
              disabled={disabled || animating}
              onPress={() => choose(false)}
            />
            <Button
              label="♥ Approve"
              disabled={disabled || animating}
              onPress={() => choose(true)}
            />
          </ThemeView>
        </>
      ) : (
        <ThemeText style={s.winner}>All options reviewed — ready to submit!</ThemeText>
      )}
      {options
        .filter((o) => typeof approvals[o.id] === "boolean")
        .map((o) => (
          <ThemeView key={o.id} style={s.row}>
            <ThemeText style={[s.body, { flex: 1 }]}>
              {approvals[o.id] ? "♥" : "✕"} {o.label}
            </ThemeText>
            <Button
              label="Review again"
              secondary
              disabled={disabled || animating}
              onPress={() => {
                const next = { ...approvals };
                delete next[o.id];
                onChange(next);
              }}
            />
          </ThemeView>
        ))}
    </ThemeView>
  );
}
let sequence = 0;
function Button({
  label,
  onPress,
  disabled = false,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <ThemePressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        s.button,
        secondary && s.secondary,
        disabled && { opacity: 0.45 },
      ]}
    >
      <ThemeText style={[s.buttonText, secondary && { color: "#02457A" }]}>
        {label}
      </ThemeText>
    </ThemePressable>
  );
}
export default function TripPolls({
  tripId,
  canEdit,
  currency = "PHP",
  onSyncChange,
}: {
  tripId: string;
  canEdit: boolean;
  currency?: string | null;
  onSyncChange?: (live: boolean) => void;
}) {
  const [polls, setPolls] = useState<Poll[]>([]),
    [options, setOptions] = useState<Option[]>([]),
    [votes, setVotes] = useState<Vote[]>([]);
  const [activeKind, setActiveKind] = useState<Kind>("ranked");
  const [memberName, setMemberName] = useState("");
  const [avatars, setAvatars] = useState<Record<string, string>>({});
  const [profileNames, setProfileNames] = useState<Record<string, string>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [uid, setUid] = useState(""),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [now, setNow] = useState(Date.now());
  const [form, setForm] = useState<Form | null>(null),
    [ballot, setBallot] = useState<Ballot | null>(null),
    [dialog, setDialog] = useState<Dialog | null>(null),
    [inputError, setInputError] = useState("");
  const refreshRef = useRef<() => Promise<void>>(async () => {}),
    lock = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let active = true,
      revision = 0;
    setLoading(true);
    setPolls([]);
    setOptions([]);
    setVotes([]);
    setUid("");
    setForm(null);
    setBallot(null);
    setDialog(null);
    const refresh = async () => {
      const request = ++revision;
      try {
        const auth = await supabase.auth.getUser();
        if (auth.error) throw auth.error;
        if (!auth.data.user) throw new Error("Please sign in again.");
        const [p, o, v, profiles] = await Promise.all([
          supabase
            .from("polls")
            .select("*")
            .eq("trip_id", tripId)
            .order("created_at", { ascending: false }),
          supabase
            .from("poll_options")
            .select("*")
            .eq("trip_id", tripId)
            .order("id"),
          supabase.from("poll_votes").select("*").eq("trip_id", tripId),
          supabase
            .from("trip_member_profiles")
            .select("user_id,full_name,username,avatar_url")
            .eq("trip_id", tripId),
        ]);
        if (p.error) throw p.error;
        if (o.error) throw o.error;
        if (v.error) throw v.error;
        if (active && request === revision) {
          setPolls((p.data || []) as Poll[]);
          setOptions((o.data || []) as Option[]);
          setVotes((v.data || []) as Vote[]);
          setUid(auth.data.user.id);
          const profile = profiles.data?.find(
            (x) => x.user_id === auth.data.user?.id
          );
          setAvatars(
            Object.fromEntries(
              (profiles.data || []).map((x) => [x.user_id, x.avatar_url || ""])
            )
          );
          setProfileNames(
            Object.fromEntries(
              (profiles.data || []).map((x) => [
                x.user_id,
                x.full_name || x.username || "Trip member",
              ])
            )
          );
          setMemberName(
            profile?.full_name ||
              profile?.username ||
              auth.data.user.user_metadata?.full_name ||
              ""
          );
          setError("");
        }
      } catch (e) {
        if (active && request === revision) setError(message(e));
      } finally {
        if (active && request === revision) setLoading(false);
      }
    };
    refreshRef.current = refresh;
    const channel = supabase.channel(
      `polls-${tripId}-${Date.now()}-${++sequence}`
    );
    for (const table of ["polls", "poll_options", "poll_votes"]) {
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
      if (active) {
        onSyncChange?.(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") void refresh();
      }
    });
    void refresh();
    return () => {
      active = false;
      revision++;
      onSyncChange?.(false);
      void supabase.removeChannel(channel);
    };
  }, [tripId, onSyncChange]);
  const money = (n: number) =>
    `${currency || "PHP"} ${Number(n).toLocaleString(undefined, {
      maximumFractionDigits: 2,
    })}`;
  const rpc = async (name: string, args: Record<string, unknown>) => {
    const { data, error: e } = await supabase.rpc(name, args);
    if (e) throw e;
    return data;
  };
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setInputError("");
    try {
      await action();
      await refreshRef.current();
    } catch (e) {
      setInputError(message(e));
      await refreshRef.current();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const confirm = (
    title: string,
    description: string,
    action: () => Promise<void>
  ) => {
    setInputError("");
    setDialog({ title, message: description, action });
  };
  const openForm = (p?: Poll) => {
    setInputError("");
    setForm(
      p
        ? {
            id: p.id,
            kind: p.poll_type,
            question: p.question,
            deadline: p.closes_at || "",
            options: options
              .filter((o) => o.poll_id === p.id)
              .map((o) => ({
                label: o.label,
                est_cost: o.est_cost == null ? "" : String(o.est_cost),
                image_url: o.image_url || "",
              })),
          }
        : {
            kind: "ranked",
            question: "",
            deadline: "",
            options: [blank(), blank()],
          }
    );
  };
  const pickImage = (i: number) =>
    void run(async () => {
      if (!form) return;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > 5242880)
        throw new Error("Choose an image smaller than 5 MB.");
      setForm((f) =>
        f
          ? {
              ...f,
              options: f.options.map((o, j) => (j === i ? { ...o, asset } : o)),
            }
          : f
      );
    });
  const uploadImage = async (o: Draft) => {
    if (!o.asset) return o.image_url.trim() || null;
    const a = o.asset;
    const response = await fetch(a.uri);
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > 5242880)
      throw new Error("Choose an image smaller than 5 MB.");
    const header = new Uint8Array(bytes);
    const mime =
      header[0] === 255 && header[1] === 216
        ? "image/jpeg"
        : header[0] === 137 &&
          header[1] === 80 &&
          header[2] === 78 &&
          header[3] === 71
        ? "image/png"
        : String.fromCharCode(...header.slice(0, 4)) === "RIFF" &&
          String.fromCharCode(...header.slice(8, 12)) === "WEBP"
        ? "image/webp"
        : "";
    if (!mime) throw new Error("Choose a JPEG, PNG or WebP image.");
    const ext = mime === "image/jpeg" ? "jpg" : mime.split("/")[1];
    const path = `${tripId}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}.${ext}`;
    const { error } = await supabase.storage
      .from("poll-images")
      .upload(path, bytes, { contentType: mime, upsert: false });
    if (error) throw error;
    return path;
  };
  const saveForm = () =>
    void run(async () => {
      if (!form) return;
      const f = form;
      if (!f.question.trim()) throw new Error("Enter a question.");
      if (f.options.some((o) => !o.label.trim()))
        throw new Error("Enter every option label.");
      if (
        f.kind === "budget" &&
        f.options.some(
          (o) =>
            !o.est_cost.trim() ||
            !Number.isFinite(Number(o.est_cost)) ||
            Number(o.est_cost) < 0
        )
      )
        throw new Error("Enter a valid cost for every option.");
      const deadline = f.deadline.trim() ? new Date(f.deadline.trim()) : null;
      if (
        deadline &&
        (!Number.isFinite(deadline.getTime()) ||
          deadline.getTime() <= Date.now())
      )
        throw new Error("Select a future deadline.");
      const args = {
        p_question: f.question,
        p_options: await Promise.all(
          f.options.map(async (o) => ({
            label: o.label,
            est_cost: f.kind === "budget" ? Number(o.est_cost) : null,
            image_url: f.kind === "swipe" ? await uploadImage(o) : null,
          }))
        ),
        p_closes_at: deadline?.toISOString() || null,
      };
      await rpc(
        f.id ? "update_trip_poll" : "create_trip_poll",
        f.id
          ? { ...args, p_poll_id: f.id }
          : { ...args, p_trip_id: tripId, p_poll_type: f.kind }
      );
      setActiveKind(f.kind);
      setForm(null);
    });
  const openBallot = (p: Poll) => {
    const own = votes.filter((v) => v.poll_id === p.id && v.user_id === uid);
    const opts = options.filter((o) => o.poll_id === p.id);
    if (p.poll_type === "ranked")
      opts.sort(
        (a, b) =>
          (own.find((v) => v.option_id === a.id)?.rank ?? 999) -
          (own.find((v) => v.option_id === b.id)?.rank ?? 999)
      );
    const approvals: Record<string, boolean> = {};
    own.forEach((v) => {
      if (v.approve !== null) approvals[v.option_id] = v.approve;
    });
    setInputError("");
    setBallot({
      poll: p,
      options: opts,
      budget: own[0]?.max_budget == null ? "" : String(own[0].max_budget),
      approvals,
      ranks: Object.fromEntries(
        own
          .filter((v) => v.rank != null)
          .map((v) => [v.option_id, Number(v.rank)])
      ),
    });
  };
  const submit = () =>
    void run(async () => {
      if (!ballot) return;
      const b = ballot;
      if (
        (b.poll.poll_type === "ranked" &&
          new Set(b.options.map((o) => b.ranks[o.id])).size !==
            b.options.length) ||
        (b.poll.poll_type === "ranked" && b.options.some((o) => !b.ranks[o.id]))
      )
        throw new Error("Assign every option a unique rank.");
      if (
        b.poll.poll_type === "budget" &&
        (!b.budget.trim() ||
          !Number.isFinite(Number(b.budget)) ||
          Number(b.budget) < 0)
      )
        throw new Error("Enter a valid maximum budget.");
      if (
        b.poll.poll_type === "swipe" &&
        b.options.some((o) => typeof b.approvals[o.id] !== "boolean")
      )
        throw new Error("Approve or pass every option.");
      await rpc("submit_poll_ballot", {
        p_poll_id: b.poll.id,
        p_ballot: b.options.map((o) => ({
          option_id: o.id,
          ...(b.poll.poll_type === "ranked"
            ? { rank: b.ranks[o.id] }
            : b.poll.poll_type === "budget"
            ? { max_budget: Number(b.budget) }
            : { approve: b.approvals[o.id] }),
        })),
      });
      setBallot(null);
    });
  const close = async (id: string, winner?: string) => {
    const result = await rpc("close_trip_poll", {
      p_poll_id: id,
      p_tie_winner_id: winner || null,
    });
    if (result?.status === "tie") {
      setDialog({
        title: "Resolve tied results",
        message:
          "Choose one of the tied options. Scores will be checked again before closing.",
        pollId: id,
        choices: options.filter((o) => result.tied_option_ids.includes(o.id)),
      });
    } else setDialog(null);
  };
  const visibleKinds = kinds.filter((k) =>
    polls.some((p) => p.poll_type === k)
  );
  const selectedKind = visibleKinds.includes(activeKind)
    ? activeKind
    : visibleKinds[0];
  const modalOpen = !!(form || ballot || dialog);
  const dismiss = () => {
    if (!busy) {
      setForm(null);
      setBallot(null);
      setDialog(null);
      setInputError("");
    }
  };
  return (
    <ThemeView style={s.root}>
      <ThemeView style={s.card}>
        <ThemeView
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <ThemeText style={s.heading}>Trip Polls</ThemeText>
          <ThemeView
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              marginLeft: "auto",
            }}
          >
            <ThemePressable
              accessibilityRole="button"
              accessibilityLabel="Refresh polls"
              disabled={busy || refreshing}
              onPress={() => {
                setRefreshing(true);
                void refreshRef.current().finally(() => setRefreshing(false));
              }}
              style={{
                width: 44,
                height: 44,
                alignItems: "center",
                justifyContent: "center",
                opacity: busy ? 0.5 : 1,
              }}
            >
              <ThemeView
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  backgroundColor: "#EAF4F8",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {refreshing ? (
                  <ThemeActivityIndicator size="small" color="#018ABE" />
                ) : (
                  <ThemeIonicons name="refresh-outline" size={17} color="#02457A" />
                )}
              </ThemeView>
            </ThemePressable>
            {canEdit && (
              <Button
                label="+ Create poll"
                disabled={busy}
                onPress={() => openForm()}
              />
            )}
          </ThemeView>
        </ThemeView>
        <ThemeText style={s.muted}>Make travel decisions together.</ThemeText>
      </ThemeView>
      {visibleKinds.length > 0 && (
        <ThemeView style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
          {visibleKinds.map((k) => (
            <ThemePressable
              key={k}
              onPress={() => setActiveKind(k)}
              style={{
                flexGrow: 1,
                padding: 12,
                borderTopLeftRadius: 14,
                borderTopRightRadius: 14,
                backgroundColor:
                  selectedKind === k ? palette[k].light : "#EAF4F8",
                borderBottomWidth: 3,
                borderBottomColor:
                  selectedKind === k ? palette[k].ink : "#C7DCE5",
              }}
            >
              <ThemeText
                style={[
                  s.title,
                  { fontSize: 13, color: palette[k].ink, textAlign: "center" },
                ]}
              >
                {names[k]} ({polls.filter((p) => p.poll_type === k).length})
              </ThemeText>
            </ThemePressable>
          ))}
        </ThemeView>
      )}
      {loading ? (
        <ThemeActivityIndicator color="#018ABE" />
      ) : error ? (
        <ThemeText style={s.error}>{error}</ThemeText>
      ) : polls.length === 0 ? (
        <ThemeView style={s.card}>
          <ThemeText style={s.title}>No polls yet</ThemeText>
          <ThemeText style={s.muted}>
            {canEdit
              ? "Create a poll to start deciding together."
              : "Your trip organizers can create polls."}
          </ThemeText>
        </ThemeView>
      ) : (
        polls
          .filter((p) => p.poll_type === selectedKind)
          .map((p) => {
            const opts = options.filter((o) => o.poll_id === p.id),
              pv = votes.filter((v) => v.poll_id === p.id),
              count = new Set(pv.map((v) => v.user_id)).size,
              own = pv.some((v) => v.user_id === uid),
              open = p.status === "open" && !expired(p, now);
            const scores = opts
              .map((o) => ({
                o,
                score: pv
                  .filter((v) => v.option_id === o.id)
                  .reduce(
                    (sum, v) =>
                      sum +
                      (p.poll_type === "ranked"
                        ? opts.length + 1 - Number(v.rank)
                        : p.poll_type === "budget"
                        ? Number(Number(v.max_budget) >= Number(o.est_cost))
                        : Number(v.approve === true)),
                    0
                  ),
              }))
              .sort((a, b) => b.score - a.score);
            const max = p.poll_type === "ranked" ? count * opts.length : count;
            return (
              <ThemeView
                key={p.id}
                style={[
                  s.card,
                  {
                    borderTopWidth: 4,
                    borderTopColor: palette[p.poll_type].ink,
                  },
                ]}
              >
                <ThemeView style={s.row}>
                  <ThemeText
                    style={[
                      s.tag,
                      {
                        backgroundColor: palette[p.poll_type].light,
                        color: palette[p.poll_type].ink,
                      },
                    ]}
                  >
                    {names[p.poll_type]}
                  </ThemeText>
                  <ThemeText
                    style={[
                      s.tag,
                      !open && { backgroundColor: "#FBE9E9", color: "#B85C63" },
                    ]}
                  >
                    {p.status === "closed"
                      ? "Closed"
                      : open
                      ? "Open"
                      : "Voting ended"}
                  </ThemeText>
                  <ThemeView style={{ flex: 1 }} />
                  <CommentButton
                    subtle
                    tripId={tripId}
                    targetType="poll"
                    targetId={p.id}
                    title={p.question}
                  />
                </ThemeView>
                <ThemeText style={s.title}>{p.question}</ThemeText>
                <ThemeText style={s.muted}>
                  {count} participant{count === 1 ? "" : "s"}
                  {own
                    ? ` · ${memberName || "Ballot submitted"}${
                        memberName ? " has voted" : ""
                      }`
                    : ""}
                </ThemeText>
                {!!p.closes_at && (
                  <ThemeText style={s.muted}>
                    Deadline: {new Date(p.closes_at).toLocaleString()}
                  </ThemeText>
                )}
                {p.status === "closed" && (
                  <ThemeText style={s.winner}>
                    {p.winner_option_id
                      ? `Winner: ${
                          opts.find((o) => o.id === p.winner_option_id)
                            ?.label || "Selected option"
                        }`
                      : "Closed without a winner"}
                  </ThemeText>
                )}
                {scores.map(({ o, score }) => (
                  <ThemeView key={o.id} style={s.result}>
                    <ThemeView style={s.row}>
                      <ThemeText style={[s.body, { flex: 1 }]}>
                        {o.label}
                        {o.est_cost != null ? ` · ${money(o.est_cost)}` : ""}
                      </ThemeText>
                      <ThemeText style={s.body}>
                        {score}
                        {p.poll_type === "ranked" ? " pts" : ` / ${count}`}
                      </ThemeText>
                    </ThemeView>
                    <ThemeView style={s.track}>
                      <ThemeView
                        style={[
                          s.fill,
                          {
                            backgroundColor: palette[p.poll_type].ink,
                            width: `${
                              max ? Math.min(100, (score / max) * 100) : 0
                            }%`,
                          },
                        ]}
                      />
                    </ThemeView>
                  </ThemeView>
                ))}
                <MemberVotes
                  poll={p}
                  options={opts}
                  votes={pv}
                  profiles={profileNames}
                  avatars={avatars}
                  money={money}
                />
                <ThemeView
                  style={{
                    gap: 16,
                    borderTopWidth: 1,
                    borderColor: "#DDEAF0",
                    paddingTop: 12,
                  }}
                >
                  {open && (
                    <ThemeView style={{ gap: 8, flexGrow: 1 }}>
                      <ThemeText style={s.muted}>Voting actions</ThemeText>
                      <ThemeView style={{ flexDirection: "row", gap: 8 }}>
                        {open && (
                          <PollAction
                            label={own ? "Change vote" : "Vote now"}
                            disabled={busy}
                            onPress={() => openBallot(p)}
                          />
                        )}
                        {open && own && (
                          <PollAction
                            label="Withdraw"
                            disabled={busy}
                            onPress={() =>
                              confirm(
                                "Withdraw ballot?",
                                "Your entire ballot will be removed.",
                                async () => {
                                  await rpc("withdraw_poll_ballot", {
                                    p_poll_id: p.id,
                                  });
                                  setDialog(null);
                                }
                              )
                            }
                          />
                        )}
                      </ThemeView>
                    </ThemeView>
                  )}
                  {canEdit && (
                    <ThemeView style={{ gap: 8, flexGrow: 1 }}>
                      <ThemeText style={s.muted}>Manage poll</ThemeText>
                      <ThemeView style={{ flexDirection: "row", gap: 8 }}>
                        {open && pv.length === 0 && (
                          <PollAction
                            label="Edit"
                            disabled={busy}
                            onPress={() => openForm(p)}
                          />
                        )}
                        {p.status === "open" && (
                          <PollAction
                            label="Close poll"
                            disabled={busy}
                            onPress={() =>
                              confirm(
                                "Close poll?",
                                "Voting will end and the winning option will be calculated.",
                                () => close(p.id)
                              )
                            }
                          />
                        )}
                        <PollAction
                          label="Delete"
                          disabled={busy}
                          onPress={() =>
                            confirm(
                              "Delete poll?",
                              "This permanently removes the poll and all its votes.",
                              async () => {
                                await rpc("delete_trip_poll", {
                                  p_poll_id: p.id,
                                });
                                setDialog(null);
                              }
                            )
                          }
                        />
                      </ThemeView>
                    </ThemeView>
                  )}
                </ThemeView>
              </ThemeView>
            );
          })
      )}
      {!modalOpen && !!inputError && <ThemeText style={s.error}>{inputError}</ThemeText>}
      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={dismiss}
      >
        <ThemeView style={s.overlay}>
          <ThemeView style={s.modal}>
            <ThemeScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 12, padding: 18 }}
            >
              {form && (
                <>
                  <ThemeText style={s.heading}>
                    {form.id ? "Edit poll" : "Create poll"}
                  </ThemeText>
                  {!form.id && (
                    <ThemeView style={s.row}>
                      {(["ranked", "budget", "swipe"] as Kind[]).map((k) => (
                        <Button
                          key={k}
                          label={names[k]}
                          secondary={form.kind !== k}
                          onPress={() => setForm({ ...form, kind: k })}
                          disabled={busy}
                        />
                      ))}
                    </ThemeView>
                  )}
                  <ThemeText style={s.body}>Question</ThemeText>
                  <ThemeTextInput
                    style={s.input}
                    value={form.question}
                    maxLength={300}
                    onChangeText={(question) => setForm({ ...form, question })}
                    placeholder="Where should we go?"
                  />
                  <Deadline
                    value={form.deadline}
                    onChange={(deadline) => setForm({ ...form, deadline })}
                  />
                  {form.kind === "budget" && (
                    <ThemeText style={s.muted}>
                      Enter estimated costs per person in {currency || "PHP"}.
                    </ThemeText>
                  )}
                  {form.options.map((o, i) => (
                    <ThemeView key={i} style={s.result}>
                      <ThemeText style={s.body}>Option {i + 1}</ThemeText>
                      <ThemeTextInput
                        style={s.input}
                        value={o.label}
                        maxLength={150}
                        placeholder="Option label"
                        onChangeText={(label) =>
                          setForm({
                            ...form,
                            options: form.options.map((x, j) =>
                              i === j ? { ...x, label } : x
                            ),
                          })
                        }
                      />
                      {form.kind === "budget" && (
                        <ThemeTextInput
                          style={s.input}
                          keyboardType="decimal-pad"
                          placeholder="Estimated cost"
                          value={o.est_cost}
                          onChangeText={(est_cost) =>
                            setForm({
                              ...form,
                              options: form.options.map((x, j) =>
                                i === j ? { ...x, est_cost } : x
                              ),
                            })
                          }
                        />
                      )}
                      {form.kind === "swipe" && (
                        <ThemeView
                          style={{
                            gap: 8,
                            padding: 10,
                            borderRadius: 12,
                            backgroundColor: "#FCE7EF",
                          }}
                        >
                          {o.asset ? (
                            <Image
                              source={{ uri: o.asset.uri }}
                              style={{
                                width: "100%",
                                height: 140,
                                borderRadius: 10,
                              }}
                              resizeMode="cover"
                            />
                          ) : o.image_url ? (
                            <PollImage
                              path={o.image_url}
                              style={{
                                width: "100%",
                                height: 140,
                                borderRadius: 10,
                              }}
                            />
                          ) : null}
                          <ThemePressable
                            disabled={busy}
                            onPress={() => pickImage(i)}
                            style={{
                              minHeight: 48,
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 5,
                            }}
                          >
                            <ThemeIonicons
                              name="image-outline"
                              size={26}
                              color="#C65C80"
                            />
                            <ThemeText style={[s.body, { color: "#923C60" }]}>
                              {o.asset || o.image_url
                                ? "Replace image"
                                : "Upload image (optional)"}
                            </ThemeText>
                            <ThemeText style={s.muted}>
                              JPEG, PNG or WebP · up to 5 MB
                            </ThemeText>
                          </ThemePressable>
                          {Boolean(o.asset || o.image_url) && (
                            <Button
                              label="Remove image"
                              secondary
                              disabled={busy}
                              onPress={() =>
                                setForm({
                                  ...form,
                                  options: form.options.map((x, j) =>
                                    i === j
                                      ? {
                                          ...x,
                                          asset: undefined,
                                          image_url: "",
                                        }
                                      : x
                                  ),
                                })
                              }
                            />
                          )}
                        </ThemeView>
                      )}
                      {form.options.length > 2 && (
                        <Button
                          label="Remove option"
                          secondary
                          disabled={busy}
                          onPress={() =>
                            setForm({
                              ...form,
                              options: form.options.filter((_, j) => j !== i),
                            })
                          }
                        />
                      )}
                    </ThemeView>
                  ))}
                  {form.options.length < 10 && (
                    <Button
                      label="+ Add option"
                      secondary
                      disabled={busy}
                      onPress={() =>
                        setForm({
                          ...form,
                          options: [...form.options, blank()],
                        })
                      }
                    />
                  )}
                  <Button
                    label="Save poll"
                    disabled={busy}
                    onPress={saveForm}
                  />
                </>
              )}
              {ballot && (
                <>
                  <ThemeText style={s.heading}>{ballot.poll.question}</ThemeText>
                  <ThemeText style={s.muted}>{names[ballot.poll.poll_type]}</ThemeText>
                  {ballot.poll.poll_type === "ranked" && (
                    <>
                      <ThemeText style={s.muted}>
                        Assign each option a unique place.
                      </ThemeText>
                      {ballot.options.map((o) => (
                        <ThemeView
                          key={o.id}
                          style={[
                            s.result,
                            { backgroundColor: palette.ranked.light },
                          ]}
                        >
                          <ThemeText style={s.title}>{o.label}</ThemeText>
                          <ThemeView style={s.row}>
                            {ballot.options.map((_, i) => {
                              const rank = i + 1;
                              const used = ballot.options.some(
                                (other) =>
                                  other.id !== o.id &&
                                  ballot.ranks[other.id] === rank
                              );
                              return (
                                <ThemePressable
                                  key={rank}
                                  disabled={busy || used}
                                  onPress={() =>
                                    setBallot({
                                      ...ballot,
                                      ranks: { ...ballot.ranks, [o.id]: rank },
                                    })
                                  }
                                  style={{
                                    padding: 10,
                                    minHeight: 44,
                                    borderRadius: 10,
                                    backgroundColor:
                                      ballot.ranks[o.id] === rank
                                        ? "#7354B5"
                                        : "white",
                                    opacity: used ? 0.35 : 1,
                                  }}
                                >
                                  <ThemeText
                                    style={[
                                      s.body,
                                      {
                                        color:
                                          ballot.ranks[o.id] === rank
                                            ? "white"
                                            : "#7354B5",
                                      },
                                    ]}
                                  >
                                    {ordinal(rank)}
                                  </ThemeText>
                                </ThemePressable>
                              );
                            })}
                            <Button
                              label="Clear"
                              secondary
                              onPress={() => {
                                const ranks = { ...ballot.ranks };
                                delete ranks[o.id];
                                setBallot({ ...ballot, ranks });
                              }}
                            />
                          </ThemeView>
                        </ThemeView>
                      ))}
                    </>
                  )}
                  {ballot.poll.poll_type === "budget" && (
                    <>
                      <ThemeView
                        style={[
                          s.result,
                          { backgroundColor: palette.budget.light },
                        ]}
                      >
                        <ThemeText style={s.muted}>Maximum budget per person</ThemeText>
                        <ThemeText
                          style={[
                            s.heading,
                            { color: palette.budget.ink, fontSize: 28 },
                          ]}
                        >
                          {money(Number(ballot.budget) || 0)}
                        </ThemeText>
                        <Slider
                          minimumValue={0}
                          maximumValue={Math.max(
                            1,
                            ...ballot.options.map(
                              (o) => Number(o.est_cost) * 1.5
                            ),
                            Number(ballot.budget) || 0
                          )}
                          value={Math.max(0, Number(ballot.budget) || 0)}
                          onValueChange={(v) =>
                            setBallot((b) =>
                              b
                                ? {
                                    ...b,
                                    budget: String(Math.round(v * 100) / 100),
                                  }
                                : b
                            )
                          }
                          minimumTrackTintColor="#168875"
                          maximumTrackTintColor="#B6DCD1"
                          thumbTintColor="#168875"
                        />
                        <ThemeTextInput
                          style={s.input}
                          keyboardType="decimal-pad"
                          value={ballot.budget}
                          onChangeText={(budget) =>
                            setBallot({ ...ballot, budget })
                          }
                          placeholder="Exact amount"
                        />
                      </ThemeView>
                      {ballot.options.map((o) => {
                        const difference =
                          (Number(ballot.budget) || 0) - Number(o.est_cost);
                        return (
                          <ThemeView
                            key={o.id}
                            style={[
                              s.result,
                              {
                                backgroundColor:
                                  difference >= 0 ? "#E0F5ED" : "#FCE7EF",
                              },
                            ]}
                          >
                            <ThemeText style={s.title}>
                              {o.label} · {money(Number(o.est_cost))}
                            </ThemeText>
                            <ThemeText
                              style={[
                                s.body,
                                {
                                  color:
                                    difference >= 0 ? "#168875" : "#B34D68",
                                },
                              ]}
                            >
                              {difference >= 0
                                ? `Affordable · ${money(difference)} remaining`
                                : `Over budget · ${money(
                                    -difference
                                  )} additional needed`}
                            </ThemeText>
                          </ThemeView>
                        );
                      })}
                    </>
                  )}
                  {ballot.poll.poll_type === "swipe" && (
                    <SwipeDeck
                      key={ballot.poll.id}
                      options={ballot.options}
                      approvals={ballot.approvals}
                      disabled={busy}
                      onChange={(approvals) =>
                        setBallot((b) => (b ? { ...b, approvals } : b))
                      }
                    />
                  )}
                  <Button
                    label="Submit ballot"
                    disabled={busy}
                    onPress={submit}
                  />
                </>
              )}
              {dialog && (
                <>
                  <ThemeText style={s.heading}>{dialog.title}</ThemeText>
                  <ThemeText style={s.body}>{dialog.message}</ThemeText>
                  {dialog.choices?.map((o) => (
                    <Button
                      key={o.id}
                      label={o.label}
                      disabled={busy}
                      onPress={() =>
                        void run(() => close(dialog.pollId!, o.id))
                      }
                    />
                  ))}
                  {dialog.action && (
                    <Button
                      label="Confirm"
                      disabled={busy}
                      onPress={() => void run(dialog.action!)}
                    />
                  )}
                </>
              )}
              {!!inputError && <ThemeText style={s.error}>{inputError}</ThemeText>}
              {busy && <ThemeActivityIndicator color="#018ABE" />}
              <Button
                label="Cancel"
                secondary
                disabled={busy}
                onPress={dismiss}
              />
            </ThemeScrollView>
          </ThemeView>
        </ThemeView>
      </Modal>
    </ThemeView>
  );
}
const s = StyleSheet.create({
  root: { gap: 12, paddingBottom: 16 },
  card: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#C7DCE5",
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  heading: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 20,
    color: "#001B48",
  },
  title: { fontFamily: "Poppins_600SemiBold", fontSize: 16, color: "#001B48" },
  body: { fontFamily: "Poppins_400Regular", fontSize: 13, color: "#001B48" },
  muted: { fontFamily: "Poppins_400Regular", fontSize: 12, color: "#58788D" },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  button: {
    backgroundColor: "#02457A",
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: "center",
  },
  secondary: {
    backgroundColor: "#EAF4F8",
    borderWidth: 1,
    borderColor: "#C7DCE5",
  },
  buttonText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: "#FFFFFF",
    textAlign: "center",
  },
  tag: {
    backgroundColor: "#EAF4F8",
    color: "#02457A",
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    padding: 6,
    borderRadius: 8,
  },
  winner: {
    backgroundColor: "#EAF4F8",
    padding: 10,
    borderRadius: 8,
    color: "#02457A",
    fontFamily: "Poppins_600SemiBold",
  },
  result: { gap: 7, padding: 10, backgroundColor: "#F4F9FC", borderRadius: 10 },
  track: {
    height: 8,
    backgroundColor: "#DDEAF0",
    borderRadius: 8,
    overflow: "hidden",
  },
  fill: { height: 8, backgroundColor: "#018ABE", borderRadius: 8 },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,27,72,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  modal: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    width: "100%",
    maxWidth: 540,
    maxHeight: "88%",
  },
  input: {
    borderWidth: 1,
    borderColor: "#C7DCE5",
    borderRadius: 10,
    padding: 12,
    minHeight: 44,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: "#001B48",
    backgroundColor: "#FFFFFF",
  },
  error: { color: "#B42318", fontFamily: "Poppins_400Regular", fontSize: 13 },
});
